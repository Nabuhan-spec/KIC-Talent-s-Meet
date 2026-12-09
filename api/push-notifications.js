import { createClient } from '@supabase/supabase-js'
import { sendNotification, setVapidDetails } from 'web-push'

const response = (res, status, body) => res.status(status).json(body)

function getSupabaseClients() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !anonKey || !serviceRoleKey) {
    throw new Error('Supabase push notification credentials are not configured.')
  }

  return {
    authenticated: createClient(url, anonKey),
    admin: createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
  }
}

function validPushEndpoint(value) {
  try {
    const url = new URL(value)
    const hostname = url.hostname.toLowerCase()
    const allowedHost =
      hostname === 'fcm.googleapis.com' ||
      hostname === 'updates.push.services.mozilla.com' ||
      hostname.endsWith('.push.services.mozilla.com') ||
      hostname === 'push.apple.com' ||
      hostname.endsWith('.push.apple.com') ||
      hostname === 'notify.windows.com' ||
      hostname.endsWith('.notify.windows.com')

    return url.protocol === 'https:' && !url.port && allowedHost
  } catch {
    return false
  }
}

function getVapidDetails() {
  const subject = process.env.VAPID_SUBJECT
  const publicKey = process.env.VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY

  if (!subject || !publicKey || !privateKey) {
    throw new Error('VAPID push notification credentials are not configured.')
  }

  return { subject, publicKey, privateKey }
}

export const config = {
  api: { bodyParser: { sizeLimit: '16kb' } }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return response(res, 405, { error: 'Method not allowed.' })
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return response(res, 400, { error: 'A valid JSON request body is required.' })
  }

  try {
    const { admin, authenticated } = getSupabaseClients()

    if (req.body.action === 'subscribe') {
      const subscription = req.body.subscription
      if (
        !subscription ||
        typeof subscription.endpoint !== 'string' ||
        subscription.endpoint.length > 2048 ||
        !validPushEndpoint(subscription.endpoint) ||
        typeof subscription.keys?.p256dh !== 'string' ||
        typeof subscription.keys?.auth !== 'string' ||
        subscription.keys.p256dh.length > 256 ||
        subscription.keys.auth.length > 256
      ) {
        return response(res, 400, { error: 'The browser push subscription is invalid.' })
      }

      const { error } = await admin
        .from('push_subscriptions')
        .upsert(
          { endpoint: subscription.endpoint, subscription },
          { onConflict: 'endpoint' }
        )
      if (error) throw error

      return response(res, 200, { saved: true })
    }

    if (req.body.action !== 'publish') {
      return response(res, 400, { error: 'Unsupported push notification action.' })
    }

    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '')
    if (!token) return response(res, 401, { error: 'Sign in as an administrator.' })

    const { data: userResult, error: userError } = await authenticated.auth.getUser(token)
    if (userError || !userResult.user) {
      return response(res, 401, { error: 'The current admin session is invalid.' })
    }

    const { data: adminRole, error: roleError } = await admin
      .from('admin_users')
      .select('role')
      .eq('user_id', userResult.user.id)
      .maybeSingle()
    if (roleError) throw roleError
    if (adminRole?.role !== 'admin') {
      return response(res, 403, { error: 'Only administrators can publish push notifications.' })
    }

    const announcementId = req.body.announcementId
    if (
      !['string', 'number'].includes(typeof announcementId) ||
      !/^(?:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}|[1-9]\d{0,19})$/i.test(
        String(announcementId)
      )
    ) {
      return response(res, 400, { error: 'A valid announcement ID is required.' })
    }

    const [{ data: announcement, error: announcementError }, { data: subscriptions, error: subscriptionsError }] =
      await Promise.all([
        admin
          .from('announcements')
          .select('id, title, content, is_published')
          .eq('id', String(announcementId))
          .maybeSingle(),
        admin.from('push_subscriptions').select('endpoint, subscription')
      ])
    if (announcementError) throw announcementError
    if (subscriptionsError) throw subscriptionsError
    if (!announcement?.is_published) {
      return response(res, 404, { error: 'The published announcement was not found.' })
    }

    const vapidDetails = getVapidDetails()
    setVapidDetails(
      vapidDetails.subject,
      vapidDetails.publicKey,
      vapidDetails.privateKey
    )

    const payload = JSON.stringify({
      title: announcement.title || 'Festival update',
      body: announcement.content || 'A new festival announcement was published.',
      tag: `announcement-${announcement.id}`,
      url: '/events'
    })
    let sent = 0
    let failed = 0
    const expiredEndpoints = []

    for (let index = 0; index < (subscriptions || []).length; index += 25) {
      const batch = subscriptions.slice(index, index + 25)
      const results = await Promise.allSettled(
        batch.map(({ subscription }) =>
          sendNotification(subscription, payload, { TTL: 60 * 60 })
        )
      )

      results.forEach((result, resultIndex) => {
        if (result.status === 'fulfilled') {
          sent += 1
          return
        }

        const statusCode = result.reason?.statusCode
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.push(batch[resultIndex].endpoint)
        } else {
          failed += 1
          console.error('Push delivery failed:', {
            statusCode: statusCode || null,
            message: result.reason?.message || 'Unknown delivery error.'
          })
        }
      })
    }

    if (expiredEndpoints.length) {
      const { error: deleteError } = await admin
        .from('push_subscriptions')
        .delete()
        .in('endpoint', expiredEndpoints)
      if (deleteError) {
        console.error('Unable to remove expired push subscriptions:', deleteError.message)
      }
    }

    return response(res, 200, {
      sent,
      failed,
      expired: expiredEndpoints.length,
      subscribers: (subscriptions || []).length
    })
  } catch (error) {
    console.error('Push notification request failed:', error.message)
    return response(res, 500, { error: error.message || 'Push notification request failed.' })
  }
}

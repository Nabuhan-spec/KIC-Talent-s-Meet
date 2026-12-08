import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const respond = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (request.method !== 'POST') {
    return respond(405, { error: 'Method not allowed.' })
  }

  const authorization = request.headers.get('Authorization')
  const token = authorization?.replace(/^Bearer\s+/i, '')
  if (!token) return respond(401, { error: 'Sign in as an administrator.' })

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error('Required Supabase function environment variables are missing.')
    return respond(500, { error: 'Team account management is not configured.' })
  }

  const authenticatedClient = createClient(supabaseUrl, anonKey)
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  try {
    const { data: userResult, error: userError } =
      await authenticatedClient.auth.getUser(token)
    if (userError || !userResult.user) {
      return respond(401, { error: 'The current session is invalid.' })
    }

    const { data: adminRole, error: roleError } = await adminClient
      .from('admin_users')
      .select('role')
      .eq('user_id', userResult.user.id)
      .maybeSingle()
    if (roleError) throw roleError
    if (adminRole?.role !== 'admin') {
      return respond(403, { error: 'Only administrators can manage team accounts.' })
    }

    const body = await request.json()
    const action = body?.action

    if (action === 'create') {
      const email = String(body.email || '').trim().toLowerCase()
      const password = String(body.password || '')
      const teamId = String(body.team_id || '')
      const designation = String(body.designation || '')
      if (!email || password.length < 12 || !teamId) {
        return respond(400, { error: 'Provide an email, team, and password with at least 12 characters.' })
      }
      if (!['Leader', 'Vice Leader', 'Team Icon'].includes(designation)) {
        return respond(400, { error: 'Choose a valid team designation.' })
      }

      const { data: existing, error: existingError } = await adminClient
        .from('team_accounts')
        .select('user_id')
        .eq('team_id', teamId)
        .eq('designation', designation)
        .eq('is_active', true)
        .maybeSingle()
      if (existingError) throw existingError
      if (existing) {
        return respond(409, { error: `A ${designation} account already exists for this team.` })
      }

      const { data: created, error: createError } =
        await adminClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { team_id: teamId, designation },
        })
      if (createError) throw createError
      if (!created.user) throw new Error('Supabase did not return the created user.')

      const { error: mappingError } = await adminClient
        .from('team_accounts')
        .insert({
          user_id: created.user.id,
          team_id: teamId,
          designation,
          email,
          is_active: true,
        })
      if (mappingError) {
        const { error: rollbackError } =
          await adminClient.auth.admin.deleteUser(created.user.id)
        if (rollbackError) {
          console.error('Could not roll back an unlinked team auth user:', rollbackError)
        }
        throw mappingError
      }

      return respond(200, { ok: true, userId: created.user.id })
    }

    const userId = String(body?.userId || '')
    if (!userId) return respond(400, { error: 'A team account is required.' })
    const { data: account, error: accountError } = await adminClient
      .from('team_accounts')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle()
    if (accountError) throw accountError
    if (!account) return respond(404, { error: 'Team account not found.' })

    if (action === 'reset') {
      const password = String(body.password || '')
      if (password.length < 12) {
        return respond(400, { error: 'The replacement password must have at least 12 characters.' })
      }
      const { error } = await adminClient.auth.admin.updateUserById(userId, { password })
      if (error) throw error
      return respond(200, { ok: true })
    }

    if (action === 'deactivate' || action === 'activate') {
      const active = action === 'activate'
      if (active) {
        const { error: authError } = await adminClient.auth.admin
          .updateUserById(userId, { ban_duration: 'none' })
        if (authError) throw authError
      }

      const { error: accountUpdateError } = await adminClient
        .from('team_accounts')
        .update({ is_active: active, updated_at: new Date().toISOString() })
        .eq('user_id', userId)
      if (accountUpdateError) {
        if (active) {
          const { error: rollbackError } = await adminClient.auth.admin
            .updateUserById(userId, { ban_duration: '876000h' })
          if (rollbackError) console.error('Could not roll back team account activation:', rollbackError)
        }
        throw accountUpdateError
      }

      if (!active) {
        const { error: authError } = await adminClient.auth.admin
          .updateUserById(userId, { ban_duration: '876000h' })
        if (authError) throw authError
      }
      return respond(200, { ok: true, isActive: active })
    }

    return respond(400, { error: 'Unsupported team account action.' })
  } catch (error) {
    console.error('Team account operation failed:', error)
    return respond(500, { error: error instanceof Error ? error.message : 'Team account operation failed.' })
  }
})

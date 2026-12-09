const PUSH_ENDPOINT = '/api/push-notifications'

export async function requestNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported'

  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'

  return Notification.requestPermission()
}

function getApplicationServerKey() {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY
  if (!key) throw new Error('Push notifications are not configured on this site.')

  const paddedKey = key + '='.repeat((4 - key.length % 4) % 4)
  const base64 = paddedKey.replace(/-/g, '+').replace(/_/g, '/')
  const rawKey = window.atob(base64)

  return Uint8Array.from(rawKey, (character) => character.charCodeAt(0))
}

async function savePushSubscription(subscription) {
  const response = await fetch(PUSH_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'subscribe',
      subscription: subscription.toJSON()
    })
  })

  if (!response.ok) {
    const result = await response.json().catch(() => ({}))
    throw new Error(result.error || 'Unable to save this device for notifications.')
  }
}

export async function restorePushSubscription() {
  if (
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return false
  }
  if (Notification.permission !== 'granted') return false

  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
  if (!subscription) return false

  await savePushSubscription(subscription)
  return true
}

export async function subscribeToPushNotifications() {
  if (
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    throw new Error('Push notifications are not supported by this browser.')
  }
  if (Notification.permission !== 'granted') {
    throw new Error('Allow notifications in your browser settings first.')
  }

  const registration = await navigator.serviceWorker.ready
  const existingSubscription = await registration.pushManager.getSubscription()
  const subscription =
    existingSubscription ||
    await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: getApplicationServerKey()
    })

  await savePushSubscription(subscription)
}

export async function showFestivalNotification(title, options = {}) {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return false
  }

  if (!document.hidden) return false

  const notificationOptions = {
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: options.tag || 'kic-festival',
    renotify: true,
    ...options
  }

  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.ready
    await registration.showNotification(title, notificationOptions)
  } else {
    new Notification(title, notificationOptions)
  }

  return true
}

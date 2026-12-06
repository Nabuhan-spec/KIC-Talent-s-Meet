export async function requestNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported'

  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'

  return Notification.requestPermission()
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

// Shows the notification the cocktail-order-push Edge Function sends when a guest's drink is ready, also
// while 庚 Bar is closed (supabase/functions/cocktail-order-push). The service worker that vite-plugin-pwa
// generates loads this file (vite.config.ts).
self.addEventListener('push', (event) => {
  const notice = event.data.json()
  event.waitUntil(self.registration.showNotification(notice.title, { body: notice.body, tag: notice.tag }))
})

// A tap on the notification opens the order queue, in the app's window when one is open.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const queueUrl = new URL('orders', self.registration.scope).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((appWindows) => {
      const appWindow = appWindows[0]
      if (!appWindow) return self.clients.openWindow(queueUrl)
      return appWindow.focus().then(() => appWindow.navigate(queueUrl))
    }),
  )
})

import { supabase, SUPABASE_URL } from './supabase'

// The public half of the key pair the cocktail-order-push Edge Function signs its messages with (function
// secret COCKTAIL_VAPID_KEYS). Push services deliver only messages signed by the key a subscription was
// made with, so a new key pair needs a new value here and new subscriptions.
const VAPID_PUBLIC_KEY = 'BPhabKA7oF7KZyYYSi4IMWyxAMG3OGirnQOcnd5qfJKXen5HMdyaxoF9TqLL0S8Vico-_q-2hsazNdnqmQu-ckU'

const ORDER_PUSH_ENDPOINT = SUPABASE_URL + '/functions/v1/cocktail-order-push'

// Whether this browser can show a notification while the app is closed. On an iPhone only the app added
// to the home screen can (iOS 16.4 and later), so Safari itself cannot.
export function canNotifyWhenClosed(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

// Thrown when the guest or the browser settings do not allow this site to show notifications.
export class NotificationsBlockedError extends Error {}

// The key in the form PushManager.subscribe() takes it.
function vapidPublicKeyBytes(): Uint8Array<ArrayBuffer> {
  const base64 = VAPID_PUBLIC_KEY.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
}

// Asks the guest to allow notifications, subscribes this browser to push messages, and leaves the
// subscription for an order placed in this browser, so the guest hears with the given message when the
// order is done (supabase/cocktail_events.sql). Returns false when the order is not waiting or being made
// any more.
export async function notifyWhenReady(orderId: string, cancelKey: string, message: string): Promise<boolean> {
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new NotificationsBlockedError('Notifications are not allowed')
  }
  const registration = await navigator.serviceWorker.ready
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidPublicKeyBytes() }))
  const { keys } = subscription.toJSON()
  const { data: saved, error } = await supabase.rpc('cocktail_subscribe_order_push', {
    for_order: orderId,
    order_cancel_key: cancelKey,
    push_endpoint: subscription.endpoint,
    push_p256dh: keys?.p256dh,
    push_auth: keys?.auth,
    ready_message: message,
  })
  if (error) throw error
  return saved
}

// Sends the notification to the guests who asked to hear when this order is done. The host's browser
// calls it after marking the order done. The Edge Function sends only for orders that are done.
export async function sendOrderReadyNotice(orderId: string): Promise<void> {
  const response = await fetch(ORDER_PUSH_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ order_id: orderId }),
  })
  if (!response.ok) throw new Error('Sending the ready notice failed: ' + response.status)
}

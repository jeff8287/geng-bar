// Tells a guest that the drink they ordered at 庚 Bar (github.com/jeff8287/geng-bar) is ready, also while
// the app is closed. The guest's browser leaves a Web Push subscription for its order
// (cocktail_subscribe_order_push in ../../cocktail_events.sql), and the host's browser calls this
// function after marking the order done (frontend/src/api/orderPush.ts).
//
// The function runs without a sign-in (see ../../config.toml). It sends only for an order that is done and
// removes the order's subscriptions as it reads them, so whoever calls it can at most deliver the same
// true notice once. A message the push service turns down is not tried again. The guest still sees the
// notice in the app while it is open.
//
// The function secret COCKTAIL_VAPID_KEYS holds the key pair the messages are signed with, as the JSON
// Web Keys that exportVapidKeys() of @negrel/webpush writes. Its public key is also in
// frontend/src/api/orderPush.ts, because push services deliver only messages signed by the key the
// subscription was made with.
//
// Deploy:  supabase functions deploy cocktail-order-push --project-ref vhpblcsonyygiyinjbzy --use-api

import * as webpush from 'jsr:@negrel/webpush@0.5.0';

const SITE_ORIGINS = ['https://jeff8287.github.io'];
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
// How long a push service keeps trying to reach a phone that is offline. Later the drink is long gone.
const MESSAGE_LIFETIME_SECONDS = 3600;

interface OrderPush {
  endpoint: string;
  p256dh: string;
  auth: string;
  message: string;
}

const appServer = await webpush.ApplicationServer.new({
  contactInformation: 'https://jeff8287.github.io/geng-bar/',
  vapidKeys: await webpush.importVapidKeys(JSON.parse(Deno.env.get('COCKTAIL_VAPID_KEYS')!)),
});

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = origin !== null && (SITE_ORIGINS.includes(origin) || LOCAL_ORIGIN.test(origin));
  return {
    'Access-Control-Allow-Origin': allowed ? origin : SITE_ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
    Vary: 'Origin',
  };
}

function reply(status: number, body: Record<string, unknown>, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request: Request): Promise<Response> => {
  const origin = request.headers.get('Origin');
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(origin) });
  if (request.method !== 'POST') return reply(405, { error: 'method not allowed' }, origin);

  const body = await request.json().catch(() => ({}));
  const orderId = typeof body.order_id === 'string' ? body.order_id : '';
  if (!orderId) return reply(400, { error: 'missing order_id' }, origin);

  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const taken = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/cocktail_take_order_push', {
    method: 'POST',
    headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ for_order: orderId }),
  });
  if (!taken.ok) {
    const detail = await taken.json().catch(() => ({}));
    return reply(400, { error: detail.message ?? 'reading the subscriptions failed' }, origin);
  }
  const pushes: OrderPush[] = await taken.json();

  const results = await Promise.allSettled(pushes.map((push) =>
    appServer
      .subscribe({ endpoint: push.endpoint, keys: { p256dh: push.p256dh, auth: push.auth } })
      // The service worker shows this as the notification (frontend/public/push-handler.js).
      .pushTextMessage(JSON.stringify({ title: '庚 Bar', body: push.message, tag: 'order-' + orderId }), {
        urgency: webpush.Urgency.High,
        ttl: MESSAGE_LIFETIME_SECONDS,
      })
  ));
  const failures = results.flatMap((result) => (result.status === 'rejected' ? [String(result.reason)] : []));
  return reply(200, { sent: results.length - failures.length, failures }, origin);
});

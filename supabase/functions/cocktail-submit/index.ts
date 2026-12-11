// Saves what a guest sends from 庚 Bar (github.com/jeff8287/geng-bar) after checking its Cloudflare
// Turnstile token, so only people who pass the human check can add rows. Guests have no Supabase
// session, so the function runs without JWT verification (see ../../config.toml) and writes with the
// service role. Browsers cannot insert into the cocktail_ tables directly.
//
// The Turnstile widget and its secret are the ones the beer site uses (widget "beer-tastings", hostname
// jeff8287.github.io, function secret TURNSTILE_SECRET_KEY). The steps follow that site's beer-tasting
// function (github.com/jeff8287/beer, supabase/functions/beer-tasting).
//
// Deploy:  supabase functions deploy cocktail-submit --project-ref vhpblcsonyygiyinjbzy --use-api

const SITE_ORIGIN = 'https://jeff8287.github.io';
// Local previews of the app run on localhost or 127.0.0.1 with any port.
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// The kinds of rows a guest may send. Each kind has its table and the columns a guest may fill;
// everything else in the request is ignored. The form renders its Turnstile widget with the action
// "cocktail-<kind>", so a token from another form or another site does not pass.
const KINDS: Record<string, { table: string; columns: string[] }> = {
  tasting: {
    table: 'cocktail_tastings',
    columns: [
      'recipe_id', 'event_id', 'tasted_on', 'nickname', 'rating', 'sweetness', 'sourness', 'strength', 'comment',
      'verdict',
    ],
  },
  // The order's guard trigger accepts it only while the party with this invitation code is open.
  order: {
    table: 'cocktail_orders',
    columns: ['event_code', 'recipe_id', 'nickname', 'note'],
  },
  // The answer's guard trigger accepts it only while the party with this invitation code is planned.
  preference: {
    table: 'cocktail_preferences',
    columns: [
      'event_code', 'nickname', 'level', 'answers', 'wanted_recipes', 'liked_ingredients', 'cannot_have', 'note',
    ],
  },
};

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = origin === SITE_ORIGIN || (origin !== null && LOCAL_ORIGIN.test(origin));
  return {
    'Access-Control-Allow-Origin': allowed ? origin! : SITE_ORIGIN,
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

async function passedTurnstile(token: string, action: string, remoteIp: string | null): Promise<boolean> {
  const form = new FormData();
  form.append('secret', Deno.env.get('TURNSTILE_SECRET_KEY') ?? '');
  form.append('response', token);
  if (remoteIp) form.append('remoteip', remoteIp);
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  const result = await response.json();
  return result.success === true && result.action === action;
}

Deno.serve(async (request) => {
  const origin = request.headers.get('Origin');
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(origin) });
  if (request.method !== 'POST') return reply(405, { error: 'method not allowed' }, origin);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: 'invalid JSON' }, origin);
  }
  const kindName = typeof body.kind === 'string' ? body.kind : '';
  if (!Object.hasOwn(KINDS, kindName)) return reply(400, { error: 'unknown kind' }, origin);
  const kind = KINDS[kindName];

  const token = typeof body.turnstileToken === 'string' ? body.turnstileToken : '';
  if (!token) return reply(400, { error: 'missing turnstile token' }, origin);
  const remoteIp = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? null;
  if (!(await passedTurnstile(token, 'cocktail-' + kindName, remoteIp))) {
    return reply(403, { error: 'human check failed' }, origin);
  }

  const row = Object.fromEntries(kind.columns.filter((column) => column in body).map((column) => [column, body[column]]));
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const saved = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/' + kind.table, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: 'Bearer ' + serviceKey,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(row),
  });
  if (!saved.ok) {
    // Check constraints and the guard trigger explain what was wrong with the row.
    const detail = await saved.json().catch(() => ({}));
    const status = String(detail.message ?? '').includes('too many') ? 429 : 400;
    return reply(status, { error: detail.message ?? 'saving failed' }, origin);
  }
  return reply(201, { ok: true }, origin);
});

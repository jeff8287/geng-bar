// Saves what a guest sends from 庚 Bar (github.com/jeff8287/geng-bar) after checking its Cloudflare
// Turnstile token, so only people who pass the human check can add rows. Guests have no Supabase
// session, so the function runs without JWT verification (see ../../config.toml) and writes with the
// service role. Browsers cannot insert into the cocktail_ tables directly.
//
// The checks and the saving are the guest submit handler shared by jeff8287's projects on this Supabase
// project (github.com/jeff8287/supabase-shared, README.md there), imported at a fixed commit. The Turnstile
// widget and its secret are the ones the beer site uses (widget "beer-tastings", hostname
// jeff8287.github.io, function secret TURNSTILE_SECRET_KEY), so each form names itself with its action.
//
// Deploy:  supabase functions deploy cocktail-submit --project-ref vhpblcsonyygiyinjbzy --use-api

import { guestSubmitHandler } from 'https://raw.githubusercontent.com/jeff8287/supabase-shared/23e5a68cd56ba46b72908760eb5dc4e058e4dbd2/functions/guest-submit.ts';

Deno.serve(guestSubmitHandler({
  origins: ['https://jeff8287.github.io'],
  hostnames: ['jeff8287.github.io'],
  // The kinds of rows a guest may send. The form renders its Turnstile widget with the action
  // "cocktail-<kind>" (frontend/src/components/ui/TurnstileCheck.tsx).
  kinds: {
    // The browser picks the tasting's id and an edit key, so the guest can change or delete the tasting
    // later (cocktail_update_tasting and cocktail_delete_tasting in ../../cocktail_tastings.sql).
    tasting: {
      table: 'cocktail_tastings',
      columns: [
        'id', 'recipe_id', 'event_id', 'tasted_on', 'nickname', 'rating', 'sweetness', 'sourness', 'strength',
        'comment', 'verdict', 'edit_key',
      ],
      action: 'cocktail-tasting',
    },
    // The order's guard trigger accepts it only while the party with this invitation code is open.
    // The browser picks the order's id and a cancel key, so it can cancel the order later
    // (cocktail_cancel_order in ../../cocktail_events.sql).
    order: {
      table: 'cocktail_orders',
      columns: ['id', 'event_code', 'recipe_id', 'nickname', 'note', 'cancel_key'],
      action: 'cocktail-order',
    },
    // The answer's guard trigger accepts it only while the party with this invitation code is planned.
    // An answer sent with the edit key of an earlier answer replaces it (../../cocktail_preferences.sql).
    preference: {
      table: 'cocktail_preferences',
      columns: [
        'event_code', 'nickname', 'level', 'answers', 'wanted_recipes', 'liked_ingredients', 'cannot_have', 'note',
        'edit_key', 'cannot_have_ingredients',
      ],
      action: 'cocktail-preference',
    },
  },
}));

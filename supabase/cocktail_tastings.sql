-- Ratings that guests leave on a cocktail of 庚 Bar after drinking it. Apply after cocktail_menu.sql:
--   supabase db query --linked -f supabase/cocktail_tastings.sql

create table if not exists public.cocktail_tastings (
  id uuid primary key default gen_random_uuid(),
  recipe_id bigint not null references public.cocktail_recipes (id) on delete cascade,
  tasted_on date not null check (tasted_on >= date '2020-01-01'),
  nickname text not null check (char_length(btrim(nickname)) between 1 and 40),
  rating smallint not null check (rating between 1 and 5),
  -- How the guest would change the drink next time: -1 less, 0 just right, 1 more. Null when unanswered.
  sweetness smallint check (sweetness between -1 and 1),
  sourness smallint check (sourness between -1 and 1),
  strength smallint check (strength between -1 and 1),
  comment text not null default '' check (char_length(comment) <= 500),
  -- Only for trial recipes: keep it on the menu, revise it and try again, or drop it.
  verdict text check (verdict in ('keep', 'revise', 'drop')),
  created_at timestamptz not null default now()
  -- cocktail_events.sql adds event_id, the party during which the tasting was left.
);

create index if not exists cocktail_tastings_recipe_idx on public.cocktail_tastings (recipe_id, created_at);

-- A secret the browser makes up for each tasting it sends and keeps to itself. The guest changes or
-- deletes the tasting by showing it to the two functions below. Nobody can read it. Tastings sent before
-- this column existed have none, so their guests cannot change them.
alter table public.cocktail_tastings
  add column if not exists edit_key text check (char_length(edit_key) between 16 and 100);

-- Guests submit without signing in. Even after the human check, reject dates in the future and slow
-- down floods: at most 60 new tastings across the whole bar in any 10 minutes.
create or replace function public.cocktail_tastings_guard() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.tasted_on > current_date + 1 then
    raise exception 'tasted_on is in the future';
  end if;
  if new.verdict is not null
     and not (select is_trial from public.cocktail_recipes where id = new.recipe_id) then
    raise exception 'verdict is only for trial recipes';
  end if;
  if (select count(*) from public.cocktail_tastings where created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'too many tastings, try again later';
  end if;
  new.created_at := now();
  return new;
end
$$;

drop trigger if exists cocktail_tastings_guard on public.cocktail_tastings;
create trigger cocktail_tastings_guard
  before insert on public.cocktail_tastings
  for each row execute function public.cocktail_tastings_guard();

-- Anyone can read every tasting but its edit key. New tastings arrive only through the cocktail-submit
-- Edge Function (supabase/functions/cocktail-submit), which checks a Cloudflare Turnstile token and
-- inserts with the service role. A guest changes or deletes their own tasting only through the functions
-- below. Browsers cannot add, change or delete rows themselves.
alter table public.cocktail_tastings enable row level security;

drop policy if exists "cocktail tastings are public" on public.cocktail_tastings;
create policy "cocktail tastings are public" on public.cocktail_tastings
  for select to anon, authenticated using (true);

revoke all on public.cocktail_tastings from anon, authenticated;
-- Every column but edit_key, so browsers name the columns they read: select=* is refused. A column added
-- later is granted where it is added, as cocktail_events.sql does for event_id. Apply that file again
-- after this one, because the revoke above takes its grant away too.
grant select (id, recipe_id, tasted_on, nickname, rating, sweetness, sourness, strength, comment, verdict, created_at)
  on public.cocktail_tastings to anon, authenticated;
grant all on public.cocktail_tastings to service_role;

-- Changes a guest's own tasting: the rating, the adjustments, the comment and the verdict. The cocktail,
-- the date, the nickname and the party stay. The tasting is the guest's own when the guest shows the edit
-- key it was sent with. Returns false when there is no such tasting, or when a verdict is given for a
-- recipe that is not on trial.
create or replace function public.cocktail_update_tasting(
  tasting_id uuid,
  tasting_edit_key text,
  new_rating smallint,
  new_sweetness smallint,
  new_sourness smallint,
  new_strength smallint,
  new_comment text,
  new_verdict text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.cocktail_tastings tasting
  set rating = new_rating,
      sweetness = new_sweetness,
      sourness = new_sourness,
      strength = new_strength,
      comment = new_comment,
      verdict = new_verdict
  where tasting.id = tasting_id
    and tasting.edit_key = tasting_edit_key
    and (
      new_verdict is null
      or (select recipe.is_trial from public.cocktail_recipes recipe where recipe.id = tasting.recipe_id)
    );
  return found;
end
$$;

-- Deletes a guest's own tasting, shown by its edit key. Returns false when there is no such tasting.
create or replace function public.cocktail_delete_tasting(tasting_id uuid, tasting_edit_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.cocktail_tastings where id = tasting_id and edit_key = tasting_edit_key;
  return found;
end
$$;

revoke all on function public.cocktail_update_tasting(uuid, text, smallint, smallint, smallint, smallint, text, text)
  from public;
grant execute on function public.cocktail_update_tasting(uuid, text, smallint, smallint, smallint, smallint, text, text)
  to anon, authenticated, service_role;
revoke all on function public.cocktail_delete_tasting(uuid, text) from public;
grant execute on function public.cocktail_delete_tasting(uuid, text) to anon, authenticated, service_role;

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

-- Anyone can read every tasting. New tastings arrive only through the cocktail-submit Edge Function
-- (supabase/functions/cocktail-submit), which checks a Cloudflare Turnstile token and inserts with the
-- service role. Browsers cannot add, change or delete rows themselves.
alter table public.cocktail_tastings enable row level security;

drop policy if exists "cocktail tastings are public" on public.cocktail_tastings;
create policy "cocktail tastings are public" on public.cocktail_tastings
  for select to anon, authenticated using (true);

revoke all on public.cocktail_tastings from anon, authenticated;
grant select on public.cocktail_tastings to anon, authenticated;
grant all on public.cocktail_tastings to service_role;

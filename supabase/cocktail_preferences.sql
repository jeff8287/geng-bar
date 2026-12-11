-- What invited guests tell the host before a party at 庚 Bar, so the host can plan the menu and the
-- stock. Apply after cocktail_events.sql (see the order in cocktail_menu.sql):
--   supabase db query --linked -f supabase/cocktail_preferences.sql

create table if not exists public.cocktail_preferences (
  id uuid primary key default gen_random_uuid(),
  event_code text not null references public.cocktail_events (code) on update cascade on delete cascade,
  -- A guest who answers again uses the same nickname, and the host's screen then shows the newer answer.
  nickname text not null check (char_length(btrim(nickname)) between 1 and 40),
  -- Tastes the guest likes.
  tastes text[] not null default '{}' check (
    tastes <@ array['refreshing', 'sweet', 'sour', 'bitter', 'fruity', 'creamy', 'boozy']
    and cardinality(tastes) <= 7
  ),
  -- How strong the guest likes drinks. Null when the guest did not say.
  strength text check (strength in ('light', 'medium', 'strong')),
  -- Base spirits the guest would rather not drink.
  avoid_spirits text[] not null default '{}' check (
    avoid_spirits <@ array['gin', 'vodka', 'rum', 'tequila', 'whisky', 'brandy']
    and cardinality(avoid_spirits) <= 6
  ),
  -- Ids of up to five cocktails (cocktail_recipes) the guest wants to drink.
  wanted_recipes bigint[] not null default '{}' check (cardinality(wanted_recipes) <= 5),
  -- Ingredients the guest cannot have, such as allergies.
  cannot_have text not null default '' check (char_length(cannot_have) <= 200),
  created_at timestamptz not null default now()
);

create index if not exists cocktail_preferences_event_idx on public.cocktail_preferences (event_code, created_at);

-- Guests answer without signing in. Even after the human check, take an answer only while its party
-- is still planned, and slow down floods: at most 30 answers per party in any 10 minutes. The
-- cocktail-submit Edge Function passes these messages on to the guest.
create or replace function public.cocktail_preferences_guard() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select status from public.cocktail_events where code = new.event_code) is distinct from 'planned' then
    raise exception 'event is not collecting preferences';
  end if;
  if (
    select count(*) from public.cocktail_preferences
    where event_code = new.event_code and created_at > now() - interval '10 minutes'
  ) >= 30 then
    raise exception 'too many answers, try again later';
  end if;
  new.created_at := now();
  return new;
end
$$;

drop trigger if exists cocktail_preferences_guard on public.cocktail_preferences;
create trigger cocktail_preferences_guard
  before insert on public.cocktail_preferences
  for each row execute function public.cocktail_preferences_guard();

-- Only hosts can read the answers, which can include what a guest cannot eat or drink. New answers
-- arrive only through the cocktail-submit Edge Function.
alter table public.cocktail_preferences enable row level security;

drop policy if exists "cocktail hosts read preferences" on public.cocktail_preferences;
create policy "cocktail hosts read preferences" on public.cocktail_preferences
  for select to authenticated using ((select public.cocktail_is_admin()));

revoke all on public.cocktail_preferences from anon, authenticated;
grant select on public.cocktail_preferences to authenticated;
grant all on public.cocktail_preferences to service_role;

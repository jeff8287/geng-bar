-- What invited guests tell the host before a party at 庚 Bar, so the host can plan the menu and the
-- stock. Apply after cocktail_events.sql (see the order in cocktail_menu.sql):
--   supabase db query --linked -f supabase/cocktail_preferences.sql

-- Whether a guest's picks have the shape { "<question>": ["<choice>", ...] } and a modest size.
create or replace function public.cocktail_preference_answers_ok(answers jsonb) returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(answers) <> 'object' or octet_length(answers::text) > 4000 then false
    else not exists (
      select 1
      from jsonb_each(answers) as question
      where jsonb_typeof(question.value) <> 'array'
         or exists (
           select 1 from jsonb_array_elements(question.value) as choice where jsonb_typeof(choice) <> 'string'
         )
    )
  end
$$;

revoke all on function public.cocktail_preference_answers_ok(jsonb) from public, anon, authenticated;
grant execute on function public.cocktail_preference_answers_ok(jsonb) to service_role;

create table if not exists public.cocktail_preferences (
  id uuid primary key default gen_random_uuid(),
  event_code text not null references public.cocktail_events (code) on update cascade on delete cascade,
  -- A guest who answers again uses the same nickname, and the host's screen then shows the newer answer.
  nickname text not null check (char_length(btrim(nickname)) between 1 and 40),
  -- How well the guest knows cocktails. The form asks each kind of guest different questions.
  level text not null check (level in ('beginner', 'regular', 'expert')),
  -- The guest's picks for the questions with fixed choices, any number per question:
  -- { "<question>": ["<choice>", ...] }. The form owns the questions and their choices
  -- (frontend/src/components/preferences/questions.ts), so they can change without changing this table.
  answers jsonb not null default '{}' check (public.cocktail_preference_answers_ok(answers)),
  -- Ids of up to ten cocktails (cocktail_recipes) the guest likes or wants to drink.
  wanted_recipes bigint[] not null default '{}' check (cardinality(wanted_recipes) <= 10),
  -- Ids of up to ten of the bar's ingredients (cocktail_ingredients) the guest likes.
  liked_ingredients bigint[] not null default '{}' check (cardinality(liked_ingredients) <= 10),
  -- What else the guest cannot have, such as allergies, in the guest's words.
  cannot_have text not null default '' check (char_length(cannot_have) <= 200),
  -- Anything else the guest wants the bartender to know.
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists cocktail_preferences_event_idx on public.cocktail_preferences (event_code, created_at);

-- A secret the browser makes up for its answer to a party and keeps to itself. A guest who is not
-- signed in changes their answer by sending a new one with the same key: the guard below then removes
-- the earlier answer. Answers sent before this column existed have none.
alter table public.cocktail_preferences
  add column if not exists edit_key text check (char_length(edit_key) between 16 and 100);

-- Ids of up to ten of the bar's ingredients (cocktail_ingredients) the guest cannot have, picked by
-- name. Cocktails with any of them are left out of the guest's suggestions. What the guest cannot have
-- and could not pick by name goes into cannot_have as text.
alter table public.cocktail_preferences
  add column if not exists cannot_have_ingredients bigint[] not null default '{}'
    check (cardinality(cannot_have_ingredients) <= 10);

-- Guests answer without signing in. Even after the human check, take an answer only while its party
-- is still planned, and slow down floods: at most 30 answers per party in any 10 minutes. The
-- cocktail-submit Edge Function passes these messages on to the guest. An answer that comes with the
-- edit key of an earlier answer for the party replaces that answer.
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
  -- When the new answer is then refused, for example by a check constraint, the earlier one stays.
  delete from public.cocktail_preferences where event_code = new.event_code and edit_key = new.edit_key;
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

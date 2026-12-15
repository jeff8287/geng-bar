-- Who may change the menu of 庚 Bar. Hosts sign in with Supabase Auth, whose accounts this project shares
-- with other apps (bjcp-app and others), so signing in is not enough: the account must also be listed in
-- cocktail_admins. Apply after cocktail_menu.sql, which takes these write permissions away again:
--   supabase db query --linked -f supabase/cocktail_admin.sql
--
-- Make an existing account a host with:
--   insert into public.cocktail_admins (user_id) select id from auth.users where email = '<host email>';

create table if not exists public.cocktail_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- A signed-in account can see only whether it is a host itself. Browsers cannot change the list.
alter table public.cocktail_admins enable row level security;

drop policy if exists "cocktail admins see their own row" on public.cocktail_admins;
create policy "cocktail admins see their own row" on public.cocktail_admins
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.cocktail_admins from anon, authenticated;
grant select on public.cocktail_admins to authenticated;
grant all on public.cocktail_admins to service_role;

-- Whether the signed-in account is a host. The app asks this after sign-in, and the policies below use it.
create or replace function public.cocktail_is_admin() returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.cocktail_admins where user_id = (select auth.uid()))
$$;

revoke all on function public.cocktail_is_admin() from public, anon;
grant execute on function public.cocktail_is_admin() to authenticated, service_role;

-- Hosts can add, change and delete ingredients, recipes and their links, and change the settings row.
drop policy if exists "cocktail hosts change ingredients" on public.cocktail_ingredients;
create policy "cocktail hosts change ingredients" on public.cocktail_ingredients
  for all to authenticated
  using ((select public.cocktail_is_admin())) with check ((select public.cocktail_is_admin()));

drop policy if exists "cocktail hosts change recipes" on public.cocktail_recipes;
create policy "cocktail hosts change recipes" on public.cocktail_recipes
  for all to authenticated
  using ((select public.cocktail_is_admin())) with check ((select public.cocktail_is_admin()));

drop policy if exists "cocktail hosts change recipe ingredients" on public.cocktail_recipe_ingredients;
create policy "cocktail hosts change recipe ingredients" on public.cocktail_recipe_ingredients
  for all to authenticated
  using ((select public.cocktail_is_admin())) with check ((select public.cocktail_is_admin()));

drop policy if exists "cocktail hosts change settings" on public.cocktail_settings;
create policy "cocktail hosts change settings" on public.cocktail_settings
  for update to authenticated
  using ((select public.cocktail_is_admin())) with check ((select public.cocktail_is_admin()));

drop policy if exists "cocktail hosts change ingredient kinds" on public.cocktail_ingredient_kinds;
create policy "cocktail hosts change ingredient kinds" on public.cocktail_ingredient_kinds
  for all to authenticated
  using ((select public.cocktail_is_admin())) with check ((select public.cocktail_is_admin()));

grant insert, update, delete
  on public.cocktail_ingredients, public.cocktail_recipes, public.cocktail_recipe_ingredients
  to authenticated;
grant update on public.cocktail_settings to authenticated;
grant insert, delete on public.cocktail_ingredient_kinds to authenticated;

-- Sets the kinds a bottle counts as, all at once. The function runs with the caller's permissions, so the
-- policies above let only hosts use it. The kinds' statuses follow (cocktail_menu.sql).
create or replace function public.cocktail_set_ingredient_kinds(bottle bigint, kinds bigint[]) returns void
language sql
set search_path = ''
as $$
  delete from public.cocktail_ingredient_kinds where bottle_id = bottle and kind_id <> all (kinds);
  insert into public.cocktail_ingredient_kinds (bottle_id, kind_id)
  select bottle, kind from unnest(kinds) as kind
  on conflict do nothing;
$$;

revoke all on function public.cocktail_set_ingredient_kinds(bigint, bigint[]) from public, anon;
grant execute on function public.cocktail_set_ingredient_kinds(bigint, bigint[]) to authenticated, service_role;

-- Adds a recipe together with its ingredients, so a failure leaves nothing half-saved. The function runs
-- with the caller's permissions, so the policies above let only hosts use it. Returns the new recipe's id.
--   recipe:      { name, category, description, instructions, garnish, glass_type, flavor_profile, is_trial }
--   ingredients: [{ ingredient_id, amount, unit, is_optional }]
create or replace function public.cocktail_add_recipe(recipe jsonb, ingredients jsonb) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  new_recipe_id bigint;
begin
  insert into public.cocktail_recipes
    (name, category, description, instructions, garnish, glass_type, flavor_profile, is_trial)
  values (
    recipe->>'name', recipe->>'category', recipe->>'description', recipe->>'instructions',
    recipe->>'garnish', recipe->>'glass_type', nullif(recipe->'flavor_profile', 'null'::jsonb),
    coalesce((recipe->>'is_trial')::boolean, false)
  )
  returning id into new_recipe_id;

  insert into public.cocktail_recipe_ingredients (recipe_id, ingredient_id, amount, unit, is_optional)
  select
    new_recipe_id, (item->>'ingredient_id')::bigint, item->>'amount', item->>'unit',
    coalesce((item->>'is_optional')::boolean, false)
  from jsonb_array_elements(ingredients) as item;

  return new_recipe_id;
end
$$;

revoke all on function public.cocktail_add_recipe(jsonb, jsonb) from public, anon;
grant execute on function public.cocktail_add_recipe(jsonb, jsonb) to authenticated, service_role;

-- Changes a recipe and replaces its ingredients together, so a failure leaves the recipe as it was. The
-- arguments have the shape cocktail_add_recipe takes, and the function also runs with the caller's
-- permissions.
create or replace function public.cocktail_update_recipe(target_id bigint, recipe jsonb, ingredients jsonb)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.cocktail_recipes set
    name = recipe->>'name',
    category = recipe->>'category',
    description = recipe->>'description',
    instructions = recipe->>'instructions',
    garnish = recipe->>'garnish',
    glass_type = recipe->>'glass_type',
    flavor_profile = nullif(recipe->'flavor_profile', 'null'::jsonb),
    -- A browser still running an older build of the app does not send is_trial. The recipe then keeps
    -- the value it has.
    is_trial = coalesce((recipe->>'is_trial')::boolean, is_trial)
  where id = target_id;
  -- The policies keep an account that is not a host from changing the row, so the update finds nothing.
  if not found then
    raise exception 'cocktail % does not exist or this account may not change it', target_id;
  end if;

  delete from public.cocktail_recipe_ingredients where recipe_id = target_id;
  insert into public.cocktail_recipe_ingredients (recipe_id, ingredient_id, amount, unit, is_optional)
  select
    target_id, (item->>'ingredient_id')::bigint, item->>'amount', item->>'unit',
    coalesce((item->>'is_optional')::boolean, false)
  from jsonb_array_elements(ingredients) as item;
end
$$;

revoke all on function public.cocktail_update_recipe(bigint, jsonb, jsonb) from public, anon;
grant execute on function public.cocktail_update_recipe(bigint, jsonb, jsonb) to authenticated, service_role;

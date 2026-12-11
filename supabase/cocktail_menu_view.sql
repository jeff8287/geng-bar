-- The menu as guests see it: every recipe with whether the bar can make it now and its average rating.
-- Apply after the other files (see the order in cocktail_menu.sql):
--   supabase db query --linked -f supabase/cocktail_menu_view.sql

drop view if exists public.cocktail_menu;

-- security_invoker makes the view read the tables with the caller's own permissions and policies.
create view public.cocktail_menu with (security_invoker = true) as
select
  recipe.*,
  -- A recipe can be made when none of its required ingredients is out of stock. In strict mode
  -- (cocktail_settings.filter_mode) an ingredient that is running low also rules the recipe out.
  not exists (
    select 1
    from public.cocktail_recipe_ingredients link
    join public.cocktail_ingredients ingredient on ingredient.id = link.ingredient_id
    where link.recipe_id = recipe.id
      and not link.is_optional
      and (
        ingredient.status = 'out_of_stock'
        or (ingredient.status = 'low' and (select filter_mode from public.cocktail_settings) = 'strict')
      )
  ) as is_available,
  (
    select round(avg(tasting.rating), 2)::float8
    from public.cocktail_tastings tasting
    where tasting.recipe_id = recipe.id
  ) as avg_rating
from public.cocktail_recipes recipe;

revoke all on public.cocktail_menu from anon, authenticated;
grant select on public.cocktail_menu to anon, authenticated;
grant all on public.cocktail_menu to service_role;

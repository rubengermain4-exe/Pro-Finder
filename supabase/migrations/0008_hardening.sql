-- 0008 — Durcissement (additif, sans suppression de données, relançable sans risque)
-- Issu de l'audit Supabase (advisors sécurité + performance). À exécuter dans le SQL Editor.

-- 1. Fixer le search_path des fonctions de déclencheur signalées "mutable"
alter function public.touch_updated_at()            set search_path = public;
alter function public.protect_profile_columns()     set search_path = public;
alter function public.protect_business_columns()    set search_path = public;
alter function public.enforce_gallery_limit()       set search_path = public;
alter function public.enforce_services_limit()      set search_path = public;

-- 2. Fonctions de déclencheur : jamais appelables depuis l'API publique
revoke all on function public.set_portfolio_featured_exclusive() from public, anon, authenticated;
revoke all on function public.enforce_portfolio_image_limit()    from public, anon, authenticated;
revoke all on function public.default_featured_portfolio_image() from public, anon, authenticated;

-- 3. Index sur les clés étrangères signalées sans index (les autres existent déjà)
create index if not exists idx_businesses_category on public.businesses(category_id);
create index if not exists idx_businesses_location on public.businesses(location_id);
create index if not exists idx_reviews_author      on public.reviews(author_id);
create index if not exists idx_favorites_business  on public.favorites(business_id);
create index if not exists idx_reports_reporter    on public.reports(reporter_id);

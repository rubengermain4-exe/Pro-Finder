-- =====================================================================
-- PRO FINDER - 0009 : site entièrement gratuit (suppression des paiements)
-- Toute fiche « approved » est publique, sans abonnement.
-- ATTENTION : supprime définitivement les paiements et abonnements enregistrés.
-- =====================================================================
begin;

-- 1. Tâche planifiée d'expiration
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'pro-finder-expire-subscriptions';
  end if;
end $$;

-- 2. Visibilité : la validation suffit
drop policy if exists businesses_read on public.businesses;
create policy businesses_read on public.businesses for select to anon, authenticated
  using (status = 'approved' or owner_id = auth.uid() or public.is_admin());

create or replace function public.is_business_public(p_business uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.businesses
                 where id = p_business and status = 'approved');
$$;

create or replace function public.search_businesses(
  p_q        text default null,
  p_category uuid default null,
  p_location uuid default null,
  p_kind     text default null,
  p_sort     text default 'relevance',
  p_limit    int  default 12,
  p_offset   int  default 0
) returns table (
  id uuid, slug text, name text, kind text, tagline text, logo_path text,
  category_id uuid, category_name text, location_id uuid, location_name text,
  avg_rating numeric, review_count bigint, views_count int,
  created_at timestamptz, total_count bigint
)
language sql stable security invoker set search_path = public, extensions as $$
  with recursive loc as (
    select l.id from public.locations l where l.id = p_location
    union all
    select c.id from public.locations c join loc on c.parent_id = loc.id
  ), cat as (
    select c.id from public.categories c where c.id = p_category
    union all
    select c.id from public.categories c join cat on c.parent_id = cat.id
  )
  select b.id, b.slug, b.name, b.kind, b.tagline, b.logo_path,
         b.category_id, c.name, b.location_id,
         case when pl.name is null then l.name else l.name || ', ' || pl.name end,
         r.avg_rating, coalesce(r.review_count, 0), b.views_count, b.created_at,
         count(*) over ()
  from public.businesses b
  left join public.categories c  on c.id = b.category_id
  left join public.locations  l  on l.id = b.location_id
  left join public.locations  pl on pl.id = l.parent_id
  left join public.business_rating_stats r on r.business_id = b.id
  cross join lateral (
    select unaccent(lower(concat_ws(' ', b.name, b.tagline, b.description, c.name, l.name,
             (select string_agg(s.title, ' ') from public.services s where s.business_id = b.id)))) as hay
  ) h
  where b.status = 'approved'
    and (p_kind is null or b.kind = p_kind)
    and (p_category is null or b.category_id in (select id from cat))
    and (p_location is null or b.location_id in (select id from loc))
    and (p_q is null or btrim(p_q) = '' or not exists (
          select 1
          from unnest(string_to_array(btrim(unaccent(lower(p_q))), ' ')) as w
          where w <> ''
            and h.hay not like '%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%'))
  order by
    case when p_sort = 'recent'  then extract(epoch from b.created_at) end desc nulls last,
    case when p_sort = 'rating'  then coalesce(r.avg_rating, 0) end desc nulls last,
    case when p_sort = 'popular' then b.views_count end desc nulls last,
    b.name asc
  limit least(greatest(p_limit, 1), 48)
  offset greatest(p_offset, 0);
$$;

create or replace function public.start_conversation(p_business uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_cid uuid; v_body text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if public.is_suspended() then raise exception 'account_suspended'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then raise exception 'invalid_message'; end if;

  select owner_id into v_owner from public.businesses
   where id = p_business and status = 'approved';
  if v_owner is null then raise exception 'business_unavailable'; end if;
  if v_owner = auth.uid() then raise exception 'self_conversation'; end if;

  insert into public.conversations (business_id, client_id) values (p_business, auth.uid())
  on conflict (business_id, client_id) do update set last_message_at = now()
  returning id into v_cid;

  insert into public.conversation_participants (conversation_id, user_id, last_read_at)
  values (v_cid, auth.uid(), now()), (v_cid, v_owner, null)
  on conflict do nothing;

  insert into public.messages (conversation_id, sender_id, body) values (v_cid, auth.uid(), v_body);
  insert into public.business_events (business_id, event_type) values (p_business, 'message');
  return v_cid;
end $$;

create or replace function public.protect_business_columns() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.status := 'pending';
      new.rejection_reason := null;
      new.views_count := 0;
    else
      new.status := old.status;
      new.rejection_reason := old.rejection_reason;
      new.views_count := old.views_count;
      new.owner_id := old.owner_id;
    end if;
  end if;
  return new;
end $$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'users',            (select coalesce(jsonb_object_agg(role, n), '{}'::jsonb) from (select role, count(*) n from public.profiles group by 1) t),
    'businesses',       (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from public.businesses group by 1) t),
    'public_businesses',(select count(*) from public.businesses where status = 'approved'),
    'open_reports',     (select count(*) from public.reports where status in ('open','reviewing')),
    'unhandled_contacts', (select count(*) from public.contact_messages where not is_handled),
    'active_ads',       (select count(*) from public.advertisements where is_active),
    'conversations',    (select count(*) from public.conversations));
end $$;

-- 3. Suppression des objets liés aux paiements
drop function if exists public.start_test_payment(uuid);
drop function if exists public.create_pending_payment(uuid, text);
drop function if exists public.confirm_payment(uuid, text);
drop function if exists public.apply_paid_payment(uuid);
drop function if exists public.expire_subscriptions();
drop function if exists public.admin_grant_subscription(uuid, int, text);
drop function if exists public.public_settings();

drop table if exists public.subscriptions;
drop table if exists public.payments;
drop function if exists public.sync_subscription_end();
drop table if exists public.app_settings;  -- ne contenait que les réglages d'abonnement

delete from public.notifications where type like 'subscription%';

alter table public.businesses drop column if exists subscription_ends_at;
create index if not exists businesses_status_idx on public.businesses (status);

commit;

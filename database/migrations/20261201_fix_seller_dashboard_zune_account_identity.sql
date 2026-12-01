-- Fix Seller Dashboard access for both legacy Seller Portal identities and ZUNE Account sessions.
-- The previous overview implementation only resolved private.seller_portal_identities.auth_user_id,
-- rejecting verified Sellers who sign in with their canonical ZUNE Account auth user.

create or replace function public.zune_seller_dashboard_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'private'
as $function$
declare
  v_owner uuid;
  v_products integer := 0;
  v_pending integer := 0;
  v_sales numeric := 0;
  v_customers integer := 0;
  v_orders jsonb := '[]'::jsonb;
begin
  if auth.uid() is not null and not public.zune_current_session_valid() then
    raise exception 'SESSION_REVOKED' using errcode = '28000';
  end if;

  if not private.zune_system_module_enabled('seller_dashboard')
     and not public.zune_is_admin() then
    raise exception 'SELLER_DASHBOARD_CLOSED';
  end if;

  if auth.uid() is null then
    raise exception 'Seller session is missing. Please sign in again.';
  end if;

  -- Shared resolver supports both the legacy independent Seller Portal identity
  -- and the canonical ZUNE Account auth.uid() identity.
  v_owner := public.zune_seller_owner_id();

  if v_owner is null
     or not exists (
       select 1
       from public.profiles p
       where p.id = v_owner
         and p.role = 'vendor'
         and coalesce(p.account_status, 'active') = 'active'
         and p.removed_at is null
     )
     or not exists (
       select 1
       from public.seller_applications a
       where a.user_id = v_owner
         and a.status = 'approved'
     )
     or not exists (
       select 1
       from public.stores s
       where s.owner_id = v_owner
         and s.is_active = true
     ) then
    raise exception 'Seller account mapping is invalid. Please sign in to the correct store account.';
  end if;

  select count(*)::integer into v_products
  from public.products p
  where p.vendor_id = v_owner
    and p.removed_at is null
    and p.seller_archived_at is null;

  select count(*)::integer into v_pending
  from public.orders o
  join public.products p on p.id = o.product_id
  where p.vendor_id = v_owner
    and o.status = 'pending';

  select coalesce(sum(o.total_price), 0) into v_sales
  from public.orders o
  join public.products p on p.id = o.product_id
  where p.vendor_id = v_owner
    and o.status = 'completed'
    and o.created_at >= date_trunc('day', now());

  select count(distinct o.buyer_id)::integer into v_customers
  from public.orders o
  join public.products p on p.id = o.product_id
  where p.vendor_id = v_owner
    and o.buyer_id is not null;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb)
    into v_orders
  from (
    select o.id, o.public_order_id, o.order_number, o.buyer_id, o.product_id,
           o.total_price, o.status::text as status, o.created_at, o.recipient_name
    from public.orders o
    join public.products p on p.id = o.product_id
    where p.vendor_id = v_owner
    order by o.created_at desc
    limit 2000
  ) x;

  return jsonb_build_object(
    'owner_id', v_owner,
    'products', v_products,
    'pending_orders', v_pending,
    'today_sales', v_sales,
    'customers', v_customers,
    'orders', v_orders
  );
end;
$function$;

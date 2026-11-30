-- ZUNE Seller Portal: verified sellers create their own single store after Admin approval.
-- This file is a reviewed migration proposal. It is NOT applied to Supabase automatically.

begin;

-- Resolve the Marketplace profile owner for both direct ZUNE Auth users and
-- legacy Seller Portal identities. Unlike the old current-store lookup, this
-- helper does not require a store to exist yet.
create or replace function public.zune_seller_portal_owner_for_setup()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  if auth.uid() is null or not public.zune_current_session_valid() then
    return null;
  end if;

  if not private.zune_system_module_enabled('seller_dashboard')
     and not public.zune_is_admin() then
    return null;
  end if;

  select i.owner_id
    into v_owner
    from private.seller_portal_identities i
   where i.auth_user_id = auth.uid()
   limit 1;

  v_owner := coalesce(v_owner, auth.uid());

  if not exists (
    select 1
      from public.profiles p
     where p.id = v_owner
       and p.role = 'vendor'
       and coalesce(p.account_status, 'active') = 'active'
       and p.removed_at is null
  ) then
    return null;
  end if;

  return v_owner;
end;
$$;

revoke all on function public.zune_seller_portal_owner_for_setup() from public, anon;
grant execute on function public.zune_seller_portal_owner_for_setup() to authenticated;

-- Allow the Seller Portal to find an existing store after creation even when
-- the account uses the direct ZUNE Auth identity rather than a legacy mapping.
create or replace function public.zune_seller_portal_current_store()
returns table(
  store_name text,
  category text,
  logo_url text,
  store_status text,
  region text,
  district text
)
language sql
stable
security definer
set search_path = 'public', 'private'
as $function$
  select s.store_name, s.category, s.logo_url, s.store_status, s.region, s.district
    from public.stores s
    join public.profiles p on p.id = s.owner_id
   where s.owner_id = public.zune_seller_portal_owner_for_setup()
     and (private.zune_system_module_enabled('seller_dashboard') or public.zune_is_admin())
     and public.zune_current_session_valid()
     and s.is_active = true
     and p.role = 'vendor'
     and coalesce(p.account_status, 'active') = 'active'
     and p.removed_at is null
     and exists (
       select 1 from public.seller_applications a
        where a.user_id = s.owner_id and a.status = 'approved'
     )
   limit 1
$function$;

revoke all on function public.zune_seller_portal_current_store() from public, anon;
grant execute on function public.zune_seller_portal_current_store() to authenticated;

-- Read-only context for the create-store screen.
create or replace function public.zune_seller_portal_store_setup_context()
returns table(
  owner_id uuid,
  is_verified boolean,
  application_status text,
  application_store_name text,
  category text,
  phone text,
  region text,
  district text,
  address text,
  store_exists boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  if auth.uid() is null or not public.zune_current_session_valid() then
    raise exception 'AUTH_REQUIRED';
  end if;

  v_owner := public.zune_seller_portal_owner_for_setup();
  if v_owner is null then
    raise exception 'SELLER_APPLICATION_NOT_APPROVED';
  end if;

  return query
  select p.id,
         p.is_verified,
         a.status,
         coalesce(nullif(btrim(a.store_name), ''), nullif(btrim(a.business_name), '')),
         a.category,
         a.phone,
         a.region,
         a.district,
         a.address,
         exists (select 1 from public.stores s where s.owner_id = p.id)
    from public.profiles p
    left join lateral (
      select sa.status, sa.store_name, sa.business_name, sa.category,
             sa.phone, sa.region, sa.district, sa.address
        from public.seller_applications sa
       where sa.user_id = p.id
       order by sa.created_at desc
       limit 1
    ) a on true
   where p.id = v_owner
     and p.role = 'vendor'
     and coalesce(p.account_status, 'active') = 'active'
     and p.removed_at is null;
end;
$$;

revoke all on function public.zune_seller_portal_store_setup_context() from public, anon;
grant execute on function public.zune_seller_portal_store_setup_context() to authenticated;

-- Store creation is atomic and server-authorized. Existing stores are never
-- updated, overwritten, or deleted; the UNIQUE(owner_id) constraint remains
-- the final duplicate-store safeguard.
create or replace function public.zune_seller_portal_create_store(
  p_store_name text,
  p_category text default null,
  p_phone text default null,
  p_region text default null,
  p_district text default null,
  p_address text default null,
  p_description text default null,
  p_email text default null,
  p_website text default null
)
returns table(store_id uuid, store_code text, store_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_application public.seller_applications%rowtype;
  v_store_id uuid;
begin
  if auth.uid() is null or not public.zune_current_session_valid() then
    raise exception 'AUTH_REQUIRED';
  end if;

  if not private.zune_system_module_enabled('seller_dashboard') then
    raise exception 'SELLER_PORTAL_DISABLED';
  end if;

  v_owner := public.zune_seller_portal_owner_for_setup();
  if v_owner is null then
    raise exception 'SELLER_APPLICATION_NOT_APPROVED';
  end if;

  if not exists (
    select 1 from public.profiles p
     where p.id = v_owner
       and p.is_verified = true
       and p.role = 'vendor'
       and coalesce(p.account_status, 'active') = 'active'
       and p.removed_at is null
  ) then
    raise exception 'ACCOUNT_VERIFICATION_REQUIRED';
  end if;

  select * into v_application
    from public.seller_applications a
   where a.user_id = v_owner
   order by a.created_at desc
   limit 1;

  if not found or v_application.status is distinct from 'approved' then
    raise exception 'SELLER_APPLICATION_NOT_APPROVED';
  end if;

  if exists (select 1 from public.stores s where s.owner_id = v_owner) then
    raise exception 'STORE_ALREADY_EXISTS';
  end if;

  if nullif(btrim(p_store_name), '') is null or length(btrim(p_store_name)) > 120 then
    raise exception 'INVALID_STORE_NAME';
  end if;

  insert into public.stores (
    owner_id, store_name, category, phone, region, district, address,
    description, email, website
  )
  values (
    v_owner,
    btrim(p_store_name),
    coalesce(nullif(btrim(p_category), ''), v_application.category),
    coalesce(nullif(btrim(p_phone), ''), v_application.phone),
    coalesce(nullif(btrim(p_region), ''), v_application.region),
    coalesce(nullif(btrim(p_district), ''), v_application.district),
    coalesce(nullif(btrim(p_address), ''), v_application.address),
    nullif(btrim(p_description), ''),
    nullif(btrim(p_email), ''),
    nullif(btrim(p_website), '')
  )
  returning id into v_store_id;

  return query
  select s.id, s.store_code, s.store_name
    from public.stores s
   where s.id = v_store_id;
exception
  when unique_violation then
    raise exception 'STORE_ALREADY_EXISTS';
end;
$$;

revoke all on function public.zune_seller_portal_create_store(text,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.zune_seller_portal_create_store(text,text,text,text,text,text,text,text,text) to authenticated;

-- The owner policy must require both account verification and Admin approval.
drop policy if exists "ZUNE sellers create own store" on public.stores;
create policy "ZUNE sellers create own store"
on public.stores
for insert
to authenticated
with check (
  owner_id = public.zune_seller_portal_owner_for_setup()
  and exists (
    select 1 from public.profiles p
     where p.id = stores.owner_id
       and p.role = 'vendor'
       and p.is_verified = true
       and coalesce(p.account_status, 'active') = 'active'
       and p.removed_at is null
  )
  and (
    select a.status from public.seller_applications a
     where a.user_id = stores.owner_id
     order by a.created_at desc
     limit 1
  ) = 'approved'
  and public.zune_current_session_valid()
);

-- This second permissive policy previously allowed any authenticated user to
-- insert while the module flag was enabled. Keep the service lock, but also
-- require the same owner, verification and approval checks for Sellers.
drop policy if exists "zune_danger_seller_stores_insert_guard" on public.stores;
create policy "zune_danger_seller_stores_insert_guard"
on public.stores
as restrictive
for insert
to authenticated
with check (
  public.zune_current_session_valid()
  and (
    zune_access.is_current_admin()
    or (
      zune_access.system_module_enabled('seller_dashboard')
      and owner_id = public.zune_seller_portal_owner_for_setup()
      and exists (
        select 1 from public.profiles p
         where p.id = stores.owner_id
           and p.role = 'vendor'
           and p.is_verified = true
           and coalesce(p.account_status, 'active') = 'active'
           and p.removed_at is null
      )
      and (
        select a.status from public.seller_applications a
         where a.user_id = stores.owner_id
         order by a.created_at desc
         limit 1
      ) = 'approved'
    )
  )
);

-- Stop automatic store creation on Seller Application approval. Keep the
-- seller-promotion and notification triggers intact.
drop trigger if exists zune_sync_approved_store on public.seller_applications;


-- Keep the existing notification trigger, but make its approval message match
-- the new onboarding sequence (Verified Account first, then self-service store).
create or replace function private.zune_notify_seller_application_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_title_sw text;
  v_title_en text;
  v_body_sw text;
  v_body_en text;
  v_type text := 'seller_application';
begin
  if new.user_id is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if lower(coalesce(new.status, 'pending')) not in ('pending', 'under_review') then
      return new;
    end if;
    v_title_sw := 'Maombi yametumwa';
    v_title_en := 'Application submitted';
    v_body_sw := 'Tumepokea maombi yako ya kufungua duka la ZUNE. Hali: Inasubiri ukaguzi.';
    v_body_en := 'We received your ZUNE seller application. Status: Pending review.';
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status then
    case lower(coalesce(new.status, ''))
      when 'approved' then
        v_title_sw := 'Maombi yamekubaliwa!';
        v_title_en := 'Application approved!';
        v_body_sw := 'Hongera! Maombi yako ya Seller yameidhinishwa. Hakikisha akaunti yako imewekwa Verified, kisha ingia Seller Portal kutengeneza duka lako.';
        v_body_en := 'Congratulations! Your Seller application is approved. Make sure your account is Verified, then sign in to Seller Portal to create your store.';
      when 'rejected' then
        v_title_sw := 'Maombi hayajakubaliwa';
        v_title_en := 'Application not approved';
        v_body_sw := 'Maombi yako ya Seller hayajakubaliwa. Fungua akaunti yako kuona maelezo zaidi.';
        v_body_en := 'Your seller application was not approved. Open your account to review the details.';
      when 'needs_info' then
        v_title_sw := 'Taarifa zaidi zinahitajika';
        v_title_en := 'More information required';
        v_body_sw := 'Tafadhali fungua akaunti yako na ukague maelezo yaliyoombwa na Admin Mkuu.';
        v_body_en := 'Please open your account and review the additional information requested by Admin.';
      when 'more_info_required' then
        v_title_sw := 'Taarifa zaidi zinahitajika';
        v_title_en := 'More information required';
        v_body_sw := 'Tafadhali fungua akaunti yako na ukague maelezo yaliyoombwa na Admin Mkuu.';
        v_body_en := 'Please open your account and review the additional information requested by Admin.';
      else
        return new;
    end case;
  else
    return new;
  end if;

  insert into public.notifications
    (user_id, type, title_sw, title_en, body_sw, body_en, data)
  values
    (
      new.user_id,
      v_type,
      v_title_sw,
      v_title_en,
      v_body_sw,
      v_body_en,
      pg_catalog.jsonb_build_object(
        'application_id', new.id,
        'status', new.status
      )
    );

  return new;
end;
$function$;

commit;

create extension if not exists pgcrypto;
create extension if not exists cube;
create extension if not exists earthdistance;
create extension if not exists pg_stat_statements;

create type public.app_role as enum ('customer', 'merchant', 'admin', 'courier');
create type public.store_status as enum ('draft', 'active', 'inactive');
create type public.order_status as enum ('pending_payment', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'completed', 'cancelled');
create type public.payment_method as enum ('card', 'pix', 'cash');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded');
create type public.coupon_type as enum ('fixed', 'percent');
create type public.coupon_scope as enum ('store', 'platform');
create type public.delivery_mode as enum ('dedicated', 'cloud');
create type public.logistics_pricing_mode as enum ('neighborhood', 'distance_km');

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() ->> 'role') = 'admin', false);
$$;

create or replace function public.current_profile_id()
returns uuid
language sql
stable
as $$
  select id from public.profiles where auth_user_id = auth.uid();
$$;

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique,
  role public.app_role not null default 'customer',
  full_name text not null,
  phone text,
  email text,
  default_address jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id),
  name text not null,
  slug text not null unique,
  description text,
  status public.store_status not null default 'draft',
  phone text,
  logo_url text,
  banner_url text,
  address jsonb not null,
  neighborhood text,
  geolocation point,
  delivery_mode public.delivery_mode not null default 'cloud',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.store_fee_configurations (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null unique references public.stores(id) on delete cascade,
  commission_percent numeric(5,2),
  flat_fee_cents integer,
  logistics_pricing_mode public.logistics_pricing_mode not null default 'neighborhood',
  base_delivery_fee_cents integer not null default 0,
  price_per_km_cents integer,
  minimum_order_cents integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fee_model_check check (
    (commission_percent is not null and flat_fee_cents is null)
    or
    (commission_percent is null and flat_fee_cents is not null)
  )
);

create table public.delivery_neighborhood_fees (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  neighborhood text not null,
  fee_cents integer not null,
  eta_minutes integer,
  unique (store_id, neighborhood)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  description text,
  price_cents integer not null,
  image_url text,
  is_active boolean not null default true,
  category text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  store_id uuid references public.stores(id) on delete cascade,
  scope public.coupon_scope not null,
  type public.coupon_type not null,
  value numeric(10,2) not null,
  minimum_order_cents integer not null default 0,
  usage_limit integer,
  usage_count integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint coupon_scope_check check (
    (scope = 'platform' and store_id is null)
    or
    (scope = 'store' and store_id is not null)
  )
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_profile_id uuid not null references public.profiles(id),
  store_id uuid not null references public.stores(id),
  status public.order_status not null default 'pending_payment',
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'pending',
  coupon_id uuid references public.coupons(id),
  currency text not null default 'BRL',
  subtotal_cents integer not null,
  store_discount_cents integer not null default 0,
  platform_discount_cents integer not null default 0,
  delivery_fee_cents integer not null default 0,
  platform_fee_cents integer not null default 0,
  total_cents integer not null,
  merchant_net_cents integer not null,
  delivery_address jsonb not null,
  customer_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id),
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price_cents integer not null,
  total_price_cents integer not null
);

create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  courier_profile_id uuid references public.profiles(id),
  delivery_mode public.delivery_mode not null,
  status text not null default 'awaiting_assignment',
  pickup_at timestamptz,
  delivered_at timestamptz,
  distance_km numeric(8,2),
  tracking jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null,
  external_id text not null,
  raw_payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (provider, external_id)
);

create or replace function public.calculate_platform_fee_cents(
  subtotal_cents integer,
  commission_percent numeric,
  flat_fee_cents integer
)
returns integer
language sql
immutable
as $$
  select case
    when commission_percent is not null then greatest(round(subtotal_cents * (commission_percent / 100.0)), 0)::integer
    when flat_fee_cents is not null then greatest(flat_fee_cents, 0)
    else 0
  end;
$$;

create or replace function public.calculate_coupon_discount_cents(
  coupon_type public.coupon_type,
  coupon_value numeric,
  subtotal_cents integer
)
returns integer
language sql
immutable
as $$
  select case
    when coupon_type = 'fixed' then least(greatest(round(coupon_value * 100), 0)::integer, subtotal_cents)
    when coupon_type = 'percent' then least(greatest(round(subtotal_cents * (coupon_value / 100.0)), 0)::integer, subtotal_cents)
    else 0
  end;
$$;

create or replace function public.calculate_delivery_fee_cents(
  pricing_mode public.logistics_pricing_mode,
  base_delivery_fee_cents integer,
  price_per_km_cents integer,
  distance_km numeric,
  neighborhood_fee_cents integer
)
returns integer
language sql
immutable
as $$
  select case
    when pricing_mode = 'neighborhood' then coalesce(neighborhood_fee_cents, base_delivery_fee_cents, 0)
    when pricing_mode = 'distance_km' then coalesce(base_delivery_fee_cents, 0) + coalesce(round(coalesce(distance_km, 0) * coalesce(price_per_km_cents, 0)), 0)::integer
    else 0
  end;
$$;

create or replace function public.execute_sql(sql_query text)
returns jsonb
language plpgsql
security definer
as $$
declare
  result jsonb;
begin
  execute format('select jsonb_agg(row_to_json(t)) from (%s) t', sql_query) into result;
  return coalesce(result, '[]'::jsonb);
end;
$$;

revoke all on function public.execute_sql(text) from public;

create or replace function public.execute_sql_mutation(sql_query text)
returns void
language plpgsql
security definer
as $$
begin
  execute sql_query;
end;
$$;

revoke all on function public.execute_sql_mutation(text) from public;

create index idx_profiles_auth_user_id on public.profiles(auth_user_id);
create index idx_stores_owner_profile_id on public.stores(owner_profile_id);
create index idx_products_store_id_active on public.products(store_id, is_active);
create index idx_orders_store_status_created on public.orders(store_id, status, created_at desc);
create index idx_orders_customer_created on public.orders(customer_profile_id, created_at desc);
create index idx_deliveries_courier_status on public.deliveries(courier_profile_id, status);
create index idx_coupons_store_code on public.coupons(store_id, code);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger set_stores_updated_at before update on public.stores for each row execute function public.set_updated_at();
create trigger set_products_updated_at before update on public.products for each row execute function public.set_updated_at();
create trigger set_orders_updated_at before update on public.orders for each row execute function public.set_updated_at();
create trigger set_deliveries_updated_at before update on public.deliveries for each row execute function public.set_updated_at();
create trigger set_store_fee_configurations_updated_at before update on public.store_fee_configurations for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.store_fee_configurations enable row level security;
alter table public.delivery_neighborhood_fees enable row level security;
alter table public.products enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.deliveries enable row level security;
alter table public.payment_events enable row level security;

create policy "profiles self or admin"
on public.profiles
for select
using (auth.uid() = auth_user_id or public.is_admin());

create policy "profiles self update"
on public.profiles
for update
using (auth.uid() = auth_user_id or public.is_admin())
with check (auth.uid() = auth_user_id or public.is_admin());

create policy "stores public read active"
on public.stores
for select
using (
  status = 'active'
  or owner_profile_id = public.current_profile_id()
  or public.is_admin()
);

create policy "stores merchant manage own"
on public.stores
for all
using (owner_profile_id = public.current_profile_id() or public.is_admin())
with check (owner_profile_id = public.current_profile_id() or public.is_admin());

create policy "fee configs merchant manage own"
on public.store_fee_configurations
for all
using (
  exists (
    select 1 from public.stores s
    where s.id = store_id
      and (s.owner_profile_id = public.current_profile_id() or public.is_admin())
  )
)
with check (
  exists (
    select 1 from public.stores s
    where s.id = store_id
      and (s.owner_profile_id = public.current_profile_id() or public.is_admin())
  )
);

create policy "neighborhood fees merchant manage own"
on public.delivery_neighborhood_fees
for all
using (
  exists (
    select 1 from public.stores s
    where s.id = store_id
      and (s.owner_profile_id = public.current_profile_id() or public.is_admin())
  )
)
with check (
  exists (
    select 1 from public.stores s
    where s.id = store_id
      and (s.owner_profile_id = public.current_profile_id() or public.is_admin())
  )
);

create policy "products public read active"
on public.products
for select
using (
  is_active = true
  or exists (
    select 1 from public.stores s
    where s.id = store_id
      and (s.owner_profile_id = public.current_profile_id() or public.is_admin())
  )
);

create policy "products merchant manage own"
on public.products
for all
using (
  exists (
    select 1 from public.stores s
    where s.id = store_id
      and (s.owner_profile_id = public.current_profile_id() or public.is_admin())
  )
)
with check (
  exists (
    select 1 from public.stores s
    where s.id = store_id
      and (s.owner_profile_id = public.current_profile_id() or public.is_admin())
  )
);

create policy "coupons public read active"
on public.coupons
for select
using (
  active = true
  or public.is_admin()
  or (
    scope = 'store'
    and exists (
      select 1 from public.stores s
      where s.id = store_id and s.owner_profile_id = public.current_profile_id()
    )
  )
);

create policy "coupons merchant manage own"
on public.coupons
for all
using (
  public.is_admin()
  or (
    scope = 'store'
    and exists (
      select 1 from public.stores s
      where s.id = store_id and s.owner_profile_id = public.current_profile_id()
    )
  )
)
with check (
  public.is_admin()
  or (
    scope = 'store'
    and exists (
      select 1 from public.stores s
      where s.id = store_id and s.owner_profile_id = public.current_profile_id()
    )
  )
);

create policy "orders customer own read"
on public.orders
for select
using (
  customer_profile_id = public.current_profile_id()
  or public.is_admin()
  or exists (
    select 1 from public.stores s
    where s.id = store_id and s.owner_profile_id = public.current_profile_id()
  )
);

create policy "orders customer create"
on public.orders
for insert
with check (customer_profile_id = public.current_profile_id() or public.is_admin());

create policy "orders merchant admin update"
on public.orders
for update
using (
  public.is_admin()
  or exists (
    select 1 from public.stores s
    where s.id = store_id and s.owner_profile_id = public.current_profile_id()
  )
)
with check (
  public.is_admin()
  or exists (
    select 1 from public.stores s
    where s.id = store_id and s.owner_profile_id = public.current_profile_id()
  )
);

create policy "order items by visible orders"
on public.order_items
for select
using (
  exists (
    select 1 from public.orders o
    where o.id = order_id
      and (
        o.customer_profile_id = public.current_profile_id()
        or public.is_admin()
        or exists (
          select 1 from public.stores s
          where s.id = o.store_id and s.owner_profile_id = public.current_profile_id()
        )
      )
  )
);

create policy "order items customer insert visible order"
on public.order_items
for insert
with check (
  exists (
    select 1 from public.orders o
    where o.id = order_id
      and (o.customer_profile_id = public.current_profile_id() or public.is_admin())
  )
);

create policy "deliveries courier merchant admin read"
on public.deliveries
for select
using (
  public.is_admin()
  or courier_profile_id = public.current_profile_id()
  or exists (
    select 1 from public.orders o
    join public.stores s on s.id = o.store_id
    where o.id = order_id and s.owner_profile_id = public.current_profile_id()
  )
);

create policy "deliveries merchant admin manage"
on public.deliveries
for all
using (
  public.is_admin()
  or exists (
    select 1 from public.orders o
    join public.stores s on s.id = o.store_id
    where o.id = order_id and s.owner_profile_id = public.current_profile_id()
  )
)
with check (
  public.is_admin()
  or exists (
    select 1 from public.orders o
    join public.stores s on s.id = o.store_id
    where o.id = order_id and s.owner_profile_id = public.current_profile_id()
  )
);

create policy "payment events admin only"
on public.payment_events
for all
using (public.is_admin())
with check (public.is_admin());

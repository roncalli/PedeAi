create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('store', 'product')),
  entity_id uuid not null,
  bucket_name text not null default 'merchant-assets',
  storage_path text not null,
  public_url text not null,
  sort_order integer not null default 0,
  created_by_profile_id uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index idx_media_assets_entity on public.media_assets(entity_type, entity_id, sort_order, created_at desc);

create table public.courier_locations (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  delivery_id uuid references public.deliveries(id) on delete set null,
  latitude numeric(10,7) not null,
  longitude numeric(10,7) not null,
  accuracy_meters numeric(10,2),
  heading numeric(10,2),
  speed_mps numeric(10,2),
  updated_at timestamptz not null default now()
);

create index idx_courier_locations_delivery_id on public.courier_locations(delivery_id);
create index idx_courier_locations_updated_at on public.courier_locations(updated_at desc);

alter table public.media_assets enable row level security;
alter table public.courier_locations enable row level security;

create policy "media assets visible to admin merchant"
on public.media_assets
for select
using (
  public.is_admin()
  or (
    entity_type = 'store'
    and exists (
      select 1 from public.stores s
      where s.id = entity_id and s.owner_profile_id = public.current_profile_id()
    )
  )
  or (
    entity_type = 'product'
    and exists (
      select 1 from public.products p
      join public.stores s on s.id = p.store_id
      where p.id = entity_id and s.owner_profile_id = public.current_profile_id()
    )
  )
);

create policy "media assets admin merchant manage"
on public.media_assets
for all
using (
  public.is_admin()
  or (
    entity_type = 'store'
    and exists (
      select 1 from public.stores s
      where s.id = entity_id and s.owner_profile_id = public.current_profile_id()
    )
  )
  or (
    entity_type = 'product'
    and exists (
      select 1 from public.products p
      join public.stores s on s.id = p.store_id
      where p.id = entity_id and s.owner_profile_id = public.current_profile_id()
    )
  )
)
with check (
  public.is_admin()
  or (
    entity_type = 'store'
    and exists (
      select 1 from public.stores s
      where s.id = entity_id and s.owner_profile_id = public.current_profile_id()
    )
  )
  or (
    entity_type = 'product'
    and exists (
      select 1 from public.products p
      join public.stores s on s.id = p.store_id
      where p.id = entity_id and s.owner_profile_id = public.current_profile_id()
    )
  )
);

create policy "courier locations own read write"
on public.courier_locations
for all
using (profile_id = public.current_profile_id() or public.is_admin())
with check (profile_id = public.current_profile_id() or public.is_admin());

create policy "courier locations merchant read"
on public.courier_locations
for select
using (
  public.is_admin()
  or exists (
    select 1
    from public.deliveries d
    join public.orders o on o.id = d.order_id
    join public.stores s on s.id = o.store_id
    where d.id = delivery_id
      and s.owner_profile_id = public.current_profile_id()
  )
);

-- =====================================================================
--  LENS photography site — database setup
--  Paste this whole file into Supabase → SQL Editor → New query → Run.
--  It is safe to run more than once.
-- =====================================================================

-- 1. Who is allowed to manage the site ---------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- (no policies: nobody can read or change this table through the website)

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- 2. Photo details (the image files themselves live in Cloudinary) -----
create table if not exists public.photos (
  id          uuid primary key default gen_random_uuid(),
  public_id   text not null unique,        -- Cloudinary file id
  width       integer,
  height      integer,
  title       text,
  description text,
  category    text,
  exif        jsonb,                        -- camera, lens, settings
  featured    boolean not null default false,  -- shown in the header slideshow
  published   boolean not null default true,   -- visible on the website
  position    double precision not null default 0,  -- gallery order
  created_at  timestamptz not null default now()
);
create index if not exists photos_order_idx on public.photos (position, created_at desc);

alter table public.photos enable row level security;

drop policy if exists "Public can view published photos" on public.photos;
create policy "Public can view published photos"
  on public.photos for select
  using (published or public.is_admin());

drop policy if exists "Admins can add photos" on public.photos;
create policy "Admins can add photos"
  on public.photos for insert to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can edit photos" on public.photos;
create policy "Admins can edit photos"
  on public.photos for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins can delete photos" on public.photos;
create policy "Admins can delete photos"
  on public.photos for delete to authenticated
  using (public.is_admin());

grant select on public.photos to anon, authenticated;
grant insert, update, delete on public.photos to authenticated;

-- 3. Make the photographer an admin ------------------------------------
--  First create his login: Authentication → Users → Add user → Create new user
--  (tick "Auto Confirm User"). Then change the email below and run ONLY this line:
--
--  insert into public.admins (user_id)
--  select id from auth.users where email = 'photographer@example.com'
--  on conflict do nothing;

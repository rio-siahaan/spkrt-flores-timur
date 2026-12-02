-- =====================================================================
-- SPKRT 2027 Kabupaten Flores Timur — skema Supabase
-- ---------------------------------------------------------------------
-- Cara menjalankan:
--   1. Buka Supabase Dashboard → SQL Editor → New query.
--   2. Tempel seluruh isi file ini, lalu Run.
--   3. Buat akun admin di Authentication → Users (email + kata sandi).
--   4. Salin UUID akun tersebut, lalu jalankan:
--        insert into public.admin_users (user_id)
--        values ('<uuid-akun-admin>')
--   5. Matikan pendaftaran publik:
--        Authentication → Providers → Email → matikan "Enable sign ups".
--      PENTING: jangan matikan "Enable sign in with email" (Email logins).
--      Bila dimatikan, halaman Masuk Admin gagal dengan kode
--      email_provider_disabled ("Email logins are disabled").
--
-- PERINGATAN: bucket "data" bersifat publik karena berisi master komoditas
-- dan daftar anggota (nama + nomor HP) yang harus dapat diunduh aplikasi.
-- Jangan pernah mengunggah NIK, alamat rumah, atau data pribadi lain.
-- =====================================================================

create extension if not exists pgcrypto;

-- ===== Admin =====
-- Tabel ini hanya penanda hak akses: satu baris per akun admin.
-- Email & kata sandi TIDAK disimpan di sini; ditangani Supabase Auth.
-- Setelah membuat akun di Authentication → Users, daftarkan UUID-nya:
--   insert into public.admin_users (user_id) values ('<uuid-akun-admin>');
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid())
$$;

-- ===== Penunjuk versi =====
create table if not exists public.app_meta (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

create or replace function public.bump_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.app_meta (key, value)
  values (tg_argv[0], to_char(clock_timestamp() at time zone 'utc', 'YYYYMMDDHH24MISSMS'))
  on conflict (key) do update
    set value = excluded.value,
        updated_at = now();
  return null;
end
$$;

-- ===== Konversi lokal =====
create table if not exists public.konversi (
  id uuid primary key default gen_random_uuid(),
  kode_komoditas  text not null check (kode_komoditas ~ '^[0-9]{7}$'),
  kode_kualitas   text check (kode_kualitas is null or kode_kualitas ~ '^[0-9]{10}$'),
  nama_komoditas  text not null,
  nama_kualitas   text,
  satuan_asal     text not null check (char_length(satuan_asal) between 1 and 30),
  satuan_tujuan   text not null check (char_length(satuan_tujuan) between 1 and 30),
  nilai           numeric not null check (nilai > 0), -- 1 satuan_asal = nilai satuan_tujuan
  kecamatan       text,                               -- null = semua wilayah
  desa            text,                               -- null = semua desa di kecamatan tersebut
  catatan         text check (catatan is null or char_length(catatan) <= 300),
  pengusul        text not null check (char_length(pengusul) between 2 and 80),
  status          text not null default 'menunggu'
                  check (status in ('menunggu', 'disetujui', 'ditolak')),
  alasan_tolak    text,
  dibuat_pada     timestamptz not null default now(),
  diperbarui_pada timestamptz not null default now()
);

create index if not exists konversi_komoditas_disetujui_idx
  on public.konversi (kode_komoditas)
  where status = 'disetujui';

create index if not exists konversi_status_idx on public.konversi (status);

create or replace function public.touch_diperbarui()
returns trigger
language plpgsql
as $$
begin
  new.diperbarui_pada = now();
  return new;
end
$$;

drop trigger if exists konversi_touch on public.konversi;
create trigger konversi_touch
  before update on public.konversi
  for each row execute function public.touch_diperbarui();

-- Naikkan versi hanya bila data 'disetujui' berubah.
drop trigger if exists konversi_ins on public.konversi;
create trigger konversi_ins
  after insert on public.konversi
  for each row when (new.status = 'disetujui')
  execute function public.bump_version('konversi_versi');

drop trigger if exists konversi_upd on public.konversi;
create trigger konversi_upd
  after update on public.konversi
  for each row when (old.status = 'disetujui' or new.status = 'disetujui')
  execute function public.bump_version('konversi_versi');

drop trigger if exists konversi_del on public.konversi;
create trigger konversi_del
  after delete on public.konversi
  for each row when (old.status = 'disetujui')
  execute function public.bump_version('konversi_versi');

-- ===== Satuan standar =====
create table if not exists public.satuan_standar (
  kategori text not null, -- massa, volume, panjang, luas, jumlah
  satuan   text not null,
  faktor   numeric not null check (faktor > 0), -- nilai 1 satuan dalam satuan dasar kategori
  urutan   int not null default 0,
  primary key (kategori, satuan)
);

drop trigger if exists satuan_bump on public.satuan_standar;
create trigger satuan_bump
  after insert or update or delete on public.satuan_standar
  for each statement execute function public.bump_version('satuan_versi');

insert into public.satuan_standar (kategori, satuan, faktor, urutan) values
  ('massa', 'ton', 1000, 1),
  ('massa', 'kuintal', 100, 2),
  ('massa', 'kg', 1, 3),
  ('massa', 'ons', 0.1, 4),
  ('massa', 'gram', 0.001, 5),
  ('volume', 'liter', 1, 1),
  ('volume', 'ml', 0.001, 2),
  ('panjang', 'km', 1000, 1),
  ('panjang', 'm', 1, 2),
  ('panjang', 'cm', 0.01, 3),
  ('luas', 'hektar', 10000, 1),
  ('luas', 'are', 100, 2),
  ('luas', 'm2', 1, 3),
  ('jumlah', 'buah', 1, 1),
  ('jumlah', 'lusin', 12, 2),
  ('jumlah', 'kodi', 20, 3),
  ('jumlah', 'gross', 144, 4),
  ('jumlah', 'rim', 500, 5)
on conflict (kategori, satuan) do update
  set faktor = excluded.faktor,
      urutan = excluded.urutan;

-- ===== RLS =====
alter table public.admin_users    enable row level security;
alter table public.app_meta       enable row level security;
alter table public.konversi       enable row level security;
alter table public.satuan_standar enable row level security;

-- Admin hanya boleh membaca barisnya sendiri (dipakai halaman /admin).
drop policy if exists admin_users_self on public.admin_users;
create policy admin_users_self on public.admin_users
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists meta_read on public.app_meta;
create policy meta_read on public.app_meta
  for select to anon, authenticated
  using (true);

drop policy if exists meta_admin on public.app_meta;
create policy meta_admin on public.app_meta
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists satuan_read on public.satuan_standar;
create policy satuan_read on public.satuan_standar
  for select to anon, authenticated
  using (true);

drop policy if exists satuan_admin on public.satuan_standar;
create policy satuan_admin on public.satuan_standar
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists konversi_read on public.konversi;
create policy konversi_read on public.konversi
  for select to anon, authenticated
  using (status = 'disetujui');

drop policy if exists konversi_usul on public.konversi;
create policy konversi_usul on public.konversi
  for insert to anon, authenticated
  with check (status = 'menunggu' and alasan_tolak is null);

drop policy if exists konversi_admin on public.konversi;
create policy konversi_admin on public.konversi
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Izin tabel dasar (RLS tetap menjadi penentu akhir).
grant usage on schema public to anon, authenticated;
grant select on public.app_meta, public.satuan_standar, public.konversi to anon, authenticated;
grant insert on public.konversi to anon, authenticated;
grant select on public.admin_users to authenticated;
grant all on public.app_meta, public.konversi, public.satuan_standar to authenticated;

-- Status usulan sendiri berdasarkan id acak yang disimpan di HP.
create or replace function public.status_usulan(ids uuid[])
returns table (id uuid, status text, alasan_tolak text)
language sql
stable
security definer
set search_path = public
as $$
  select k.id, k.status, k.alasan_tolak
  from public.konversi k
  where k.id = any(ids)
$$;

revoke all on function public.status_usulan(uuid[]) from public;
grant execute on function public.status_usulan(uuid[]) to anon, authenticated;

-- ===== Storage: bucket publik "data", tulis hanya admin =====
insert into storage.buckets (id, name, public, file_size_limit)
values ('data', 'data', true, 52428800)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit;

drop policy if exists data_admin_select on storage.objects;
create policy data_admin_select on storage.objects
  for select to authenticated
  using (bucket_id = 'data' and public.is_admin());

drop policy if exists data_admin_insert on storage.objects;
create policy data_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'data' and public.is_admin());

drop policy if exists data_admin_update on storage.objects;
create policy data_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'data' and public.is_admin())
  with check (bucket_id = 'data' and public.is_admin());

drop policy if exists data_admin_delete on storage.objects;
create policy data_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'data' and public.is_admin());

-- =====================================================================
-- Selesai. Isi app_meta versi awal (opsional, akan otomatis terisi saat
-- admin mempublikasikan data pertama kali):
--
--   insert into public.app_meta (key, value) values
--     ('master_versi', '20270101000000'),
--     ('anggota_versi', '20270101000000'),
--     ('konversi_versi', '20270101000000'),
--     ('satuan_versi', '20270101000000')
--   on conflict (key) do nothing;
-- =====================================================================

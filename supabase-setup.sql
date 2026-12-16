-- ===== הקמת המאגר של "אצות המפרץ" =====
-- מדביקים את כל הקובץ ב-Supabase > SQL Editor ולוחצים Run. מריצים פעם אחת.

-- 1. טבלת התצפיות
create table if not exists public.observations (
  id            bigint generated always as identity primary key,
  code          text unique not null,
  created_at    timestamptz not null default now(),
  ts            bigint,
  obs_date      date,
  obs_time      text,
  site          text,
  lat           double precision,
  lon           double precision,
  loc_src       text,
  loc_accuracy_m real,
  depth_m       real,
  habitat       text,
  color         text,
  shape         text,
  substrate     text,
  attached      text,
  abundance     text,
  notes         text check (char_length(notes) <= 1000),
  observer      text check (char_length(observer) <= 60),
  grp           text,
  scale         text,
  scale_mm      real,
  length_cm     real,
  width_cm      real,
  sample        boolean not null default false,
  preservation  text,
  photo_path    text,
  thumb         text check (char_length(thumb) <= 120000),
  status        text not null default 'ממתין לאימות',
  species       text,          -- ממלאים במעבדה
  lab_notes     text           -- ממלאים במעבדה
);

-- 2. הרשאות: כל אחד יכול להוסיף תצפית ולקרוא תצפיות.
--    רק את/ה, דרך לוח הבקרה של Supabase, יכול/ה לערוך או למחוק.
alter table public.observations enable row level security;

drop policy if exists "anyone can add" on public.observations;
create policy "anyone can add" on public.observations
  for insert to anon, authenticated
  with check (status = 'ממתין לאימות' and species is null and lab_notes is null);

drop policy if exists "anyone can read" on public.observations;
create policy "anyone can read" on public.observations
  for select to anon, authenticated
  using (true);

grant select, insert on public.observations to anon, authenticated;

-- 3. מקום לתמונות באיכות מלאה (עד 10MB לתמונה, JPEG בלבד)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 10485760, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "anyone can upload photos" on storage.objects;
create policy "anyone can upload photos" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'photos');

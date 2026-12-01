-- =====================================================================
-- GHZ Bau – databáze pro firemní aplikaci a web
-- Spusť celé v Supabase: SQL Editor → New query → vložit → Run.
-- Skript jde spustit i opakovaně (nic nesmaže, jen doplní chybějící).
-- =====================================================================

-- ---------- Profily (role: admin = vedení, worker = dělník) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  role text not null default 'worker' check (role in ('admin', 'worker')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Nový účet v Authentication → automaticky profil dělníka
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Účty, které už existují, dostanou profil také
insert into public.profiles (id, full_name, email)
select id, split_part(email, '@', 1), email from auth.users on conflict (id) do nothing;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active);
$$;

create or replace function public.berlin_today() returns date
language sql stable as $$ select (now() at time zone 'Europe/Berlin')::date $$;

-- ---------- Stavby ----------
create table if not exists public.sites (
  id uuid primary key default gen_random_uuid(),
  name_de text not null,
  name_cz text not null,
  address text not null default '',
  trades text[] not null default '{}',
  leader text,
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id) on delete cascade,
  name text not null,
  path text not null,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

-- ---------- Docházka ----------
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  site_id uuid references public.sites(id) on delete set null,
  work_date date not null,
  start_time time not null,
  end_time time not null,
  break_min int not null default 30 check (break_min between 0 and 240),
  hours numeric(5,2) generated always as (greatest(0, (extract(epoch from (end_time - start_time)) / 60 - break_min) / 60.0)) stored,
  corrected boolean not null default false,
  original jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, work_date)
);

-- Pravidlo „1 oprava, jen v ten samý den“ (vedení může měnit cokoli)
create or replace function public.attendance_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    new.updated_at := now();
    return new;
  end if;
  if old.user_id <> auth.uid() or new.user_id <> old.user_id or new.work_date <> old.work_date then
    raise exception 'not allowed';
  end if;
  if old.work_date <> public.berlin_today() then
    raise exception 'Minulé dny může změnit jen vedení';
  end if;
  if old.corrected then
    raise exception 'Oprava už byla využita';
  end if;
  new.corrected := true;
  new.original := jsonb_build_object('start_time', old.start_time, 'end_time', old.end_time, 'break_min', old.break_min, 'site_id', old.site_id);
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists attendance_guard on public.attendance;
create trigger attendance_guard before update on public.attendance for each row execute function public.attendance_guard();

-- ---------- Stavební deník ----------
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  entry_date date not null default public.berlin_today(),
  note text,
  problems text,
  photos text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- ---------- Interní zprávy ----------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  important boolean not null default false,
  author uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- Web: projekty a aktuality ----------
create table if not exists public.web_projects (
  id uuid primary key default gen_random_uuid(),
  title_de text not null, title_cz text not null,
  place text, trades text[] not null default '{}',
  text_de text, text_cz text,
  client text, period_de text, period_cz text,
  photos text[] not null default '{}',
  published boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.web_posts (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'project' check (category in ('project', 'jobs', 'company')),
  date_de text, date_cz text,
  title_de text not null, title_cz text not null,
  text_de text, text_cz text,
  photo text,
  published boolean not null default true,
  created_at timestamptz not null default now()
);


-- Přístup pro aplikaci (nové projekty Supabase nemusí tabulky zpřístupnit automaticky)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.web_projects, public.web_posts to anon;
grant execute on all functions in schema public to anon, authenticated;

-- =====================================================================
-- Oprávnění (Row Level Security)
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.sites enable row level security;
alter table public.plans enable row level security;
alter table public.attendance enable row level security;
alter table public.diary_entries enable row level security;
alter table public.messages enable row level security;
alter table public.web_projects enable row level security;
alter table public.web_posts enable row level security;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('profiles','sites','plans','attendance','diary_entries','messages','web_projects','web_posts') loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Profily: přihlášení vidí jména, upravuje jen vedení
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_admin on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Stavby a plány: všichni přihlášení čtou, vedení spravuje
create policy sites_read on public.sites for select to authenticated using (true);
create policy sites_admin on public.sites for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy plans_read on public.plans for select to authenticated using (true);
create policy plans_admin on public.plans for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Docházka: dělník vidí a zapisuje svoje (zpětně max. 7 dní), vedení vše
create policy att_read on public.attendance for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy att_insert on public.attendance for insert to authenticated with check (
  public.is_admin() or (user_id = auth.uid() and work_date <= public.berlin_today() and work_date >= public.berlin_today() - 7));
create policy att_update on public.attendance for update to authenticated using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy att_delete on public.attendance for delete to authenticated using (public.is_admin());

-- Deník: všichni přihlášení čtou a přidávají, mazat může autor a vedení
create policy diary_read on public.diary_entries for select to authenticated using (true);
create policy diary_insert on public.diary_entries for insert to authenticated with check (user_id = auth.uid());
create policy diary_delete on public.diary_entries for delete to authenticated using (user_id = auth.uid() or public.is_admin());
create policy diary_admin_upd on public.diary_entries for update to authenticated using (public.is_admin());

-- Zprávy: čtou všichni přihlášení, píše vedení
create policy msg_read on public.messages for select to authenticated using (true);
create policy msg_admin on public.messages for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Web: veřejnost (i nepřihlášený web) čte jen zveřejněné, vedení spravuje
create policy wp_public on public.web_projects for select to anon, authenticated using (published or public.is_admin());
create policy wp_admin on public.web_projects for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy wpo_public on public.web_posts for select to anon, authenticated using (published or public.is_admin());
create policy wpo_admin on public.web_posts for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- Úložiště souborů (Storage)
-- plans = PDF plány (soukromé), diary = fotky z deníku (soukromé), web = fotky pro web (veřejné)
-- =====================================================================
insert into storage.buckets (id, name, public) values ('plans', 'plans', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('diary', 'diary', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('web', 'web', true) on conflict (id) do nothing;

drop policy if exists ghz_plans_read on storage.objects;
drop policy if exists ghz_plans_admin on storage.objects;
drop policy if exists ghz_diary_read on storage.objects;
drop policy if exists ghz_diary_insert on storage.objects;
drop policy if exists ghz_diary_admin on storage.objects;
drop policy if exists ghz_web_read on storage.objects;
drop policy if exists ghz_web_admin on storage.objects;

create policy ghz_plans_read on storage.objects for select to authenticated using (bucket_id = 'plans');
create policy ghz_plans_admin on storage.objects for all to authenticated using (bucket_id = 'plans' and public.is_admin()) with check (bucket_id = 'plans' and public.is_admin());
create policy ghz_diary_read on storage.objects for select to authenticated using (bucket_id = 'diary');
create policy ghz_diary_insert on storage.objects for insert to authenticated with check (bucket_id = 'diary');
create policy ghz_diary_admin on storage.objects for delete to authenticated using (bucket_id = 'diary' and public.is_admin());
create policy ghz_web_read on storage.objects for select to anon, authenticated using (bucket_id = 'web');
create policy ghz_web_admin on storage.objects for all to authenticated using (bucket_id = 'web' and public.is_admin()) with check (bucket_id = 'web' and public.is_admin());

-- =====================================================================
-- Výchozí obsah (jen pokud jsou tabulky prázdné)
-- =====================================================================
insert into public.sites (name_de, name_cz, address, trades)
select * from (values
  ('Wohnen & Kita Bornstraße', 'Byty a školka Bornstraße', 'Bornstraße, Dortmund', array['vent','heat','san']),
  ('DÜXX Bürohochhaus', 'DÜXX kancelářská budova', 'Siegburger Str. 239, Köln', array['heat']),
  ('Radsportzentrum NRW', 'Cyklistické centrum NRW', 'Sportpark Müngersdorf, Köln', array['vent','heat','san'])
) v where not exists (select 1 from public.sites);

insert into public.web_projects (title_de, title_cz, place, trades, client, period_de, period_cz, text_de, text_cz, sort)
select * from (values
  ('Wohnen & Kita an der Bornstraße', 'Byty a školka na Bornstraße', 'Dortmund-Nordstadt', array['vent','heat','san'], 'Türk Immobilien, Ratingen', 'seit September 2026 · Fertigstellung geplant Juli 2027', 'od září 2026 · dokončení plánováno červenec 2027',
   'In der Dortmunder Nordstadt entstehen an der Bornstraße 42 öffentlich geförderte Wohnungen und eine Kindertagesstätte. Seit September 2026 führt GHZ Bau hier die komplette Haustechnik aus: Heizung, Lüftung und Sanitär.',
   'V dortmundské čtvrti Nordstadt vzniká na Bornstraße 42 dotovaných bytů a mateřská školka. GHZ Bau zde od září 2026 provádí kompletní technické zařízení budovy: topení, vzduchotechniku i sanitu.', 1),
  ('Die Welle Köln – Neubauquartier', 'Die Welle Köln – nová čtvrť', 'Köln-Marienburg', array['san'], null, null, null,
   'Auf dem ehemaligen Gelände der Deutschen Welle am Raderberggürtel entsteht mit „Die Welle“ eines der größten Wohnbauprojekte Kölns: 752 Wohnungen, eine Kita sowie Gewerbeflächen. GHZ Bau hat in diesem Quartier die Sanitärinstallation ausgeführt.',
   'Na bývalém areálu Deutsche Welle u Raderberggürtelu vzniká „Die Welle“ – jeden z největších bytových projektů v Kolíně nad Rýnem: 752 bytů, školka a komerční prostory. GHZ Bau v této čtvrti provedla instalaci sanity.', 2),
  ('Sechsfach-Sporthalle Willy-Brandt-Gesamtschule', 'Šestinásobná sportovní hala Willy-Brandt-Gesamtschule', 'Köln-Höhenhaus', array['vent','heat','san'], 'Gebäudewirtschaft der Stadt Köln', null, null,
   'Im Rahmen des Neubaus der Willy-Brandt-Gesamtschule in Köln-Höhenhaus ist eine neue Sechsfach-Sporthalle entstanden. GHZ Bau hat in der Arbeitsgemeinschaft ARGE WBGS die komplette Haustechnik der Halle umgesetzt: Heizung, Lüftung und Sanitär aus einer Hand.',
   'V rámci novostavby školy Willy-Brandt-Gesamtschule v Kolíně-Höhenhausu vznikla nová šestinásobná sportovní hala. GHZ Bau v rámci sdružení ARGE WBGS provedla kompletní technické zařízení haly: topení, vzduchotechniku i sanitu z jedné ruky.', 3),
  ('DÜXX – Bürohochhaus der STRABAG', 'DÜXX – kancelářská výšková budova STRABAG', 'Köln-Deutz', array['heat'], null, 'ab Oktober 2025', 'od října 2025',
   'An der Siegburger Straße in Köln-Deutz entsteht mit dem DÜXX ein 16-geschossiges Bürohochhaus – Teil des Ensembles „Mattes & Düxx“ der STRABAG Real Estate. Seit Mitte Oktober 2025 führt GHZ Bau hier die Heizungsinstallation aus.',
   'Na Siegburger Straße v Kolíně-Deutzu vzniká DÜXX – 16podlažní kancelářská výšková budova, součást souboru „Mattes & Düxx“ společnosti STRABAG Real Estate. GHZ Bau zde od poloviny října 2025 provádí instalaci topení.', 4),
  ('Radsportzentrum NRW – Albert-Richter-Velodrom', 'Cyklistické centrum NRW – Albert-Richter-Velodrom', 'Köln-Müngersdorf', array['vent','heat','san'], 'Kölner Sportstätten GmbH', 'Fertigstellung geplant 2027', 'dokončení plánováno 2027',
   'Im Sportpark Müngersdorf entsteht das überdachte Radsportzentrum NRW – künftig Heimat für Kadermannschaften, Nachwuchsförderung sowie Schul- und Hochschulsport. GHZ Bau bringt hier seine Erfahrung in Heizung, Lüftung und Sanitär ein.',
   'Ve sportovním parku Müngersdorf vzniká kryté cyklistické centrum NRW – budoucí domov reprezentačních týmů, mládeže i školního a vysokoškolského sportu. GHZ Bau zde zajišťuje topení, vzduchotechniku a sanitu.', 5)
) v(a,b,c,d,e,f,g,h,i,j) where not exists (select 1 from public.web_projects);

insert into public.web_posts (category, date_de, date_cz, title_de, title_cz, text_de, text_cz)
select * from (values
  ('project', 'September 2026', 'září 2026', 'Neues Projekt: Wohnen und Kita in der Dortmunder Nordstadt', 'Nový projekt: byty a školka v dortmundské Nordstadt',
   'Seit September 2026 sind wir an der Bornstraße in Dortmund für Heizung, Lüftung und Sanitär zuständig.', 'Od září 2026 zajišťujeme na Bornstraße v Dortmundu topení, vzduchotechniku a sanitu.'),
  ('jobs', null, null, 'Wir suchen Verstärkung', 'Hledáme posily do týmu',
   'Monteur:innen für Lüftung, Heizung und Sanitär gesucht – bewerben Sie sich in zwei Minuten.', 'Hledáme montéry pro vzduchotechniku, topení a sanitu – přihláška zabere dvě minuty.'),
  ('company', null, null, 'Unsere neue Website ist online', 'Spustili jsme nový web',
   'Projekte, Neuigkeiten und Kontakt jetzt übersichtlich an einem Ort – auf Deutsch und Tschechisch.', 'Projekty, novinky a kontakt nyní přehledně na jednom místě – německy i česky.')
) v where not exists (select 1 from public.web_posts);

-- =====================================================================
-- PRVNÍ ÚČET VEDENÍ: v Authentication → Users → Add user vytvoř svůj účet,
-- pak sem doplň svůj e-mail a spusť jen tento řádek:
-- update public.profiles set role = 'admin', full_name = 'Jméno Příjmení' where email = 'tvuj@email.cz';
-- =====================================================================

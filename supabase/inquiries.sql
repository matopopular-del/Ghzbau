-- Poptávky z webu (Kontakt + Zusammenarbeit). Spusť jednou v Supabase → SQL Editor.
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('kontakt','projekt','job')),
  name text, email text, phone text, message text,
  data jsonb not null default '{}'::jsonb,
  lang text,
  done boolean not null default false
);
alter table public.inquiries enable row level security;

grant insert on public.inquiries to anon;
grant select, insert, update, delete on public.inquiries to authenticated;

drop policy if exists inquiries_insert_public on public.inquiries;
create policy inquiries_insert_public on public.inquiries for insert to anon, authenticated
  with check (done = false and length(coalesce(message,'')) < 5000 and length(data::text) < 10000);

drop policy if exists inquiries_admin_read on public.inquiries;
create policy inquiries_admin_read on public.inquiries for select to authenticated using (public.is_admin());
drop policy if exists inquiries_admin_update on public.inquiries;
create policy inquiries_admin_update on public.inquiries for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists inquiries_admin_delete on public.inquiries;
create policy inquiries_admin_delete on public.inquiries for delete to authenticated using (public.is_admin());

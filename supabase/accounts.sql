-- =====================================================================
-- GHZ Bau – správa účtů z aplikace (zakládání účtů, nové heslo)
-- Spusť v Supabase: SQL Editor → New query → vložit → Run. Jde spustit opakovaně.
-- Funkce smí volat jen přihlášený účet vedení (role admin).
-- =====================================================================

create or replace function public.admin_create_user(p_email text, p_password text, p_name text, p_role text default 'worker')
returns uuid
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  v_id uuid := gen_random_uuid();
  v_email text := lower(trim(p_email));
begin
  if not public.is_admin() then raise exception 'Jen vedení může zakládat účty'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Neplatný e-mail'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'Heslo musí mít aspoň 6 znaků'; end if;
  if p_role not in ('admin', 'worker') then raise exception 'Neplatná role'; end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then raise exception 'Účet s tímto e-mailem už existuje'; end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    v_email, extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', coalesce(nullif(trim(p_name), ''), split_part(v_email, '@', 1))),
    now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());

  insert into public.profiles (id, full_name, email, role, active)
  values (v_id, coalesce(nullif(trim(p_name), ''), split_part(v_email, '@', 1)), v_email, p_role, true)
  on conflict (id) do update set full_name = excluded.full_name, email = excluded.email, role = excluded.role, active = true;

  return v_id;
end $$;

create or replace function public.admin_set_password(p_user uuid, p_password text)
returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not public.is_admin() then raise exception 'Jen vedení může měnit hesla'; end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'Heslo musí mít aspoň 6 znaků'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = p_user;
  if not found then raise exception 'Účet nenalezen'; end if;
end $$;

-- Vedení si nemůže samo sebe omylem zablokovat ani odebrat roli
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.id = auth.uid() and (new.role <> 'admin' or not new.active) then
    raise exception 'Vlastní účet si nemůžeš deaktivovat ani odebrat roli vedení';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

revoke all on function public.admin_create_user(text, text, text, text) from public, anon;
revoke all on function public.admin_set_password(uuid, text) from public, anon;
grant execute on function public.admin_create_user(text, text, text, text) to authenticated;
grant execute on function public.admin_set_password(uuid, text) to authenticated;

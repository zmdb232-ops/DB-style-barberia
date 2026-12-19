-- =====================================================================
-- Actualización: barberos y contenido editable desde el panel.
-- Ejecutar en Supabase → SQL Editor DESPUÉS de schema.sql. Se puede repetir sin riesgo.
-- =====================================================================

-- Datos del barbero que se ven en la web
alter table public.barbers
  add column if not exists name      text    not null default '',
  add column if not exists title     text    not null default 'Barbero',
  add column if not exists photo_url text,
  add column if not exists active    boolean not null default true;
update public.barbers set name = 'David', title = 'Barbero principal' where id = 'david' and name = '';

-- Contenido de la página (servicios, textos, horarios, galería)
create table if not exists public.site_settings (
  id    text primary key,
  data  jsonb not null default '{}'::jsonb
);
alter table public.site_settings enable row level security;
grant select, insert, update, delete on public.site_settings to service_role;

-- El administrador crea y cambia usuarios de barberos desde el panel.
-- La contraseña se cifra aquí (bcrypt); la app nunca guarda ni lee hashes.
grant select, insert, update on public.app_users to service_role;

create or replace function public.save_barber_user(p_barber_id text, p_username text, p_password text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_password is not null and (length(p_password) < 12 or length(p_password) > 72) then
    raise exception 'La contraseña debe tener entre 12 y 72 caracteres';
  end if;

  if exists (select 1 from public.app_users where barber_id = p_barber_id and role = 'barber') then
    update public.app_users
       set username = lower(p_username),
           password_hash = case when p_password is null then password_hash
                                else extensions.crypt(p_password, extensions.gen_salt('bf', 12)) end
     where barber_id = p_barber_id and role = 'barber';
  else
    if p_password is null then
      raise exception 'Escribe una contraseña para el nuevo usuario';
    end if;
    insert into public.app_users (username, password_hash, role, barber_id)
    values (lower(p_username), extensions.crypt(p_password, extensions.gen_salt('bf', 12)), 'barber', p_barber_id);
  end if;
end;
$$;
revoke execute on function public.save_barber_user(text, text, text) from public, anon, authenticated;
grant execute on function public.save_barber_user(text, text, text) to service_role;

-- Un barbero desactivado ya no puede entrar.
create or replace function public.login_user(p_username text, p_password text)
returns table (role text, barber_id text, username text)
language sql
stable
set search_path = ''
as $$
  select u.role, u.barber_id, u.username
  from public.app_users u
  left join public.barbers b on b.id = u.barber_id
  where u.username = lower(p_username)
    and u.password_hash = extensions.crypt(p_password, u.password_hash)
    and coalesce(b.active, true);
$$;

-- Almacén público de fotos (solo el servidor puede subir).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 4194304, array['image/jpeg'])
on conflict (id) do nothing;

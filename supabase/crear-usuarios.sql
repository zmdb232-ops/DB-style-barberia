-- =====================================================================
-- Usuarios del panel DBStyle. Ejecutar en Supabase → SQL Editor DESPUÉS de schema.sql.
-- ¡NO guardes contraseñas reales en este archivo! Cámbialas solo en el editor,
-- y no guardes la consulta como "snippet".
-- Reglas: usuario en minúsculas; contraseña de 12+ caracteres (máx. 72).
-- =====================================================================

-- Perfil del barbero (el id debe coincidir con BARBERS en src/lib/config.ts)
insert into public.barbers (id) values ('david') on conflict (id) do nothing;

-- Crea el administrador y el barbero. Reemplaza los 4 valores en MAYÚSCULAS.
do $$
declare
  v_admin_user   text := 'USUARIO_ADMIN';
  v_admin_pass   text := 'CLAVE_ADMIN';
  v_barber_user  text := 'USUARIO_BARBERO';
  v_barber_pass  text := 'CLAVE_BARBERO';
begin
  if length(v_admin_pass) < 12 or length(v_barber_pass) < 12 then
    raise exception 'Cambia los valores y usa contraseñas de al menos 12 caracteres';
  end if;

  insert into public.app_users (username, password_hash, role, barber_id) values
    (lower(v_admin_user),  extensions.crypt(v_admin_pass,  extensions.gen_salt('bf', 12)), 'admin',  null),
    (lower(v_barber_user), extensions.crypt(v_barber_pass, extensions.gen_salt('bf', 12)), 'barber', 'david');
end $$;

-- ---------------------------------------------------------------------
-- Utilidades (ejecutar por separado cuando haga falta)
-- ---------------------------------------------------------------------
-- Ver usuarios (sin hashes):
--   select username, role, barber_id, created_at from public.app_users;
-- Cambiar una contraseña:
--   update public.app_users set password_hash = extensions.crypt('NUEVA_CLAVE', extensions.gen_salt('bf', 12)) where username = 'USUARIO';
-- Borrar un usuario:
--   delete from public.app_users where username = 'USUARIO';

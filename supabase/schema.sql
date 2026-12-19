-- =====================================================================
-- DBStyle · esquema para Supabase (PostgreSQL)
-- Pégalo completo en Supabase → SQL Editor → New query → Run.
-- Es idempotente en lo posible (create ... if not exists); para empezar de cero
-- en un proyecto vacío basta con ejecutarlo una vez.
-- =====================================================================

create extension if not exists btree_gist;                        -- restricción anti-solapamiento
create extension if not exists pgcrypto with schema extensions;   -- contraseñas con bcrypt

-- ---------------------------------------------------------------------
-- Barberos (perfil y conexión con Google Calendar; SIN credenciales)
-- Los datos públicos (nombre, foto, servicios, precios) viven en src/lib/config.ts.
-- ---------------------------------------------------------------------
create table if not exists public.barbers (
  id                      text primary key,                 -- ej. 'david' (debe coincidir con BARBERS en config.ts)
  phone                   text check (phone is null or phone ~ '^57\d{10}$'),
  calendar_refresh_token  text,                             -- token OAuth de Google; cifrar (Vault) en producción
  calendar_connected_at   timestamptz,
  created_at              timestamptz not null default now()
);
-- Instalaciones anteriores: las credenciales ya no viven aquí.
alter table public.barbers drop column if exists username, drop column if exists password_hash;

-- ---------------------------------------------------------------------
-- Usuarios del panel. Se crean SOLO desde el SQL Editor (ver crear-usuarios.sql).
-- ---------------------------------------------------------------------
create table if not exists public.app_users (
  id             uuid primary key default gen_random_uuid(),
  username       text not null unique check (username = lower(username)),
  password_hash  text not null,                             -- bcrypt, nunca la contraseña
  role           text not null check (role in ('admin','barber')),
  barber_id      text references public.barbers(id),
  created_at     timestamptz not null default now(),
  check (role <> 'barber' or barber_id is not null)
);

-- La app pregunta a la base si usuario+contraseña son correctos; nunca lee los hashes.
create or replace function public.login_user(p_username text, p_password text)
returns table (role text, barber_id text, username text)
language sql
stable
set search_path = ''
as $$
  select u.role, u.barber_id, u.username
  from public.app_users u
  where u.username = lower(p_username)
    and u.password_hash = extensions.crypt(p_password, u.password_hash);
$$;

-- ---------------------------------------------------------------------
-- Citas
-- `occupied` = [inicio, fin + 10 min de buffer). Lo calcula el trigger de abajo.
-- La restricción `no_overlap` hace IMPOSIBLE a nivel de base de datos reservar dos citas
-- activas solapadas del mismo barbero, incluso con peticiones simultáneas.
-- ---------------------------------------------------------------------
create table if not exists public.appointments (
  id                  uuid primary key default gen_random_uuid(),
  manage_token        text not null unique,                 -- enlace secreto del cliente (/cita/<token>)
  service_id          text not null,
  service_name        text not null,
  barber_id           text not null references public.barbers(id),
  starts_at           timestamptz not null,
  duration_min        int  not null check (duration_min > 0),
  occupied            tstzrange not null,
  price               int  not null check (price >= 0),     -- COP
  client_name         text not null check (char_length(client_name) between 2 and 60),
  phone               text not null check (phone ~ '^573\d{9}$'),   -- celular colombiano normalizado
  consent             boolean not null default false,       -- aceptó mensajes por WhatsApp
  status              text not null default 'confirmed'
                      check (status in ('confirmed','completed','canceled','no_show')),
  client_confirmed    boolean not null default false,       -- pulsó "Confirmo" en el recordatorio
  calendar_event_id   text,                                 -- id del evento en Google Calendar
  created_at          timestamptz not null default now(),

  constraint no_overlap
    exclude using gist (barber_id with =, occupied with &&)
    where (status <> 'canceled')
);

create index if not exists appointments_phone_status_idx on public.appointments (phone, status);
create index if not exists appointments_barber_start_idx on public.appointments (barber_id, starts_at);

-- Mantiene `occupied` sincronizado. Si cambias el buffer en config.ts (RULES.bufferMin), cambia aquí el 10.
create or replace function public.set_appointment_occupied()
returns trigger
language plpgsql
as $$
begin
  new.occupied := tstzrange(
    new.starts_at,
    new.starts_at + make_interval(mins => new.duration_min + 10),
    '[)'
  );
  return new;
end;
$$;

drop trigger if exists trg_appointments_occupied on public.appointments;
create trigger trg_appointments_occupied
  before insert or update of starts_at, duration_min on public.appointments
  for each row execute function public.set_appointment_occupied();

-- ---------------------------------------------------------------------
-- Bloqueos manuales (vacaciones, trámites, festivos)
-- ---------------------------------------------------------------------
create table if not exists public.blocks (
  id          uuid primary key default gen_random_uuid(),
  barber_id   text not null references public.barbers(id),
  date        date not null,                      -- día (hora Colombia)
  from_time   time not null,
  to_time     time not null check (to_time > from_time),
  reason      text,
  created_at  timestamptz not null default now()
);
create index if not exists blocks_barber_date_idx on public.blocks (barber_id, date);

-- ---------------------------------------------------------------------
-- Mensajes de WhatsApp pendientes de enviar (sin API de Meta)
-- Cada fila es un mensaje que el barbero abre en WhatsApp con un toque (enlace wa.me).
-- ---------------------------------------------------------------------
create table if not exists public.reminders (
  id              uuid primary key default gen_random_uuid(),
  appointment_id  uuid not null references public.appointments(id) on delete cascade,
  kind            text not null check (kind in ('confirmation','reminder_24h','reminder_2h')),
  send_at         timestamptz not null,
  status          text not null default 'pending' check (status in ('pending','sent','skipped')),
  sent_at         timestamptz
);
create index if not exists reminders_due_idx on public.reminders (status, send_at);
create index if not exists reminders_appointment_idx on public.reminders (appointment_id);

-- ---------------------------------------------------------------------
-- Seguridad: RLS activado y SIN políticas = el navegador (clave anon) no puede leer ni escribir nada.
-- Solo el servidor de la app, usando la SERVICE ROLE KEY (nunca expuesta al cliente), accede a los datos.
-- ---------------------------------------------------------------------
alter table public.barbers      enable row level security;
alter table public.app_users    enable row level security;
alter table public.appointments enable row level security;
alter table public.blocks       enable row level security;
alter table public.reminders    enable row level security;

-- Permisos para el servidor: Supabase ya no expone las tablas nuevas a la API sin un GRANT explícito.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.barbers, public.appointments, public.blocks, public.reminders to service_role;
grant select on public.app_users to service_role;

-- Solo el servidor puede llamar al login (por defecto Postgres deja ejecutarlo a cualquiera).
revoke execute on function public.login_user(text, text) from public, anon, authenticated;
grant execute on function public.login_user(text, text) to service_role;

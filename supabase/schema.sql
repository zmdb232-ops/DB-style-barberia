-- =====================================================================
-- DBStyle · esquema para Supabase (PostgreSQL)
-- Pégalo completo en Supabase → SQL Editor → New query → Run.
-- Es idempotente en lo posible (create ... if not exists); para empezar de cero
-- en un proyecto vacío basta con ejecutarlo una vez.
-- =====================================================================

create extension if not exists btree_gist;   -- necesario para la restricción anti-solapamiento

-- ---------------------------------------------------------------------
-- Barberos (credenciales y conexión con Google Calendar)
-- Los datos públicos (nombre, foto, servicios, precios) viven en src/lib/config.ts.
-- ---------------------------------------------------------------------
create table if not exists public.barbers (
  id                      text primary key,                 -- ej. 'david' (debe coincidir con BARBERS en config.ts)
  username                text not null unique,
  password_hash           text not null default '',         -- scrypt "salt:hash" generado por la app
  phone                   text check (phone is null or phone ~ '^57\d{10}$'),   -- 573001234567
  calendar_refresh_token  text,                             -- token OAuth de Google; cifrar (Vault) en producción
  calendar_connected_at   timestamptz,
  created_at              timestamptz not null default now()
);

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
  during      tstzrange not null check (not isempty(during)),
  reason      text,
  created_at  timestamptz not null default now()
);
create index if not exists blocks_barber_idx on public.blocks using gist (barber_id, during);

-- ---------------------------------------------------------------------
-- Cola de recordatorios de WhatsApp
-- ---------------------------------------------------------------------
create table if not exists public.reminders (
  id              uuid primary key default gen_random_uuid(),
  appointment_id  uuid not null references public.appointments(id) on delete cascade,
  kind            text not null
                  check (kind in ('confirmation','reminder_24h','reminder_2h','barber_new','barber_cancel')),
  send_at         timestamptz not null,
  status          text not null default 'pending'
                  check (status in ('pending','sending','sent','failed','skipped')),
  attempts        int  not null default 0,
  error           text,
  sent_at         timestamptz
);
create index if not exists reminders_due_idx on public.reminders (status, send_at);
create index if not exists reminders_appointment_idx on public.reminders (appointment_id);

-- ---------------------------------------------------------------------
-- Registro de mensajes enviados (auditoría)
-- ---------------------------------------------------------------------
create table if not exists public.message_log (
  id              uuid primary key default gen_random_uuid(),
  at              timestamptz not null default now(),
  to_phone        text not null,
  template        text not null,
  ok              boolean not null,
  dry_run         boolean not null default false,
  error           text,
  appointment_id  uuid references public.appointments(id) on delete set null
);
create index if not exists message_log_at_idx on public.message_log (at desc);

-- ---------------------------------------------------------------------
-- Seguridad: RLS activado y SIN políticas = el navegador (clave anon) no puede leer ni escribir nada.
-- Solo el servidor de la app, usando la SERVICE ROLE KEY (nunca expuesta al cliente), accede a los datos.
-- ---------------------------------------------------------------------
alter table public.barbers      enable row level security;
alter table public.appointments enable row level security;
alter table public.blocks       enable row level security;
alter table public.reminders    enable row level security;
alter table public.message_log  enable row level security;

-- ---------------------------------------------------------------------
-- Datos iniciales (opcional): descomenta y reemplaza el hash.
-- Genera el hash con:
--   node -e "const c=require('crypto');const s=c.randomBytes(16).toString('hex');console.log(s+':'+c.scryptSync(process.argv[1],s,64).toString('hex'))" "TuClaveLarga"
-- ---------------------------------------------------------------------
-- insert into public.barbers (id, username, password_hash, phone)
-- values ('david', 'david', '<salt:hash>', '573001234567')
-- on conflict (id) do nothing;

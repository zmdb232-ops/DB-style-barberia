import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { epoch } from "./rules";
import type { Appointment, Barber, Block, DB, Reminder, Setting } from "./types";

/**
 * Almacenamiento con dos motores, misma interfaz (`tx` / `read`):
 *  - Supabase (si hay SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY): obligatorio en producción.
 *  - Archivo JSON local (solo desarrollo): data/db.json.
 * Toda lectura/escritura pasa por una cola, así dos peticiones del mismo servidor no se pisan.
 * Entre servidores distintos (Vercel) el solapamiento de citas lo bloquea la restricción
 * `no_overlap` de la base de datos; ver `isConflict`.
 */

export class StoreError extends Error {
  constructor(public code: string | undefined, message: string) {
    super(message);
  }
}
/** Violación de la restricción de no solapamiento (o duplicado): el turno ya lo tomó otra persona. */
export const isConflict = (e: unknown) => e instanceof StoreError && (e.code === "23P01" || e.code === "23505");

// ---------------------------------------------------------------- Supabase (PostgREST por fetch)

type Row = Record<string, unknown>;
type Snap = Record<string, Map<string, string>>;
const TABLES = ["site_settings", "barbers", "appointments", "blocks", "reminders"] as const;
type Table = (typeof TABLES)[number];

/** ponytail: carga los últimos 120 días + todo lo futuro en cada petición. Con mucho volumen, pasar a consultas puntuales. */
const WINDOW_DAYS = 120;

// Acepta la URL del proyecto aunque la peguen con "/rest/v1/" al final.
const sbUrl = () => process.env.SUPABASE_URL?.replace(/\/(rest\/v1\/?)?$/, "");
const sbKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY;
const useSupabase = () => Boolean(sbUrl() && sbKey());

async function rest(pathAndQuery: string, init: RequestInit & { headers?: Record<string, string> } = {}) {
  const res = await fetch(`${sbUrl()}/rest/v1/${pathAndQuery}`, {
    ...init,
    cache: "no-store",
    // Las claves nuevas (sb_secret_...) no son JWT: van solo en `apikey`. La service_role antigua (eyJ...) también en Authorization.
    headers: {
      apikey: sbKey()!,
      ...(sbKey()!.startsWith("eyJ") ? { Authorization: `Bearer ${sbKey()}` } : {}),
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    throw new StoreError(e.code, e.message ?? `Supabase ${res.status}`);
  }
  const text = await res.text(); // 201/204 con `return=minimal` vienen sin cuerpo
  return text ? JSON.parse(text) : null;
}

/** PostgREST devuelve máx. 1000 filas por petición: paginamos. */
async function fetchAll(table: Table, filter = ""): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const page = (await rest(`${table}?select=*${filter}`, { headers: { "Range-Unit": "items", Range: `${from}-${from + 999}` } })) as Row[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

const iso = (ms?: number | null) => (ms ? new Date(ms).toISOString() : null);
const ms = (v: unknown) => (v ? Date.parse(String(v)) : undefined);

/** Fila de base de datos <-> objeto de la app. `to` debe ser determinista (se compara para detectar cambios). */
const codec = {
  site_settings: {
    to: (x: Setting): Row => ({ id: x.id, data: x.data }),
    from: (r: Row): Setting => ({ id: r.id as string, data: (r.data ?? {}) as Setting["data"] }),
  },
  barbers: {
    to: (b: Barber): Row => ({
      id: b.id,
      name: b.name,
      title: b.title,
      photo_url: b.photo ?? null,
      active: b.active,
      phone: b.phone ?? null,
      calendar_refresh_token: b.calendar?.refreshToken ?? null,
      calendar_connected_at: iso(b.calendar?.connectedAt),
    }),
    from: (r: Row): Barber => ({
      id: r.id as string,
      name: (r.name as string) ?? "",
      title: (r.title as string) ?? "Barbero",
      photo: (r.photo_url as string) ?? undefined,
      active: r.active !== false,
      phone: (r.phone as string) ?? undefined,
      calendar: r.calendar_refresh_token
        ? { refreshToken: r.calendar_refresh_token as string, connectedAt: ms(r.calendar_connected_at) ?? 0 }
        : undefined,
    }),
  },
  appointments: {
    to: (a: Appointment): Row => ({
      id: a.id,
      manage_token: a.manageToken,
      service_id: a.serviceId,
      service_name: a.serviceName,
      barber_id: a.barberId,
      starts_at: iso(epoch(a.date, a.time)),
      duration_min: a.durationMin,
      price: a.price,
      client_name: a.clientName,
      phone: a.phone,
      consent: a.consent,
      status: a.status,
      client_confirmed: a.clientConfirmed,
      calendar_event_id: a.calendarEventId ?? null,
      created_at: iso(a.createdAt),
    }),
    from: (r: Row): Appointment => {
      const local = new Date((ms(r.starts_at) as number) - 5 * 3600e3).toISOString(); // hora Colombia (UTC-5 fijo)
      return {
        id: r.id as string,
        manageToken: r.manage_token as string,
        serviceId: r.service_id as string,
        serviceName: r.service_name as string,
        barberId: r.barber_id as string,
        date: local.slice(0, 10),
        time: local.slice(11, 16),
        durationMin: r.duration_min as number,
        price: r.price as number,
        clientName: r.client_name as string,
        phone: r.phone as string,
        consent: r.consent as boolean,
        status: r.status as Appointment["status"],
        clientConfirmed: r.client_confirmed as boolean,
        calendarEventId: (r.calendar_event_id as string) ?? undefined,
        createdAt: ms(r.created_at) ?? 0,
      };
    },
  },
  blocks: {
    to: (b: Block): Row => ({ id: b.id, barber_id: b.barberId, date: b.date, from_time: b.from, to_time: b.to, reason: b.reason ?? null }),
    from: (r: Row): Block => ({
      id: r.id as string,
      barberId: r.barber_id as string,
      date: r.date as string,
      from: String(r.from_time).slice(0, 5),
      to: String(r.to_time).slice(0, 5),
      reason: (r.reason as string) ?? undefined,
    }),
  },
  reminders: {
    to: (x: Reminder): Row => ({ id: x.id, appointment_id: x.appointmentId, kind: x.kind, send_at: iso(x.sendAt), status: x.status, sent_at: iso(x.sentAt) }),
    from: (r: Row): Reminder => ({
      id: r.id as string,
      appointmentId: r.appointment_id as string,
      kind: r.kind as Reminder["kind"],
      sendAt: ms(r.send_at) as number,
      status: r.status as Reminder["status"],
      sentAt: ms(r.sent_at),
    }),
  },
};

// Los tipos de codec son distintos por tabla; este acceso genérico lo resume.
type AnyCodec = { to: (x: never) => Row; from: (r: Row) => unknown };
const codecOf = (t: Table) => codec[t] as unknown as AnyCodec;
const rowsOf = (db: DB, t: Table) => (t === "site_settings" ? db.settings : db[t]) as { id: string }[];

async function loadSupabase(): Promise<{ db: DB; snap: Snap }> {
  const since = new Date(Date.now() - WINDOW_DAYS * 864e5).toISOString();
  const q = (col: string, v: string) => `&${col}=gte.${encodeURIComponent(v)}`;
  const [settings, barbers, appointments, blocks, reminders] = await Promise.all([
    fetchAll("site_settings").catch(() => [] as Row[]), // antes de ejecutar actualizacion-panel.sql aún no existe
    fetchAll("barbers"),
    fetchAll("appointments", q("starts_at", since)),
    fetchAll("blocks", q("date", since.slice(0, 10))),
    fetchAll("reminders", q("send_at", since)),
  ]);
  const db: DB = {
    settings: settings.map(codec.site_settings.from),
    barbers: barbers.map(codec.barbers.from),
    appointments: appointments.map(codec.appointments.from),
    blocks: blocks.map(codec.blocks.from),
    reminders: reminders.map(codec.reminders.from),
  };
  // Se normaliza (fila -> objeto -> fila) para comparar manzanas con manzanas al guardar.
  const snap = {} as Snap;
  for (const t of TABLES) snap[t] = new Map(rowsOf(db, t).map((x) => [x.id, JSON.stringify(codecOf(t).to(x as never))]));

  return { db, snap };
}

/** Escribe solo las filas que cambiaron (upsert) y borra las que ya no están. Orden respeta las claves foráneas. */
async function saveSupabase(db: DB, snap: Snap) {
  for (const t of TABLES) {
    const changed = rowsOf(db, t).map((x) => codecOf(t).to(x as never)).filter((r) => snap[t].get(r.id as string) !== JSON.stringify(r));
    if (changed.length)
      await rest(`${t}?on_conflict=id`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(changed) });
  }
  for (const t of [...TABLES].reverse()) {
    const gone = [...snap[t].keys()].filter((id) => !rowsOf(db, t).some((x) => x.id === id));
    if (gone.length) await rest(`${t}?id=in.(${gone.join(",")})`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  }
}

// ---------------------------------------------------------------- Archivo JSON (desarrollo)

const FILE = process.env.DB_FILE ?? path.join(process.cwd(), "data", "db.json");

async function loadFile(): Promise<{ db: DB; snap: Snap }> {
  try {
    const db = JSON.parse(await fs.readFile(FILE, "utf8")) as DB;
    db.settings ??= [];
    db.barbers.forEach((b) => {
      b.name ||= b.id === "david" ? "David" : b.id;
      b.title ||= "Barbero";
      b.active ??= true;
    });
    return { db, snap: {} };
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    const db: DB = {
      settings: [],
      barbers: [{ id: "david", name: "David", title: "Barbero principal", active: true }],
      appointments: [],
      blocks: [],
      reminders: [],
    };
    await saveFile(db);
    return { db, snap: {} };
  }
}

async function saveFile(db: DB) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2));
  await fs.rename(tmp, FILE);
}

// ---------------------------------------------------------------- API pública

function driver() {
  if (useSupabase()) return { load: loadSupabase, save: saveSupabase };
  if (process.env.NODE_ENV === "production") {
    throw new Error("Falta SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY: en producción no hay disco donde guardar datos.");
  }
  return { load: loadFile, save: (db: DB) => saveFile(db) };
}

let chain: Promise<unknown> = Promise.resolve();

/** Lee y/o modifica la base. Se guarda al terminar `fn`. */
export function tx<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const d = driver();
    const { db, snap } = await d.load();
    const result = await fn(db);
    await d.save(db, snap);
    return result;
  });
  chain = run.catch(() => undefined);
  return run;
}

/** Solo lectura (no escribe). */
export function read<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const run = chain.then(async () => fn((await driver().load()).db));
  chain = run.catch(() => undefined);
  return run;
}

// ---------------------------------------------------------------- Usuarios

export interface LoginUser {
  role: "admin" | "barber";
  barber_id: string | null;
  username: string;
}

/**
 * Los usuarios viven SOLO en Supabase (tabla `app_users`, se crean desde el SQL Editor).
 * La contraseña se compara dentro de la base (bcrypt, función `login_user`): la app no guarda ni ve hashes.
 */
export async function loginUser(username: string, password: string): Promise<LoginUser | null> {
  const rows = (await rest("rpc/login_user", {
    method: "POST",
    body: JSON.stringify({ p_username: username, p_password: password }),
  })) as LoginUser[];
  return rows[0] ?? null;
}

export const loginAvailable = useSupabase;

/** Para las páginas públicas: solo contenido y barberos, sin cargar citas. */
export async function readPublic(): Promise<DB> {
  if (!useSupabase()) return read((db) => db);
  const [settings, barbers] = await Promise.all([fetchAll("site_settings").catch(() => [] as Row[]), fetchAll("barbers")]);
  return { settings: settings.map(codec.site_settings.from), barbers: barbers.map(codec.barbers.from), appointments: [], blocks: [], reminders: [] };
}

// ---------------------------------------------------------------- Usuarios de barberos y fotos (solo Supabase)

const needSupabase = () => {
  if (!useSupabase()) throw new StoreError("nosupabase", "Esta función necesita Supabase configurado");
};

/** Usuario de cada barbero (sin hashes). */
export async function barberUsernames(): Promise<Record<string, string>> {
  if (!useSupabase()) return {};
  const rows = (await rest("app_users?select=username,barber_id&role=eq.barber")) as { username: string; barber_id: string }[];
  return Object.fromEntries(rows.map((r) => [r.barber_id, r.username]));
}

/** Crea o actualiza el usuario de un barbero. `password` null = conservar la actual. */
export async function saveBarberUser(barberId: string, username: string, password: string | null) {
  needSupabase();
  await rest("rpc/save_barber_user", { method: "POST", body: JSON.stringify({ p_barber_id: barberId, p_username: username, p_password: password }) });
}

/** Sube un JPEG al almacén público "fotos" y devuelve su URL. */
export async function uploadPhoto(bytes: ArrayBuffer, name: string): Promise<string> {
  needSupabase();
  const key = sbKey()!;
  const res = await fetch(`${sbUrl()}/storage/v1/object/fotos/${name}`, {
    method: "POST",
    headers: { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}), "Content-Type": "image/jpeg" },
    body: bytes,
  });
  if (!res.ok) throw new StoreError("upload", ((await res.json().catch(() => ({}))) as { message?: string }).message ?? `Error ${res.status}`);
  return `${sbUrl()}/storage/v1/object/public/fotos/${name}`;
}

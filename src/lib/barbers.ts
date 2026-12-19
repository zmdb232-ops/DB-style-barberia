import "server-only";
import { normalizePhone } from "./phone";
import { barberName } from "./site-data";
import { barberUsernames, read, StoreError } from "./store";
import { epoch } from "./rules";

export interface BarberInfo {
  id: string;
  name: string;
  title: string;
  photo: string | null;
  phone: string | null;
  active: boolean;
  username: string | null;
  calendarConnected: boolean;
  upcoming: number;
}

export async function listBarbers(onlyId?: string): Promise<BarberInfo[]> {
  const users = await barberUsernames();
  return read((db) =>
    db.barbers
      .filter((b) => !onlyId || b.id === onlyId)
      .map((b) => ({
        id: b.id,
        name: barberName(db, b.id),
        title: b.title,
        photo: b.photo ?? null,
        phone: b.phone ?? null,
        active: b.active,
        username: users[b.id] ?? null,
        calendarConnected: Boolean(b.calendar),
        upcoming: db.appointments.filter((a) => a.barberId === b.id && a.status === "confirmed" && epoch(a.date, a.time) > Date.now()).length,
      }))
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)),
  );
}

/** Valida los campos presentes. Lanza Error con un mensaje para el usuario. */
export function cleanBarber(body: Record<string, unknown>) {
  const str = (k: string) => (typeof body[k] === "string" ? (body[k] as string).trim() : undefined);
  const name = str("name");
  const title = str("title");
  const phoneRaw = str("phone");
  const username = str("username")?.toLowerCase();
  const password = typeof body.password === "string" && body.password ? body.password : null;
  const photo = str("photo");

  if (name !== undefined && !/^[\p{L}\p{M}' .-]{2,40}$/u.test(name)) throw new Error("Nombre: entre 2 y 40 letras");
  if (title !== undefined && title.length > 40) throw new Error("Cargo: máximo 40 caracteres");
  const phone = phoneRaw ? normalizePhone(phoneRaw) : phoneRaw === "" ? "" : undefined;
  if (phone === null) throw new Error("Celular: escribe 10 dígitos que empiecen por 3");
  if (username && !/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error("Usuario: 3 a 30 caracteres, sin espacios ni tildes");
  if (password && (password.length < 12 || password.length > 72)) throw new Error("La contraseña debe tener entre 12 y 72 caracteres");
  if (photo && !/^https:\/\/[a-z0-9]+\.supabase\.co\/storage\//.test(photo)) throw new Error("Foto no válida");

  return { name, title: title || undefined, phone, username: username || undefined, password, photo };
}

export const userError = (e: unknown) =>
  e instanceof StoreError && e.code === "23505" ? "Ese nombre de usuario ya existe" : e instanceof Error ? e.message : "No se pudo guardar";

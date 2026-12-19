import "server-only";
import { randomBytes, randomUUID } from "crypto";
import { RULES } from "./config";
import { createCalendarEvent, deleteCalendarEvent } from "./gcal";
import { normalizePhone } from "./phone";
import { scheduleReminders } from "./reminders";
import { appointmentInterval, computeSlots, epoch, isValidDate, isValidTime, type Interval } from "./rules";
import { siteOf } from "./site-data";
import { isConflict, read, tx } from "./store";
import type { Appointment, DB, Reminder } from "./types";

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string };
const fail = (status: number, error: string): { ok: false; status: number; error: string } => ({ ok: false, status, error });

/** Intervalos ocupados de un barbero en una fecha: citas (con buffer) y bloqueos manuales. */
export function busyFor(db: DB, barberId: string, date: string): Interval[] {
  const fromAppts = db.appointments
    .filter((a) => a.barberId === barberId && a.date === date && a.status !== "canceled")
    .map((a) => appointmentInterval(a.time, a.durationMin));
  const fromBlocks = db.blocks
    .filter((b) => b.barberId === barberId && b.date === date)
    .map((b) => ({ from: toMinSafe(b.from), to: toMinSafe(b.to) }));
  return [...fromAppts, ...fromBlocks];
}

const toMinSafe = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Horarios libres, o null si el servicio o el barbero no existen. */
export const slotsFor = (date: string, serviceId: string, barberId: string) =>
  read((db) => {
    const site = siteOf(db);
    const service = site.services.find((s) => s.id === serviceId);
    if (!service || !db.barbers.some((b) => b.id === barberId && b.active)) return null;
    return computeSlots(date, service, busyFor(db, barberId, date), site);
  });

export interface BookingInput {
  serviceId: unknown;
  barberId: unknown;
  date: unknown;
  time: unknown;
  name: unknown;
  phone: unknown;
  consent: unknown;
}

export async function createAppointment(input: BookingInput): Promise<Result<Appointment>> {
  if (!isValidDate(input.date) || !isValidTime(input.time)) return fail(400, "Fecha u hora inválida");

  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  if (!/^[\p{L}\p{M}' .-]{2,60}$/u.test(name)) return fail(400, "Escribe tu nombre completo (2 a 60 letras)");
  const phone = typeof input.phone === "string" ? normalizePhone(input.phone) : null;
  if (!phone) return fail(400, "Escribe un celular colombiano válido (10 dígitos, empieza por 3)");

  const date = input.date;
  const time = input.time;

  const result = await tx<Result<{ appt: Appointment; reminders: Reminder[] }>>((db) => {
    const site = siteOf(db);
    const service = site.services.find((s) => s.id === input.serviceId);
    if (!service) return fail(400, "Ese servicio ya no está disponible");
    const barber = db.barbers.find((b) => b.id === input.barberId && b.active);
    if (!barber) return fail(400, "Ese barbero no está disponible");

    // Regla: el turno debe seguir libre según la parrilla (re-validado en el servidor).
    const free = computeSlots(date, service, busyFor(db, barber.id, date), site);
    if (!free.includes(time)) return fail(409, "Ese horario ya no está disponible. Elige otro.");

    // Regla: máximo de citas futuras activas por teléfono.
    const active = db.appointments.filter((a) => a.phone === phone && a.status === "confirmed" && epoch(a.date, a.time) > Date.now());
    if (active.length >= RULES.maxActivePerPhone)
      return fail(422, `Ya tienes ${RULES.maxActivePerPhone} citas activas. Cancela una para reservar otra.`);

    const appt: Appointment = {
      id: randomUUID(),
      manageToken: randomBytes(24).toString("base64url"),
      serviceId: service.id,
      serviceName: service.name,
      barberId: barber.id,
      date,
      time,
      durationMin: service.durationMin,
      price: service.price,
      clientName: name,
      phone,
      consent: input.consent === true,
      status: "confirmed",
      clientConfirmed: false,
      createdAt: Date.now(),
    };
    const reminders = scheduleReminders(appt);
    db.appointments.push(appt);
    db.reminders.push(...reminders);
    return { ok: true, data: { appt, reminders } };
  }).catch((e): Result<never> => {
    // Otra petición (otro servidor) tomó el turno entre la lectura y la escritura: lo bloquea la base de datos.
    if (isConflict(e)) return fail(409, "Ese horario ya no está disponible. Elige otro.");
    throw e;
  });

  if (!result.ok) return result;
  return { ok: true, data: result.data.appt };
}

/** Trabajo posterior a reservar (se ejecuta con `after()`): crea el evento en Google Calendar. */
export async function afterCreate(appt: Appointment) {
  await createCalendarEvent(appt).catch((e) => console.error("[gcal]", e));
}

export const findByToken = (token: string) => read((db) => db.appointments.find((a) => a.manageToken === token) ?? null);

export const canClientCancel = (a: Appointment, now = Date.now()) =>
  a.status === "confirmed" && epoch(a.date, a.time) - now >= RULES.cancelLimitMin * 60_000;

export async function cancelAppointment(opts: { token?: string; id?: string; by: "client" | "staff" }): Promise<Result<Appointment>> {
  const res = await tx<Result<Appointment>>((db) => {
    const a = db.appointments.find((x) => (opts.token ? x.manageToken === opts.token : x.id === opts.id));
    if (!a) return fail(404, "Cita no encontrada");
    if (a.status !== "confirmed") return fail(409, "Esta cita ya no está activa");
    if (opts.by === "client" && !canClientCancel(a))
      return fail(422, `Solo puedes cancelar hasta ${RULES.cancelLimitMin / 60} horas antes. Escríbenos por WhatsApp.`);
    a.status = "canceled";
    db.reminders.filter((r) => r.appointmentId === a.id && r.status === "pending").forEach((r) => (r.status = "skipped"));
    return { ok: true, data: { ...a } };
  });
  return res;
}

export async function afterCancel(appt: Appointment) {
  await deleteCalendarEvent(appt).catch((e) => console.error("[gcal]", e));
}

export async function setStatus(id: string, status: "completed" | "no_show"): Promise<Result<Appointment>> {
  return tx<Result<Appointment>>((db) => {
    const a = db.appointments.find((x) => x.id === id);
    if (!a) return fail(404, "Cita no encontrada");
    if (a.status !== "confirmed") return fail(409, "Esta cita ya no está activa");
    a.status = status;
    db.reminders.filter((r) => r.appointmentId === a.id && r.status === "pending").forEach((r) => (r.status = "skipped"));
    return { ok: true, data: { ...a } };
  });
}

/** El barbero marca que el cliente confirmó (por ejemplo, respondió "Sí" en WhatsApp). */
export async function markClientConfirmed(id: string): Promise<Result<Appointment>> {
  return tx<Result<Appointment>>((db) => {
    const a = db.appointments.find((x) => x.id === id);
    if (!a) return fail(404, "Cita no encontrada");
    if (a.status !== "confirmed") return fail(409, "Esta cita ya no está activa");
    a.clientConfirmed = true;
    return { ok: true, data: { ...a } };
  });
}

import { RULES, TZ_OFFSET, type DayHours, type Service } from "./config";
import type { Site } from "./site";

export interface Interval {
  from: number; // minutos desde 00:00
  to: number;
}

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export const fromMin = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Epoch (ms) de una fecha+hora en hora Colombia. */
export const epoch = (date: string, time: string) => Date.parse(`${date}T${time}:00${TZ_OFFSET}`);

export const isValidDate = (date: unknown): date is string => {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const t = Date.parse(`${date}T12:00:00${TZ_OFFSET}`);
  return !Number.isNaN(t) && new Date(t - 5 * 3600e3).toISOString().slice(0, 10) === date;
};

export const isValidTime = (time: unknown): time is string =>
  typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

/** Fecha de hoy en Colombia (YYYY-MM-DD). */
export const todayBogota = (now = Date.now()) => new Date(now - 5 * 3600e3).toISOString().slice(0, 10);

export const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T12:00:00${TZ_OFFSET}`) + n * 864e5 - 5 * 3600e3).toISOString().slice(0, 10);

export const weekday = (date: string) => new Date(Date.parse(`${date}T12:00:00${TZ_OFFSET}`) - 5 * 3600e3).getUTCDay();

type Schedule = Pick<Site, "hours" | "closedDates">;

/** Horario de atención de un día, o null si está cerrado. */
export function dayHours(date: string, schedule: Schedule): DayHours | null {
  if (schedule.closedDates.includes(date)) return null;
  return schedule.hours[weekday(date)] ?? null;
}

/**
 * Convierte una cita existente en el intervalo que bloquea:
 * su duración + el buffer a cada lado, para garantizar el margen entre citas.
 */
export const appointmentInterval = (time: string, durationMin: number): Interval => {
  const start = toMin(time);
  return { from: start - RULES.bufferMin, to: start + durationMin + RULES.bufferMin };
};

/**
 * Horas de inicio disponibles para un servicio en una fecha.
 * `busy` = intervalos ya ocupados (citas con buffer + bloqueos manuales).
 */
export function computeSlots(date: string, service: Service | undefined, busy: Interval[], schedule: Schedule, now = Date.now()): string[] {
  const hours = isValidDate(date) ? dayHours(date, schedule) : null;
  if (!service || !hours) return [];

  const open = toMin(hours.open);
  const close = toMin(hours.close);
  const breaks = hours.breaks.map((b) => ({ from: toMin(b.from), to: toMin(b.to) }));
  const earliest = now + RULES.minLeadMin * 60_000;
  const latest = now + RULES.maxAdvanceDays * 864e5;

  const slots: string[] = [];
  // Cada turno dura lo que dura el corte: el siguiente empieza al terminar + el margen.
  // Si choca con un descanso o una cita, salta justo a donde eso termina (sin huecos muertos).
  for (let start = open; start + service.durationMin <= close; ) {
    const end = start + service.durationMin;
    const clash = [...breaks, ...busy].find((b) => start < b.to && end > b.from);
    if (clash) {
      start = clash.to;
      continue;
    }
    const time = fromMin(start);
    const at = epoch(date, time);
    if (at >= earliest && at <= latest) slots.push(time);
    start = end + RULES.bufferMin;
  }
  return slots;
}

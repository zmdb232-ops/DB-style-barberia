import { BUSINESS } from "./config";
import { epoch } from "./rules";
import type { Appointment } from "./types";

/** Formato UTC que exigen .ics y el enlace de Google Calendar: 20261215T150000Z */
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");

type Slot = Pick<Appointment, "serviceName" | "date" | "time" | "durationMin">;

const range = (a: Slot) => {
  const start = epoch(a.date, a.time);
  return { start, end: start + a.durationMin * 60_000 };
};

export function buildIcs(a: Appointment): string {
  const { start, end } = range(a);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DBStyle//Reservas//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${a.id}@dbstyle`,
    `DTSTAMP:${utc(Date.now())}`,
    `DTSTART:${utc(start)}`,
    `DTEND:${utc(end)}`,
    `SUMMARY:${esc(`${a.serviceName} en ${BUSINESS.name}`)}`,
    `LOCATION:${esc(BUSINESS.address)}`,
    `DESCRIPTION:${esc(`Tu cita en ${BUSINESS.name}. Si no puedes asistir, cancélala con anticipación.`)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Cita en DBStyle",
    "TRIGGER:-PT60M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** Enlace "Añadir a Google Calendar" para el cliente (no requiere OAuth). */
export function googleCalendarLink(a: Slot, address = BUSINESS.address): string {
  const { start, end } = range(a);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `${a.serviceName} en ${BUSINESS.name}`,
    dates: `${utc(start)}/${utc(end)}`,
    details: `Tu cita en ${BUSINESS.name}.`,
    location: address,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

import "server-only";
import { TZ } from "./config";
import { epoch } from "./rules";
import { read, tx } from "./store";
import type { Appointment } from "./types";

/**
 * Google Calendar: cada barbero conecta su calendario por OAuth y cada cita
 * crea/actualiza/borra un evento. Scope mínimo: calendar.events.
 * Sin GOOGLE_CLIENT_ID/SECRET la sincronización queda desactivada.
 */

export const SCOPE = "https://www.googleapis.com/auth/calendar.events";
export const gcalConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const redirectUri = () => `${process.env.APP_URL ?? "http://localhost:3000"}/api/calendar/callback`;

export function authUrl(state: string) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      ...params,
    }),
  });
  return { ok: res.ok, json: (await res.json()) as { access_token?: string; refresh_token?: string; error?: string } };
}

export async function exchangeCode(code: string) {
  return tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri() });
}

async function accessToken(barberId: string): Promise<string | null> {
  const refresh = await read((db) => db.barbers.find((b) => b.id === barberId)?.calendar?.refreshToken);
  if (!refresh) return null;
  const { ok, json } = await tokenRequest({ refresh_token: refresh, grant_type: "refresh_token" });
  if (ok && json.access_token) return json.access_token;
  if (json.error === "invalid_grant") {
    // El usuario revocó el acceso: desconectamos para que el panel lo muestre.
    await tx((db) => {
      const b = db.barbers.find((x) => x.id === barberId);
      if (b) delete b.calendar;
    });
  }
  return null;
}

const dateTime = (date: string, time: string, plusMin = 0) => {
  const ms = epoch(date, time) + plusMin * 60_000;
  // Formato local Colombia sin offset (el timeZone viaja aparte).
  return new Date(ms - 5 * 3600e3).toISOString().slice(0, 19);
};

function eventBody(a: Appointment) {
  return {
    summary: `${a.serviceName} · ${a.clientName}`,
    description: `Cliente: ${a.clientName}\nTeléfono: +${a.phone}\nServicio: ${a.serviceName}\nReservado en DBStyle`,
    start: { dateTime: dateTime(a.date, a.time), timeZone: TZ },
    end: { dateTime: dateTime(a.date, a.time, a.durationMin), timeZone: TZ },
    reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 60 }, { method: "popup", minutes: 15 }] },
  };
}

const EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

/**
 * Crea el evento directamente en el calendario del barbero (sin invitaciones) y guarda su id en la cita.
 * Devuelve null si salió bien, o el motivo del fallo en palabras para el panel.
 */
export async function createCalendarEvent(a: Appointment): Promise<string | null> {
  if (!gcalConfigured()) return "Google Calendar no está configurado";
  const token = await accessToken(a.barberId);
  if (!token) return "Ese barbero no tiene su calendario conectado (pestaña Conexiones)";
  const res = await fetch(EVENTS, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(eventBody(a)),
  });
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))) as { error?: { message?: string; errors?: { reason?: string }[] } };
    console.error("[gcal] crear evento falló", res.status, e.error?.message);
    if (e.error?.errors?.[0]?.reason === "accessNotConfigured") return "Falta activar la Google Calendar API en Google Cloud";
    return `Google Calendar respondió: ${e.error?.message ?? res.status}`;
  }
  const { id } = (await res.json()) as { id: string };
  await tx((db) => {
    const x = db.appointments.find((p) => p.id === a.id);
    if (x) x.calendarEventId = id;
  });
  return null;
}

export async function deleteCalendarEvent(a: Appointment): Promise<void> {
  if (!a.calendarEventId || !gcalConfigured()) return;
  const token = await accessToken(a.barberId);
  if (!token) return;
  const res = await fetch(`${EVENTS}/${encodeURIComponent(a.calendarEventId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 410 && res.status !== 404) console.error("[gcal] borrar evento falló", res.status);
}

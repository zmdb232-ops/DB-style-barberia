import "server-only";
import { randomUUID } from "crypto";
import { clientMessage, waLink } from "./messages";
import { epoch } from "./rules";
import { read, tx } from "./store";
import type { Appointment, Reminder, ReminderKind } from "./types";

const HOUR = 3600e3;

/**
 * Mensajes que el negocio debe enviarle al cliente por WhatsApp. No se envían solos:
 * aparecen en el panel (pestaña Mensajes) cuando les toca, y el barbero los abre en WhatsApp con un toque.
 * Solo se crean si el cliente aceptó recibir mensajes.
 */
export function scheduleReminders(a: Appointment, now = Date.now()): Reminder[] {
  if (!a.consent) return [];
  const start = epoch(a.date, a.time);
  const mk = (kind: ReminderKind, sendAt: number): Reminder => ({ id: randomUUID(), appointmentId: a.id, kind, sendAt, status: "pending" });
  const out = [mk("confirmation", now)];
  if (start - 24 * HOUR > now) out.push(mk("reminder_24h", start - 24 * HOUR));
  if (start - 2 * HOUR > now) out.push(mk("reminder_2h", start - 2 * HOUR));
  return out;
}

export interface ReminderItem {
  id: string;
  kind: ReminderKind;
  sendAt: number;
  status: Reminder["status"];
  due: boolean;
  clientName: string;
  serviceName: string;
  date: string;
  time: string;
  text: string;
  link: string;
}

/**
 * Pendientes (vencidos primero) y los últimos enviados, con el texto y el enlace a WhatsApp ya generados.
 * `barberId` limita el resultado al barbero que inició sesión.
 */
export async function listReminders(origin: string, barberId?: string): Promise<ReminderItem[]> {
  const now = Date.now();
  return read((db) => {
    const items: ReminderItem[] = [];
    for (const r of db.reminders) {
      const a = db.appointments.find((x) => x.id === r.appointmentId);
      if (!a || (barberId && a.barberId !== barberId)) continue;
      if (r.status === "skipped") continue;
      // Pendientes de citas ya canceladas/terminadas o pasadas no tienen sentido.
      if (r.status === "pending" && (a.status !== "confirmed" || epoch(a.date, a.time) < now)) continue;
      const text = clientMessage(r.kind, a, origin);
      items.push({
        id: r.id,
        kind: r.kind,
        sendAt: r.sendAt,
        status: r.status,
        due: r.sendAt <= now,
        clientName: a.clientName,
        serviceName: a.serviceName,
        date: a.date,
        time: a.time,
        text,
        link: waLink(a.phone, text),
      });
    }
    const pending = items.filter((i) => i.status === "pending").sort((x, y) => x.sendAt - y.sendAt);
    const sent = items.filter((i) => i.status === "sent").sort((x, y) => y.sendAt - x.sendAt).slice(0, 10);
    return [...pending, ...sent];
  });
}

export async function markReminder(id: string, status: "sent" | "skipped", barberId?: string): Promise<boolean> {
  return tx((db) => {
    const r = db.reminders.find((x) => x.id === id);
    const a = r && db.appointments.find((x) => x.id === r.appointmentId);
    if (!r || !a || (barberId && a.barberId !== barberId)) return false;
    r.status = status;
    if (status === "sent") r.sentAt = Date.now();
    return true;
  });
}

import "server-only";
import { randomUUID } from "crypto";
import { BARBERS } from "./config";
import { formatDateLong, formatTime } from "./format";
import { epoch } from "./rules";
import { read, tx } from "./store";
import type { Appointment, Reminder, ReminderKind } from "./types";
import { sendTemplate, TEMPLATES, type TemplateMessage } from "./whatsapp";

const HOUR = 3600e3;
const CLIENT_KINDS: ReminderKind[] = ["confirmation", "reminder_24h", "reminder_2h"];

/** Recordatorios que corresponden a una cita nueva. */
export function scheduleReminders(a: Appointment, now = Date.now()): Reminder[] {
  const start = epoch(a.date, a.time);
  const mk = (kind: ReminderKind, sendAt: number): Reminder => ({
    id: randomUUID(),
    appointmentId: a.id,
    kind,
    sendAt,
    status: "pending",
    attempts: 0,
  });
  const out = [mk("confirmation", now), mk("barber_new", now)];
  if (start - 24 * HOUR > now) out.push(mk("reminder_24h", start - 24 * HOUR));
  if (start - 2 * HOUR > now) out.push(mk("reminder_2h", start - 2 * HOUR));
  return out;
}

function messageFor(kind: ReminderKind, a: Appointment, barberPhone?: string): { to: string; tpl: TemplateMessage } | null {
  const first = a.clientName.split(" ")[0];
  const day = formatDateLong(a.date);
  const time = formatTime(a.time);
  const barber = BARBERS.find((b) => b.id === a.barberId)?.name ?? "tu barbero";

  if (CLIENT_KINDS.includes(kind) && !a.consent) return null;

  switch (kind) {
    case "confirmation":
      return { to: a.phone, tpl: { name: TEMPLATES.confirmation, params: [first, a.serviceName, day, time, barber] } };
    case "reminder_24h":
      return {
        to: a.phone,
        tpl: {
          name: TEMPLATES.reminder24h,
          params: [first, a.serviceName, day, time, barber],
          buttonPayloads: [`CONFIRM:${a.id}`, `CANCEL:${a.id}`],
        },
      };
    case "reminder_2h":
      return { to: a.phone, tpl: { name: TEMPLATES.reminder2h, params: [first, a.serviceName, time] } };
    case "barber_new":
    case "barber_cancel":
      if (!barberPhone) return null;
      return {
        to: barberPhone,
        tpl: {
          name: kind === "barber_new" ? TEMPLATES.barberNew : TEMPLATES.barberCancel,
          params: [a.clientName, a.serviceName, day, time],
        },
      };
  }
}

/**
 * Envía los recordatorios vencidos. Se llama desde el cron (/api/cron/reminders),
 * desde el botón del panel y justo después de reservar/cancelar.
 * Cada recordatorio se "reclama" dentro de una transacción antes de enviarse,
 * así dos ejecuciones simultáneas no duplican mensajes.
 */
export async function processReminders(): Promise<{ sent: number; failed: number; skipped: number }> {
  const now = Date.now();
  const claimed = await tx((db) => {
    const due = db.reminders.filter((r) => r.status === "pending" && r.sendAt <= now).slice(0, 50);
    due.forEach((r) => (r.status = "sending"));
    return due.map((r) => ({ ...r }));
  });

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const r of claimed) {
    const ctx = await read((db) => ({
      appt: db.appointments.find((a) => a.id === r.appointmentId),
      barberPhone: db.barbers.find((b) => b.id === db.appointments.find((a) => a.id === r.appointmentId)?.barberId)?.phone,
    }));
    const { appt } = ctx;

    const stale = appt && CLIENT_KINDS.includes(r.kind) && r.kind !== "confirmation" && epoch(appt.date, appt.time) < now;
    const notApplicable =
      !appt ||
      stale ||
      (CLIENT_KINDS.includes(r.kind) && appt.status !== "confirmed") ||
      (r.kind === "barber_new" && appt.status === "canceled");
    const msg = !notApplicable && appt ? messageFor(r.kind, appt, ctx.barberPhone) : null;

    if (!msg || !appt) {
      skipped++;
      await tx((db) => {
        const x = db.reminders.find((q) => q.id === r.id);
        if (x) x.status = "skipped";
      });
      continue;
    }

    const res = await sendTemplate(msg.to, msg.tpl);
    res.ok ? sent++ : failed++;
    await tx((db) => {
      const x = db.reminders.find((q) => q.id === r.id);
      if (x) {
        x.attempts += 1;
        if (res.ok) {
          x.status = "sent";
          x.sentAt = Date.now();
        } else if (x.attempts < 3) {
          x.status = "pending";
          x.sendAt = Date.now() + x.attempts * 5 * 60e3; // reintento con espera creciente
          x.error = res.error;
        } else {
          x.status = "failed";
          x.error = res.error;
        }
      }
      db.messageLog.push({
        id: randomUUID(),
        at: Date.now(),
        to: msg.to,
        template: msg.tpl.name,
        ok: res.ok,
        dryRun: res.dryRun,
        error: res.error,
        appointmentId: appt.id,
      });
      db.messageLog = db.messageLog.slice(-500);
    });
  }
  return { sent, failed, skipped };
}

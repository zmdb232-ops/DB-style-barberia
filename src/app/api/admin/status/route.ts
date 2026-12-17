import { gcalConfigured } from "@/lib/gcal";
import { json, requireSession } from "@/lib/guard";
import { read } from "@/lib/store";
import { whatsappLive } from "@/lib/whatsapp";

export async function GET() {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;

  const data = await read((db) => ({
    calendarConnected: db.barbers.filter((b) => (session.role === "admin" || b.id === session.id) && b.calendar).map((b) => b.id),
    pending: db.reminders.filter((r) => r.status === "pending").length,
    messages: db.messageLog
      .slice(-20)
      .reverse()
      .map((m) => ({ id: m.id, at: m.at, to: `••••${m.to.slice(-4)}`, template: m.template, ok: m.ok, dryRun: m.dryRun, error: m.error })),
  }));

  return json({
    whatsapp: { live: whatsappLive() },
    calendar: { configured: gcalConfigured(), connected: data.calendarConnected },
    pendingReminders: data.pending,
    messages: data.messages,
  });
}

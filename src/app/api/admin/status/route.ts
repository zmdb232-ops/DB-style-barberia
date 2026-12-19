import { gcalConfigured } from "@/lib/gcal";
import { json, requireSession } from "@/lib/guard";
import { siteOf } from "@/lib/site-data";
import { read } from "@/lib/store";

export async function GET() {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;

  const now = Date.now();
  const data = await read((db) => ({
    whatsapp: siteOf(db).whatsapp,
    calendarConnected: db.barbers.filter((b) => (session.role === "admin" || b.id === session.id) && b.calendar).map((b) => b.id),
    dueReminders: db.reminders.filter((r) => {
      if (r.status !== "pending" || r.sendAt > now) return false;
      const a = db.appointments.find((x) => x.id === r.appointmentId);
      return a && a.status === "confirmed" && (session.role === "admin" || a.barberId === session.id);
    }).length,
  }));

  return json({ calendar: { configured: gcalConfigured(), connected: data.calendarConnected }, dueReminders: data.dueReminders, whatsapp: data.whatsapp });
}

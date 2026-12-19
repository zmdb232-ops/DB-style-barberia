import { after } from "next/server";
import { afterCancel, cancelAppointment, markClientConfirmed, setStatus } from "@/lib/booking";
import { createCalendarEvent } from "@/lib/gcal";
import { err, json, readJson, requireSession } from "@/lib/guard";
import { read } from "@/lib/store";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;
  const { id } = await params;

  const body = await readJson<{ action?: unknown }>(req);
  const action = body?.action;
  if (action !== "cancel" && action !== "complete" && action !== "noshow" && action !== "confirm" && action !== "calendar") return err(400, "Acción inválida");

  const appt = await read((db) => db.appointments.find((a) => a.id === id));
  if (!appt) return err(404, "Cita no encontrada");
  if (session.role === "barber" && appt.barberId !== session.id) return err(403, "No puedes modificar citas de otro barbero");

  if (action === "cancel") {
    const r = await cancelAppointment({ id, by: "staff" });
    if (!r.ok) return err(r.status, r.error);
    after(() => afterCancel(r.data));
    return json({ item: r.data });
  }
  if (action === "calendar") {
    // Reenviar una cita que no llegó al calendario.
    if (appt.status !== "confirmed") return err(409, "Esta cita ya no está activa");
    const problem = appt.calendarEventId ? null : await createCalendarEvent(appt);
    if (problem) return err(502, problem);
    return json({ item: await read((db) => db.appointments.find((a) => a.id === id)) });
  }
  if (action === "confirm") {
    const c = await markClientConfirmed(id);
    return c.ok ? json({ item: c.data }) : err(c.status, c.error);
  }
  const r = await setStatus(id, action === "complete" ? "completed" : "no_show");
  if (!r.ok) return err(r.status, r.error);
  return json({ item: r.data });
}

import { after } from "next/server";
import { afterCancel, cancelAppointment, setStatus } from "@/lib/booking";
import { err, json, readJson, requireSession } from "@/lib/guard";
import { read } from "@/lib/store";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;
  const { id } = await params;

  const body = await readJson<{ action?: unknown }>(req);
  const action = body?.action;
  if (action !== "cancel" && action !== "complete" && action !== "noshow") return err(400, "Acción inválida");

  const appt = await read((db) => db.appointments.find((a) => a.id === id));
  if (!appt) return err(404, "Cita no encontrada");
  if (session.role === "barber" && appt.barberId !== session.id) return err(403, "No puedes modificar citas de otro barbero");

  if (action === "cancel") {
    const r = await cancelAppointment({ id, by: "staff" });
    if (!r.ok) return err(r.status, r.error);
    after(() => afterCancel(r.data));
    return json({ item: r.data });
  }
  const r = await setStatus(id, action === "complete" ? "completed" : "no_show");
  if (!r.ok) return err(r.status, r.error);
  return json({ item: r.data });
}

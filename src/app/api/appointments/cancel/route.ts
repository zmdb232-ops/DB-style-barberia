import { after } from "next/server";
import { afterCancel, cancelAppointment } from "@/lib/booking";
import { err, json, readJson } from "@/lib/guard";

export async function POST(req: Request) {
  const body = await readJson<{ token?: unknown }>(req);
  if (!body || typeof body.token !== "string") return err(400, "Solicitud inválida");

  const result = await cancelAppointment({ token: body.token, by: "client" });
  if (!result.ok) return err(result.status, result.error);
  after(() => afterCancel(result.data));
  return json({ ok: true });
}

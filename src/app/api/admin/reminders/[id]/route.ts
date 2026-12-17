import { err, json, readJson, requireSession } from "@/lib/guard";
import { markReminder } from "@/lib/reminders";

/** Marca un mensaje como enviado (se abrió en WhatsApp) u omitido. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;
  const { id } = await params;

  const body = await readJson<{ action?: unknown }>(req);
  if (body?.action !== "sent" && body?.action !== "skip") return err(400, "Acción inválida");
  const ok = await markReminder(id, body.action === "sent" ? "sent" : "skipped", session.role === "barber" ? session.id : undefined);
  return ok ? json({ ok: true }) : err(404, "Mensaje no encontrado");
}

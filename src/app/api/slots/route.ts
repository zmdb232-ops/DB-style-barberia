import { BARBERS } from "@/lib/config";
import { slotsFor } from "@/lib/booking";
import { err, json } from "@/lib/guard";
import { getService, isValidDate } from "@/lib/rules";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const date = q.get("date");
  const service = q.get("service") ?? "";
  const barber = q.get("barber") ?? "";
  if (!isValidDate(date) || !getService(service) || !BARBERS.some((b) => b.id === barber)) return err(400, "Parámetros inválidos");
  return json({ slots: await slotsFor(date, service, barber) });
}

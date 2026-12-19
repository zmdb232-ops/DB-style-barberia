import { slotsFor } from "@/lib/booking";
import { err, json } from "@/lib/guard";
import { isValidDate } from "@/lib/rules";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const date = q.get("date");
  if (!isValidDate(date)) return err(400, "Parámetros inválidos");
  const slots = await slotsFor(date, q.get("service") ?? "", q.get("barber") ?? "");
  return slots ? json({ slots }) : err(400, "Parámetros inválidos");
}

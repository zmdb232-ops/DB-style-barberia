import { err, json, requireSession } from "@/lib/guard";
import { isValidDate } from "@/lib/rules";
import { barberName } from "@/lib/site-data";
import { read } from "@/lib/store";

export async function GET(req: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;

  const date = new URL(req.url).searchParams.get("date");
  if (!isValidDate(date)) return err(400, "Fecha inválida");

  const items = await read((db) =>
    db.appointments
      .filter((a) => a.date === date && (session.role === "admin" || a.barberId === session.id))
      .sort((a, b) => a.time.localeCompare(b.time))
      .map((a) => ({ ...a, barberName: barberName(db, a.barberId) })),
  );
  return json({ items });
}

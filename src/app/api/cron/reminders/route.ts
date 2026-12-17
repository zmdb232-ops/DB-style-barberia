import { safeEqual } from "@/lib/auth";
import { err, json } from "@/lib/guard";
import { processReminders } from "@/lib/reminders";

/** Llamar cada 5–10 min con: Authorization: Bearer <CRON_SECRET> */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) return err(401, "No autorizado");
  return json(await processReminders());
}

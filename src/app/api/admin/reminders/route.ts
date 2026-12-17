import { err, json, requireSession } from "@/lib/guard";
import { listReminders } from "@/lib/reminders";

export async function GET(req: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;
  const origin = process.env.APP_URL ?? new URL(req.url).origin;
  return json({ items: await listReminders(origin, session.role === "barber" ? session.id : undefined) });
}

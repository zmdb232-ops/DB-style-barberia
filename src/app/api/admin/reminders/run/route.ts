import { json, requireSession } from "@/lib/guard";
import { processReminders } from "@/lib/reminders";

export async function POST() {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  return json(await processReminders());
}

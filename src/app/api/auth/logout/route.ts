import { clearSession } from "@/lib/auth";
import { json } from "@/lib/guard";

export async function POST() {
  await clearSession();
  return json({ ok: true });
}

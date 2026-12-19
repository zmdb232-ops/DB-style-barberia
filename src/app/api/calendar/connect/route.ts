import { NextResponse } from "next/server";
import { sign } from "@/lib/auth";
import { authUrl, gcalConfigured } from "@/lib/gcal";
import { err, requireSession } from "@/lib/guard";
import { read } from "@/lib/store";

/** Inicia el OAuth de Google Calendar para un barbero. */
export async function GET(req: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;
  if (!gcalConfigured()) return err(503, "Google Calendar no está configurado (GOOGLE_CLIENT_ID/SECRET)");

  const requested = new URL(req.url).searchParams.get("barber");
  const barberId = session.role === "barber" ? session.id : (requested ?? "");
  if (!(await read((db) => db.barbers.some((b) => b.id === barberId)))) return err(400, "Barbero inválido");

  const state = sign({ barberId, uid: session.id, exp: Date.now() + 10 * 60e3 });
  return NextResponse.redirect(authUrl(state));
}

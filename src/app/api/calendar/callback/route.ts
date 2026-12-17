import { NextResponse } from "next/server";
import { getSession, verify } from "@/lib/auth";
import { exchangeCode } from "@/lib/gcal";
import { tx } from "@/lib/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (status: "ok" | "error") => NextResponse.redirect(new URL(`/admin?calendar=${status}`, url.origin));

  const session = await getSession();
  const state = verify<{ barberId: string; uid: string; exp: number }>(url.searchParams.get("state"));
  const code = url.searchParams.get("code");
  if (!session || !state || state.uid !== session.id || !code) return back("error");

  const { ok, json } = await exchangeCode(code);
  if (!ok || !json.refresh_token) return back("error");

  const saved = await tx((db) => {
    const b = db.barbers.find((x) => x.id === state.barberId);
    if (!b) return false;
    b.calendar = { refreshToken: json.refresh_token as string, connectedAt: Date.now() };
    return true;
  });
  return back(saved ? "ok" : "error");
}

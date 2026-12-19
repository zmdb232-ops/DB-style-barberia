import "server-only";
import { NextResponse } from "next/server";
import { getSession, type Session } from "./auth";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const err = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Devuelve la sesión o una respuesta 401 lista para retornar. */
export async function requireSession(): Promise<{ session: Session } | { response: NextResponse }> {
  const session = await getSession();
  return session ? { session } : { response: err(401, "No autorizado") };
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as T) : null;
  } catch {
    return null;
  }
}

export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

export async function requireAdmin() {
  const auth = await requireSession();
  if ("response" in auth) return auth;
  return auth.session.role === "admin" ? auth : { response: err(403, "Solo el administrador puede hacer esto") };
}

import "server-only";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "dbs_session";
const SESSION_TTL_MS = 12 * 3600e3;

export interface Session {
  role: "admin" | "barber";
  /** "admin" o el id del barbero. */
  id: string;
  name: string;
  exp: number;
}

function secret() {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET (16+ caracteres) es obligatorio en producción");
  return "dev-only-insecure-secret";
}

const b64 = (s: string) => Buffer.from(s).toString("base64url");

/** Firma un objeto JSON (cookie de sesión, `state` de OAuth…). */
export function sign(payload: object): string {
  const body = b64(JSON.stringify(payload));
  const mac = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verify<T extends { exp: number }>(token: string | undefined | null): T | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString()) as T;
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = scryptSync(password, salt, 64);
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Comparación en tiempo constante de dos strings (vía hash). */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  return verify<Session>(jar.get(SESSION_COOKIE)?.value);
}

export async function setSession(s: Omit<Session, "exp">) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, sign({ ...s, exp: Date.now() + SESSION_TTL_MS }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Límite simple de intentos de login por clave (IP+usuario). Se reinicia con el servidor. */
const attempts = new Map<string, { count: number; reset: number }>();
export function loginRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.reset < now) {
    attempts.set(key, { count: 1, reset: now + 15 * 60e3 });
    return false;
  }
  entry.count += 1;
  return entry.count > 5;
}
export const loginSucceeded = (key: string) => attempts.delete(key);

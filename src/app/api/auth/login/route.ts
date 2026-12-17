import { loginRateLimited, loginSucceeded, safeEqual, setSession, verifyPassword } from "@/lib/auth";
import { clientIp, err, json, readJson } from "@/lib/guard";
import { read } from "@/lib/store";

export async function POST(req: Request) {
  const body = await readJson<{ role?: unknown; user?: unknown; password?: unknown }>(req);
  if (!body || typeof body.user !== "string" || typeof body.password !== "string") return err(400, "Solicitud inválida");
  const role = body.role === "barber" ? "barber" : "admin";
  const user = body.user.trim().toLowerCase();

  const key = `${clientIp(req)}:${role}:${user}`;
  if (loginRateLimited(key)) return err(429, "Demasiados intentos. Espera 15 minutos.");

  if (role === "admin") {
    const u = process.env.ADMIN_USER?.toLowerCase();
    const p = process.env.ADMIN_PASSWORD;
    if (!u || !p || !safeEqual(user, u) || !safeEqual(body.password, p)) return err(401, "Credenciales incorrectas");
    loginSucceeded(key);
    await setSession({ role: "admin", id: "admin", name: "Administrador" });
    return json({ ok: true });
  }

  const barber = await read((db) => db.barbers.find((b) => b.username.toLowerCase() === user));
  if (!barber || !barber.passwordHash || !verifyPassword(body.password, barber.passwordHash)) return err(401, "Credenciales incorrectas");
  loginSucceeded(key);
  await setSession({ role: "barber", id: barber.id, name: barber.username });
  return json({ ok: true });
}

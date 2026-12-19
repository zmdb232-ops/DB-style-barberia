import { loginRateLimited, loginSucceeded, setSession } from "@/lib/auth";
import { clientIp, err, json, readJson } from "@/lib/guard";
import { loginAvailable, loginUser } from "@/lib/store";

export async function POST(req: Request) {
  const body = await readJson<{ role?: unknown; user?: unknown; password?: unknown }>(req);
  if (!body || typeof body.user !== "string" || typeof body.password !== "string" || body.password.length > 72)
    return err(400, "Solicitud inválida");
  const role = body.role === "barber" ? "barber" : "admin";
  const user = body.user.trim().toLowerCase();

  const key = `${clientIp(req)}:${role}:${user}`;
  if (loginRateLimited(key)) return err(429, "Demasiados intentos. Espera 15 minutos.");
  if (!loginAvailable()) return err(503, "El acceso al panel requiere Supabase configurado.");

  const found = await loginUser(user, body.password);
  if (!found || found.role !== role) return err(401, "Credenciales incorrectas");
  loginSucceeded(key);

  if (found.role === "admin") await setSession({ role: "admin", id: "admin", name: "Administrador" });
  else await setSession({ role: "barber", id: found.barber_id!, name: found.username });
  return json({ ok: true });
}

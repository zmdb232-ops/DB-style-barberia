import { cleanBarber, userError } from "@/lib/barbers";
import { err, json, readJson, requireAdmin } from "@/lib/guard";
import { barberUsernames, read, saveBarberUser, tx } from "@/lib/store";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  const body = await readJson(req);
  if (!body) return err(400, "Solicitud inválida");

  let input: ReturnType<typeof cleanBarber>;
  try {
    input = cleanBarber(body);
  } catch (e) {
    return err(400, (e as Error).message);
  }
  if (!(await read((db) => db.barbers.some((b) => b.id === id)))) return err(404, "Barbero no encontrado");

  // Usuario / contraseña primero: si fallan no se guarda nada más.
  const current = (await barberUsernames())[id];
  if (input.password || (input.username && input.username !== current)) {
    const username = input.username ?? current;
    if (!username) return err(400, "Escribe un nombre de usuario");
    try {
      await saveBarberUser(id, username, input.password);
    } catch (e) {
      return err(409, userError(e));
    }
  }

  const error = await tx((db) => {
    const b = db.barbers.find((x) => x.id === id)!;
    if (body.active === false && !db.barbers.some((x) => x.id !== id && x.active)) return "Debe quedar al menos un barbero activo";
    if (input.name) b.name = input.name;
    if (input.title) b.title = input.title;
    if (input.phone !== undefined) b.phone = input.phone || undefined;
    if (input.photo) b.photo = input.photo;
    if (typeof body.active === "boolean") b.active = body.active;
    return null;
  });
  return error ? err(409, error) : json({ ok: true });
}

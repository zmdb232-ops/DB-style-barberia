import { cleanBarber, listBarbers, userError } from "@/lib/barbers";
import { err, json, readJson, requireAdmin, requireSession } from "@/lib/guard";
import { saveBarberUser, tx } from "@/lib/store";

export async function GET() {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;
  return json({ items: await listBarbers(session.role === "barber" ? session.id : undefined) });
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  if (!body) return err(400, "Solicitud inválida");

  let input: ReturnType<typeof cleanBarber>;
  try {
    input = cleanBarber(body);
  } catch (e) {
    return err(400, (e as Error).message);
  }
  const { name, username, password } = input;
  if (!name || !username || !password) return err(400, "Nombre, usuario y contraseña son obligatorios");

  const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "barbero";
  const id = await tx((db) => {
    let id = slug;
    for (let n = 2; db.barbers.some((b) => b.id === id); n++) id = `${slug}-${n}`;
    db.barbers.push({ id, name, title: input.title ?? "Barbero", phone: input.phone || undefined, photo: input.photo || undefined, active: true });
    return id;
  });

  try {
    await saveBarberUser(id, username, password);
  } catch (e) {
    // Sin usuario no sirve el perfil: se deshace.
    await tx((db) => {
      db.barbers = db.barbers.filter((b) => b.id !== id);
    });
    return err(409, userError(e));
  }
  return json({ id }, 201);
}

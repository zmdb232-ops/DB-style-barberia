import { randomUUID } from "crypto";
import { err, json, requireAdmin } from "@/lib/guard";
import { uploadPhoto } from "@/lib/store";

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof Blob) || file.size > 4 * 1024 * 1024) return err(400, "Sube una imagen de máximo 4 MB");
  const bytes = await file.arrayBuffer();
  const head = new Uint8Array(bytes.slice(0, 3));
  if (head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) return err(400, "La imagen debe ser JPG");

  try {
    return json({ url: await uploadPhoto(bytes, `${randomUUID()}.jpg`) }, 201);
  } catch (e) {
    console.error("[upload]", e);
    return err(502, "No se pudo subir la foto. ¿Ejecutaste actualizacion-panel.sql en Supabase?");
  }
}

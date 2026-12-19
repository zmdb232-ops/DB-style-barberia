import { err, json, readJson, requireAdmin } from "@/lib/guard";
import { cleanSite } from "@/lib/site";
import { siteOf } from "@/lib/site-data";
import { read, tx } from "@/lib/store";

export async function GET() {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;
  return json({ site: await read(siteOf) });
}

export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  if (!body) return err(400, "Solicitud inválida");

  let changes: ReturnType<typeof cleanSite>;
  try {
    changes = cleanSite(body);
  } catch (e) {
    return err(400, (e as Error).message);
  }

  const site = await tx((db) => {
    const row = db.settings.find((s) => s.id === "site");
    if (row) row.data = { ...row.data, ...changes };
    else db.settings.push({ id: "site", data: changes });
    return siteOf(db);
  });
  return json({ site });
}

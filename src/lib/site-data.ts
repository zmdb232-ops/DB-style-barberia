import "server-only";
import { BARBERS, type BarberPublic } from "./config";
import { DEFAULT_SITE, mergeSite, type Site } from "./site";
import { readPublic } from "./store";
import type { DB } from "./types";

export const siteOf = (db: DB): Site => mergeSite(db.settings?.find((s) => s.id === "site")?.data);

export const barberName = (db: DB, id: string) => db.barbers.find((b) => b.id === id)?.name || BARBERS.find((b) => b.id === id)?.name || "Barbero";

/** Barberos activos tal como se muestran al público. */
export const publicBarbers = (db: DB): BarberPublic[] =>
  db.barbers
    .filter((b) => b.active !== false)
    .map((b) => ({ id: b.id, name: barberName(db, b.id), role: b.title || "Barbero", photo: b.photo || `/images/barbero-${b.id}.jpg` }))
    .sort((a, b) => a.name.localeCompare(b.name));

/** Para las páginas públicas: si la base falla, la web sigue mostrándose con los valores por defecto. */
export async function getPublic(): Promise<{ site: Site; barbers: BarberPublic[] }> {
  try {
    const db = await readPublic();
    return { site: siteOf(db), barbers: publicBarbers(db) };
  } catch (e) {
    console.error("[site]", e);
    return { site: DEFAULT_SITE, barbers: BARBERS };
  }
}

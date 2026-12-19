/**
 * Contenido editable desde el panel (pestaña "Página"). Los valores de config.ts son solo el punto de partida.
 * Seguro para usar en servidor y navegador.
 */
import { BUSINESS, GALLERY, RULES, SERVICES, type DayHours, type Service } from "./config";
import { normalizePhone } from "./phone";

export interface Site {
  tagline: string;
  address: string;
  whatsapp: string; // 57XXXXXXXXXX
  services: Service[];
  gallery: string[]; // URLs
  hours: Record<number, DayHours | null>; // 0 = domingo
  closedDates: string[]; // YYYY-MM-DD
}

export const DEFAULT_SITE: Site = {
  tagline: BUSINESS.tagline,
  address: BUSINESS.address,
  whatsapp: BUSINESS.whatsapp,
  services: SERVICES,
  gallery: GALLERY,
  hours: RULES.hours,
  closedDates: RULES.closedDates,
};

export const mergeSite = (data?: Partial<Site>): Site => ({ ...DEFAULT_SITE, ...data });

export const DAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

const isTime = (t: unknown): t is string => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const text = (v: unknown, max: number, what: string) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s || s.length > max) throw new Error(`${what}: escribe entre 1 y ${max} caracteres`);
  return s;
};
const int = (v: unknown, min: number, max: number, what: string) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${what}: número entre ${min} y ${max}`);
  return n;
};

/** Valida lo que llega del panel. Solo cambia las secciones presentes; lanza Error con un mensaje claro. */
export function cleanSite(input: Record<string, unknown>): Partial<Site> {
  const out: Partial<Site> = {};

  if ("tagline" in input) out.tagline = text(input.tagline, 80, "Frase principal");
  if ("address" in input) out.address = text(input.address, 120, "Dirección");
  if ("whatsapp" in input) {
    const phone = normalizePhone(String(input.whatsapp));
    if (!phone) throw new Error("WhatsApp: escribe un celular colombiano de 10 dígitos");
    out.whatsapp = phone;
  }

  if ("services" in input) {
    const list = Array.isArray(input.services) ? (input.services as Record<string, unknown>[]) : [];
    if (!list.length || list.length > 30) throw new Error("Debe haber entre 1 y 30 servicios");
    const ids = new Set<string>();
    out.services = list.map((s) => {
      const name = text(s.name, 50, "Nombre del servicio");
      const id = typeof s.id === "string" && /^[a-z0-9-]{1,60}$/.test(s.id) ? s.id : "";
      if (!id || ids.has(id)) throw new Error(`Servicio repetido o sin identificador: ${name}`);
      ids.add(id);
      return {
        id,
        name,
        description: typeof s.description === "string" ? s.description.trim().slice(0, 140) : "",
        price: int(s.price, 0, 2_000_000, `Precio de ${name}`),
        durationMin: int(s.durationMin, 10, 240, `Duración de ${name}`),
      };
    });
  }

  if ("gallery" in input) {
    const list = Array.isArray(input.gallery) ? input.gallery : [];
    // Solo imágenes propias: subidas al almacenamiento o las de /public/images.
    out.gallery = list.filter((u): u is string => typeof u === "string" && /^(\/images\/|https:\/\/[a-z0-9]+\.supabase\.co\/storage\/)/.test(u)).slice(0, 24);
  }

  if ("hours" in input) {
    const raw = (input.hours ?? {}) as Record<string, DayHours | null>;
    const hours: Site["hours"] = {};
    for (let d = 0; d < 7; d++) {
      const h = raw[d];
      if (!h) {
        hours[d] = null;
        continue;
      }
      if (!isTime(h.open) || !isTime(h.close) || h.open >= h.close) throw new Error(`${DAY_NAMES[d]}: revisa apertura y cierre`);
      const breaks = (h.breaks ?? []).slice(0, 3).map((b) => {
        if (!isTime(b.from) || !isTime(b.to) || b.from >= b.to) throw new Error(`${DAY_NAMES[d]}: revisa el descanso`);
        return { from: b.from, to: b.to };
      });
      hours[d] = { open: h.open, close: h.close, breaks };
    }
    out.hours = hours;
  }

  if ("closedDates" in input) {
    const list = Array.isArray(input.closedDates) ? input.closedDates : [];
    out.closedDates = [...new Set(list.filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(0, 100);
  }

  return out;
}

const t12 = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "p. m." : "a. m."}`;
};

/** Agrupa días seguidos con el mismo horario: "Lunes a viernes · 9:00 a. m. – 7:00 p. m." */
export function hoursLabel(hours: Site["hours"]) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const label = (d: number) => {
    const h = hours[d];
    return h ? `${t12(h.open)} – ${t12(h.close)}` : "Cerrado";
  };
  const groups: { from: number; to: number; hours: string }[] = [];
  for (const d of order) {
    const last = groups[groups.length - 1];
    if (last && last.hours === label(d)) last.to = d;
    else groups.push({ from: d, to: d, hours: label(d) });
  }
  return groups.map((g) => ({
    days: g.from === g.to ? DAY_NAMES[g.from] : `${DAY_NAMES[g.from]} a ${DAY_NAMES[g.to].toLowerCase()}`,
    hours: g.hours,
  }));
}

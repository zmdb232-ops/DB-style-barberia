/**
 * Configuración central y REGLAS DE NEGOCIO de DBStyle.
 * Todo lo que el dueño pueda querer cambiar vive aquí.
 */

export const TZ = "America/Bogota";
/** Colombia no usa horario de verano: el offset es fijo. */
export const TZ_OFFSET = "-05:00";

export const BUSINESS = {
  name: "DBStyle",
  tagline: "Estilo que habla por ti",
  city: "Medellín",
  address: "Medellín, Antioquia", // TODO: dirección exacta
  whatsapp: process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP ?? "573000000000",
};

export interface Service {
  id: string;
  name: string;
  description: string;
  price: number; // COP
  durationMin: number;
}

export const SERVICES: Service[] = [
  { id: "clasico", name: "Corte clásico", description: "Corte a tijera y máquina, acabado limpio.", price: 20000, durationMin: 30 },
  { id: "degradado", name: "Corte degradado", description: "Fade preciso con perfilado.", price: 25000, durationMin: 40 },
  { id: "corte-barba", name: "Corte + barba", description: "El servicio completo: corte y barba perfilada.", price: 28000, durationMin: 50 },
  { id: "barba", name: "Solo barba", description: "Perfilado y toalla caliente.", price: 12000, durationMin: 20 },
  { id: "mascarilla", name: "Mascarilla", description: "Limpieza facial express.", price: 6000, durationMin: 20 },
];

export interface BarberPublic {
  id: string;
  name: string;
  role: string;
  photo: string;
}

export const BARBERS: BarberPublic[] = [
  { id: "david", name: "David", role: "Barbero principal", photo: "/images/barbero-david.jpg" },
];

export const GALLERY = Array.from({ length: 6 }, (_, i) => `/images/galeria-${i + 1}.jpg`);

export interface DayHours {
  open: string; // HH:MM
  close: string; // HH:MM
  breaks: { from: string; to: string }[];
}

export const RULES = {
  /** Cada cuántos minutos arranca un turno en la parrilla. */
  slotStepMin: 30,
  /** Margen de limpieza/preparación entre dos citas del mismo barbero. */
  bufferMin: 10,
  /** No se puede reservar con menos de X minutos de anticipación. */
  minLeadMin: 60,
  /** No se puede reservar más allá de X días. */
  maxAdvanceDays: 30,
  /** Máximo de citas futuras activas por teléfono (evita acaparar turnos). */
  maxActivePerPhone: 2,
  /** El cliente solo puede cancelar por sí mismo hasta X minutos antes. */
  cancelLimitMin: 120,
  /** Fechas cerradas (festivos, vacaciones) en formato YYYY-MM-DD. */
  closedDates: [] as string[],
  /** 0 = domingo … 6 = sábado. null = cerrado. */
  hours: {
    0: null,
    1: { open: "09:00", close: "19:00", breaks: [{ from: "13:00", to: "14:00" }] },
    2: { open: "09:00", close: "19:00", breaks: [{ from: "13:00", to: "14:00" }] },
    3: { open: "09:00", close: "19:00", breaks: [{ from: "13:00", to: "14:00" }] },
    4: { open: "09:00", close: "19:00", breaks: [{ from: "13:00", to: "14:00" }] },
    5: { open: "09:00", close: "19:00", breaks: [{ from: "13:00", to: "14:00" }] },
    6: { open: "09:00", close: "17:00", breaks: [] },
  } as Record<number, DayHours | null>,
};

export const HOURS_LABEL = [
  { days: "Lunes a viernes", hours: "9:00 a.m. – 7:00 p.m." },
  { days: "Sábados", hours: "9:00 a.m. – 5:00 p.m." },
  { days: "Domingos", hours: "Cerrado" },
];

import { TZ, TZ_OFFSET } from "./config";

const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
export const formatPrice = (n: number) => cop.format(n);

const noon = (date: string) => new Date(`${date}T12:00:00${TZ_OFFSET}`);

export const formatDateLong = (date: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(noon(date));

export const formatWeekdayShort = (date: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: TZ, weekday: "short" }).format(noon(date)).replace(".", "");

export const formatDayNumber = (date: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: TZ, day: "numeric" }).format(noon(date));

export const formatMonthShort = (date: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: TZ, month: "short" }).format(noon(date)).replace(".", "");

/** "14:30" -> "2:30 p. m." */
export const formatTime = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "p. m." : "a. m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
};

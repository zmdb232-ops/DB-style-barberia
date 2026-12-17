/**
 * Normaliza un celular colombiano a formato internacional sin "+": 57XXXXXXXXXX.
 * Acepta "300 123 4567", "+57 300 123 4567", "573001234567", etc.
 * Devuelve null si no es un celular válido (10 dígitos que empiezan por 3).
 */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (/^3\d{9}$/.test(digits)) return `57${digits}`;
  if (/^57(3\d{9})$/.test(digits)) return digits;
  return null;
}

export const formatPhone = (phone: string) => {
  const n = phone.replace(/^57/, "");
  return `+57 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
};

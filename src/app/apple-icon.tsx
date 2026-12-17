import { iconImage } from "@/lib/icon-image";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ícono que usa iOS al "Añadir a pantalla de inicio". */
export default function AppleIcon() {
  return iconImage(180);
}

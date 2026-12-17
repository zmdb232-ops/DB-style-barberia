import type { MetadataRoute } from "next";

/** Permite "Añadir a pantalla de inicio" en Android y (con las metaetiquetas del layout) en iOS. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DBStyle Barbería",
    short_name: "DBStyle",
    description: "Reserva tu cita en DBStyle, Medellín.",
    start_url: "/reservar",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0b0b",
    theme_color: "#0b0b0b",
    lang: "es",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512?maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Agendar cita", url: "/reservar" }],
  };
}

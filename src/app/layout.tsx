import "@fontsource-variable/dm-sans";
import "@fontsource-variable/playfair-display";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "DBStyle | Barbería en Medellín",
  description: "Reserva tu cita en DBStyle. Cortes, barba y cuidado personal en Medellín. Recordatorios por WhatsApp.",
  applicationName: "DBStyle",
  // iOS: modo "app" al añadir a la pantalla de inicio
  appleWebApp: { capable: true, title: "DBStyle", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // usa toda la pantalla incluido el notch; el CSS respeta las safe-areas
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

import Link from "next/link";
import { Logo } from "@/components/Logo";
import { BUSINESS } from "@/lib/config";
import { getPublic } from "@/lib/site-data";

export const metadata = { title: "Política de privacidad | DBStyle" };

const H = ({ children }: { children: React.ReactNode }) => (
  <h2 className="display" style={{ fontSize: "var(--fs-lg)", marginTop: 32 }}>{children}</h2>
);

export const dynamic = "force-dynamic";

export default async function PrivacidadPage() {
  const { site } = await getPublic();
  return (
    <main className="container-narrow safe-top" style={{ paddingBottom: 56 }}>
      <Link href="/"><Logo size="1.25rem" /></Link>
      <h1 className="display" style={{ fontSize: "var(--fs-2xl)", marginTop: 24 }}>Política de privacidad</h1>
      <p className="muted">Última actualización: 19 de diciembre de 2026</p>

      <div className="stack">
        <p>
          {BUSINESS.name} es una barbería en {BUSINESS.city}, Colombia. Esta política explica qué datos tratamos al reservar en
          este sitio, conforme a la Ley 1581 de 2012 de protección de datos personales.
        </p>

        <H>Qué datos recogemos</H>
        <p>Tu nombre, tu número de celular, el servicio, barbero, fecha y hora de tu cita, y si aceptas recibir mensajes por WhatsApp.</p>

        <H>Para qué los usamos</H>
        <p>
          Para agendar, modificar o cancelar tu cita y, si lo aceptas, enviarte la confirmación y recordatorios por WhatsApp.
          No vendemos tus datos ni los usamos para publicidad de terceros.
        </p>

        <H>Con quién se procesan</H>
        <p>
          Los datos se guardan en Supabase (base de datos) y el sitio se aloja en Vercel. Los mensajes se envían desde WhatsApp por
          una persona de la barbería. Si el barbero conecta su Google Calendar, cada cita crea en su calendario un evento con tu
          nombre, teléfono, servicio y horario.
        </p>

        <H>Uso de Google Calendar</H>
        <p>
          Solo el personal de la barbería conecta su cuenta de Google. Pedimos el permiso <code>calendar.events</code> y lo usamos
          únicamente para crear y eliminar los eventos de las citas. No usamos los demás eventos del calendario. Guardamos el token de
          acceso para mantener la conexión; puede revocarse en cualquier momento en{" "}
          <a className="gold" href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.
        </p>
        <p>
          El uso de la información recibida de las APIs de Google cumple la{" "}
          <a className="gold" href="https://developers.google.com/terms/api-services-user-data-policy">
            Política de datos de usuario de los servicios de API de Google
          </a>
          , incluidos los requisitos de uso limitado.
        </p>

        <H>Cuánto tiempo y tus derechos</H>
        <p>
          Conservamos los datos mientras sean necesarios para gestionar las citas. Puedes pedir conocer, corregir o eliminar tus datos,
          o retirar tu autorización, escribiéndonos por WhatsApp al{" "}
          <a className="gold" href={`https://wa.me/${site.whatsapp}`}>+{site.whatsapp}</a>.
        </p>
      </div>
    </main>
  );
}

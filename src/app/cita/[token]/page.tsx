import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelButton } from "@/components/CancelButton";
import { Logo } from "@/components/Logo";
import { canClientCancel, findByToken } from "@/lib/booking";
import { RULES } from "@/lib/config";
import { formatDateLong, formatPrice, formatTime } from "@/lib/format";
import { googleCalendarLink } from "@/lib/ics";
import { rescheduleMessage, waLink } from "@/lib/messages";
import { getPublic } from "@/lib/site-data";

export const metadata = { title: "Tu cita | DBStyle", robots: { index: false } };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = {
  confirmed: "Confirmada",
  completed: "Completada",
  canceled: "Cancelada",
  no_show: "No asistió",
};

export default async function CitaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const appt = await findByToken(token);
  if (!appt) notFound();

  const { site, barbers } = await getPublic();
  const barber = barbers.find((b) => b.id === appt.barberId);
  const active = appt.status === "confirmed";

  return (
    <main className="container-narrow" style={{ paddingBlock: 40 }}>
      <header style={{ textAlign: "center", marginBottom: 24 }}>
        <Link href="/"><Logo size="1.25rem" /></Link>
      </header>
      <div className="card stack">
        <div className="row-between">
          <h1 className="display" style={{ fontSize: "var(--fs-xl)" }}>Tu cita</h1>
          <span className={`badge badge-${appt.status}`}>{STATUS[appt.status]}</span>
        </div>
        <div>
          <p style={{ fontWeight: 700 }}>{appt.serviceName} · <span className="price">{formatPrice(appt.price)}</span></p>
          <p className="gold" style={{ textTransform: "capitalize" }}>{formatDateLong(appt.date)} · {formatTime(appt.time)}</p>
          <p className="muted">con {barber?.name ?? "tu barbero"} · {appt.durationMin} min</p>
        </div>

        {active && (
          <>
            <a className="btn btn-primary btn-block" href={googleCalendarLink(appt, site.address)} target="_blank" rel="noopener noreferrer">Añadir a Google Calendar</a>
            <a className="btn btn-ghost btn-block" href={`/api/ics/${appt.manageToken}`}>Descargar .ics</a>
            <a className="btn btn-ghost btn-block" href={waLink(site.whatsapp, rescheduleMessage(appt))} target="_blank" rel="noopener noreferrer">Reprogramar por WhatsApp</a>
            {canClientCancel(appt) ? (
              <CancelButton token={appt.manageToken} />
            ) : (
              <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>
                Las cancelaciones se hacen hasta {RULES.cancelLimitMin / 60} horas antes. Si no puedes asistir, escríbenos por WhatsApp.
              </p>
            )}
          </>
        )}
        <Link href="/reservar" className="link-back" style={{ justifyContent: "center" }}>Reservar otra cita</Link>
      </div>
    </main>
  );
}

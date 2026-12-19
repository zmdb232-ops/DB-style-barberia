"use client";

import { useEffect, useState } from "react";
import type { BarberInfo } from "@/lib/barbers";
import { api } from "@/lib/client-api";
import { formatPhone } from "@/lib/phone";
import { IconCalendar, IconWhatsApp } from "../Icons";
import { Skeleton } from "../Skeleton";

interface Status {
  calendar: { configured: boolean };
  whatsapp: string;
}

export function Connections({ role }: { role: "admin" | "barber" }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [barbers, setBarbers] = useState<BarberInfo[] | null>(null);

  useEffect(() => {
    void api<Status>("/api/admin/status").then((r) => r.ok && setStatus(r.data));
    void api<{ items: BarberInfo[] }>("/api/admin/barbers").then((r) => r.ok && setBarbers(r.data.items.filter((b) => b.active)));
  }, []);

  return (
    <div className="grid-cards">
      <div className="card stack">
        <p className="eyebrow row"><IconWhatsApp width={16} height={16} /> WhatsApp</p>
        {!status ? <Skeleton h={48} /> : <p className="display" style={{ fontSize: "var(--fs-xl)" }}>{formatPhone(status.whatsapp)}</p>}
        <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>
          Los mensajes se preparan solos: ábrelos en la pestaña Mensajes y pulsa enviar.{role === "admin" && " El número se cambia en Página."}
        </p>
        {status && <a className="btn btn-ghost btn-sm" href={`https://wa.me/${status.whatsapp}`} target="_blank" rel="noopener noreferrer">Abrir chat</a>}
      </div>

      <div className="card stack">
        <p className="eyebrow row"><IconCalendar width={16} height={16} /> Google Calendar</p>
        {(!status || !barbers) && <Skeleton h={80} />}
        {status && !status.calendar.configured && <p className="muted">Aún no está configurado.</p>}
        {status?.calendar.configured && barbers?.map((b) => (
          <div key={b.id} className="row-between">
            <span>{b.name}</span>
            {b.calendarConnected ? (
              <span className="row">
                <span className="badge badge-completed">Conectado</span>
                <a className="link-back" href={`/api/calendar/connect?barber=${b.id}`}>Cambiar cuenta</a>
              </span>
            ) : (
              <a className="btn btn-primary btn-sm" href={`/api/calendar/connect?barber=${b.id}`}>Conectar</a>
            )}
          </div>
        ))}
        {status?.calendar.configured && (
          <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>
            {role === "admin"
              ? "Cada barbero entra con su usuario y conecta su propio Gmail: así ve solo sus citas en su calendario."
              : "Al conectar tu Gmail, cada cita tuya aparece en tu Google Calendar con aviso 60 y 15 minutos antes."}
          </p>
        )}
      </div>
    </div>
  );
}

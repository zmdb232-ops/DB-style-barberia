import { BUSINESS } from "./config";
import { formatDateLong, formatTime } from "./format";
import type { Appointment, ReminderKind } from "./types";

/**
 * Mensajes de WhatsApp pre-escritos. NO se envían solos (no usamos la API de Meta):
 * cada mensaje es un enlace wa.me que abre WhatsApp con el texto ya escrito; la persona solo pulsa "Enviar".
 * Edita aquí los textos. Este archivo se usa tanto en servidor como en el navegador.
 */

export const REMINDER_LABEL: Record<ReminderKind, string> = {
  confirmation: "Confirmación",
  reminder_24h: "Recordatorio 24 h antes",
  reminder_2h: "Recordatorio 2 h antes",
};

type Msgable = Pick<Appointment, "clientName" | "serviceName" | "date" | "time" | "manageToken">;

/** Enlace que abre WhatsApp (app o web) con el texto ya escrito. `phone` en formato 57XXXXXXXXXX. */
export const waLink = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

const firstName = (name: string) => name.trim().split(/\s+/)[0];
const day = (a: Msgable) => `${formatDateLong(a.date)} a las ${formatTime(a.time)}`;
const manageUrl = (a: Msgable, origin: string) => `${origin}/cita/${a.manageToken}`;

/** Mensajes del negocio hacia el cliente (los envía el barbero desde su WhatsApp). */
export function clientMessage(kind: ReminderKind, a: Msgable, origin: string): string {
  const name = firstName(a.clientName);
  switch (kind) {
    case "confirmation":
      return `Hola ${name} 👋 Tu cita en ${BUSINESS.name} quedó confirmada:\n✂️ ${a.serviceName}\n📅 ${day(a)}\n\nSi necesitas cambiarla o cancelarla: ${manageUrl(a, origin)}`;
    case "reminder_24h":
      return `Hola ${name}, te recordamos tu cita de mañana en ${BUSINESS.name}:\n✂️ ${a.serviceName}\n📅 ${day(a)}\n\n¿Nos confirmas respondiendo "Sí"? Si no puedes venir, cancélala aquí: ${manageUrl(a, origin)}`;
    case "reminder_2h":
      return `${name}, en 2 horas tienes tu ${a.serviceName} en ${BUSINESS.name} (${formatTime(a.time)}). ¡Te esperamos! 💈`;
  }
}

/** Mensaje del cliente hacia el negocio, para avisar de una cita nueva. */
export const bookingNoticeMessage = (a: Msgable, origin: string) =>
  `Hola ${BUSINESS.name}, soy ${a.clientName}. Acabo de agendar ${a.serviceName} para el ${day(a)}. Mi cita: ${manageUrl(a, origin)}`;

/** Mensaje del cliente hacia el negocio para cambiar o consultar su cita. */
export const rescheduleMessage = (a: Msgable) =>
  `Hola ${BUSINESS.name}, soy ${a.clientName}. Quiero reprogramar mi cita de ${a.serviceName} (${day(a)}). ¿Qué horarios tienen?`;

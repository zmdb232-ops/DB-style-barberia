export type AppointmentStatus = "confirmed" | "completed" | "canceled" | "no_show";

export interface Appointment {
  id: string;
  /** Token secreto para que el cliente gestione su cita sin cuenta. */
  manageToken: string;
  serviceId: string;
  serviceName: string;
  barberId: string;
  date: string; // YYYY-MM-DD (hora Colombia)
  time: string; // HH:MM
  durationMin: number;
  price: number;
  clientName: string;
  phone: string; // 57XXXXXXXXXX
  /** El cliente aceptó recibir mensajes por WhatsApp. */
  consent: boolean;
  status: AppointmentStatus;
  clientConfirmed: boolean;
  calendarEventId?: string;
  createdAt: number;
}

export interface Barber {
  id: string;
  name: string;
  title: string;
  photo?: string;
  active: boolean;
  phone?: string;
  calendar?: { refreshToken: string; connectedAt: number };
}

export interface Block {
  id: string;
  barberId: string;
  date: string;
  from: string;
  to: string;
  reason?: string;
}

export type ReminderKind = "confirmation" | "reminder_24h" | "reminder_2h";

export interface Reminder {
  id: string;
  appointmentId: string;
  kind: ReminderKind;
  sendAt: number;
  /** pending = por enviar; sent = ya se abrió/envió en WhatsApp; skipped = omitido. */
  status: "pending" | "sent" | "skipped";
  sentAt?: number;
}

export interface Setting {
  id: string; // "site"
  data: Partial<import("./site").Site>;
}

export interface DB {
  barbers: Barber[];
  settings: Setting[];
  appointments: Appointment[];
  blocks: Block[];
  reminders: Reminder[];
}

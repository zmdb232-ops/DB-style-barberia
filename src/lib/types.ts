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
  username: string;
  passwordHash: string;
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

export type ReminderKind = "confirmation" | "reminder_24h" | "reminder_2h" | "barber_new" | "barber_cancel";

export interface Reminder {
  id: string;
  appointmentId: string;
  kind: ReminderKind;
  sendAt: number;
  status: "pending" | "sending" | "sent" | "failed" | "skipped";
  attempts: number;
  error?: string;
  sentAt?: number;
}

export interface MessageLog {
  id: string;
  at: number;
  to: string;
  template: string;
  ok: boolean;
  dryRun: boolean;
  error?: string;
  appointmentId: string;
}

export interface DB {
  barbers: Barber[];
  appointments: Appointment[];
  blocks: Block[];
  reminders: Reminder[];
  messageLog: MessageLog[];
}

import { createHmac, timingSafeEqual } from "crypto";
import { safeEqual } from "@/lib/auth";
import { afterCancel, cancelAppointment, confirmByClient } from "@/lib/booking";
import { read } from "@/lib/store";
import { sendText } from "@/lib/whatsapp";

/** Verificación inicial del webhook (Meta llama con GET). */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const token = process.env.WA_VERIFY_TOKEN;
  if (token && q.get("hub.mode") === "subscribe" && safeEqual(q.get("hub.verify_token") ?? "", token)) {
    return new Response(q.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

function validSignature(raw: string, header: string | null) {
  const secret = process.env.WA_APP_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production"; // en producción la firma es obligatoria
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const given = header.slice(7);
  return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

interface Incoming {
  from?: string;
  type?: string;
  button?: { payload?: string };
  interactive?: { button_reply?: { id?: string } };
}

/** Respuestas de los botones "Confirmo" / "Cancelar" de los recordatorios. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-hub-signature-256"))) return new Response("Forbidden", { status: 403 });

  let body: { entry?: { changes?: { value?: { messages?: Incoming[] } }[] }[] };
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("ok");
  }

  const messages = body.entry?.flatMap((e) => e.changes?.flatMap((c) => c.value?.messages ?? []) ?? []) ?? [];
  for (const m of messages) {
    const payload = m.button?.payload ?? m.interactive?.button_reply?.id;
    const match = payload?.match(/^(CONFIRM|CANCEL):([0-9a-f-]{36})$/);
    if (!match || !m.from) continue;
    const [, action, id] = match;

    // Solo el dueño del teléfono puede actuar sobre su cita.
    const appt = await read((db) => db.appointments.find((a) => a.id === id));
    if (!appt || appt.phone !== m.from) continue;

    if (action === "CONFIRM") {
      await confirmByClient(id);
      await sendText(m.from, "¡Perfecto, tu cita queda confirmada! Te esperamos en DBStyle 💈");
    } else {
      const r = await cancelAppointment({ id, by: "client" });
      if (r.ok) {
        await afterCancel(r.data);
        await sendText(m.from, "Tu cita fue cancelada. Cuando quieras, reserva otra en nuestra web.");
      } else {
        await sendText(m.from, r.error);
      }
    }
  }
  return new Response("ok");
}

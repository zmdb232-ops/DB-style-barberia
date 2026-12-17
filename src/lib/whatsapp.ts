import "server-only";

/**
 * WhatsApp Cloud API (Meta). Los mensajes iniciados por el negocio DEBEN usar
 * plantillas aprobadas (ver docs/whatsapp-plantillas.md).
 * Sin WA_TOKEN / WA_PHONE_ID funciona en "modo prueba": no envía, solo registra.
 */

const API = "https://graph.facebook.com/v21.0";

export const TEMPLATES = {
  confirmation: "cita_confirmada",
  reminder24h: "recordatorio_24h",
  reminder2h: "recordatorio_2h",
  barberNew: "aviso_barbero_nueva",
  barberCancel: "aviso_barbero_cancelada",
} as const;

export interface TemplateMessage {
  name: string;
  /** Variables {{1}}, {{2}}… del cuerpo, en orden. */
  params: string[];
  /** Payloads de botones de respuesta rápida, en orden. */
  buttonPayloads?: string[];
}

export interface SendResult {
  ok: boolean;
  dryRun: boolean;
  id?: string;
  error?: string;
}

export const whatsappLive = () => Boolean(process.env.WA_TOKEN && process.env.WA_PHONE_ID);

async function post(body: object): Promise<SendResult> {
  try {
    const res = await fetch(`${API}/${process.env.WA_PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WA_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
    });
    const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
    if (!res.ok) return { ok: false, dryRun: false, error: json.error?.message ?? `HTTP ${res.status}` };
    return { ok: true, dryRun: false, id: json.messages?.[0]?.id };
  } catch (e) {
    return { ok: false, dryRun: false, error: e instanceof Error ? e.message : "network error" };
  }
}

export async function sendTemplate(to: string, tpl: TemplateMessage): Promise<SendResult> {
  if (!whatsappLive()) {
    console.log(`[whatsapp:prueba] -> ${to} plantilla=${tpl.name} params=${JSON.stringify(tpl.params)}`);
    return { ok: true, dryRun: true };
  }
  const components: object[] = [
    { type: "body", parameters: tpl.params.map((text) => ({ type: "text", text })) },
    ...(tpl.buttonPayloads ?? []).map((payload, index) => ({
      type: "button",
      sub_type: "quick_reply",
      index: String(index),
      parameters: [{ type: "payload", payload }],
    })),
  ];
  return post({
    to,
    type: "template",
    template: { name: tpl.name, language: { code: process.env.WA_TEMPLATE_LANG ?? "es" }, components },
  });
}

/** Texto libre: solo válido dentro de las 24 h posteriores a un mensaje del cliente. */
export async function sendText(to: string, text: string): Promise<SendResult> {
  if (!whatsappLive()) {
    console.log(`[whatsapp:prueba] -> ${to} texto="${text}"`);
    return { ok: true, dryRun: true };
  }
  return post({ to, type: "text", text: { body: text } });
}

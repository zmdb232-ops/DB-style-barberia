# Plantillas de WhatsApp (Meta Business)

Los mensajes que inicia el negocio **deben** usar plantillas aprobadas. Créalas en
Meta Business Manager → WhatsApp → Plantillas de mensajes. Categoría: **Utilidad**.
Idioma: **Español (es)**. Los nombres y el número de variables deben coincidir exactamente con
`src/lib/whatsapp.ts` y `src/lib/reminders.ts`.

## `cita_confirmada` (cliente, al reservar)
Variables: `{{1}}` nombre · `{{2}}` servicio · `{{3}}` día · `{{4}}` hora · `{{5}}` barbero

> Hola {{1}} 👋 Tu cita en DBStyle quedó confirmada: {{2}}, {{3}} a las {{4}} con {{5}}. ¡Te esperamos!

## `recordatorio_24h` (cliente, 24 h antes)
Variables: igual que la anterior. **Botones de respuesta rápida:** `Confirmo` y `Cancelar`
(sus payloads los pone el código: `CONFIRM:<id>` y `CANCEL:<id>`).

> Hola {{1}}, te recordamos tu cita de mañana en DBStyle: {{2}}, {{3}} a las {{4}} con {{5}}. ¿Nos confirmas?

## `recordatorio_2h` (cliente, 2 h antes)
Variables: `{{1}}` nombre · `{{2}}` servicio · `{{3}}` hora

> {{1}}, en 2 horas tienes tu {{2}} en DBStyle a las {{3}}. ¡Puntualidad y nos vemos!

## `aviso_barbero_nueva` (barbero)
Variables: `{{1}}` cliente · `{{2}}` servicio · `{{3}}` día · `{{4}}` hora

> Nueva cita: {{1}} — {{2}}, {{3}} a las {{4}}.

## `aviso_barbero_cancelada` (barbero)
Mismas variables.

> Cita cancelada: {{1}} — {{2}}, {{3}} a las {{4}}.

---

## Configuración paso a paso
1. Crea una app en <https://developers.facebook.com> y añade el producto **WhatsApp**.
2. Registra tu número de negocio (no puede estar activo en la app normal de WhatsApp).
3. Copia el **Phone number ID** → `WA_PHONE_ID`, y un **token permanente** de usuario del sistema → `WA_TOKEN`.
4. Webhook: URL `https://TU-DOMINIO/api/whatsapp/webhook`, token de verificación = `WA_VERIFY_TOKEN`,
   suscríbete al campo `messages`. El **App Secret** va en `WA_APP_SECRET` (valida la firma de Meta).
5. Crea y espera la aprobación de las 5 plantillas.
6. Programa el cron que llama a `GET /api/cron/reminders` cada 5–10 min con
   `Authorization: Bearer <CRON_SECRET>` (ver README).

## Consentimiento
El formulario pide permiso explícito antes de escribirle al cliente (casilla de WhatsApp).
Si no la marca, no se le envía nada; solo se avisa al barbero.

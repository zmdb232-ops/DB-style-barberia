# WhatsApp sin API (enlaces `wa.me`)

DBStyle **no usa la API de Meta**: no hay tokens, plantillas ni cuentas de Business que aprobar.
Los mensajes se generan ya escritos y se abren en WhatsApp con un enlace `https://wa.me/<número>?text=<mensaje>`;
la persona solo pulsa **Enviar** desde su propio WhatsApp (celular o WhatsApp Web).

## Flujo
1. **Cliente reserva** → en la pantalla de confirmación aparece **Avisar por WhatsApp**: abre un chat con el negocio
   con el mensaje «Hola DBStyle, soy Ana. Acabo de agendar Corte + barba para el …».
2. **Panel → Mensajes**: por cada cita con consentimiento se generan tres mensajes para el cliente:
   confirmación (al reservar), recordatorio 24 h antes y recordatorio 2 h antes. Aparecen en *Por enviar ahora*
   cuando les toca; **Abrir en WhatsApp** abre el chat del cliente con el texto escrito y lo marca como enviado.
3. **Panel → Agenda → tocar una cita** → *Enviar recordatorio por WhatsApp* (en cualquier momento) y *Cliente confirmó*.
4. **Página de la cita** (`/cita/<token>`): *Reprogramar por WhatsApp* con el mensaje listo.

## Qué cambia frente a la API
| | Enlace wa.me (actual) | API de Meta (descartada) |
|---|---|---|
| Costo y trámites | Ninguno | Cuenta Business, número verificado, plantillas aprobadas |
| Envío | Un toque de una persona | Automático, aunque nadie abra la app |
| Recordatorios | El barbero los envía cuando aparecen en el panel | Se envían solos por cron |

Si más adelante quieres envío automático, solo hay que volver a enviar desde `src/lib/reminders.ts`
usando un proveedor (Meta Cloud API, Twilio…); los textos ya están centralizados.

## Personalizar
- Textos: `src/lib/messages.ts`.
- Número del negocio: `NEXT_PUBLIC_BUSINESS_WHATSAPP` (formato `573001234567`, sin `+`).
- Quién recibe recordatorios: solo clientes que marcaron la casilla de WhatsApp al reservar.

# DBStyle · Barbería

Web de reservas para una barbería en Medellín: identidad propia, animaciones fluidas, skeletons de carga,
experiencia pensada para móvil (iOS y Android), reglas de negocio validadas en el servidor, mensajes de
**WhatsApp sin API** (enlaces `wa.me`) y sincronización con **Google Calendar**.

Stack: Next.js 15 (App Router) · React 19 · TypeScript · Motion · CSS con tokens.

## Arrancar en local

```powershell
npm install
copy .env.example .env.local
npm run dev
```

Abre http://localhost:3000. Las variables de `.env.local` están explicadas en `.env.example`.
Los usuarios del panel no van en variables de entorno: se crean en Supabase con `supabase/crear-usuarios.sql`. Sin Supabase la reserva funciona en local, pero no el panel.

| Variable | Para qué sirve |
|---|---|
| `SESSION_SECRET` | Firma de la cookie de sesión (32+ caracteres aleatorios; obligatorio en producción) |
| `APP_URL` | URL pública, usada en enlaces de mensajes y en el OAuth de Google |
| `NEXT_PUBLIC_BUSINESS_WHATSAPP` | Número del negocio, formato `573001234567` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Base de datos. Obligatorias en producción; sin ellas, en local se usa `data/db.json` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Opcionales: sincronización con Google Calendar |
| `DB_FILE` | Opcional: ruta del archivo de datos local |

## Estructura

| Ruta | Qué hace |
|---|---|
| `src/lib/config.ts` | **Servicios, precios, horarios y reglas de negocio.** Todo lo editable está aquí. |
| `src/lib/rules.ts` | Motor de horarios: parrilla, descansos, buffer, anticipación, solapamientos. |
| `src/lib/booking.ts` | Crear y cancelar citas dentro de una transacción (sin doble reserva). |
| `src/lib/messages.ts` | Textos de WhatsApp y generación de enlaces `wa.me`. |
| `src/lib/reminders.ts` | Mensajes pendientes por enviar (confirmación, 24 h, 2 h). |
| `src/lib/gcal.ts`, `ics.ts` | Google Calendar (OAuth por barbero) y `.ics` / enlace para el cliente. |
| `src/lib/store.ts` | Almacenamiento: Supabase en producción, archivo JSON en desarrollo. |
| `src/app/globals.css` | Sistema de diseño: tokens, botones, skeletons, formularios, móvil. |
| `src/components/` | Landing, asistente de reserva, login, panel admin, hojas inferiores, skeletons. |
| `public/images/` | Tus fotos (ver `LEEME.txt`). |
| `docs/` | `vercel.md` (despliegue), `whatsapp.md` (mensajes) y `movil.md` (móvil y PWA). |
| `supabase/schema.sql`, `actualizacion-panel.sql` | Esquema de base de datos para Supabase (ejecutar en ese orden). |

## Reglas de negocio (`config.ts`)

- Horario por día con descansos. Por defecto: lunes a viernes 9:00–19:00 con almuerzo 13:00–14:00, sábado 9:00–17:00, domingo cerrado.
- Los turnos se ajustan a la duración del servicio (uno de 50 min se ofrece 9:00, 10:00, 11:00…); cada servicio tiene su duración.
- Buffer de 10 min entre citas del mismo barbero.
- No se reserva con menos de 60 min de anticipación ni a más de 30 días.
- Máximo 2 citas futuras activas por teléfono.
- El cliente cancela solo hasta 2 h antes; el personal puede cancelar siempre.
- Festivos y vacaciones: `closedDates` o bloqueos desde el panel (pestaña Bloqueos).
- Teléfono: celular colombiano (10 dígitos, empieza por 3), normalizado a `57XXXXXXXXXX`.
- Todo se vuelve a validar en el servidor dentro de una transacción: dos clientes no pueden tomar el mismo turno.

## Panel de administrador

- **Barberos**: crear, editar, desactivar; usuario y contraseña (cifrada en la base); foto y citas próximas.
- **Página**: frase, dirección, WhatsApp, servicios y precios, galería, horarios y días cerrados. `config.ts` solo da los valores iniciales.
- **Google Calendar**: cada barbero entra con su usuario y conecta su Gmail en *Conexiones*.

## WhatsApp (sin API de Meta)

No hay tokens ni plantillas. Los mensajes se generan ya escritos y se abren en WhatsApp con un enlace `wa.me`;
la persona solo pulsa **Enviar**. Detalles en [docs/whatsapp.md](docs/whatsapp.md).

- **Cliente → negocio**: al reservar, botón *Avisar por WhatsApp* con el mensaje listo.
- **Negocio → cliente**: en el panel, pestaña *Mensajes*, aparecen la confirmación y los recordatorios de 24 h y 2 h
  cuando les toca; *Abrir en WhatsApp* abre el chat del cliente con el texto escrito.
- Solo se generan mensajes para clientes que marcaron la casilla de WhatsApp.
- Los textos se editan en `src/lib/messages.ts`.

## Google Calendar

1. En Google Cloud Console crea un proyecto, activa **Google Calendar API** y crea credenciales **OAuth (aplicación web)**.
2. URI de redirección: `https://TU-DOMINIO/api/calendar/callback` (y `http://localhost:3000/api/calendar/callback` en local).
3. Pon `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en `.env.local`.
4. En el panel, pestaña *Conexiones*, pulsa **Conectar Google Calendar**. Cada cita crea un evento con avisos a 60 y 15 min; al cancelar, se borra.
5. El cliente también recibe un botón *Añadir a Google Calendar* y un `.ics`, sin darte acceso a nada.

## Diseño y móvil

- Tokens únicos (`--gold`, `--ink`, `--surface`...); serif para titulares de marca y DM Sans para la interfaz.
- Movimiento de 160 a 260 ms, que respeta `prefers-reduced-motion`. Skeletons con brillo dorado en horas, fechas, agenda y mensajes.
- Móvil: safe-areas, barra de acción fija en la zona del pulgar, gestos (deslizar, tirar para actualizar, hojas inferiores),
  hápticos, instalable como app (PWA). Ver [docs/movil.md](docs/movil.md).

## Producción (Vercel + Supabase)

Pasos completos en [docs/vercel.md](docs/vercel.md). Resumen: crea el proyecto en Supabase, ejecuta `supabase/schema.sql`,
importa el repo en Vercel (`vercel.json` ya está) y define las variables de entorno.
No hace falta cron: los mensajes los envía una persona desde el panel.

## Seguridad

- Usuarios solo en Supabase, contraseñas con bcrypt; sesión en cookie `httpOnly` firmada (HMAC); límite de 5 intentos por 15 min en el login.
- El enlace de cada cita lleva un token secreto de 192 bits; no hay cuentas de cliente.
- `.env.local` y `data/` están en `.gitignore`; no los subas.

## Pendiente

- Fotos reales en `public/images`, dirección exacta y número de WhatsApp del negocio.
- Más de un barbero: añadir a `BARBERS` y a la tabla `barbers`; el asistente y el panel ya lo soportan.

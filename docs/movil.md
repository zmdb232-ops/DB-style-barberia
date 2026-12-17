# Experiencia móvil (iOS y Android)

## Qué hace la web en el teléfono
- **Pantalla completa y safe-areas**: `viewport-fit=cover` + `env(safe-area-inset-*)`, así respeta el notch,
  la isla dinámica y la barra de gestos de iOS y Android.
- **Zona del pulgar**: en la reserva, el botón *Continuar / Confirmar cita* y el resumen (fecha, hora, precio) van en una
  barra fija inferior con desenfoque. En la landing aparece un botón flotante *Agendar cita* al bajar del hero.
- **Gestos**:
  - Reserva: deslizar a la derecha en un espacio libre vuelve al paso anterior.
  - Servicios y fotos: carrusel con *snap* (se desliza con el dedo).
  - Panel admin: tocar una cita abre una hoja inferior (WhatsApp, llamar, completar, no asistió, cancelar);
    deslizar a la izquierda muestra acciones rápidas; tirar hacia abajo (pull‑to‑refresh) actualiza la agenda.
  - Hojas inferiores (*bottom sheets*) se cierran arrastrándolas hacia abajo.
- **Navegación inferior** en el panel (Agenda, Bloqueos, Mensajes, Conexiones) en vez de pestañas arriba.
- **Hápticos**: vibración corta al elegir y vibración de éxito/error. Android usa `navigator.vibrate`;
  iOS 17.4+ usa el interruptor nativo (`<input switch>`). En navegadores sin soporte simplemente no vibra.
- **Teclados correctos**: `type="tel"`, `inputMode`, `autocomplete`, `enterKeyHint`; inputs de 16 px para que iOS no haga zoom.
- **Sin hover pegado**: en pantallas táctiles se desactivan los efectos `:hover` y se usa feedback al tocar (`:active`, `whileTap`).
- **Skeletons** de carga en horas, fechas, agenda, estadísticas y mensajes.

## Instalar como app (PWA)
- **Android (Chrome)**: menú ⋮ → *Instalar aplicación*.
- **iPhone/iPad (Safari)**: Compartir → *Añadir a pantalla de inicio*.
Usa el manifiesto (`src/app/manifest.ts`) y los íconos generados en `/icons/192`, `/icons/512` y `/apple-icon`
(anillo dorado con «DB»). Cámbialos por tu logo en `src/lib/icon-image.tsx` o sustituyendo esas rutas por PNG.
Se abre en `/reservar` y en modo `standalone` (sin barra del navegador).

## Probar en tu teléfono (misma red Wi‑Fi)
```powershell
npm run dev -- -H 0.0.0.0
```
Abre `http://IP-DE-TU-PC:3000` desde el móvil (`ipconfig` para ver la IP). Algunas funciones (instalar como app,
vibración en algunos navegadores) exigen **HTTPS**; en Vercel ya lo tienes.

## Límites conocidos
- iOS no permite `navigator.vibrate`; el háptico de iOS es "mejor esfuerzo" y solo en iOS 17.4 o superior.
- No hay modo sin conexión (service worker): la reserva necesita internet para ver horarios reales.
- Las notificaciones push no están incluidas; los recordatorios van por WhatsApp.

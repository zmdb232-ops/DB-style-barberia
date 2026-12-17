# Despliegue en Vercel + Supabase

## 1. Supabase
1. Crea un proyecto en <https://supabase.com> (elige la región más cercana a `iad1`, p. ej. *East US (N. Virginia)*; si cambias de región, cambia también `regions` en `vercel.json`).
2. **SQL Editor → New query**, pega `supabase/schema.sql` completo y pulsa **Run**.
3. Inserta el barbero inicial. Puedes dejarlo a la app: al primer arranque lo crea desde `BARBER_USER` / `BARBER_PASSWORD` si la tabla `barbers` está vacía.
4. **Project Settings → API**: copia la **Project URL** y la **service_role key** (secreta).

## 2. Vercel
1. **Add New → Project** e importa el repositorio. Framework: Next.js (se detecta solo; `vercel.json` ya lo fija).
2. **Settings → Environment Variables** (Production y Preview):

| Variable | Valor |
|---|---|
| `SUPABASE_URL` | Project URL de Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (**nunca** con prefijo `NEXT_PUBLIC_`) |
| `SESSION_SECRET` | 32+ caracteres aleatorios |
| `ADMIN_USER`, `ADMIN_PASSWORD` | Credenciales fuertes del administrador |
| `BARBER_USER`, `BARBER_PASSWORD` | Barbero inicial |
| `APP_URL` | `https://tu-dominio.vercel.app` (sin barra final) |
| `NEXT_PUBLIC_BUSINESS_WHATSAPP` | `573001234567` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Solo si usas Google Calendar |

3. **Deploy**. Cada push a `main` vuelve a desplegar.
4. Google Calendar: añade `https://TU-DOMINIO/api/calendar/callback` como URI de redirección autorizada en Google Cloud.

Genera un `SESSION_SECRET`:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## Cómo guarda la app en Supabase
`src/lib/store.ts` habla con la API REST de Supabase (PostgREST) con `fetch`, sin dependencias extra.
En cada petición carga los últimos 120 días y todo lo futuro, y al terminar escribe solo las filas que cambiaron.

- **Doble reserva**: la restricción `no_overlap` de la base de datos rechaza dos citas activas solapadas del mismo barbero, incluso entre servidores distintos de Vercel; la app lo convierte en el mensaje «Ese horario ya no está disponible».
- **Límites conocidos**: las citas de hace más de 120 días no aparecen en el panel; y una petición escribe varias tablas en secuencia (no en una sola transacción), así que un fallo de red a mitad puede dejar una cita sin sus mensajes. Si el volumen crece, pasar a consultas puntuales.
- Sin `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, en local usa `data/db.json`; en producción la app se niega a arrancar sin ellas.
- La `service_role` salta RLS; por eso las tablas tienen RLS activado y sin políticas: el navegador nunca accede directo.

## Cambiar la contraseña del barbero en producción
El hash solo se crea una vez. Para cambiarla, borra la fila (`delete from barbers where id = 'david';`) y redepliega, o genera un hash scrypt (ver final de `supabase/schema.sql`) y actualiza `password_hash`.

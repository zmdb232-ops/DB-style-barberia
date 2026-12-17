import { randomUUID } from "crypto";
import { BARBERS } from "@/lib/config";
import { err, json, readJson, requireSession } from "@/lib/guard";
import { appointmentInterval, isValidDate, isValidTime, toMin } from "@/lib/rules";
import { read, tx } from "@/lib/store";

export async function GET(req: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;
  const date = new URL(req.url).searchParams.get("date");
  const items = await read((db) =>
    db.blocks
      .filter((b) => (session.role === "admin" || b.barberId === session.id) && (!date || b.date >= date))
      .sort((a, b) => (a.date + a.from).localeCompare(b.date + b.from)),
  );
  return json({ items });
}

export async function POST(req: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;

  const body = await readJson<{ date?: unknown; from?: unknown; to?: unknown; reason?: unknown; barberId?: unknown }>(req);
  if (!body || !isValidDate(body.date) || !isValidTime(body.from) || !isValidTime(body.to)) return err(400, "Datos inválidos");
  if (toMin(body.from) >= toMin(body.to)) return err(400, "La hora final debe ser posterior a la inicial");

  const barberId = session.role === "barber" ? session.id : typeof body.barberId === "string" ? body.barberId : BARBERS[0].id;
  if (!BARBERS.some((b) => b.id === barberId)) return err(400, "Barbero inválido");
  const { date, from, to } = body;

  const result = await tx((db) => {
    const clash = db.appointments.some((a) => {
      if (a.barberId !== barberId || a.date !== date || a.status !== "confirmed") return false;
      const i = appointmentInterval(a.time, a.durationMin);
      return toMin(from) < i.to && toMin(to) > i.from;
    });
    if (clash) return null;
    const block = { id: randomUUID(), barberId, date, from, to, reason: typeof body.reason === "string" ? body.reason.slice(0, 80) : undefined };
    db.blocks.push(block);
    return block;
  });
  if (!result) return err(409, "Hay citas confirmadas en ese rango. Cancélalas primero.");
  return json({ item: result }, 201);
}

export async function DELETE(req: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { session } = auth;
  const id = new URL(req.url).searchParams.get("id");
  const removed = await tx((db) => {
    const i = db.blocks.findIndex((b) => b.id === id && (session.role === "admin" || b.barberId === session.id));
    if (i < 0) return false;
    db.blocks.splice(i, 1);
    return true;
  });
  return removed ? json({ ok: true }) : err(404, "Bloqueo no encontrado");
}

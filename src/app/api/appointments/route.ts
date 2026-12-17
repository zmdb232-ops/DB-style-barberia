import { after } from "next/server";
import { afterCreate, createAppointment, type BookingInput } from "@/lib/booking";
import { err, json, readJson } from "@/lib/guard";

export async function POST(req: Request) {
  const body = await readJson<BookingInput>(req);
  if (!body) return err(400, "Solicitud inválida");

  const result = await createAppointment(body);
  if (!result.ok) return err(result.status, result.error);

  const a = result.data;
  after(() => afterCreate(a));
  // Solo lo que el cliente necesita (sin datos internos).
  return json(
    {
      token: a.manageToken,
      serviceName: a.serviceName,
      date: a.date,
      time: a.time,
      price: a.price,
      barberId: a.barberId,
      consent: a.consent,
    },
    201,
  );
}

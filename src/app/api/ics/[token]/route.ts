import { findByToken } from "@/lib/booking";
import { buildIcs } from "@/lib/ics";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const appt = await findByToken(token);
  if (!appt) return new Response("No encontrada", { status: 404 });
  return new Response(buildIcs(appt), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="cita-dbstyle.ics"',
      "Cache-Control": "no-store",
    },
  });
}

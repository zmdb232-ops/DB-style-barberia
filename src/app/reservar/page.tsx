import { Suspense } from "react";
import { BookingWizard } from "@/components/BookingWizard";
import { getPublic } from "@/lib/site-data";

export const metadata = { title: "Agenda tu cita | DBStyle" };
export const dynamic = "force-dynamic";

export default async function ReservarPage() {
  const data = await getPublic();
  return (
    <Suspense>
      <BookingWizard {...data} />
    </Suspense>
  );
}

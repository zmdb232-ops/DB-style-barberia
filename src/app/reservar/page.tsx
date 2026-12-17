import { Suspense } from "react";
import { BookingWizard } from "@/components/BookingWizard";

export const metadata = { title: "Agenda tu cita | DBStyle" };

export default function ReservarPage() {
  return (
    <Suspense>
      <BookingWizard />
    </Suspense>
  );
}

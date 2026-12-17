import { redirect } from "next/navigation";
import { AdminPanel } from "@/components/AdminPanel";
import { getSession } from "@/lib/auth";
import { todayBogota } from "@/lib/rules";

export const metadata = { title: "Panel | DBStyle", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect("/acceso");
  return <AdminPanel name={session.name} role={session.role} today={todayBogota()} barberId={session.role === "barber" ? session.id : "david"} />;
}

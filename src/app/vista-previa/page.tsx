import { redirect } from "next/navigation";
import { PreviewLanding } from "@/components/admin/PreviewLanding";
import { getSession } from "@/lib/auth";
import { getPublic } from "@/lib/site-data";

export const metadata = { title: "Vista previa | DBStyle", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Se muestra dentro del panel (pestaña Página). Solo administrador. */
export default async function VistaPreviaPage() {
  if ((await getSession())?.role !== "admin") redirect("/acceso");
  return <PreviewLanding {...await getPublic()} />;
}

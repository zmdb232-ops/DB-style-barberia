import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Acceso personal | DBStyle", robots: { index: false } };

export default async function AccesoPage() {
  if (await getSession()) redirect("/admin");
  return <LoginForm />;
}

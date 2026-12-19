import { Landing } from "@/components/Landing";
import { getPublic } from "@/lib/site-data";

export const dynamic = "force-dynamic"; // el contenido se edita desde el panel

export default async function Home() {
  return <Landing {...await getPublic()} />;
}

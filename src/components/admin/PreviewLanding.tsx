"use client";

import { useEffect, useState } from "react";
import type { BarberPublic } from "@/lib/config";
import type { Site } from "@/lib/site";
import { Landing } from "../Landing";

/** La portada real, pero con el borrador que envía el editor (sin guardar). */
export function PreviewLanding({ site: saved, barbers }: { site: Site; barbers: BarberPublic[] }) {
  const [site, setSite] = useState(saved);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === location.origin && e.data?.type === "preview-site") setSite(e.data.site);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "preview-ready" }, location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    // En la vista previa los enlaces no navegan (excepto los internos "#...").
    <div onClickCapture={(e) => { const a = (e.target as HTMLElement).closest("a"); if (a && !a.getAttribute("href")?.startsWith("#")) e.preventDefault(); }}>
      <Landing site={site} barbers={barbers} />
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { IconScissors } from "./Icons";

/**
 * Imagen con skeleton mientras carga y un fallback con identidad si el archivo
 * todavía no existe. Suelta tus fotos en /public/images y desaparece el fallback.
 */
export function ImageSlot({ src, alt, ratio = "4 / 5", label }: { src?: string; alt: string; ratio?: string; label?: string }) {
  const [state, setState] = useState<"loading" | "ok" | "error">(src ? "loading" : "error");
  const ref = useRef<HTMLImageElement>(null);

  // Si la imagen ya estaba en caché, `onLoad` pudo dispararse antes de hidratar.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete) setState(img.naturalWidth > 0 ? "ok" : "error");
  }, []);

  return (
    <div className="imgslot" style={{ aspectRatio: ratio }}>
      {state === "loading" && <div className="skeleton imgslot-fill" />}
      {state === "error" && (
        <div className="imgslot-fallback">
          <IconScissors />
          <span>{label ?? alt}</span>
        </div>
      )}
      {src && state !== "error" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={ref} src={src} alt={alt} loading="lazy" decoding="async" style={{ opacity: state === "ok" ? 1 : 0 }} onLoad={() => setState("ok")} onError={() => setState("error")} />
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { api } from "@/lib/client-api";
import { haptic } from "@/lib/haptics";

/** Reduce la foto en el teléfono antes de subirla (máx. 1600 px, JPG). */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail()), "image/jpeg", 0.85));
}

export function PhotoPicker({ label, onUploaded }: { label: string; onUploaded: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", await shrink(file), "foto.jpg");
      const r = await api<{ url: string }>("/api/admin/upload", { method: "POST", body: form });
      if (r.ok) {
        haptic("success");
        onUploaded(r.data.url);
      } else setError(r.data.error ?? "No se pudo subir");
    } catch {
      setError("No pudimos leer esa imagen. Prueba con un JPG o PNG.");
    }
    setBusy(false);
  }

  return (
    <div>
      <label className="btn btn-ghost btn-sm">
        {busy ? "Subiendo…" : label}
        <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

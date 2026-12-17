"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { haptic } from "@/lib/haptics";
import { Sheet } from "./Sheet";

export function CancelButton({ token }: { token: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    setLoading(true);
    setError("");
    const res = await fetch("/api/appointments/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    }).catch(() => null);
    setLoading(false);
    if (res?.ok) {
      haptic("success");
      setOpen(false);
      return router.refresh();
    }
    haptic("error");
    setError((await res?.json().catch(() => null))?.error ?? "No pudimos cancelar. Intenta de nuevo.");
  }

  return (
    <>
      <button type="button" className="btn btn-danger btn-block" onClick={() => { haptic(); setOpen(true); }}>Cancelar cita</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Cancelar cita">
        <div className="stack">
          <h2 className="display" style={{ fontSize: "var(--fs-lg)" }}>¿Cancelar tu cita?</h2>
          <p className="muted">El horario quedará libre para otra persona.</p>
          {error && <p className="banner" role="alert">{error}</p>}
          <button type="button" className="btn btn-danger btn-block" disabled={loading} onClick={cancel}>{loading ? "Cancelando…" : "Sí, cancelar"}</button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setOpen(false)}>No, mantener</button>
        </div>
      </Sheet>
    </>
  );
}

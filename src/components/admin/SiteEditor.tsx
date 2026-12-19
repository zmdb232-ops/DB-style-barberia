"use client";

import { useEffect, useRef, useState } from "react";
import { api, sendJson } from "@/lib/client-api";
import type { DayHours, Service } from "@/lib/config";
import { formatDateLong } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { DAY_NAMES, type Site } from "@/lib/site";
import { ImageSlot } from "../ImageSlot";
import { Skeleton } from "../Skeleton";
import { PhotoPicker } from "./PhotoPicker";

/** Editor de la página de inicio. Cada sección se guarda por separado. */
export function SiteEditor() {
  const [site, setSite] = useState<Site | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [newDate, setNewDate] = useState("");
  const [preview, setPreview] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  // Envía el borrador a la vista previa en cada cambio, y cuando ella avisa que ya cargó.
  useEffect(() => {
    if (!preview || !site) return;
    const send = () => frame.current?.contentWindow?.postMessage({ type: "preview-site", site }, location.origin);
    const onReady = (e: MessageEvent) => {
      if (e.origin === location.origin && e.data?.type === "preview-ready") send();
    };
    window.addEventListener("message", onReady);
    send();
    return () => window.removeEventListener("message", onReady);
  }, [preview, site]);

  useEffect(() => {
    void api<{ site: Site }>("/api/admin/site").then((r) => (r.ok ? setSite(r.data.site) : setMsg({ ok: false, text: r.data.error ?? "No se pudo cargar" })));
  }, []);

  if (!site) return msg ? <p className="banner" role="alert">{msg.text}</p> : <div className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} h={64} r={16} />)}</div>;

  const set = (patch: Partial<Site>) => setSite({ ...site, ...patch });

  async function save(patch: Partial<Site>) {
    setMsg(null);
    const r = await sendJson<{ site: Site }>("/api/admin/site", "PUT", patch);
    haptic(r.ok ? "success" : "error");
    if (r.ok) setSite((now) => now && { ...now, ...Object.fromEntries(Object.keys(patch).map((k) => [k, r.data.site[k as keyof Site]])) });
    setMsg(r.ok ? { ok: true, text: "Guardado. Ya se ve en la web." } : { ok: false, text: r.data.error ?? "No se pudo guardar" });
  }

  const editService = (i: number, patch: Partial<Service>) => set({ services: site.services.map((s, j) => (i === j ? { ...s, ...patch } : s)) });
  const editDay = (d: number, h: DayHours | null) => set({ hours: { ...site.hours, [d]: h } });
  const saveButton = (patch: Partial<Site>) => <button type="button" className="btn btn-primary btn-sm" onClick={() => save(patch)}>Guardar sección</button>;

  return (
    <div className={preview ? "editor-grid" : undefined}>
    <div className="stack">
      <button type="button" className="btn btn-ghost btn-block" onClick={() => { haptic(); setPreview(!preview); }}>
        {preview ? "Ocultar vista previa" : "Ver vista previa"}
      </button>
      {msg && <p className={`banner ${msg.ok ? "banner-ok" : ""}`} role="status">{msg.text}</p>}

      <details className="card" open>
        <summary>Textos y contacto</summary>
        <div className="stack" style={{ marginTop: 16 }}>
          <label className="field"><span className="label">Frase principal</span><input className="input" maxLength={80} value={site.tagline} onChange={(e) => set({ tagline: e.target.value })} /></label>
          <label className="field"><span className="label">Dirección</span><input className="input" maxLength={120} value={site.address} onChange={(e) => set({ address: e.target.value })} /></label>
          <label className="field"><span className="label">WhatsApp del negocio</span><input className="input" type="tel" value={site.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} /></label>
          {saveButton({ tagline: site.tagline, address: site.address, whatsapp: site.whatsapp })}
        </div>
      </details>

      <details className="card">
        <summary>Servicios y precios</summary>
        <div className="stack" style={{ marginTop: 16 }}>
          {site.services.map((s, i) => (
            <div key={s.id} className="edit-box stack">
              <label className="field"><span className="label">Nombre</span><input className="input" maxLength={50} value={s.name} onChange={(e) => editService(i, { name: e.target.value })} /></label>
              <div className="pair">
                <label className="field"><span className="label">Precio (COP)</span><input className="input" type="number" min={0} step={1000} value={s.price} onChange={(e) => editService(i, { price: Number(e.target.value) })} /></label>
                <label className="field"><span className="label">Minutos</span><input className="input" type="number" min={10} max={240} step={5} value={s.durationMin} onChange={(e) => editService(i, { durationMin: Number(e.target.value) })} /></label>
              </div>
              <label className="field"><span className="label">Descripción</span><input className="input" maxLength={140} value={s.description} onChange={(e) => editService(i, { description: e.target.value })} /></label>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => set({ services: site.services.filter((_, j) => j !== i) })}>Quitar</button>
            </div>
          ))}
          <div className="row">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ services: [...site.services, { id: `servicio-${Date.now().toString(36)}`, name: "", description: "", price: 20000, durationMin: 30 }] })}>Agregar servicio</button>
            {saveButton({ services: site.services })}
          </div>
        </div>
      </details>

      <details className="card">
        <summary>Fotos de la galería</summary>
        <div className="stack" style={{ marginTop: 16 }}>
          <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>Las fotos de cada barbero se cambian en la pestaña Barberos. Los cambios de la galería se guardan solos.</p>
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill, minmax(7rem, 1fr))" }}>
            {site.gallery.map((src, i) => (
              <div key={src}>
                <ImageSlot src={src} alt={`Foto ${i + 1}`} label={`Foto ${i + 1}`} />
                <button type="button" className="btn btn-danger btn-sm btn-block" style={{ marginTop: 4 }} onClick={() => save({ gallery: site.gallery.filter((x) => x !== src) })}>Quitar</button>
              </div>
            ))}
          </div>
          <PhotoPicker label="Agregar foto" onUploaded={(url) => save({ gallery: [...site.gallery, url] })} />
        </div>
      </details>

      <details className="card">
        <summary>Horarios de atención</summary>
        <div className="stack" style={{ marginTop: 16 }}>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => {
            const h = site.hours[d];
            const brk = h?.breaks[0];
            const time = (label: string, value: string, onChange: (v: string) => void) => (
              <label className="field"><span className="label">{label}</span><input className="input" type="time" value={value} onChange={(e) => onChange(e.target.value)} /></label>
            );
            return (
              <div key={d} className="edit-box stack">
                <label className="checkbox">
                  <input type="checkbox" checked={Boolean(h)} onChange={(e) => editDay(d, e.target.checked ? { open: "09:00", close: "19:00", breaks: [] } : null)} />
                  <span style={{ color: "var(--text)", fontWeight: 700 }}>{DAY_NAMES[d]} {!h && <span className="muted">· cerrado</span>}</span>
                </label>
                {h && (
                  <>
                    <div className="pair">
                      {time("Abre", h.open, (open) => editDay(d, { ...h, open }))}
                      {time("Cierra", h.close, (close) => editDay(d, { ...h, close }))}
                    </div>
                    <label className="checkbox">
                      <input type="checkbox" checked={Boolean(brk)} onChange={(e) => editDay(d, { ...h, breaks: e.target.checked ? [{ from: "13:00", to: "14:00" }] : [] })} />
                      <span>Tiene descanso</span>
                    </label>
                    {brk && (
                      <div className="pair">
                        {time("Desde", brk.from, (from) => editDay(d, { ...h, breaks: [{ ...brk, from }] }))}
                        {time("Hasta", brk.to, (to) => editDay(d, { ...h, breaks: [{ ...brk, to }] }))}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}

          <p className="label">Días cerrados (festivos, vacaciones de todo el local)</p>
          <div className="row">
            <input className="input" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} style={{ width: "auto" }} aria-label="Fecha cerrada" />
            <button type="button" className="btn btn-ghost btn-sm" disabled={!newDate} onClick={() => { set({ closedDates: [...site.closedDates, newDate] }); setNewDate(""); }}>Agregar</button>
          </div>
          {site.closedDates.map((day) => (
            <div key={day} className="row-between">
              <span style={{ textTransform: "capitalize" }}>{formatDateLong(day)} {day.slice(0, 4)}</span>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => set({ closedDates: site.closedDates.filter((x) => x !== day) })}>Quitar</button>
            </div>
          ))}
          {saveButton({ hours: site.hours, closedDates: site.closedDates })}
        </div>
      </details>
    </div>
      {preview && (
        <div className="preview">
          <p className="muted" style={{ fontSize: "var(--fs-xs)" }}>Así se verá la portada. Incluye lo que aún no has guardado.</p>
          <iframe ref={frame} src="/vista-previa" title="Vista previa de la página de inicio" />
        </div>
      )}
    </div>
  );
}

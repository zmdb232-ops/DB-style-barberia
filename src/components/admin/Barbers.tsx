"use client";

import { useCallback, useEffect, useState } from "react";
import type { BarberInfo } from "@/lib/barbers";
import { api, sendJson } from "@/lib/client-api";
import { haptic } from "@/lib/haptics";
import { formatPhone } from "@/lib/phone";
import { ImageSlot } from "../ImageSlot";
import { Sheet } from "../Sheet";
import { Skeleton } from "../Skeleton";
import { PhotoPicker } from "./PhotoPicker";

const EMPTY = { id: "", name: "", title: "Barbero", phone: "", username: "", password: "", photo: "" };

export function Barbers() {
  const [items, setItems] = useState<BarberInfo[] | null>(null);
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const r = await api<{ items: BarberInfo[] }>("/api/admin/barbers");
    if (r.ok) setItems(r.data.items);
    else setError(r.data.error ?? "No se pudieron cargar los barberos");
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const open = (b?: BarberInfo) => {
    setError("");
    setForm(b ? { id: b.id, name: b.name, title: b.title, phone: b.phone?.slice(2) ?? "", username: b.username ?? "", password: "", photo: b.photo ?? "" } : { ...EMPTY });
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError("");
    const { id, ...body } = form;
    const r = await sendJson(id ? `/api/admin/barbers/${id}` : "/api/admin/barbers", id ? "PATCH" : "POST", { ...body, photo: body.photo || undefined });
    setSaving(false);
    if (!r.ok) {
      haptic("error");
      return setError(r.data.error ?? "No se pudo guardar");
    }
    haptic("success");
    setForm(null);
    void load();
  }

  async function setPhoto(id: string, photo: string) {
    const r = await sendJson(`/api/admin/barbers/${id}`, "PATCH", { photo });
    if (!r.ok) return setError(r.data.error ?? "No se pudo guardar la foto");
    void load();
  }

  async function toggle(b: BarberInfo) {
    if (b.active && !confirm(`¿Desactivar a ${b.name}? Dejará de aparecer para reservar y no podrá entrar. Sus citas se conservan.`)) return;
    const r = await sendJson(`/api/admin/barbers/${b.id}`, "PATCH", { active: !b.active });
    if (!r.ok) return setError(r.data.error ?? "No se pudo actualizar");
    void load();
  }

  const field = (key: keyof typeof EMPTY, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="field">
      <label className="label" htmlFor={`bar-${key}`}>{label}</label>
      <input id={`bar-${key}`} className="input" value={form?.[key] ?? ""} onChange={(e) => setForm((f) => f && { ...f, [key]: e.target.value })} {...props} />
    </div>
  );

  return (
    <div className="stack">
      <div className="row-between">
        <p className="muted">Quién atiende, con qué usuario entra y si conectó su calendario.</p>
        <button className="btn btn-primary btn-sm" onClick={() => open()}>Agregar barbero</button>
      </div>
      {error && !form && <p className="banner" role="alert">{error}</p>}
      {items === null && !error && [0, 1].map((i) => <Skeleton key={i} h={140} r={16} />)}

      <div className="grid-cards">
        {items?.map((b) => (
          <div key={b.id} className="card stack" style={{ opacity: b.active ? 1 : 0.55 }}>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <div style={{ width: 72, flex: "none" }}><ImageSlot key={b.photo} src={b.photo ?? undefined} alt={b.name} ratio="1 / 1" label=" " /></div>
              <div>
                <p className="display" style={{ fontSize: "var(--fs-lg)" }}>{b.name}</p>
                <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>{b.title}</p>
                {!b.active && <span className="badge badge-canceled">Desactivado</span>}
              </div>
            </div>
            <div className="muted" style={{ fontSize: "var(--fs-sm)" }}>
              <p>Usuario: <b style={{ color: "var(--text)" }}>{b.username ?? "sin usuario"}</b></p>
              <p>Celular: {b.phone ? formatPhone(b.phone) : "sin registrar"}</p>
              <p>Citas próximas: <b className="gold">{b.upcoming}</b></p>
              <p>Google Calendar: {b.calendarConnected ? "conectado" : "sin conectar"}</p>
            </div>
            <div className="row">
              <PhotoPicker label={b.photo ? "Cambiar foto" : "Subir foto"} onUploaded={(url) => void setPhoto(b.id, url)} />
              <button className="btn btn-ghost btn-sm" onClick={() => open(b)}>Editar</button>
              <button className={`btn btn-sm ${b.active ? "btn-danger" : "btn-ghost"}`} onClick={() => toggle(b)}>{b.active ? "Desactivar" : "Activar"}</button>
            </div>
          </div>
        ))}
      </div>

      <Sheet open={Boolean(form)} onClose={() => setForm(null)} title="Datos del barbero">
        {form && (
          <form className="stack" onSubmit={save}>
            <h2 className="display" style={{ fontSize: "var(--fs-lg)" }}>{form.id ? "Editar barbero" : "Nuevo barbero"}</h2>
            <div className="row">
              {form.photo && <div style={{ width: 64 }}><ImageSlot key={form.photo} src={form.photo} alt="Foto" ratio="1 / 1" label=" " /></div>}
              <PhotoPicker label={form.photo ? "Cambiar foto" : "Subir foto"} onUploaded={(photo) => setForm((f) => f && { ...f, photo })} />
            </div>
            {field("name", "Nombre", { required: true, autoCapitalize: "words" })}
            {field("title", "Cargo")}
            {field("phone", "Celular (opcional)", { type: "tel", inputMode: "tel" })}
            {field("username", "Usuario para entrar", { required: !form.id, autoCapitalize: "none", autoComplete: "off" })}
            {field("password", form.id ? "Contraseña nueva (vacío = no cambiar)" : "Contraseña (12+ caracteres)", { type: "password", required: !form.id, minLength: 12, maxLength: 72, autoComplete: "new-password" })}
            {error && <p className="banner" role="alert">{error}</p>}
            <button className="btn btn-primary btn-block" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</button>
          </form>
        )}
      </Sheet>
    </div>
  );
}

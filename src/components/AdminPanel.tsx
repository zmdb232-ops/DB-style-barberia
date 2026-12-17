"use client";

import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BUSINESS } from "@/lib/config";
import { formatDateLong, formatPrice, formatTime } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { formatPhone } from "@/lib/phone";
import { addDays } from "@/lib/rules";
import type { Appointment, Block } from "@/lib/types";
import { IconBack, IconBan, IconCalendar, IconChat, IconPlug, IconWhatsApp } from "./Icons";
import { Logo } from "./Logo";
import { Sheet } from "./Sheet";
import { AppointmentSkeleton, Skeleton } from "./Skeleton";

const TABS = [
  { id: "agenda", label: "Agenda", Icon: IconCalendar },
  { id: "bloqueos", label: "Bloqueos", Icon: IconBan },
  { id: "mensajes", label: "Mensajes", Icon: IconChat },
  { id: "integraciones", label: "Conexiones", Icon: IconPlug },
] as const;
type Tab = (typeof TABS)[number]["id"];

const STATUS: Record<string, string> = { confirmed: "Confirmada", completed: "Completada", canceled: "Cancelada", no_show: "No asistió" };
const SWIPE_W = 176;

interface StatusData {
  whatsapp: { live: boolean };
  calendar: { configured: boolean; connected: string[] };
  pendingReminders: number;
  messages: { id: string; at: number; to: string; template: string; ok: boolean; dryRun: boolean; error?: string }[];
}

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const res = await fetch(url, init);
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}

export function AdminPanel({ name, role, today, barberId }: { name: string; role: "admin" | "barber"; today: string; barberId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>("agenda");

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/acceso");
    router.refresh();
  }

  const select = (t: Tab) => {
    haptic();
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  return (
    <main className="container admin-main safe-top">
      <header className="row-between" style={{ marginBottom: 24 }}>
        <div className="row">
          <Link href="/" aria-label="Inicio"><Logo size="1.25rem" /></Link>
          <span className="badge">{role === "admin" ? "Administrador" : `Barbero · ${name}`}</span>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={logout}>Salir</button>
      </header>

      {params.get("calendar") === "ok" && <p className="banner banner-ok" style={{ marginBottom: 16 }}>Google Calendar conectado correctamente.</p>}
      {params.get("calendar") === "error" && <p className="banner" style={{ marginBottom: 16 }}>No pudimos conectar Google Calendar. Intenta de nuevo.</p>}

      {/* Pestañas superiores: escritorio */}
      <div className="tabs desktop-only" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className="tab" onClick={() => select(t.id)}>
            {t.label}
            {tab === t.id && <motion.span layoutId="tab-ind" className="tab-indicator" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} style={{ paddingTop: 24 }}>
          {tab === "agenda" && <Agenda today={today} />}
          {tab === "bloqueos" && <Blocks today={today} barberId={barberId} role={role} />}
          {tab === "mensajes" && <Messages />}
          {tab === "integraciones" && <Integrations barberId={barberId} />}
        </motion.div>
      </AnimatePresence>

      {/* Navegación inferior: móvil */}
      <nav className="tabbar" role="tablist" aria-label="Secciones del panel">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => select(id)}>
            {tab === id && <motion.span layoutId="tabbar-pill" className="pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <Icon />
            {label}
          </button>
        ))}
      </nav>
    </main>
  );
}

/* ------------------------------------------------------------------ Agenda */
function Agenda({ today }: { today: string }) {
  const [date, setDate] = useState(today);
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setItems(null);
      const r = await api<{ items: Appointment[] }>(`/api/admin/appointments?date=${date}`);
      if (r.ok) setItems(r.data.items);
      else setError(r.data.error ?? "Error al cargar la agenda");
    },
    [date],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Tirar hacia abajo para actualizar (solo cuando estás arriba del todo).
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    let startY = 0;
    let active = false;
    let dist = 0;
    const start = (e: TouchEvent) => {
      if (window.scrollY <= 0) {
        startY = e.touches[0].clientY;
        active = true;
      }
    };
    const move = (e: TouchEvent) => {
      if (!active) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) return setPull(0);
      dist = Math.min(88, dy * 0.45); // resistencia
      setPull(dist);
    };
    const end = async () => {
      if (!active) return;
      active = false;
      if (dist >= 64) {
        haptic("light");
        setRefreshing(true);
        setPull(48);
        await loadRef.current(true);
        setRefreshing(false);
      }
      dist = 0;
      setPull(0);
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", end);
    return () => {
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
    };
  }, []);

  async function act(id: string, action: "cancel" | "complete" | "noshow") {
    const r = await api<{ item: Appointment }>(`/api/admin/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!r.ok) {
      haptic("error");
      return setError(r.data.error ?? "No se pudo actualizar");
    }
    haptic("success");
    setError("");
    setSelected(null);
    setItems((prev) => prev?.map((a) => (a.id === id ? r.data.item : a)) ?? prev);
  }

  const active = items?.filter((a) => a.status === "confirmed" || a.status === "completed") ?? [];
  const revenue = active.reduce((s, a) => s + a.price, 0);

  return (
    <div className="stack">
      <div className="ptr" style={{ height: pull, marginTop: -pull * 0 }}>
        {pull > 0 && (refreshing ? "Actualizando…" : pull >= 64 ? "Suelta para actualizar" : "Tira para actualizar")}
      </div>

      <div className="row-between">
        <div className="row">
          <button className="btn btn-ghost btn-sm" onClick={() => { haptic(); setDate(addDays(date, -1)); }} aria-label="Día anterior"><IconBack width={16} height={16} /></button>
          <input className="input" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ width: "auto", minHeight: 44 }} aria-label="Fecha" />
          <button className="btn btn-ghost btn-sm" onClick={() => { haptic(); setDate(addDays(date, 1)); }} aria-label="Día siguiente" style={{ transform: "scaleX(-1)" }}><IconBack width={16} height={16} /></button>
          {date !== today && <button className="btn btn-ghost btn-sm" onClick={() => setDate(today)}>Hoy</button>}
        </div>
        <p className="gold" style={{ textTransform: "capitalize" }}>{formatDateLong(date)}</p>
      </div>

      <div className="stats">
        <div className="card stat"><span className="muted">Citas</span><b>{items ? active.length : <Skeleton w={40} h={28} />}</b></div>
        <div className="card stat"><span className="muted">Ingreso estimado</span><b>{items ? formatPrice(revenue) : <Skeleton w={100} h={28} />}</b></div>
        <div className="card stat"><span className="muted">Por confirmar</span><b>{items ? active.filter((a) => a.status === "confirmed" && !a.clientConfirmed).length : <Skeleton w={40} h={28} />}</b></div>
      </div>

      {error && <p className="banner" role="alert">{error}</p>}

      {items === null && !error && <div className="stack">{[0, 1, 2].map((i) => <AppointmentSkeleton key={i} />)}</div>}
      {items?.length === 0 && <div className="card muted" style={{ textAlign: "center" }}>No hay citas para este día.</div>}
      {items && items.length > 0 && <p className="muted mobile-link" style={{ fontSize: "var(--fs-xs)" }}>Toca una cita para ver opciones · desliza a la izquierda para acciones rápidas</p>}

      <AnimatePresence initial={false}>
        {items?.map((a) => (
          <motion.div key={a.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <SwipeCard appt={a} onOpen={() => { haptic(); setSelected(a); }} onComplete={() => act(a.id, "complete")} onCancel={() => setSelected(a)} onAct={act} />
          </motion.div>
        ))}
      </AnimatePresence>

      <Sheet open={Boolean(selected)} onClose={() => setSelected(null)} title="Opciones de la cita">
        {selected && (
          <div className="stack">
            <div>
              <p className="display" style={{ fontSize: "var(--fs-lg)" }}>{selected.clientName}</p>
              <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>{selected.serviceName} · {formatTime(selected.time)} · {formatPrice(selected.price)}</p>
            </div>
            <a className="btn btn-ghost btn-block" href={`https://wa.me/${selected.phone}`} target="_blank" rel="noopener noreferrer"><IconWhatsApp /> Escribir por WhatsApp</a>
            <a className="btn btn-ghost btn-block" href={`tel:+${selected.phone}`}>Llamar {formatPhone(selected.phone)}</a>
            {selected.status === "confirmed" && (
              <>
                <button className="btn btn-primary btn-block" onClick={() => act(selected.id, "complete")}>Marcar completada</button>
                <button className="btn btn-ghost btn-block" onClick={() => act(selected.id, "noshow")}>No asistió</button>
                <button className="btn btn-danger btn-block" onClick={() => act(selected.id, "cancel")}>Cancelar cita</button>
              </>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}

/** Tarjeta de cita: toque = opciones; arrastre a la izquierda = acciones rápidas (móvil). */
function SwipeCard({ appt: a, onOpen, onComplete, onCancel, onAct }: {
  appt: Appointment;
  onOpen: () => void;
  onComplete: () => void;
  onCancel: () => void;
  onAct: (id: string, action: "cancel" | "complete" | "noshow") => void;
}) {
  const controls = useAnimationControls();
  const swipeable = a.status === "confirmed";
  const moved = useRef(false);

  return (
    <div className="swipe">
      {swipeable && (
        <div className="swipe-actions" aria-hidden>
          <button className="ok" tabIndex={-1} onClick={onComplete}>Hecha</button>
          <button className="no" tabIndex={-1} onClick={onCancel}>Cancelar</button>
        </div>
      )}
      <motion.div
        className="swipe-front card appt"
        style={{ opacity: a.status === "canceled" ? 0.55 : 1, cursor: "pointer" }}
        animate={controls}
        drag={swipeable ? "x" : false}
        dragDirectionLock
        dragConstraints={{ left: -SWIPE_W, right: 0 }}
        dragElastic={{ left: 0.1, right: 0 }}
        onDragStart={() => (moved.current = true)}
        onDragEnd={(_, info) => {
          const open = info.offset.x < -SWIPE_W / 2 || info.velocity.x < -500;
          if (open) haptic();
          void controls.start({ x: open ? -SWIPE_W : 0, transition: { type: "spring", stiffness: 500, damping: 40 } });
          setTimeout(() => (moved.current = false), 0);
        }}
        onClick={() => !moved.current && onOpen()}
      >
        <div>
          <p className="appt-time">{formatTime(a.time)}</p>
          <p className="muted" style={{ fontSize: "var(--fs-xs)" }}>{a.durationMin} min</p>
        </div>
        <div>
          <p style={{ fontWeight: 700 }}>{a.clientName}</p>
          <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>{a.serviceName} · {formatPrice(a.price)}</p>
          <div className="row" style={{ marginTop: 8 }}>
            <span className={`badge badge-${a.status}`}>{STATUS[a.status]}</span>
            {a.status === "confirmed" && a.clientConfirmed && <span className="badge badge-completed">Cliente confirmó</span>}
            <a className="muted row" style={{ fontSize: "var(--fs-xs)", gap: 4 }} href={`https://wa.me/${a.phone}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
              <IconWhatsApp width={14} height={14} /> {formatPhone(a.phone)}
            </a>
          </div>
        </div>
        {a.status === "confirmed" && (
          <div className="actions desktop-only" onClick={(e) => e.stopPropagation()}>
            <button className="btn btn-ghost btn-sm" onClick={() => onAct(a.id, "complete")}>Completada</button>
            <button className="btn btn-ghost btn-sm" onClick={() => onAct(a.id, "noshow")}>No asistió</button>
            <button className="btn btn-danger btn-sm" onClick={() => confirm("¿Cancelar esta cita?") && onAct(a.id, "cancel")}>Cancelar</button>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/* ---------------------------------------------------------------- Bloqueos */
function Blocks({ today, barberId, role }: { today: string; barberId: string; role: "admin" | "barber" }) {
  const [items, setItems] = useState<Block[] | null>(null);
  const [date, setDate] = useState(today);
  const [from, setFrom] = useState("09:00");
  const [to, setTo] = useState("19:00");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const r = await api<{ items: Block[] }>(`/api/admin/blocks?date=${today}`);
    if (r.ok) setItems(r.data.items);
  }, [today]);
  useEffect(() => {
    void load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const r = await api<{ item: Block }>("/api/admin/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, from, to, reason, barberId: role === "admin" ? barberId : undefined }),
    });
    if (!r.ok) {
      haptic("error");
      return setError(r.data.error ?? "No se pudo crear el bloqueo");
    }
    haptic("success");
    setReason("");
    void load();
  }

  async function remove(id: string) {
    haptic();
    await fetch(`/api/admin/blocks?id=${id}`, { method: "DELETE" });
    void load();
  }

  return (
    <div className="stack">
      <p className="muted">Bloquea horas o días completos (vacaciones, trámites, festivos). Esas horas dejan de aparecer al reservar.</p>
      <form className="card stack" onSubmit={add}>
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(9rem, 1fr))" }}>
          <div className="field"><label className="label" htmlFor="b-date">Fecha</label><input id="b-date" type="date" className="input" min={today} value={date} onChange={(e) => setDate(e.target.value)} required /></div>
          <div className="field"><label className="label" htmlFor="b-from">Desde</label><input id="b-from" type="time" className="input" value={from} onChange={(e) => setFrom(e.target.value)} required /></div>
          <div className="field"><label className="label" htmlFor="b-to">Hasta</label><input id="b-to" type="time" className="input" value={to} onChange={(e) => setTo(e.target.value)} required /></div>
        </div>
        <div className="field"><label className="label" htmlFor="b-reason">Motivo (opcional)</label><input id="b-reason" className="input" maxLength={80} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
        {error && <p className="banner" role="alert">{error}</p>}
        <button className="btn btn-primary">Bloquear</button>
      </form>

      {items === null && <Skeleton h={56} r={12} />}
      {items?.length === 0 && <p className="muted">No hay bloqueos próximos.</p>}
      {items?.map((b) => (
        <div key={b.id} className="card row-between">
          <div>
            <p style={{ fontWeight: 700, textTransform: "capitalize" }}>{formatDateLong(b.date)}</p>
            <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>{formatTime(b.from)} – {formatTime(b.to)}{b.reason ? ` · ${b.reason}` : ""}</p>
          </div>
          <button className="btn btn-danger btn-sm" onClick={() => remove(b.id)}>Quitar</button>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Mensajes */
function useStatus() {
  const [status, setStatus] = useState<StatusData | null>(null);
  const load = useCallback(async () => {
    const r = await api<StatusData>("/api/admin/status");
    if (r.ok) setStatus(r.data);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { status, reload: load };
}

function Messages() {
  const { status, reload } = useStatus();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState("");

  async function run() {
    haptic();
    setRunning(true);
    const r = await api<{ sent: number; failed: number; skipped: number }>("/api/admin/reminders/run", { method: "POST" });
    setRunning(false);
    setResult(r.ok ? `Enviados: ${r.data.sent} · Fallidos: ${r.data.failed} · Omitidos: ${r.data.skipped}` : (r.data.error ?? "Error"));
    void reload();
  }

  return (
    <div className="stack">
      <div className="row-between">
        <p className="muted">
          Recordatorios pendientes: <b className="gold">{status ? status.pendingReminders : "…"}</b> · Se envían a las 24 h y 2 h antes de cada cita.
        </p>
        <button className="btn btn-ghost btn-sm" disabled={running} onClick={run}>{running ? "Procesando…" : "Procesar ahora"}</button>
      </div>
      {result && <p className="banner banner-ok">{result}</p>}
      {!status && [0, 1, 2].map((i) => <Skeleton key={i} h={52} r={12} />)}
      {status?.messages.length === 0 && <p className="muted">Todavía no se ha enviado ningún mensaje.</p>}
      {status?.messages.map((m) => (
        <div key={m.id} className="card row-between" style={{ padding: 16 }}>
          <div>
            <p style={{ fontWeight: 600 }}>{m.template}</p>
            <p className="muted" style={{ fontSize: "var(--fs-xs)" }}>{new Date(m.at).toLocaleString("es-CO")} · {m.to}</p>
          </div>
          <span className={`badge ${m.ok ? "badge-completed" : "badge-canceled"}`}>{m.dryRun ? "Prueba" : m.ok ? "Enviado" : "Falló"}</span>
        </div>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------- Integraciones */
function Integrations({ barberId }: { barberId: string }) {
  const { status } = useStatus();
  const connected = status?.calendar.connected.includes(barberId);

  return (
    <div className="grid-cards">
      <div className="card stack">
        <p className="eyebrow row"><IconWhatsApp width={16} height={16} /> WhatsApp</p>
        {!status ? <Skeleton h={22} /> : status.whatsapp.live ? <p className="banner banner-ok">Conectado a la API de WhatsApp.</p> : (
          <p className="banner">Modo prueba: los mensajes solo se registran. Configura <code>WA_TOKEN</code> y <code>WA_PHONE_ID</code> para enviarlos de verdad.</p>
        )}
        <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>Número del negocio: +{BUSINESS.whatsapp}. Confirmación al reservar, recordatorios a 24 h y 2 h con botones Confirmo / Cancelar, y avisos al barbero.</p>
      </div>
      <div className="card stack">
        <p className="eyebrow row"><IconCalendar width={16} height={16} /> Google Calendar</p>
        {!status ? <Skeleton h={22} /> : !status.calendar.configured ? (
          <p className="banner">Falta configurar <code>GOOGLE_CLIENT_ID</code> y <code>GOOGLE_CLIENT_SECRET</code>.</p>
        ) : connected ? (
          <p className="banner banner-ok">Calendario conectado. Cada cita crea un evento con recordatorio.</p>
        ) : (
          <>
            <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>Conecta tu calendario para que cada cita aparezca automáticamente.</p>
            <a className="btn btn-primary btn-sm" href={`/api/calendar/connect?barber=${barberId}`}>Conectar Google Calendar</a>
          </>
        )}
      </div>
    </div>
  );
}

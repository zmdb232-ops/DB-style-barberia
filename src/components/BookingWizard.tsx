"use client";

import { AnimatePresence, motion, useDragControls } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { RULES, type BarberPublic } from "@/lib/config";
import { formatDateLong, formatDayNumber, formatMonthShort, formatPrice, formatTime, formatWeekdayShort } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { googleCalendarLink } from "@/lib/ics";
import { bookingNoticeMessage, waLink } from "@/lib/messages";
import { normalizePhone } from "@/lib/phone";
import { addDays, dayHours, todayBogota } from "@/lib/rules";
import type { Site } from "@/lib/site";
import { IconArrow, IconBack, IconCalendar, IconCheck, IconClock, IconWhatsApp } from "./Icons";
import { ImageSlot } from "./ImageSlot";
import { Logo } from "./Logo";
import { SlotsSkeleton } from "./Skeleton";

const STEPS = ["Servicio", "Barbero", "Fecha y hora", "Tus datos"];
const ease = [0.22, 1, 0.36, 1] as const;

interface Done {
  token: string;
  serviceName: string;
  date: string;
  time: string;
  durationMin: number;
  consent: boolean;
}

export function BookingWizard({ site, barbers }: { site: Site; barbers: BarberPublic[] }) {
  const params = useSearchParams();
  const preset = params.get("servicio");
  const presetOk = site.services.some((s) => s.id === preset);

  // Con un solo barbero no tiene sentido pedir que lo elijan: se salta ese paso.
  const singleBarber = barbers.length === 1;
  const [step, setStep] = useState(presetOk ? (singleBarber ? 2 : 1) : 0);
  const [dir, setDir] = useState(1);
  const [serviceId, setServiceId] = useState(presetOk ? (preset as string) : "");
  const [barberId, setBarberId] = useState(barbers.length === 1 ? barbers[0].id : "");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(true);

  const [days, setDays] = useState<string[]>([]);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slotsError, setSlotsError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  const dragControls = useDragControls();
  const selectedDateRef = useRef<HTMLButtonElement>(null);

  const service = site.services.find((s) => s.id === serviceId);
  const barber = barbers.find((b) => b.id === barberId);

  // Los días se calculan en el cliente para usar la fecha real de Colombia.
  useEffect(() => {
    const today = todayBogota();
    setDays(Array.from({ length: Math.min(RULES.maxAdvanceDays, 21) }, (_, i) => addDays(today, i)));
  }, []);

  // Centra el día elegido en la tira horizontal.
  useEffect(() => {
    selectedDateRef.current?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [date]);

  // Horarios disponibles: se piden al servidor cada vez que cambia fecha/servicio/barbero.
  useEffect(() => {
    if (!date || !serviceId || !barberId) return;
    const ctrl = new AbortController();
    setSlots(null);
    setSlotsError("");
    setTime("");
    fetch(`/api/slots?date=${date}&service=${serviceId}&barber=${barberId}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { slots: string[] }) => setSlots(d.slots))
      .catch((e) => {
        if (e?.name !== "AbortError") setSlotsError("No pudimos cargar los horarios. Intenta de nuevo.");
      });
    return () => ctrl.abort();
  }, [date, serviceId, barberId]);

  const go = (n: number) => {
    setDir(n > step ? 1 : -1);
    setStep(n);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const phoneNorm = normalizePhone(phone);
  const nameOk = /^[\p{L}\p{M}' .-]{2,60}$/u.test(name.trim());
  const formOk = nameOk && Boolean(phoneNorm);

  async function submit() {
    setTouched(true);
    if (!formOk || !service) return haptic("error");
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceId, barberId, date, time, name, phone, consent }),
      });
      const data = await res.json();
      if (!res.ok) {
        haptic("error");
        setError(data.error ?? "No pudimos agendar tu cita.");
        if (res.status === 409) {
          setTime("");
          go(2); // el turno se ocupó: volvemos a elegir hora y recargamos los horarios
          setSlots(null);
          const r = await fetch(`/api/slots?date=${date}&service=${serviceId}&barber=${barberId}`);
          if (r.ok) setSlots(((await r.json()) as { slots: string[] }).slots);
        }
        return;
      }
      haptic("success");
      setDone({ token: data.token, serviceName: data.serviceName, date: data.date, time: data.time, durationMin: service.durationMin, consent: data.consent });
    } catch {
      haptic("error");
      setError("Sin conexión. Revisa tu internet e intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  const variants = {
    enter: (d: number) => ({ opacity: 0, x: d * 28 }),
    center: { opacity: 1, x: 0 },
    exit: (d: number) => ({ opacity: 0, x: d * -28 }),
  };

  /* ---------- confirmación ---------- */
  if (done) {
    const link = googleCalendarLink({ serviceName: done.serviceName, date: done.date, time: done.time, durationMin: done.durationMin }, site.address);
    // Mensaje ya escrito para avisar al negocio por WhatsApp (sin API: se abre WhatsApp y solo se pulsa enviar).
    const notice = waLink(
      site.whatsapp,
      bookingNoticeMessage({ clientName: name.trim(), serviceName: done.serviceName, date: done.date, time: done.time, manageToken: done.token }, window.location.origin),
    );
    return (
      <main className="container-narrow safe-top" style={{ paddingBottom: 56, textAlign: "center" }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="card stack">
          <motion.div
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
            style={{ width: 72, height: 72, margin: "0 auto", borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--gold)", color: "var(--ink)" }}
          >
            <IconCheck width={36} height={36} strokeWidth={2.4} />
          </motion.div>
          <h1 className="display" style={{ fontSize: "var(--fs-xl)" }}>¡Cita <em>confirmada!</em></h1>
          <div>
            <p style={{ fontWeight: 700 }}>{done.serviceName}</p>
            <p className="gold" style={{ textTransform: "capitalize" }}>{formatDateLong(done.date)} · {formatTime(done.time)}</p>
          </div>
          <p className="banner banner-ok" style={{ textAlign: "left" }}>
            <IconWhatsApp width={16} height={16} style={{ verticalAlign: "-3px" }} />{" "}
            {done.consent ? "Avísanos por WhatsApp con un toque; te confirmaremos y te recordaremos tu cita por ese mismo chat." : "Avísanos por WhatsApp con un toque para que tu barbero tenga tu cita presente."}
          </p>
          <a className="btn btn-primary btn-block" href={notice} target="_blank" rel="noopener noreferrer" onClick={() => haptic("success")}>
            <IconWhatsApp /> Avisar por WhatsApp
          </a>
          <a className="btn btn-ghost btn-block" href={link} target="_blank" rel="noopener noreferrer">
            <IconCalendar /> Añadir a Google Calendar
          </a>
          <a className="btn btn-ghost btn-block" href={`/api/ics/${done.token}`}>Descargar para otro calendario (.ics)</a>
          <Link className="btn btn-ghost btn-block" href={`/cita/${done.token}`}>Ver o cancelar mi cita</Link>
          <Link href="/" className="link-back" style={{ justifyContent: "center" }}>Volver al inicio</Link>
        </motion.div>
      </main>
    );
  }

  const showBar = step === 2 || step === 3;

  return (
    <main className={`container-narrow safe-top ${showBar ? "has-bottom-bar" : ""}`} style={{ paddingBottom: showBar ? undefined : 32 }}>
      <header style={{ textAlign: "center", marginBottom: 24 }}>
        <Link href="/"><Logo size="1.25rem" /></Link>
        <h1 className="display" style={{ fontSize: "var(--fs-2xl)", marginTop: 16 }}>Agenda tu <em>cita.</em></h1>
      </header>

      <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1} aria-label="Progreso de la reserva">
        {STEPS.map((s, i) => <i key={s} className={i <= step ? "on" : ""} />)}
      </div>
      <p className="eyebrow" style={{ margin: "12px 0 20px" }}>Paso {step + 1} de 4 · {STEPS[step]}</p>

      {/* Desliza hacia la derecha en un espacio libre para volver al paso anterior */}
      <motion.div
        className="card"
        style={{ overflow: "hidden" }}
        drag={step > 0 ? "x" : false}
        dragListener={false}
        dragControls={dragControls}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0, right: 0.25 }}
        onPointerDown={(e) => {
          if (step === 0) return;
          if ((e.target as HTMLElement).closest(".dates, input, select, textarea, label")) return;
          dragControls.start(e, { snapToCursor: false });
        }}
        onDragEnd={(_, info) => {
          if (info.offset.x > 90 || info.velocity.x > 600) {
            haptic("light");
            go(singleBarber && step === 2 ? 0 : step - 1);
          }
        }}
      >
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div key={step} custom={dir} variants={variants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.28, ease }}>
            {/* ---- 0 · servicio ---- */}
            {step === 0 && (
              <div className="stack">
                {site.services.map((s) => (
                  <button key={s.id} type="button" className="choice" aria-pressed={serviceId === s.id} onClick={() => { haptic(); setServiceId(s.id); go(singleBarber ? 2 : 1); }}>
                    <span>
                      <strong>{s.name}</strong>
                      <small>{s.durationMin} min · {s.description}</small>
                    </span>
                    <span className="price">{formatPrice(s.price)}</span>
                  </button>
                ))}
              </div>
            )}

            {/* ---- 1 · barbero ---- */}
            {step === 1 && (
              <div className="stack">
                <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(8rem, 1fr))" }}>
                  {barbers.map((b) => (
                    <button key={b.id} type="button" aria-pressed={barberId === b.id} onClick={() => { haptic(); setBarberId(b.id); go(2); }} className="choice" style={{ flexDirection: "column", alignItems: "stretch" }}>
                      <ImageSlot src={b.photo} alt={`Barbero ${b.name}`} ratio="1 / 1" label={b.name} />
                      <span><strong>{b.name}</strong><small>{b.role}</small></span>
                    </button>
                  ))}
                </div>
                <button type="button" className="link-back" onClick={() => go(0)}><IconBack width={16} height={16} /> Cambiar servicio</button>
              </div>
            )}

            {/* ---- 2 · fecha y hora ---- */}
            {step === 2 && (
              <div className="stack">
                <div>
                  <p className="label" style={{ marginBottom: 8 }}>Fecha</p>
                  {days.length === 0 ? (
                    <div className="dates">{Array.from({ length: 7 }, (_, i) => <div key={i} className="skeleton" style={{ width: 64, height: 78, flex: "none", borderRadius: 12 }} />)}</div>
                  ) : (
                    <div className="dates">
                      {days.map((d) => (
                        <button key={d} ref={date === d ? selectedDateRef : undefined} type="button" className="date-chip" disabled={!dayHours(d, site)} aria-pressed={date === d} onClick={() => { haptic(); setDate(d); }} aria-label={formatDateLong(d)}>
                          <small>{formatWeekdayShort(d)}</small>
                          <b>{formatDayNumber(d)}</b>
                          <small>{formatMonthShort(d)}</small>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div aria-live="polite">
                  <p className="label" style={{ marginBottom: 8 }}>Hora {service && <span className="muted" style={{ textTransform: "none", letterSpacing: 0 }}>· {service.durationMin} min</span>}</p>
                  {!date && <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>Elige primero un día.</p>}
                  {date && slots === null && !slotsError && <SlotsSkeleton />}
                  {slotsError && <p className="banner" role="alert">{slotsError}</p>}
                  {slots && slots.length === 0 && <p className="muted">No quedan horarios este día. Prueba con otra fecha.</p>}
                  {slots && slots.length > 0 && (
                    <motion.div className="slots" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.025 } } }}>
                      {slots.map((s) => (
                        <motion.button key={s} type="button" className="chip" aria-pressed={time === s} onClick={() => { haptic(); setTime(s); }} whileTap={{ scale: 0.94 }} variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0 } }}>
                          {formatTime(s)}
                        </motion.button>
                      ))}
                    </motion.div>
                  )}
                </div>

                {error && <p className="banner" role="alert">{error}</p>}
                <div className="row-between desktop-only">
                  <button type="button" className="link-back" onClick={() => go(singleBarber ? 0 : 1)}><IconBack width={16} height={16} /> Atrás</button>
                  <button type="button" className="btn btn-primary" disabled={!date || !time} onClick={() => go(3)}>Continuar <IconArrow /></button>
                </div>
                <button type="button" className="link-back mobile-link" onClick={() => go(singleBarber ? 0 : 1)}><IconBack width={16} height={16} /> Atrás</button>
              </div>
            )}

            {/* ---- 3 · datos ---- */}
            {step === 3 && service && barber && (
              <form id="booking-form" className="stack" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
                <div className="card" style={{ background: "var(--ink)", padding: 16 }}>
                  <p style={{ fontWeight: 700 }}>{service.name} <span className="price">· {formatPrice(service.price)}</span></p>
                  <p className="muted row" style={{ fontSize: "var(--fs-sm)", textTransform: "capitalize" }}><IconClock width={16} height={16} /> {formatDateLong(date)} · {formatTime(time)} · con {barber.name}</p>
                </div>

                <div className="field">
                  <label className="label" htmlFor="name">Nombre completo</label>
                  <input id="name" className="input" autoComplete="name" autoCapitalize="words" enterKeyHint="next" placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={touched && !nameOk} aria-describedby="name-err" />
                  {touched && !nameOk && <span id="name-err" className="field-error">Escribe tu nombre (2 a 60 letras).</span>}
                </div>

                <div className="field">
                  <label className="label" htmlFor="phone">Celular / WhatsApp</label>
                  <input id="phone" className="input" type="tel" inputMode="tel" autoComplete="tel-national" enterKeyHint="done" placeholder="300 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={touched && !phoneNorm} aria-describedby="phone-err" />
                  {touched && !phoneNorm && <span id="phone-err" className="field-error">Escribe un celular colombiano de 10 dígitos (empieza por 3).</span>}
                </div>

                <label className="checkbox">
                  <input type="checkbox" checked={consent} onChange={(e) => { haptic(); setConsent(e.target.checked); }} />
                  <span>Quiero recibir la confirmación y recordatorios de mi cita por WhatsApp. Puedo pedir que dejen de escribirme en cualquier momento.</span>
                </label>

                {error && <p className="banner" role="alert">{error}</p>}

                <button type="submit" className="btn btn-primary btn-block desktop-only" style={{ justifyContent: "center" }} disabled={submitting}>
                  {submitting ? "Agendando…" : "Confirmar cita"} <IconArrow />
                </button>
                <button type="button" className="link-back" onClick={() => go(2)}><IconBack width={16} height={16} /> Atrás</button>
              </form>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Barra fija en la zona del pulgar (solo móvil) */}
      <AnimatePresence>
        {showBar && service && (
          <motion.div className="bottom-bar mobile-only" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 400, damping: 38 }}>
            <div className="bottom-bar-inner">
              <div className="bottom-bar-summary">
                <span className="muted" style={{ textTransform: "capitalize" }}>
                  {date && time ? `${formatDateLong(date)} · ${formatTime(time)}` : service.name}
                </span>
                <span className="price">{formatPrice(service.price)}</span>
              </div>
              {step === 2 ? (
                <button type="button" className="btn btn-primary btn-block" disabled={!date || !time} onClick={() => { haptic(); go(3); }}>
                  Continuar <IconArrow />
                </button>
              ) : (
                <button type="submit" form="booking-form" className="btn btn-primary btn-block" disabled={submitting}>
                  {submitting ? "Agendando…" : "Confirmar cita"} <IconArrow />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

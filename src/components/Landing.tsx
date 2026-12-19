"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll, type Variants } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { haptic } from "@/lib/haptics";
import { hoursLabel, type Site } from "@/lib/site";
import type { BarberPublic } from "@/lib/config";
import { formatPrice } from "@/lib/format";
import { IconArrow, IconCalendar, IconClock, IconPin, IconScissors, IconShield, IconWhatsApp } from "./Icons";
import { ImageSlot } from "./ImageSlot";
import { Logo } from "./Logo";
import { Reveal } from "./Reveal";

const ease = [0.22, 1, 0.36, 1] as const;
const container: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.1, delayChildren: 0.15 } } };
const item: Variants = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease } } };

export function Landing({ site, barbers }: { site: Site; barbers: BarberPublic[] }) {
  const { scrollY } = useScroll();
  const [showFab, setShowFab] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setShowFab(y > window.innerHeight * 0.7));

  return (
    <main>
      {/* ---------- HERO ---------- */}
      <section style={{ minHeight: "100dvh", display: "grid", placeItems: "center", position: "relative", overflow: "hidden" }}>
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            aria-hidden
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1, rotate: i % 2 ? -360 : 360 }}
            transition={{ opacity: { duration: 1.2, delay: i * 0.2 }, scale: { duration: 1.2, delay: i * 0.2, ease }, rotate: { duration: 120 + i * 40, repeat: Infinity, ease: "linear" } }}
            style={{
              position: "absolute",
              width: `${44 + i * 22}vmin`,
              height: `${44 + i * 22}vmin`,
              borderRadius: "50%",
              border: "1px solid rgba(198,161,91,0.16)",
              borderTopColor: "rgba(198,161,91,0.5)",
            }}
          />
        ))}

        <motion.div variants={container} initial="hidden" animate="show" className="container-narrow" style={{ textAlign: "center", position: "relative", paddingBlock: 48 }}>
          <motion.div variants={item} style={{ display: "inline-grid", placeItems: "center", width: 64, height: 64, borderRadius: "50%", border: "1px solid var(--gold)", color: "var(--gold)" }}>
            <IconScissors width={26} height={26} />
          </motion.div>
          <motion.h1 variants={item} className="logo" style={{ fontSize: "var(--fs-hero)", margin: "20px 0 4px", lineHeight: 1 }}>
            DB<span>STYLE</span>
          </motion.h1>
          <motion.p variants={item} className="eyebrow">
            Barbería · Medellín
          </motion.p>
          <motion.p variants={item} className="display" style={{ fontSize: "var(--fs-lg)", margin: "28px 0 32px", color: "var(--gold-light)", fontWeight: 400, fontStyle: "italic" }}>
            {site.tagline}
          </motion.p>
          <motion.div variants={item} style={{ display: "grid", gap: 12 }}>
            <Link href="/reservar" className="btn btn-primary btn-block" style={{ justifyContent: "space-between" }}>
              <span className="row"><IconCalendar /> Agendar cita</span>
              <IconArrow />
            </Link>
            <Link href="/acceso" className="btn btn-ghost btn-block" style={{ justifyContent: "space-between" }}>
              <span className="row"><IconShield /> Acceso personal</span>
              <IconArrow />
            </Link>
          </motion.div>
          <motion.a variants={item} href="#servicios" className="muted" style={{ display: "inline-block", marginTop: 32, fontSize: "var(--fs-xs)", letterSpacing: "0.2em", textTransform: "uppercase" }}>
            Ver servicios ↓
          </motion.a>
        </motion.div>
      </section>

      {/* ---------- SERVICIOS ---------- */}
      <section id="servicios" className="section">
        <div className="container">
          <Reveal>
            <p className="eyebrow">Servicios</p>
            <h2 className="display h2" style={{ margin: "8px 0 32px" }}>
              Precisión en <em>cada detalle.</em>
            </h2>
          </Reveal>
          <div className="snap-row">
            {site.services.map((s, i) => (
              <Reveal key={s.id} delay={i * 0.06}>
                <Link href={`/reservar?servicio=${s.id}`} className="card card-hover" style={{ display: "block", height: "100%" }}>
                  <div className="row-between">
                    <h3 className="display" style={{ fontSize: "var(--fs-lg)" }}>{s.name}</h3>
                    <span className="price">{formatPrice(s.price)}</span>
                  </div>
                  <p className="muted" style={{ margin: "8px 0 16px", fontSize: "var(--fs-sm)" }}>{s.description}</p>
                  <span className="row muted" style={{ fontSize: "var(--fs-xs)" }}><IconClock width={16} height={16} /> {s.durationMin} min</span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- GALERÍA ---------- */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <Reveal>
            <p className="eyebrow">Trabajos</p>
            <h2 className="display h2" style={{ margin: "8px 0 32px" }}>
              Estilo que <em>habla por ti.</em>
            </h2>
          </Reveal>
          <div className="snap-row snap-photos">
            {site.gallery.map((src, i) => (
              <Reveal key={src} delay={i * 0.05}>
                <ImageSlot src={src} alt={`Corte realizado en DBStyle ${i + 1}`} label={`Foto ${i + 1}`} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- EQUIPO ---------- */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <Reveal>
            <p className="eyebrow">Equipo</p>
            <h2 className="display h2" style={{ margin: "8px 0 32px" }}>{barbers.length > 1 ? "Nuestros barberos" : "Tu barbero"}</h2>
          </Reveal>
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill, minmax(12rem, 14rem))" }}>
            {barbers.map((b) => (
              <Reveal key={b.id}>
                <ImageSlot src={b.photo} alt={`Barbero ${b.name}`} label={b.name} />
                <p className="display" style={{ fontSize: "var(--fs-lg)", marginTop: 12 }}>{b.name}</p>
                <p className="muted" style={{ fontSize: "var(--fs-sm)" }}>{b.role}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- HORARIO Y CONTACTO ---------- */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container grid-cards">
          <Reveal>
            <div className="card" style={{ height: "100%" }}>
              <p className="eyebrow row"><IconClock width={16} height={16} /> Horario</p>
              <div className="stack" style={{ marginTop: 16 }}>
                {hoursLabel(site.hours).map((h) => (
                  <div key={h.days} className="row-between" style={{ fontSize: "var(--fs-sm)" }}>
                    <span>{h.days}</span>
                    <span className="muted">{h.hours}</span>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="card" style={{ height: "100%" }}>
              <p className="eyebrow row"><IconPin width={16} height={16} /> Ubicación</p>
              <p style={{ margin: "16px 0" }}>{site.address}</p>
              <a className="btn btn-ghost btn-sm" href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener noreferrer">
                <IconWhatsApp width={16} height={16} /> Escríbenos
              </a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Botón flotante: aparece al pasar el hero (zona del pulgar) */}
      <AnimatePresence>
        {showFab && (
          <motion.div className="fab" style={{ x: "-50%" }} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }} transition={{ type: "spring", stiffness: 400, damping: 34 }}>
            <Link href="/reservar" className="btn btn-primary btn-block" style={{ boxShadow: "var(--shadow-gold)" }} onClick={() => haptic()}>
              <IconCalendar /> Agendar cita
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="footer" style={{ paddingBottom: "calc(96px + env(safe-area-inset-bottom))" }}>
        <Logo size="1rem" /> · Calidad en cada detalle · <Link href="/privacidad">Privacidad</Link>
      </footer>
    </main>
  );
}

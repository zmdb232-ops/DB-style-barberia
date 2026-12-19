"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { haptic } from "@/lib/haptics";
import { IconBack, IconScissors, IconShield } from "./Icons";

const ROLES = [
  { id: "admin", label: "Administrador" },
  { id: "barber", label: "Barbero" },
] as const;

export function LoginForm() {
  const router = useRouter();
  const [role, setRole] = useState<"admin" | "barber">("admin");
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, user, password }),
    }).catch(() => null);

    if (res?.ok) {
      router.push("/admin");
      router.refresh();
      return;
    }
    haptic("error");
    setLoading(false);
    setPassword("");
    setShake((n) => n + 1);
    setError((await res?.json().catch(() => null))?.error ?? "No pudimos conectar. Intenta de nuevo.");
  }

  return (
    <main className="container-narrow safe-top" style={{ paddingBottom: 48 }}>
      <Link href="/" className="link-back"><IconBack width={16} height={16} /> Volver al inicio</Link>
      <motion.form
        onSubmit={submit}
        className="card stack"
        style={{ marginTop: 16 }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0, x: shake ? [0, -8, 8, -5, 5, 0] : 0 }}
        key={shake}
        transition={{ duration: shake ? 0.4 : 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <div style={{ textAlign: "center" }}>
          <div style={{ display: "inline-grid", placeItems: "center", width: 56, height: 56, borderRadius: "50%", border: "1px solid var(--gold)", color: "var(--gold)" }}>
            <IconShield width={24} height={24} />
          </div>
          <p className="eyebrow" style={{ marginTop: 12 }}>Área privada</p>
          <h1 className="display" style={{ fontSize: "var(--fs-xl)" }}>Acceso <em>DBStyle.</em></h1>
        </div>

        <div role="tablist" aria-label="Tipo de usuario" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 8 }}>
          {ROLES.map((r) => (
            <button key={r.id} type="button" role="tab" aria-selected={role === r.id} onClick={() => setRole(r.id)} className="btn btn-sm btn-ghost" style={{ position: "relative", padding: "0 6px", letterSpacing: "0.05em", border: "1px solid var(--line)", color: role === r.id ? "var(--ink)" : undefined }}>
              {role === r.id && <motion.span layoutId="role-pill" style={{ position: "absolute", inset: -1, borderRadius: "var(--r-md)", background: "var(--gold)" }} transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span style={{ position: "relative" }}>{r.id === "barber" && <IconScissors width={14} height={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />}{r.label}</span>
            </button>
          ))}
        </div>

        <div className="field">
          <label className="label" htmlFor="user">Usuario</label>
          <input id="user" className="input" autoComplete="username" autoCapitalize="none" value={user} onChange={(e) => setUser(e.target.value)} required />
        </div>
        <div className="field">
          <label className="label" htmlFor="pass">Contraseña</label>
          <input id="pass" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>

        {error && <p className="banner" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={loading || !user || !password}>{loading ? "Ingresando…" : "Ingresar"}</button>
      </motion.form>
    </main>
  );
}

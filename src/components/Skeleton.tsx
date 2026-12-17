import type { CSSProperties } from "react";

/** Bloque con shimmer dorado. Úsalo mientras carga contenido real. */
export function Skeleton({ w = "100%", h = 16, r, style }: { w?: number | string; h?: number | string; r?: number; style?: CSSProperties }) {
  return <div className="skeleton" aria-hidden style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

export function SlotsSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="slots" role="status" aria-label="Cargando horarios">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} h={44} r={12} />
      ))}
    </div>
  );
}

export function AppointmentSkeleton() {
  return (
    <div className="card appt" aria-hidden>
      <Skeleton w={72} h={28} />
      <div style={{ display: "grid", gap: 8 }}>
        <Skeleton w="55%" h={18} />
        <Skeleton w="35%" h={14} />
      </div>
      <Skeleton w={160} h={36} r={12} />
    </div>
  );
}

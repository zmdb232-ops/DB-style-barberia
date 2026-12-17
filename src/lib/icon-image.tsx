import { ImageResponse } from "next/og";

/** Ícono de la app: anillo dorado con las iniciales. `maskable` deja margen seguro para Android. */
export function iconImage(size: number, maskable = false) {
  const inner = maskable ? size * 0.62 : size * 0.8;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0b0b0b" }}>
        <div
          style={{
            width: inner,
            height: inner,
            borderRadius: "50%",
            border: `${Math.max(2, size * 0.015)}px solid #c6a15b`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#e8d7b6",
            fontSize: inner * 0.42,
            fontWeight: 800,
            letterSpacing: inner * 0.02,
          }}
        >
          DB
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}

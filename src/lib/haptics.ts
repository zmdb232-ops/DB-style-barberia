/**
 * Vibración táctil, en la medida en que cada sistema lo permite:
 *  - Android (Chrome): navigator.vibrate.
 *  - iOS 17.4+ (Safari / PWA): el interruptor nativo <input switch> emite un tic háptico
 *    cuando se activa desde un gesto del usuario.
 * En cualquier otro caso no hace nada. Siempre debe llamarse dentro de un evento de toque/clic.
 */
export function haptic(kind: "light" | "success" | "error" = "light") {
  if (typeof navigator === "undefined") return;
  try {
    if ("vibrate" in navigator) {
      navigator.vibrate(kind === "success" ? [12, 40, 18] : kind === "error" ? [30, 40, 30] : 8);
      return;
    }
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.style.cssText = "position:fixed;opacity:0;pointer-events:none;top:0;left:0";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    label.appendChild(input);
    document.body.appendChild(label);
    label.click();
    label.remove();
  } catch {
    /* sin soporte */
  }
}

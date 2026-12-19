/** fetch para el panel: siempre devuelve { ok, data } y data.error si algo falla. */
export async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const res = await fetch(url, init);
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}

export const sendJson = <T,>(url: string, method: string, body: unknown) =>
  api<T>(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

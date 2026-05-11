const base = import.meta.env.VITE_API_BASE ?? "";

export type ApiError = { error: string; details?: unknown };

export async function api<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const h = new Headers(headers);
  h.set("Content-Type", "application/json");
  if (token) h.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${base}${path}`, { ...rest, headers: h });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? (JSON.parse(text) as unknown) : null;
  if (!res.ok) {
    const err = (data ?? { error: res.statusText }) as ApiError;
    throw Object.assign(new Error(err.error || "Request failed"), {
      status: res.status,
      body: err,
    });
  }
  return data as T;
}

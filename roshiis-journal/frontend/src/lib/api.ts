/**
 * Typed fetch layer over the backend's /api routes. Always call relative paths:
 * apiGet("/status") -> /api/status (proxied to :8001 by Vite in dev).
 * `T` is your assertion about the response shape, not a runtime check.
 */
const API_BASE = "/api";

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, body: unknown, message?: string) {
    super(message ?? `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function request<T>(method: string, path: string, body?: unknown, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    method,
    headers,
    credentials: "same-origin",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const parsed = await parseBody(response);
  if (!response.ok) throw new ApiError(response.status, parsed);
  return parsed as T;
}

export const apiGet = <T>(path: string, init?: RequestInit) => request<T>("GET", path, undefined, init);
export const apiPost = <T>(path: string, body?: unknown, init?: RequestInit) => request<T>("POST", path, body, init);
export const apiPut = <T>(path: string, body?: unknown, init?: RequestInit) => request<T>("PUT", path, body, init);
export const apiPatch = <T>(path: string, body?: unknown, init?: RequestInit) => request<T>("PATCH", path, body, init);
export const apiDelete = <T>(path: string, init?: RequestInit) => request<T>("DELETE", path, undefined, init);

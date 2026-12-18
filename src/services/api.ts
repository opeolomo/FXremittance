/**
 * HTTP client for the FXRemit API. Authentication is a session cookie the API
 * sets on login. The API is enabled when the app is built
 * with VITE_API_URL (e.g. "/api" when served by the backend). Without it the
 * app runs as a self-contained demo with browser storage.
 */
const BASE = (import.meta.env?.VITE_API_URL as string | undefined)?.replace(/\/$/, '');
export const API_ENABLED = Boolean(BASE);

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

/** Fired on any 401 so the app can drop its cached account state. */
export const UNAUTHENTICATED_EVENT = 'fxr:unauthenticated';

async function request<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin', // session cookie (HttpOnly, set by the API)
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = data?.error ?? {};
    if (res.status === 401 && typeof window !== 'undefined') window.dispatchEvent(new Event(UNAUTHENTICATED_EVENT));
    throw new ApiRequestError(res.status, e.code ?? 'http_error', e.message ?? `Request failed (${res.status})`, e.details);
  }
  return data as T;
}

export const apiGet = <T>(path: string) => request<T>('GET', path);
export const apiPost = <T>(path: string, body?: unknown, headers?: Record<string, string>) => request<T>('POST', path, body, headers);
export const apiDelete = (path: string) => request<void>('DELETE', path);

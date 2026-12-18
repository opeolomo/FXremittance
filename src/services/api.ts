/**
 * HTTP client for the FXRemit API. The API is enabled when the app is built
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

const CUSTOMER_KEY = 'fxr.customer.v1';

/** Placeholder identity until login exists — see server/src/app.ts customerId(). */
export function customerId(): string {
  let id = localStorage.getItem(CUSTOMER_KEY);
  if (!id) {
    id = 'cus_' + crypto.randomUUID().replace(/-/g, '');
    localStorage.setItem(CUSTOMER_KEY, id);
  }
  return id;
}

async function request<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'X-Customer-Id': customerId(),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = data?.error ?? {};
    throw new ApiRequestError(res.status, e.code ?? 'http_error', e.message ?? `Request failed (${res.status})`, e.details);
  }
  return data as T;
}

export const apiGet = <T>(path: string) => request<T>('GET', path);
export const apiPost = <T>(path: string, body?: unknown, headers?: Record<string, string>) => request<T>('POST', path, body, headers);
export const apiDelete = (path: string) => request<void>('DELETE', path);

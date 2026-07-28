import type { ApiEnvelope } from '@/types/api';

export const API_BASE_URL = 'https://leemitly.onrender.com/api/v1';

/**
 * Timeout per attempt. Render.com free-tier can take 30-60s to cold-start,
 * so we give each attempt 90 seconds before giving up.
 */
const DEFAULT_TIMEOUT_MS = 90_000;

/** Typed error surfaced to hooks/components. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(message: string, status: number, code: ApiErrorCode) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export type ApiErrorCode =
  | 'network'
  | 'timeout'
  | 'not_found'
  | 'validation'
  | 'server'
  | 'unauthorized'
  | 'unknown';

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Override the default timeout in milliseconds. */
  timeoutMs?: number;
  /** Skip JSON parsing of the response (returns raw Response). */
  raw?: boolean;
}

// ── Platform detection ────────────────────────────────────────────────────────

/**
 * Detect Capacitor native WebView.
 * In Capacitor, window.Capacitor is injected by the native bridge.
 * We use this to switch to the header-based token flow instead of cookies
 * (cookies are blocked in Capacitor WebViews for cross-origin requests).
 */
export function isCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  return !!(window as any).Capacitor;
}

// ── Auth Token Management ─────────────────────────────────────────────────────

const STORAGE_KEY_ACCESS = 'lm_access_token';
const STORAGE_KEY_REFRESH = 'lm_refresh_token';
const STORAGE_KEY_CSRF = 'lm_csrf_token';

let accessToken: string | null = null;
let isRefreshing = false;
let refreshSubscribers: Array<(token: string | null) => void> = [];

export function setAccessToken(token: string | null) {
  accessToken = token;
  try {
    if (token) {
      localStorage.setItem(STORAGE_KEY_ACCESS, token);
    } else {
      localStorage.removeItem(STORAGE_KEY_ACCESS);
    }
  } catch {
    // localStorage unavailable — keep token in memory only
  }
}

export function getAccessToken() {
  if (accessToken) return accessToken;
  try {
    accessToken = localStorage.getItem(STORAGE_KEY_ACCESS);
  } catch {
    accessToken = null;
  }
  return accessToken;
}

/** Persist refresh + CSRF tokens when the backend returns them in the response body. */
export function saveCapacitorTokens(
  refreshToken: string | null | undefined,
  csrfToken: string | null | undefined
) {
  try {
    if (refreshToken) {
      localStorage.setItem(STORAGE_KEY_REFRESH, refreshToken);
    }
    if (csrfToken) {
      localStorage.setItem(STORAGE_KEY_CSRF, csrfToken);
    }
  } catch {
    // localStorage unavailable — silently ignore
  }
}

/** Read persisted refresh token (Capacitor path). */
export function getStoredRefreshToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY_REFRESH);
  } catch {
    return null;
  }
}

/** Read persisted CSRF token (Capacitor path). */
export function getStoredCsrfToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY_CSRF);
  } catch {
    return null;
  }
}

/** Clear all persisted tokens (Capacitor path). */
export function clearStoredTokens() {
  try {
    localStorage.removeItem(STORAGE_KEY_ACCESS);
    localStorage.removeItem(STORAGE_KEY_REFRESH);
    localStorage.removeItem(STORAGE_KEY_CSRF);
  } catch {
    // ignore
  }
}

/** Get a CSRF token — localStorage for Capacitor, cookie otherwise. */
function getCsrfToken(): string | null {
  const stored = getStoredCsrfToken();
  if (stored) return stored;

  // Cookie-based fallback for same-site browser deployments
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^| )csrf_token=([^;]+)'));
  return match ? decodeURIComponent(match[2]) : null;
}

function onRefreshed(token: string | null) {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

function subscribeTokenRefresh(cb: (token: string | null) => void) {
  refreshSubscribers.push(cb);
}

// ── Fetch Infrastructure ──────────────────────────────────────────────────────

function buildHeaders(init?: HeadersInit, method: string = 'GET'): Headers {
  const headers = new Headers(init);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');

  const token = getAccessToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  // Tell backend this is a Capacitor native client so it returns tokens in body
  if (isCapacitor()) {
    headers.set('x-client-platform', 'capacitor');
    // Send stored refresh token as a header (Capacitor can't use cookies)
    const storedRefresh = getStoredRefreshToken();
    if (storedRefresh) {
      headers.set('x-refresh-token', storedRefresh);
    }
  }

  // Include CSRF token for mutating requests
  if (method !== 'GET' && method !== 'HEAD') {
    const csrf = getCsrfToken();
    if (csrf) {
      headers.set('x-csrf-token', csrf);
    }
  }

  return headers;
}

function buildUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/$/, '');
  const tail = path.startsWith('/') ? path : `/${path}`;
  return `${base}${tail}`;
}

function classifyError(status: number): ApiErrorCode {
  if (status === 401) return 'unauthorized';
  if (status === 404) return 'not_found';
  if (status >= 400 && status < 500) return 'validation';
  if (status >= 500) return 'server';
  return 'unknown';
}

/** Core fetch wrapper handling single request. */
async function executeRequest<T>(
  path: string,
  options: RequestOptions
): Promise<T> {
  const { body, timeoutMs = DEFAULT_TIMEOUT_MS, raw, headers, method, ...rest } = options;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      ...rest,
      method,
      headers: buildHeaders(headers, method),
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: rest.signal ?? controller.signal,
      // Only send cookies in browser mode — Capacitor doesn't support cross-origin cookies
      credentials: isCapacitor() ? 'omit' : 'include',
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Request timed out.', 0, 'timeout');
    }
    throw new ApiError('Unable to connect to server.', 0, 'network');
  }
  clearTimeout(timeoutId);

  if (raw) {
    return response as unknown as T;
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const errorBody = await response.json();
      detail = errorBody?.detail ?? errorBody?.message ?? detail;
    } catch {
      // no-op
    }
    throw new ApiError(detail, response.status, classifyError(response.status));
  }

  if (response.status === 204) {
    return undefined as unknown as T;
  }

  const payload = (await response.json()) as T | ApiEnvelope<T>;
  if (
    payload &&
    typeof payload === 'object' &&
    'success' in payload &&
    'data' in payload
  ) {
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
}

/**
 * Single-flight token refresh. Used by both the 401 interceptor in apiRequest
 * and AuthProvider.restoreSession to prevent concurrent double-refresh.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (isRefreshing) {
    return new Promise<string | null>((resolve) => {
      subscribeTokenRefresh(resolve);
    });
  }

  isRefreshing = true;

  try {
    const refreshResponse = await executeRequest<any>('/auth/refresh', {
      method: 'POST',
    });
    setAccessToken(refreshResponse.access_token);
    saveCapacitorTokens(refreshResponse.refresh_token, refreshResponse.csrf_token);
    onRefreshed(refreshResponse.access_token);
    return refreshResponse.access_token;
  } catch (refreshError) {
    const refreshIsUnauthorized =
      refreshError instanceof ApiError && refreshError.status === 401;

    if (refreshIsUnauthorized) {
      setAccessToken(null);
      clearStoredTokens();
      onRefreshed(null);
    } else {
      onRefreshed(accessToken);
    }

    throw refreshError;
  } finally {
    isRefreshing = false;
  }
}

/** Interceptor layer with single-flight refresh logic. */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  try {
    return await executeRequest<T>(path, options);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      // Don't intercept refresh loops
      if (path === '/auth/refresh' || path === '/auth/login') {
        throw error;
      }

      let newToken: string | null = null;
      try {
        newToken = await refreshAccessToken();
      } catch (refreshError) {
        if (refreshError instanceof ApiError && refreshError.status === 401) {
          if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
            window.location.href = '/login';
          }
        }
        throw refreshError;
      }

      if (newToken) {
        return await executeRequest<T>(path, options);
      }

      throw error;
    }
    throw error;
  }
}

/** Convenience verb helpers. */
export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  del: <T>(path: string, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};

export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'network':
        return 'Unable to connect to server.';
      case 'timeout':
        return 'The request took too long. Please try again.';
      case 'not_found':
        return 'Resource not found.';
      case 'server':
        return 'Something went wrong on the server.';
      case 'unauthorized':
        return err.message || 'Please log in to continue.';
      case 'validation':
        return err.message || 'Invalid request.';
      default:
        return err.message || 'Something went wrong.';
    }
  }
  return 'Something went wrong.';
}

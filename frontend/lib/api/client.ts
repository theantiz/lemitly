import type { ApiEnvelope } from '@/types/api';

export const API_BASE_URL = 'https://leemitly.onrender.com/api/v1';

const DEFAULT_TIMEOUT_MS = 60_000;
const ACCESS_TOKEN_STORAGE_KEY = 'lemitly.accessToken';
const REFRESH_TOKEN_STORAGE_KEY = 'lemitly.refreshToken';
const CSRF_TOKEN_STORAGE_KEY = 'lemitly.csrfToken';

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

// ── Auth Token Management ──────────────────────────────────────────────────

let accessToken: string | null = null;
let isRefreshing = false;
let refreshSubscribers: Array<(token: string | null) => void> = [];

type CapacitorWindow = Window & {
  Capacitor?: {
    isNativePlatform?: () => boolean;
  };
};

function isNativeCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  return !!(window as CapacitorWindow).Capacitor?.isNativePlatform?.();
}

function readStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (value) {
      window.localStorage.setItem(key, value);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage failures; in-memory auth still works for this launch.
  }
}

export function setAccessToken(token: string | null) {
  accessToken = token;
  if (isNativeCapacitor()) {
    writeStorage(ACCESS_TOKEN_STORAGE_KEY, token);
  }
}

export function getAccessToken() {
  return accessToken;
}

export function hydrateAccessToken() {
  if (accessToken) return accessToken;
  if (!isNativeCapacitor()) return null;
  accessToken = readStorage(ACCESS_TOKEN_STORAGE_KEY);
  return accessToken;
}

export function setNativeRefreshSession(
  refreshToken?: string | null,
  csrfToken?: string | null
) {
  if (!isNativeCapacitor()) return;
  if (refreshToken !== undefined) {
    writeStorage(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
  }
  if (csrfToken !== undefined) {
    writeStorage(CSRF_TOKEN_STORAGE_KEY, csrfToken);
  }
}

export function clearNativeAuthSession() {
  accessToken = null;
  writeStorage(ACCESS_TOKEN_STORAGE_KEY, null);
  writeStorage(REFRESH_TOKEN_STORAGE_KEY, null);
  writeStorage(CSRF_TOKEN_STORAGE_KEY, null);
}

export function getNativeRefreshHeaders(): HeadersInit {
  if (!isNativeCapacitor()) return {};
  const refreshToken = readStorage(REFRESH_TOKEN_STORAGE_KEY);
  const csrfToken = readStorage(CSRF_TOKEN_STORAGE_KEY);
  return {
    ...(refreshToken ? { 'x-refresh-token': refreshToken } : {}),
    ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
  };
}

/** Get a CSRF token from cookies if one exists (for non-GET requests). */
function getCsrfToken(): string | null {
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(new RegExp('(^| )csrf_token=([^;]+)'));
    if (match) return decodeURIComponent(match[2]);
  }
  return isNativeCapacitor() ? readStorage(CSRF_TOKEN_STORAGE_KEY) : null;
}

function onRefreshed(token: string | null) {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

function subscribeTokenRefresh(cb: (token: string | null) => void) {
  refreshSubscribers.push(cb);
}

// ── Fetch Infrastructure ───────────────────────────────────────────────────

function buildHeaders(init?: HeadersInit, method: string = 'GET'): Headers {
  const headers = new Headers(init);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');

  if (isNativeCapacitor()) {
    headers.set('x-client-platform', 'capacitor');
  }

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  // Include CSRF token for mutating requests if available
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
      credentials: 'include', // Needed for refresh/CSRF cookies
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

      if (isRefreshing) {
        // Wait for the in-progress refresh
        return new Promise<T>((resolve, reject) => {
          subscribeTokenRefresh((token) => {
            if (token) {
              resolve(executeRequest<T>(path, options));
            } else {
              reject(error);
            }
          });
        });
      }

      isRefreshing = true;

      try {
        const refreshResponse = await executeRequest<any>('/auth/refresh', {
          method: 'POST',
          headers: getNativeRefreshHeaders(),
        });
        setNativeRefreshSession(
          refreshResponse.refresh_token,
          refreshResponse.csrf_token
        );
        setAccessToken(refreshResponse.access_token);
        onRefreshed(refreshResponse.access_token);
        // Retry original request
        return await executeRequest<T>(path, options);
      } catch (refreshError) {
        clearNativeAuthSession();
        onRefreshed(null);
        
        // If refresh fails, we should redirect to login on the client.
        // We can dispatch an event or just do a hard redirect if in browser.
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
           window.location.href = '/login';
        }
        
        throw refreshError;
      } finally {
        isRefreshing = false;
      }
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

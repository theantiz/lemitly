import type { ApiEnvelope } from '@/types/api';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000/api/v1';

const DEFAULT_TIMEOUT_MS = 15_000;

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

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

/** Get a CSRF token from cookies if one exists (for non-GET requests). */
function getCsrfToken(): string | null {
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

// ── Fetch Infrastructure ───────────────────────────────────────────────────

function buildHeaders(init?: HeadersInit, method: string = 'GET'): Headers {
  const headers = new Headers(init);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');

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
        });
        setAccessToken(refreshResponse.access_token);
        onRefreshed(refreshResponse.access_token);
        // Retry original request
        return await executeRequest<T>(path, options);
      } catch (refreshError) {
        setAccessToken(null);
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

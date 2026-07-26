import type { ApiEnvelope } from '@/types/api';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000/api/v1';

const DEFAULT_TIMEOUT_MS = 15_000;

/** Typed error surfaced to hooks/components. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(
    message: string,
    status: number,
    code: ApiErrorCode
  ) {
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
  | 'unknown';

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Override the default timeout in milliseconds. */
  timeoutMs?: number;
  /** Skip JSON parsing of the response (returns raw Response). */
  raw?: boolean;
}

function buildHeaders(init?: HeadersInit): Headers {
  const headers = new Headers(init);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');
  return headers;
}

function buildUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/$/, '');
  const tail = path.startsWith('/') ? path : `/${path}`;
  return `${base}${tail}`;
}

function classifyError(status: number): ApiErrorCode {
  if (status === 404) return 'not_found';
  if (status >= 400 && status < 500) return 'validation';
  if (status >= 500) return 'server';
  return 'unknown';
}

/**
 * Centralized fetch wrapper: base URL, JSON encode/decode, timeout via AbortController,
 * and structured ApiError on failure. Never call fetch directly outside this module.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, timeoutMs = DEFAULT_TIMEOUT_MS, raw, headers, ...rest } = options;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      ...rest,
      headers: buildHeaders(headers),
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: rest.signal ?? controller.signal,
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
      // Response had no JSON body — keep the default detail.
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

/** Convenience verb helpers. */
export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  del: <T>(path: string, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};

/** Friendlier message for an unknown error, used by toast fallbacks. */
export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'network':
        return 'Unable to connect to server.';
      case 'timeout':
        return 'The request took too long. Please try again.';
      case 'not_found':
        return 'Tracker not found.';
      case 'server':
        return 'Something went wrong on the server.';
      case 'validation':
        return err.message || 'Invalid request.';
      default:
        return err.message || 'Something went wrong.';
    }
  }
  return 'Something went wrong.';
}

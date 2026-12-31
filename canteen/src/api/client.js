// Standardized API client for the canteen vendor portal

export const TOKEN_KEY = 'authToken';
export const PROFILE_CACHE_KEY = 'kleats:canteen-profile';
export const DEFAULT_CANTEEN_PLACEHOLDER = '/KL-eats.png';

/**
 * Normalizes a base URL to an origin without trailing slash or trailing `/api`.
 * Prevents duplicated `/api/api/...` paths regardless of how VITE_API_URL is set.
 */
export function normalizeBaseUrl(raw = '') {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '');
  return cleaned.replace(/\/api$/i, '');
}

export const API_BASE_URL = normalizeBaseUrl(
  import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || ''
);

export function buildApiUrl(path = '') {
  if (!path) return API_BASE_URL;
  const clean = String(path).trim().replace(/^\/+(https?:\/\/)/i, '$1');
  if (/^https?:\/\//i.test(clean)) return clean;
  const normalizedPath = clean.startsWith('/') ? clean : `/${clean}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function resolveImageUrl(path = '', fallback = DEFAULT_CANTEEN_PLACEHOLDER) {
  if (!path) return fallback;
  const clean = String(path).trim().replace(/^\/+(https?:\/\/)/i, '$1');
  if (!clean) return fallback;
  if (/^https?:\/\//i.test(clean) || clean.startsWith('data:')) return clean;
  if (clean.startsWith('/images/')) return buildApiUrl(clean);
  if (clean.startsWith('/')) return clean;
  return buildApiUrl(clean);
}

export function clearProfileCache() {
  try {
    localStorage.removeItem(PROFILE_CACHE_KEY);
  } catch {}
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  clearProfileCache();
}

export function getAuthHeaders(token) {
  const t = token === undefined ? getToken() : token;
  if (!t) return {};
  return { Authorization: t.toLowerCase().startsWith('bearer ') ? t : `Bearer ${t}` };
}

export class ApiError extends Error {
  constructor(message, status, code, body) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/**
 * Raw Response variant for callers that need HTTP status codes (e.g. 304 cache fallback).
 */
export async function apiFetchResponse(path, options = {}) {
  const { auth = true, token, headers: customHeaders = {}, body, ...rest } = options;
  const url = buildApiUrl(path);
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const headers = {
    Accept: 'application/json',
    ...(body && !isFormData && !customHeaders['Content-Type'] ? { 'Content-Type': 'application/json' } : {}),
    ...(auth ? getAuthHeaders(token) : {}),
    ...customHeaders,
  };

  return fetch(url, {
    ...rest,
    body,
    headers,
  });
}

/**
 * Centralized fetch wrapper: normalizes base URL, attaches `Authorization: Bearer <token>`,
 * parses JSON safely, and throws ApiError on non-OK responses.
 */
export async function apiFetch(path, options = {}) {
  const res = await apiFetchResponse(path, options);
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(`Invalid JSON response: ${text.slice(0, 200)}`, res.status, undefined, text);
    }
  }
  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && (data.message || data.error)) ||
      `Request failed (status ${res.status})`;
    throw new ApiError(message, res.status, data?.code, data);
  }
  return data;
}

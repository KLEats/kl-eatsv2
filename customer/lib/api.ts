// Standardized API client for the customer portal

export const TOKEN_KEY = "auth_token"

/**
 * Normalizes a base URL to an origin without a trailing slash or trailing `/api`.
 * Prevents duplicated `/api/api/...` paths regardless of how NEXT_PUBLIC_API_URL is set.
 */
export function normalizeBaseUrl(raw?: string): string {
  const cleaned = (raw || "").trim().replace(/\/+$/, "")
  return cleaned.replace(/\/api$/i, "")
}

export const API_BASE_URL = normalizeBaseUrl(process.env.NEXT_PUBLIC_API_URL)

export function buildApiUrl(path: string): string {
  if (!path) return API_BASE_URL
  const clean = String(path).trim().replace(/^\/+(https?:\/\/)/i, "$1")
  if (/^https?:\/\//i.test(clean)) return clean
  const normalizedPath = clean.startsWith("/") ? clean : `/${clean}`
  return `${API_BASE_URL}${normalizedPath}`
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(TOKEN_KEY, token)
    // Remove legacy duplicate key if present
    localStorage.removeItem("token")
  } catch {}
}

export function clearToken(): void {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem("token")
  } catch {}
}

export function getAuthHeaders(token?: string | null): Record<string, string> {
  const t = token === undefined ? getToken() : token
  if (!t) return {}
  return { Authorization: t.toLowerCase().startsWith("bearer ") ? t : `Bearer ${t}` }
}

// Standardized API response envelope (backward-compatible with legacy `{ code, message, data }`)
export interface ApiResponse<T = any> {
  success?: boolean
  code?: number
  message?: string
  data: T
  error?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public code?: number | string,
    public body?: any,
  ) {
    super(message)
    this.name = "ApiError"
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>
  /** Set to false to omit Authorization header even if a token exists */
  auth?: boolean
  /** Optional explicit token override */
  token?: string | null
  /** Optional timeout in ms */
  timeoutMs?: number
}

/**
 * Raw Response variant of apiFetch for callers that need status codes or custom body handling.
 */
export async function apiFetchResponse(path: string, options: ApiFetchOptions = {}): Promise<Response> {
  const { auth = true, token, timeoutMs, headers: customHeaders, body, signal, ...rest } = options
  const url = buildApiUrl(path)

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(body && !isFormData && !customHeaders?.["Content-Type"] ? { "Content-Type": "application/json" } : {}),
    ...(auth ? getAuthHeaders(token) : {}),
    ...customHeaders,
  }

  let controller: AbortController | undefined
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  let effectiveSignal = signal
  if (timeoutMs && !signal) {
    controller = new AbortController()
    effectiveSignal = controller.signal
    timeoutId = setTimeout(() => controller?.abort(), timeoutMs)
  }

  try {
    return await fetch(url, {
      ...rest,
      body,
      headers,
      signal: effectiveSignal,
    })
  } finally {
    if (timeoutId) clearTimeout(timeoutId)
  }
}

/**
 * Centralized fetch wrapper: normalizes base URL, attaches `Authorization: Bearer <token>`,
 * parses JSON safely, and throws ApiError on non-OK HTTP responses.
 */
export async function apiFetch<T = any>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const res = await apiFetchResponse(path, options)
  const text = await res.text().catch(() => "")
  let parsed: any = null
  if (text) {
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = text
    }
  }

  if (!res.ok) {
    const message =
      (parsed && typeof parsed === "object" && (parsed.message || parsed.error)) ||
      (typeof parsed === "string" && parsed) ||
      `HTTP ${res.status} ${res.statusText}`
    throw new ApiError(message, res.status, parsed?.code, parsed)
  }

  return parsed as T
}

// API endpoints
export const API_ENDPOINTS = {
  // Auth endpoints
  LOGIN: "/api/User/auth/login",
  LOGIN_OAUTH: "/api/User/auth/login-oauth",
  DEV_LOGIN: "/api/User/auth/dev-login",
  LOGOUT: "/api/User/auth/logout",
  GET_USER_DATA: "/api/User/auth/get-user-data",
  EDIT_USER_DATA: "/api/User/auth/edit-user-data",
  FILL_USER_DATA: "/api/User/auth/fill-user-data",
  CHECK_PHONE_STATUS: "/api/User/auth/check-phone-status",

  // Explore endpoints
  CANTEENS: "/api/explore/canteens",
  CANTEEN_DETAILS: (id: string | number) => `/api/explore/canteen/details/${id}`,
  CANTEEN_CATEGORIES: (id: string | number) => `/api/explore/canteen/categories/${id}`,
  ITEMS: "/api/explore/items",
  ITEM: "/api/explore/item",
  CATEGORIES: "/api/explore/categories",
  ITEMS_BY_CATEGORY: (category: string) => `/api/explore/get/items-by-category/${encodeURIComponent(category)}`,

  // Cart endpoints
  CART_GET: "/api/User/cart/getCartItems",
  CART_ADD: "/api/User/cart/addToCart",
  CART_UPDATE: "/api/User/cart/updateCart",
  CART_REMOVE: "/api/User/cart/removeItemCart",
  CART_CLEAR: "/api/User/cart/clearCart",

  // Order endpoints
  ORDERS: "/api/User/order/getOrders",
  ORDER_DETAILS: (id: string | number) => `/api/User/order/details/${encodeURIComponent(String(id))}`,
  PLACE_ORDER: "/api/User/order/placeOrder",
}

// Generic API client class (uses the same helpers under the hood)
class ApiClient {
  setToken(token: string) {
    setToken(token)
  }

  clearToken() {
    clearToken()
  }

  async get<T>(endpoint: string, options?: ApiFetchOptions): Promise<T> {
    return apiFetch<T>(endpoint, { ...options, method: "GET" })
  }

  async post<T>(endpoint: string, data?: any, options?: ApiFetchOptions): Promise<T> {
    return apiFetch<T>(endpoint, {
      ...options,
      method: "POST",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    })
  }

  async put<T>(endpoint: string, data?: any, options?: ApiFetchOptions): Promise<T> {
    return apiFetch<T>(endpoint, {
      ...options,
      method: "PUT",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    })
  }

  async patch<T>(endpoint: string, data?: any, options?: ApiFetchOptions): Promise<T> {
    return apiFetch<T>(endpoint, {
      ...options,
      method: "PATCH",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    })
  }

  async delete<T>(endpoint: string, options?: ApiFetchOptions): Promise<T> {
    return apiFetch<T>(endpoint, { ...options, method: "DELETE" })
  }
}

export const apiClient = new ApiClient()

export const handleApiError = (error: any): ApiError => {
  if (error instanceof ApiError) {
    return error
  }
  return new ApiError(error?.message || "Unknown error occurred")
}

// ============================================================================
// Image URL resolution & cached canteen fetchers (minimizes duplicate requests)
// ============================================================================

export const DEFAULT_CANTEEN_PLACEHOLDER = "/placeholder.svg"
const CANTEENS_CACHE_KEY = "kleats:canteens:all"
const CANTEEN_DETAIL_CACHE_PREFIX = "kleats:canteen:detail:"
const CANTEEN_CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes

let canteensMemoryCache: { data: any[]; ts: number } | null = null
let canteensInFlight: Promise<any[]> | null = null
const canteenDetailMemoryCache = new Map<string, { data: any; ts: number }>()
const canteenDetailInFlight = new Map<string, Promise<any>>()

export function resolveImageUrl(path?: string | null, fallback = DEFAULT_CANTEEN_PLACEHOLDER): string {
  if (!path) return fallback
  const clean = String(path).trim().replace(/^\/+(https?:\/\/)/i, "$1")
  if (!clean) return fallback
  if (/^https?:\/\//i.test(clean) || clean.startsWith("data:")) return clean
  if (clean.startsWith("/images/")) return buildApiUrl(clean)
  if (clean.startsWith("/")) return clean
  return buildApiUrl(clean)
}

function readSessionCache<T>(key: string, ttlMs = CANTEEN_CACHE_TTL_MS): T | null {
  if (typeof window === "undefined") return null
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && "data" in parsed && typeof parsed.ts === "number" && Date.now() - parsed.ts < ttlMs) {
      return parsed.data as T
    }
  } catch {}
  return null
}

function writeSessionCache(key: string, data: any): void {
  if (typeof window === "undefined") return
  try {
    sessionStorage.setItem(key, JSON.stringify({ data, ts: Date.now() }))
  } catch {}
}

export async function fetchCanteensCached<T = any>(forceRefresh = false): Promise<T[]> {
  if (!forceRefresh) {
    if (canteensMemoryCache && Date.now() - canteensMemoryCache.ts < CANTEEN_CACHE_TTL_MS) {
      return canteensMemoryCache.data as T[]
    }
    const stored = readSessionCache<T[]>(CANTEENS_CACHE_KEY)
    if (stored && Array.isArray(stored)) {
      canteensMemoryCache = { data: stored, ts: Date.now() }
      return stored
    }
    if (canteensInFlight) {
      return canteensInFlight as Promise<T[]>
    }
  }

  canteensInFlight = apiFetch<ApiResponse<T[]>>(API_ENDPOINTS.CANTEENS, { auth: false })
    .then((json) => {
      if (json?.code !== 1 || !Array.isArray(json.data)) {
        throw new ApiError(json?.message || "Failed to fetch canteens")
      }
      canteensMemoryCache = { data: json.data, ts: Date.now() }
      writeSessionCache(CANTEENS_CACHE_KEY, json.data)
      return json.data
    })
    .finally(() => {
      canteensInFlight = null
    })

  return canteensInFlight as Promise<T[]>
}

export async function fetchCanteenDetailsCached<T = any>(
  canteenId: string | number,
  forceRefresh = false,
): Promise<T> {
  const key = String(canteenId)
  if (!forceRefresh) {
    const mem = canteenDetailMemoryCache.get(key)
    if (mem && Date.now() - mem.ts < CANTEEN_CACHE_TTL_MS) {
      return mem.data as T
    }
    const stored = readSessionCache<T>(`${CANTEEN_DETAIL_CACHE_PREFIX}${key}`)
    if (stored) {
      canteenDetailMemoryCache.set(key, { data: stored, ts: Date.now() })
      return stored
    }
    const inflight = canteenDetailInFlight.get(key)
    if (inflight) return inflight as Promise<T>
  }

  const req = apiFetch<ApiResponse<T>>(API_ENDPOINTS.CANTEEN_DETAILS(key), { auth: false })
    .then((json) => {
      if (json?.code !== 1 || !json.data) {
        throw new ApiError(json?.message || "Failed to fetch canteen details")
      }
      canteenDetailMemoryCache.set(key, { data: json.data, ts: Date.now() })
      writeSessionCache(`${CANTEEN_DETAIL_CACHE_PREFIX}${key}`, json.data)
      return json.data
    })
    .finally(() => {
      canteenDetailInFlight.delete(key)
    })

  canteenDetailInFlight.set(key, req)
  return req
}

export function invalidateCanteenCache(canteenId?: string | number): void {
  canteensMemoryCache = null
  if (typeof window !== "undefined") {
    try {
      sessionStorage.removeItem(CANTEENS_CACHE_KEY)
      if (canteenId !== undefined) {
        canteenDetailMemoryCache.delete(String(canteenId))
        sessionStorage.removeItem(`${CANTEEN_DETAIL_CACHE_PREFIX}${canteenId}`)
      } else {
        canteenDetailMemoryCache.clear()
      }
    } catch {}
  }
}

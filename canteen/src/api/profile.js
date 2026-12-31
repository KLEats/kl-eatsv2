// Canteen profile, operating hours, password reset, and photo API helpers
import { apiFetch, PROFILE_CACHE_KEY, clearProfileCache } from './client';

const PROFILE_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let memoryProfileCache = null;
let memoryProfileCachedAt = 0;
let inFlightProfilePromise = null;

function readStoredProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.data && typeof parsed.ts === 'number') {
      if (Date.now() - parsed.ts < PROFILE_CACHE_TTL_MS) {
        return parsed.data;
      }
    }
  } catch {}
  return null;
}

function writeStoredProfile(data) {
  memoryProfileCache = data;
  memoryProfileCachedAt = Date.now();
  try {
    localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify({ data, ts: memoryProfileCachedAt }));
  } catch {}
}

export function invalidateCanteenProfileCache() {
  memoryProfileCache = null;
  memoryProfileCachedAt = 0;
  inFlightProfilePromise = null;
  clearProfileCache();
}

export async function fetchCanteenProfile({ force = false } = {}) {
  if (!force) {
    if (memoryProfileCache && Date.now() - memoryProfileCachedAt < PROFILE_CACHE_TTL_MS) {
      return memoryProfileCache;
    }
    const stored = readStoredProfile();
    if (stored) {
      memoryProfileCache = stored;
      memoryProfileCachedAt = Date.now();
      return stored;
    }
    if (inFlightProfilePromise) {
      return inFlightProfilePromise;
    }
  }

  inFlightProfilePromise = apiFetch('/api/Canteen/profile', { method: 'GET' })
    .then((data) => {
      if (!data || data.code !== 1) {
        throw new Error(data?.message || 'Failed to fetch canteen profile');
      }
      writeStoredProfile(data.data);
      return data.data;
    })
    .finally(() => {
      inFlightProfilePromise = null;
    });

  return inFlightProfilePromise;
}

export async function updateCanteenProfile(payload) {
  const data = await apiFetch('/api/Canteen/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  if (!data || data.code !== 1) {
    throw new Error(data?.message || 'Failed to update canteen profile');
  }
  invalidateCanteenProfileCache();
  return data;
}

export async function resetCanteenPassword({ currentPassword, newPassword }) {
  const data = await apiFetch('/api/Canteen/profile/reset-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!data || data.code !== 1) {
    throw new Error(data?.message || 'Failed to reset password');
  }
  return data;
}

export async function uploadCanteenPhoto(formDataOrBody) {
  const isFormData = typeof FormData !== 'undefined' && formDataOrBody instanceof FormData;
  const data = await apiFetch('/api/Canteen/profile/photo', {
    method: 'POST',
    body: isFormData ? formDataOrBody : JSON.stringify(formDataOrBody),
  });
  if (!data || data.code !== 1) {
    throw new Error(data?.message || 'Failed to update canteen photo');
  }
  invalidateCanteenProfileCache();
  return data;
}

export async function updateCanteenHours({ fromTime, ToTime, Location, CanteenName }) {
  return updateCanteenProfile({ fromTime, ToTime, Location, CanteenName });
}

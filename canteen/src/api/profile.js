// Canteen profile, operating hours, password reset, and photo API helpers
import { apiFetch } from './client';

export async function fetchCanteenProfile() {
  const data = await apiFetch('/api/Canteen/profile', { method: 'GET' });
  if (!data || data.code !== 1) {
    throw new Error(data?.message || 'Failed to fetch canteen profile');
  }
  return data.data;
}

export async function updateCanteenProfile(payload) {
  const data = await apiFetch('/api/Canteen/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  if (!data || data.code !== 1) {
    throw new Error(data?.message || 'Failed to update canteen profile');
  }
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
  return data;
}

export async function updateCanteenHours({ fromTime, ToTime, Location, CanteenName }) {
  return updateCanteenProfile({ fromTime, ToTime, Location, CanteenName });
}

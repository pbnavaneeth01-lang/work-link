import type { PayType } from '../types';

export interface LatLng {
  lat: number;
  lng: number;
}

export const INDIAN_CITY_COORDS: Record<string, LatLng> = {
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  'Delhi NCR': { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Kolkata: { lat: 22.5726, lng: 88.3639 },
};

export function getDefaultCityCoords(city?: string): LatLng {
  if (!city) return INDIAN_CITY_COORDS.Mumbai;
  const trimmed = city.trim();
  if (INDIAN_CITY_COORDS[trimmed]) return INDIAN_CITY_COORDS[trimmed];
  const matchedKey = Object.keys(INDIAN_CITY_COORDS).find((k) =>
    trimmed.toLowerCase().includes(k.toLowerCase())
  );
  return matchedKey ? INDIAN_CITY_COORDS[matchedKey] : INDIAN_CITY_COORDS.Mumbai;
}

/** Computes real Earth-surface distance in kilometers using the Haversine formula. */
export function computeDistanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Number((R * c).toFixed(1));
}

export function parseDurationHours(durationStr?: string): number {
  if (!durationStr) return 8;
  const match = durationStr.match(/(\d+(?:\.\d+)?)/);
  if (!match) return 8;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 24 ? parsed : 8;
}

export function computeEstimatedPayout(
  payRateInr: number,
  payType: PayType,
  duration?: string
): number {
  const rate = Number.isFinite(payRateInr) && payRateInr > 0 ? payRateInr : 0;
  if (payType === 'hourly') {
    return Math.round(rate * parseDurationHours(duration));
  }
  // Both 'daily' shifts and flat 'project' rates pay the stated rate once
  return Math.round(rate);
}

const geocodeMemoryCache = new Map<string, string>();
let lastGeocodeTimestamp = 0;

/**
 * Proxies reverse geocoding through `/api/geocode/reverse` with caching and basic rate throttling.
 * Falls back cleanly to formatted coordinates when unauthenticated or offline.
 */
export async function reverseGeocodeCoords(
  lat: number,
  lng: number,
  idToken?: string | null
): Promise<string | null> {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = geocodeMemoryCache.get(key);
  if (cached) return cached;

  if (!idToken) {
    return null;
  }

  const now = Date.now();
  if (now - lastGeocodeTimestamp < 900) {
    return null;
  }
  lastGeocodeTimestamp = now;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
        signal: controller.signal,
      }
    );
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { addressName?: string };
    if (data.addressName) {
      geocodeMemoryCache.set(key, data.addressName);
      return data.addressName;
    }
    return null;
  } catch {
    return null;
  }
}

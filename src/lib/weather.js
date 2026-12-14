/**
 * Privacy-first local weather fetcher using Open-Meteo (free, no API key).
 *
 * PRIVACY GUARANTEE:
 * - Never writes coordinates, location names, IP info, or weather data to
 *   localStorage, sessionStorage, cookies, or the database.
 * - Rounds browser coordinates to 1 decimal place (~11 km coarse region) before
 *   calling Open-Meteo, then discards coordinates immediately.
 * - Keeps only the resulting condition ('clear' | 'cloudy' | 'mist' | 'rain' | 'snow' | 'thunder')
 *   in ephemeral React memory for the current session.
 */

export const WEATHER_LABELS = {
  clear: 'CLEAR',
  cloudy: 'CLOUDY',
  mist: 'MIST',
  rain: 'RAIN',
  snow: 'SNOW',
  thunder: 'STORM',
};

export const WEATHER_OPTIONS = [
  { id: 'live', label: 'Live weather', condition: 'clear' },
  { id: 'clear', label: 'Clear', condition: 'clear' },
  { id: 'cloudy', label: 'Cloudy', condition: 'cloudy' },
  { id: 'mist', label: 'Mist', condition: 'mist' },
  { id: 'rain', label: 'Rain', condition: 'rain' },
  { id: 'snow', label: 'Snow', condition: 'snow' },
  { id: 'thunder', label: 'Storm', condition: 'thunder' },
];

/**
 * Maps WMO weather interpretation codes from Open-Meteo to pixel-garden weather conditions.
 */
export function mapWmoCodeToCondition(code) {
  const c = Number(code);
  if (Number.isNaN(c)) return 'clear';
  if (c === 0) return 'clear';
  if (c >= 1 && c <= 3) return 'cloudy';
  if (c === 45 || c === 48) return 'mist';
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
  if (c >= 95 && c <= 99) return 'thunder';
  return 'clear';
}

export async function isGeolocationGranted() {
  try {
    if (!navigator.permissions?.query) return false;
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state === 'granted';
  } catch {
    return false;
  }
}

function getCoarsePosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('GEOLOCATION_UNAVAILABLE'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Round to 1 decimal place (~11 km) and discard exact coordinates immediately.
        const lat = Math.round(pos.coords.latitude * 10) / 10;
        const lon = Math.round(pos.coords.longitude * 10) / 10;
        resolve({ lat, lon });
      },
      (err) => {
        reject(new Error(err?.code === 1 ? 'GEOLOCATION_DENIED' : 'GEOLOCATION_FAILED'));
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 600000,
      }
    );
  });
}

export async function fetchLocalWeather() {
  const { lat, lon } = await getCoarsePosition();
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lon)}` +
    `&current=weather_code,is_day`;

  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('WEATHER_FETCH_FAILED');
  }
  const data = await res.json();
  const code = data?.current?.weather_code;
  const condition = mapWmoCodeToCondition(code);
  return {
    condition,
    label: WEATHER_LABELS[condition] || 'CLEAR',
    isDay: data?.current?.is_day === 1,
  };
}

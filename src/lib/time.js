/**
 * Local timezone helpers:
 * - Local calendar date YYYY-MM-DD (used to gate 1 water per local day)
 * - Local time of day ('dawn' | 'day' | 'dusk' | 'night')
 * - Friendly relative timestamps ("2 hours ago")
 */

export function getLocalTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Returns YYYY-MM-DD in the user's local timezone.
 */
export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns 'dawn' | 'day' | 'dusk' | 'night' based on local clock hour.
 */
export function getTimeOfDay(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

export function getTimeOfDayLabel(tod) {
  switch (tod) {
    case 'dawn':
      return 'Dawn';
    case 'day':
      return 'Daylight';
    case 'dusk':
      return 'Dusk';
    case 'night':
    default:
      return 'Night';
  }
}

export function formatRelativeTime(isoString, nowMs = Date.now()) {
  if (!isoString) return 'waiting to water';
  const then = new Date(isoString).getTime();
  if (Number.isNaN(then)) return 'recently';
  const diffSec = Math.max(0, Math.floor((nowMs - then) / 1000));
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'yesterday';
  return `${diffDays} days ago`;
}

import { getLocalDateString, getLocalTimezone } from './time';

/**
 * Frontend adapter talking to /api/pollen (Vercel Serverless Function + Upstash Redis).
 */

const TOKEN_KEY = 'pollen_redis_token';
const RECOVERY_KEY = 'pollen_recovery_code';

function randomToken() {
  if (crypto?.randomUUID) {
    return `${crypto.randomUUID()}-${crypto.randomUUID()}`;
  }
  return 'tok-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function getOrCreateToken() {
  let tok = localStorage.getItem(TOKEN_KEY);
  if (!tok) {
    tok = randomToken();
    localStorage.setItem(TOKEN_KEY, tok);
  }
  return tok;
}

export function getSavedRecoveryCode() {
  try {
    return localStorage.getItem(RECOVERY_KEY) || '';
  } catch {
    return '';
  }
}

function saveRecoveryCode(code) {
  if (!code) return;
  try {
    localStorage.setItem(RECOVERY_KEY, code);
  } catch {
    // ignore
  }
}

export function clearLocalSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(RECOVERY_KEY);
  } catch {
    // ignore
  }
}

async function apiFetch(action, { method = 'GET', query = {}, body } = {}) {
  const token = getOrCreateToken();
  const params = new URLSearchParams({ action, ...query });
  const res = await fetch(`/api/pollen?${params.toString()}`, {
    method,
    headers: {
      'x-pollen-token': token,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store',
  });

  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json() : null;
  if (!res.ok) {
    throw new Error(data?.error || `HTTP_${res.status}`);
  }
  return data;
}

export async function isRedisBackendAvailable() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch('/api/pollen?action=status', {
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);
    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    if (!res.ok || !isJson) return false;
    const data = await res.json();
    return Boolean(data?.configured);
  } catch {
    return false;
  }
}

export async function ensureAuth() {
  return { id: getOrCreateToken() };
}

export async function getActiveMembership() {
  const data = await apiFetch('membership');
  return data?.member || null;
}

export async function createGarden({ name, plantType }) {
  const data = await apiFetch('create', {
    method: 'POST',
    body: { name, plantType, timezone: getLocalTimezone() },
  });
  saveRecoveryCode(data.recovery_code);
  return data;
}

export async function peekInvite(inviteCode) {
  return apiFetch('peek', { query: { code: inviteCode } });
}

export async function joinGarden({ inviteCode, name }) {
  const data = await apiFetch('join', {
    method: 'POST',
    body: { inviteCode, name, timezone: getLocalTimezone() },
  });
  if (data.recovery_code) saveRecoveryCode(data.recovery_code);
  return data;
}

export async function recoverGarden(recoveryCode) {
  const data = await apiFetch('recover', {
    method: 'POST',
    body: { recoveryCode },
  });
  saveRecoveryCode(String(recoveryCode || '').trim().toUpperCase());
  return data;
}

export async function fetchGardenState(gardenId) {
  return apiFetch('state', { query: { gardenId } });
}

export async function waterPlant(gardenId) {
  return apiFetch('water', {
    method: 'POST',
    body: {
      gardenId,
      localDate: getLocalDateString(),
      timezone: getLocalTimezone(),
    },
  });
}

export async function addGardenNote({ gardenId, body }) {
  const data = await apiFetch('note', {
    method: 'POST',
    body: {
      gardenId,
      body: String(body || '').trim().slice(0, 80),
      localDate: getLocalDateString(),
    },
  });
  return data.note;
}

export async function answerDailyPrompt({ gardenId, body, promptQuestion }) {
  const data = await apiFetch('prompt', {
    method: 'POST',
    body: {
      gardenId,
      body: String(body || '').trim().slice(0, 100),
      promptQuestion,
      localDate: getLocalDateString(),
    },
  });
  return data.note;
}

export async function sendPing(gardenId) {
  return apiFetch('ping', {
    method: 'POST',
    body: {
      gardenId,
      localDate: getLocalDateString(),
    },
  });
}

export function subscribeGarden(gardenId, { onSync }) {
  let lastWateringId = null;
  let lastNoteId = null;
  let initialized = false;

  const poll = async () => {
    if (document.visibilityState !== 'visible') return;
    try {
      const next = await fetchGardenState(gardenId);
      const topWatering = next.waterings?.[0] || null;
      const topNote = next.notes?.[0] || null;

      if (!initialized) {
        lastWateringId = topWatering?.id || null;
        lastNoteId = topNote?.id || null;
        initialized = true;
        return;
      }

      if (topWatering && topWatering.id !== lastWateringId) {
        lastWateringId = topWatering.id;
        onSync?.({ type: 'watering', payload: topWatering });
        return;
      }

      if (topNote && topNote.id !== lastNoteId) {
        lastNoteId = topNote.id;
        onSync?.({ type: 'note', payload: topNote });
        return;
      }

      if (next.members?.length) {
        onSync?.({});
      }
    } catch {
      // Ignore transient poll glitches
    }
  };

  poll();
  const id = window.setInterval(poll, 4000);
  const onVis = () => {
    if (document.visibilityState === 'visible') poll();
  };
  document.addEventListener('visibilitychange', onVis);

  return {
    broadcast() {
      // Live poll delivers partner updates automatically within ~4s.
    },
    unsubscribe() {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    },
  };
}

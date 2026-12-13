import { getLocalDateString, getLocalTimezone } from './time';

/**
 * Local multi-tab fallback backend used ONLY when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
 * are not set. Mirrors the exact RPCs, RLS rules, 2-member cap, once-per-day watering gate,
 * recovery codes, and live Realtime sync via BroadcastChannel + localStorage.
 */

const DB_KEY = 'pollen_local_db_v1';
const LAST_UID_KEY = 'pollen_local_last_uid';
const TAB_UID_KEY = 'pollen_local_tab_uid';
const RECOVERY_KEY = 'pollen_recovery_code';
const CHANNEL_NAME = 'pollen_local_realtime_v1';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomId() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function randomCode(len) {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function readDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { gardens: [], members: [], waterings: [], notes: [] };
}

function writeDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function emitSync(gardenId, event = {}) {
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage({ gardenId, event });
    ch.close();
  } catch {
    // ignore
  }
}

function getOrCreateUserId() {
  let tabUid = sessionStorage.getItem(TAB_UID_KEY);
  if (tabUid) return tabUid;

  const isJoinRoute = window.location.pathname.startsWith('/join/');
  const lastUid = localStorage.getItem(LAST_UID_KEY);

  // If opening a join link in a new tab, treat it as a separate anonymous visitor
  // so two windows on localhost can act as Person A and Person B (or a blocked 3rd person).
  if (!isJoinRoute && lastUid) {
    sessionStorage.setItem(TAB_UID_KEY, lastUid);
    return lastUid;
  }

  tabUid = 'local-user-' + randomId();
  sessionStorage.setItem(TAB_UID_KEY, tabUid);
  if (!lastUid) {
    localStorage.setItem(LAST_UID_KEY, tabUid);
  }
  return tabUid;
}

export function getSavedRecoveryCode() {
  return sessionStorage.getItem(RECOVERY_KEY) || localStorage.getItem(RECOVERY_KEY) || '';
}

function saveRecoveryCode(code) {
  if (!code) return;
  sessionStorage.setItem(RECOVERY_KEY, code);
  localStorage.setItem(RECOVERY_KEY, code);
}

export function clearLocalSession() {
  sessionStorage.removeItem(TAB_UID_KEY);
  sessionStorage.removeItem(RECOVERY_KEY);
  localStorage.removeItem(LAST_UID_KEY);
  localStorage.removeItem(RECOVERY_KEY);
}

export async function ensureAuth() {
  return { id: getOrCreateUserId() };
}

export async function getActiveMembership() {
  const uid = getOrCreateUserId();
  const db = readDb();
  const member = db.members.find((m) => m.user_id === uid);
  return member ? sanitizeMember(member) : null;
}

function sanitizeMember(m) {
  const { recovery_code: _hidden, ...rest } = m;
  return rest;
}

export async function createGarden({ name, plantType }) {
  const uid = getOrCreateUserId();
  const cleanName = String(name || '').trim();
  if (cleanName.length < 1 || cleanName.length > 24) {
    throw new Error('INVALID_NAME');
  }

  const db = readDb();
  let inviteCode = randomCode(6);
  while (db.gardens.some((g) => g.invite_code === inviteCode)) {
    inviteCode = randomCode(6);
  }

  const recoveryCode = `PLN-${randomCode(4)}-${randomCode(4)}`;
  const now = new Date().toISOString();
  const garden = {
    id: randomId(),
    invite_code: inviteCode,
    plant_type: plantType,
    total_points: 0,
    shared_streak: 0,
    best_streak: 0,
    last_double_date: null,
    last_watered_at: null,
    created_at: now,
  };

  const member = {
    id: randomId(),
    garden_id: garden.id,
    user_id: uid,
    name: cleanName,
    role: 1,
    timezone: getLocalTimezone(),
    last_watered_at: null,
    last_watered_date: null,
    recovery_code: recoveryCode,
    joined_at: now,
  };

  db.gardens.push(garden);
  db.members.push(member);
  writeDb(db);
  localStorage.setItem(LAST_UID_KEY, uid);
  saveRecoveryCode(recoveryCode);

  return { garden, member: sanitizeMember(member), recovery_code: recoveryCode };
}

export async function peekInvite(inviteCode) {
  const uid = getOrCreateUserId();
  const code = String(inviteCode || '').trim().toUpperCase();
  const db = readDb();
  const garden = db.gardens.find((g) => g.invite_code === code);
  if (!garden) return { found: false };

  const gMembers = db.members.filter((m) => m.garden_id === garden.id);
  const alreadyMember = gMembers.some((m) => m.user_id === uid);
  const isFull = gMembers.length >= 2;

  if (isFull && !alreadyMember) {
    return { found: true, is_full: true, already_member: false };
  }

  const creator = gMembers.find((m) => m.role === 1);
  return {
    found: true,
    is_full: isFull,
    already_member: alreadyMember,
    garden_id: garden.id,
    plant_type: garden.plant_type,
    creator_name: creator ? creator.name : 'Someone special',
  };
}

export async function joinGarden({ inviteCode, name }) {
  const uid = getOrCreateUserId();
  const code = String(inviteCode || '').trim().toUpperCase();
  const cleanName = String(name || '').trim();
  const db = readDb();

  const garden = db.gardens.find((g) => g.invite_code === code);
  if (!garden) throw new Error('GARDEN_NOT_FOUND');

  const existing = db.members.find((m) => m.garden_id === garden.id && m.user_id === uid);
  if (existing) {
    return { garden, member: sanitizeMember(existing) };
  }

  const gMembers = db.members.filter((m) => m.garden_id === garden.id);
  if (gMembers.length >= 2) {
    throw new Error('GARDEN_FULL');
  }

  if (cleanName.length < 1 || cleanName.length > 24) {
    throw new Error('INVALID_NAME');
  }

  const recoveryCode = `PLN-${randomCode(4)}-${randomCode(4)}`;
  const member = {
    id: randomId(),
    garden_id: garden.id,
    user_id: uid,
    name: cleanName,
    role: 2,
    timezone: getLocalTimezone(),
    last_watered_at: null,
    last_watered_date: null,
    recovery_code: recoveryCode,
    joined_at: new Date().toISOString(),
  };

  db.members.push(member);
  writeDb(db);
  saveRecoveryCode(recoveryCode);
  emitSync(garden.id, { type: 'member_joined', payload: sanitizeMember(member) });

  return { garden, member: sanitizeMember(member), recovery_code: recoveryCode };
}

export async function recoverGarden(recoveryCode) {
  const uid = getOrCreateUserId();
  const code = String(recoveryCode || '').trim().toUpperCase();
  const db = readDb();
  const member = db.members.find((m) => m.recovery_code === code);
  if (!member) throw new Error('INVALID_RECOVERY_CODE');

  member.user_id = uid;
  const garden = db.gardens.find((g) => g.id === member.garden_id);
  writeDb(db);
  localStorage.setItem(LAST_UID_KEY, uid);
  saveRecoveryCode(code);

  return { garden, member: sanitizeMember(member) };
}

export async function fetchGardenState(gardenId) {
  const uid = getOrCreateUserId();
  const db = readDb();

  // RLS simulation: reject any user not belonging to this garden
  const meRaw = db.members.find((m) => m.garden_id === gardenId && m.user_id === uid);
  if (!meRaw) {
    throw new Error('NOT_A_MEMBER');
  }

  const garden = db.gardens.find((g) => g.id === gardenId);
  if (!garden) throw new Error('GARDEN_NOT_FOUND');

  const members = db.members
    .filter((m) => m.garden_id === gardenId)
    .sort((a, b) => a.role - b.role)
    .map(sanitizeMember);

  const waterings = db.waterings
    .filter((w) => w.garden_id === gardenId)
    .sort((a, b) => new Date(b.watered_at) - new Date(a.watered_at))
    .slice(0, 60);

  const notes = db.notes
    .filter((n) => n.garden_id === gardenId)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 80);

  const me = sanitizeMember(meRaw);
  const partner = members.find((m) => m.id !== me.id) || null;

  return { garden, members, me, partner, waterings, notes };
}

function prevDateString(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export async function waterPlant(gardenId) {
  const uid = getOrCreateUserId();
  const today = getLocalDateString();
  const db = readDb();

  const garden = db.gardens.find((g) => g.id === gardenId);
  const member = db.members.find((m) => m.garden_id === gardenId && m.user_id === uid);
  if (!garden || !member) throw new Error('NOT_A_MEMBER');

  const already = db.waterings.some((w) => w.member_id === member.id && w.local_date === today);
  if (already) {
    throw new Error('ALREADY_WATERED_TODAY');
  }

  const cutoffMs = Date.now() - 18 * 60 * 60 * 1000;
  const partnerWatering = db.waterings
    .filter(
      (w) =>
        w.garden_id === gardenId &&
        w.member_id !== member.id &&
        !w.paired_with &&
        (w.local_date === today || new Date(w.watered_at).getTime() >= cutoffMs)
    )
    .sort((a, b) => new Date(b.watered_at) - new Date(a.watered_at))[0];

  const isDouble = Boolean(partnerWatering);
  const now = new Date().toISOString();
  const newWatering = {
    id: randomId(),
    garden_id: gardenId,
    member_id: member.id,
    local_date: today,
    points_awarded: 1,
    is_double_bloom: isDouble,
    paired_with: isDouble ? partnerWatering.id : null,
    watered_at: now,
  };

  if (isDouble) {
    partnerWatering.paired_with = newWatering.id;
    partnerWatering.is_double_bloom = true;

    if (garden.last_double_date === today) {
      garden.shared_streak = Math.max(garden.shared_streak, 1);
    } else if (garden.last_double_date === prevDateString(today)) {
      garden.shared_streak += 1;
    } else {
      garden.shared_streak = 1;
    }
    garden.best_streak = Math.max(garden.best_streak, garden.shared_streak);
    garden.last_double_date = today;
  }

  garden.total_points += 1;
  garden.last_watered_at = now;
  member.last_watered_at = now;
  member.last_watered_date = today;
  member.timezone = getLocalTimezone();

  db.waterings.push(newWatering);
  writeDb(db);
  emitSync(gardenId, { type: 'watering', payload: newWatering });

  return { garden, watering: newWatering, is_double_bloom: isDouble };
}

export async function addGardenNote({ gardenId, memberId, body }) {
  const uid = getOrCreateUserId();
  const db = readDb();
  const member = db.members.find((m) => m.id === memberId && m.garden_id === gardenId && m.user_id === uid);
  if (!member) throw new Error('NOT_A_MEMBER');

  const note = {
    id: randomId(),
    garden_id: gardenId,
    member_id: memberId,
    kind: 'note',
    body: String(body || '').trim().slice(0, 80),
    prompt_date: null,
    prompt_question: null,
    local_date: getLocalDateString(),
    created_at: new Date().toISOString(),
  };

  db.notes.push(note);
  writeDb(db);
  emitSync(gardenId, { type: 'note', payload: note });
  return note;
}

export async function answerDailyPrompt({ gardenId, memberId, body, promptQuestion }) {
  const uid = getOrCreateUserId();
  const db = readDb();
  const member = db.members.find((m) => m.id === memberId && m.garden_id === gardenId && m.user_id === uid);
  if (!member) throw new Error('NOT_A_MEMBER');

  const today = getLocalDateString();
  const exists = db.notes.some(
    (n) => n.member_id === memberId && n.kind === 'prompt' && n.prompt_date === today
  );
  if (exists) throw new Error('PROMPT_ALREADY_ANSWERED');

  const note = {
    id: randomId(),
    garden_id: gardenId,
    member_id: memberId,
    kind: 'prompt',
    body: String(body || '').trim().slice(0, 100),
    prompt_date: today,
    prompt_question: promptQuestion,
    local_date: today,
    created_at: new Date().toISOString(),
  };

  db.notes.push(note);
  writeDb(db);
  emitSync(gardenId, { type: 'note', payload: note });
  return note;
}

export async function sendPing(gardenId) {
  const uid = getOrCreateUserId();
  const db = readDb();
  const member = db.members.find((m) => m.garden_id === gardenId && m.user_id === uid);
  if (!member) throw new Error('NOT_A_MEMBER');

  const today = getLocalDateString();
  const todayCount = db.notes.filter(
    (n) => n.member_id === member.id && n.kind === 'ping' && n.local_date === today
  ).length;
  if (todayCount >= 5) throw new Error('PING_LIMIT_REACHED');

  const note = {
    id: randomId(),
    garden_id: gardenId,
    member_id: member.id,
    kind: 'ping',
    body: 'Thinking of you',
    prompt_date: null,
    prompt_question: null,
    local_date: today,
    created_at: new Date().toISOString(),
  };

  db.notes.push(note);
  writeDb(db);
  emitSync(gardenId, { type: 'note', payload: note });
  return { note, remaining: 5 - (todayCount + 1) };
}

export function subscribeGarden(gardenId, { onSync, onBroadcast }) {
  let ch = null;
  try {
    ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (msg) => {
      const data = msg.data || {};
      if (data.gardenId !== gardenId) return;
      if (data.broadcast) {
        onBroadcast?.(data.broadcast);
      } else {
        onSync?.(data.event || {});
      }
    };
  } catch {
    // ignore
  }

  const onStorage = (e) => {
    if (e.key === DB_KEY) {
      onSync?.({});
    }
  };
  window.addEventListener('storage', onStorage);

  return {
    broadcast(payload) {
      try {
        ch?.postMessage({ gardenId, broadcast: payload });
      } catch {
        // ignore
      }
    },
    unsubscribe() {
      window.removeEventListener('storage', onStorage);
      try {
        ch?.close();
      } catch {
        // ignore
      }
    },
  };
}

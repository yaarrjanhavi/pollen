import { createClient } from '@supabase/supabase-js';
import { getLocalDateString, getLocalTimezone } from './time';

const SUPABASE_URL = String(import.meta.env.VITE_SUPABASE_URL || '')
  .trim()
  .replace(/\/rest\/v1\/?$/i, '')
  .replace(/\/+$/, '');
const SUPABASE_ANON_KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const hasSupabaseEnv = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let client = null;
function getClient() {
  if (!hasSupabaseEnv) {
    throw new Error('Supabase environment variables are not configured.');
  }
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

const STORAGE_KEYS = {
  gardenId: 'pollen_garden_id',
  memberId: 'pollen_member_id',
  recoveryCode: 'pollen_recovery_code',
};

function saveLocalSession({ gardenId, memberId, recoveryCode }) {
  try {
    if (gardenId) localStorage.setItem(STORAGE_KEYS.gardenId, gardenId);
    if (memberId) localStorage.setItem(STORAGE_KEYS.memberId, memberId);
    if (recoveryCode) localStorage.setItem(STORAGE_KEYS.recoveryCode, recoveryCode);
  } catch {
    // ignore storage limits
  }
}

export function getSavedRecoveryCode() {
  try {
    return localStorage.getItem(STORAGE_KEYS.recoveryCode) || '';
  } catch {
    return '';
  }
}

export function clearLocalSession() {
  try {
    localStorage.removeItem(STORAGE_KEYS.gardenId);
    localStorage.removeItem(STORAGE_KEYS.memberId);
    localStorage.removeItem(STORAGE_KEYS.recoveryCode);
  } catch {
    // ignore
  }
}

export async function ensureAuth() {
  const sb = getClient();
  const { data: sessionData } = await sb.auth.getSession();
  if (sessionData?.session?.user) {
    return sessionData.session.user;
  }
  const { data, error } = await sb.auth.signInAnonymously();
  if (error) throw error;
  return data.user;
}

export async function getActiveMembership() {
  const sb = getClient();
  const user = await ensureAuth();
  const savedGardenId = localStorage.getItem(STORAGE_KEYS.gardenId);

  let query = sb
    .from('members')
    .select('id, garden_id, user_id, name, role, timezone, last_watered_at, last_watered_date, joined_at')
    .eq('user_id', user.id);

  if (savedGardenId) {
    query = query.eq('garden_id', savedGardenId);
  }

  const { data, error } = await query.order('joined_at', { ascending: false }).limit(1);
  if (error) throw error;
  if (!data || data.length === 0) return null;

  const member = data[0];
  saveLocalSession({ gardenId: member.garden_id, memberId: member.id });
  return member;
}

export async function createGarden({ name, plantType }) {
  const sb = getClient();
  await ensureAuth();
  const { data, error } = await sb.rpc('create_garden', {
    p_name: name,
    p_plant_type: plantType,
    p_timezone: getLocalTimezone(),
  });
  if (error) throw error;
  saveLocalSession({
    gardenId: data.garden.id,
    memberId: data.member.id,
    recoveryCode: data.recovery_code,
  });
  return data;
}

export async function peekInvite(inviteCode) {
  const sb = getClient();
  await ensureAuth();
  const { data, error } = await sb.rpc('peek_invite', {
    p_invite_code: inviteCode,
  });
  if (error) throw error;
  return data;
}

export async function joinGarden({ inviteCode, name }) {
  const sb = getClient();
  await ensureAuth();
  const { data, error } = await sb.rpc('join_garden', {
    p_invite_code: inviteCode,
    p_name: name,
    p_timezone: getLocalTimezone(),
  });
  if (error) throw error;
  saveLocalSession({
    gardenId: data.garden.id,
    memberId: data.member.id,
    recoveryCode: data.recovery_code || getSavedRecoveryCode(),
  });
  return data;
}

export async function recoverGarden(recoveryCode) {
  const sb = getClient();
  await ensureAuth();
  const { data, error } = await sb.rpc('recover_garden_member', {
    p_recovery_code: recoveryCode,
  });
  if (error) throw error;
  saveLocalSession({
    gardenId: data.garden.id,
    memberId: data.member.id,
    recoveryCode: recoveryCode.trim().toUpperCase(),
  });
  return data;
}

export async function fetchGardenState(gardenId) {
  const sb = getClient();
  const user = await ensureAuth();

  const [gardenRes, membersRes, wateringsRes, notesRes] = await Promise.all([
    sb.from('gardens').select('*').eq('id', gardenId).single(),
    sb
      .from('members')
      .select('id, garden_id, user_id, name, role, timezone, last_watered_at, last_watered_date, joined_at')
      .eq('garden_id', gardenId)
      .order('role', { ascending: true }),
    sb
      .from('waterings')
      .select('*')
      .eq('garden_id', gardenId)
      .order('watered_at', { ascending: false })
      .limit(60),
    sb
      .from('notes')
      .select('*')
      .eq('garden_id', gardenId)
      .order('created_at', { ascending: false })
      .limit(80),
  ]);

  if (gardenRes.error) {
    if (gardenRes.error.code === 'PGRST116') {
      throw new Error('NOT_A_MEMBER');
    }
    throw gardenRes.error;
  }
  if (membersRes.error) throw membersRes.error;
  if (wateringsRes.error) throw wateringsRes.error;
  if (notesRes.error) throw notesRes.error;

  const me = membersRes.data.find((m) => m.user_id === user.id) || null;
  if (!me) {
    throw new Error('NOT_A_MEMBER');
  }

  return {
    garden: gardenRes.data,
    members: membersRes.data,
    me,
    partner: membersRes.data.find((m) => m.id !== me.id) || null,
    waterings: wateringsRes.data || [],
    notes: notesRes.data || [],
  };
}

export async function waterPlant(gardenId) {
  const sb = getClient();
  await ensureAuth();
  const { data, error } = await sb.rpc('water_plant', {
    p_garden_id: gardenId,
    p_local_date: getLocalDateString(),
    p_timezone: getLocalTimezone(),
  });
  if (error) throw error;
  return data;
}

export async function addGardenNote({ gardenId, memberId, body }) {
  const sb = getClient();
  await ensureAuth();
  const { data, error } = await sb
    .from('notes')
    .insert({
      garden_id: gardenId,
      member_id: memberId,
      kind: 'note',
      body: body.trim().slice(0, 80),
      local_date: getLocalDateString(),
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function answerDailyPrompt({ gardenId, memberId, body, promptQuestion }) {
  const sb = getClient();
  await ensureAuth();
  const today = getLocalDateString();
  const { data, error } = await sb
    .from('notes')
    .insert({
      garden_id: gardenId,
      member_id: memberId,
      kind: 'prompt',
      body: body.trim().slice(0, 100),
      prompt_date: today,
      prompt_question: promptQuestion,
      local_date: today,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function sendPing(gardenId) {
  const sb = getClient();
  await ensureAuth();
  const { data, error } = await sb.rpc('send_ping', {
    p_garden_id: gardenId,
    p_local_date: getLocalDateString(),
  });
  if (error) throw error;
  return data;
}

export function subscribeGarden(gardenId, { onSync, onBroadcast }) {
  const sb = getClient();
  const channel = sb
    .channel(`pollen-garden-${gardenId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'gardens', filter: `id=eq.${gardenId}` },
      () => onSync()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'members', filter: `garden_id=eq.${gardenId}` },
      () => onSync()
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'waterings', filter: `garden_id=eq.${gardenId}` },
      (payload) => onSync({ type: 'watering', payload: payload.new })
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notes', filter: `garden_id=eq.${gardenId}` },
      (payload) => onSync({ type: 'note', payload: payload.new })
    )
    .on('broadcast', { event: 'pollen_event' }, ({ payload }) => {
      if (onBroadcast) onBroadcast(payload);
    })
    .subscribe();

  return {
    broadcast(payload) {
      channel.send({
        type: 'broadcast',
        event: 'pollen_event',
        payload,
      });
    },
    unsubscribe() {
      sb.removeChannel(channel);
    },
  };
}

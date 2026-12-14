import * as sb from './supabaseClient';
import * as redis from './redisBackend';
import * as local from './localBackend';

export const isSupabaseConfigured = sb.hasSupabaseEnv;

let activeMode = sb.hasSupabaseEnv ? 'supabase' : 'local';
let impl = sb.hasSupabaseEnv ? sb : local;
let initPromise = null;

/**
 * Selects the active backend once on boot:
 * 1. Upstash Redis (/api/pollen?action=status -> configured: true)
 * 2. Supabase (when VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY are set)
 * 3. LocalStorage + BroadcastChannel fallback for local dev/preview
 */
export async function initBackend() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const hasRedis = await redis.isRedisBackendAvailable();
    if (hasRedis) {
      activeMode = 'redis';
      impl = redis;
    } else if (sb.hasSupabaseEnv) {
      activeMode = 'supabase';
      impl = sb;
    } else {
      activeMode = 'local';
      impl = local;
    }
    return activeMode;
  })();
  return initPromise;
}

export function getBackendMode() {
  return activeMode;
}

export const ensureAuth = (...args) => impl.ensureAuth(...args);
export const getActiveMembership = (...args) => impl.getActiveMembership(...args);
export const createGarden = (...args) => impl.createGarden(...args);
export const peekInvite = (...args) => impl.peekInvite(...args);
export const joinGarden = (...args) => impl.joinGarden(...args);
export const recoverGarden = (...args) => impl.recoverGarden(...args);
export const fetchGardenState = (...args) => impl.fetchGardenState(...args);
export const waterPlant = (...args) => impl.waterPlant(...args);
export const addGardenNote = (...args) => impl.addGardenNote(...args);
export const answerDailyPrompt = (...args) => impl.answerDailyPrompt(...args);
export const sendPing = (...args) => impl.sendPing(...args);
export const subscribeGarden = (...args) => impl.subscribeGarden(...args);
export const getSavedRecoveryCode = (...args) => impl.getSavedRecoveryCode(...args);
export const clearLocalSession = (...args) => impl.clearLocalSession(...args);

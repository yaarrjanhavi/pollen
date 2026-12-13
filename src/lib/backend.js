import * as sb from './supabaseClient';
import * as local from './localBackend';

export const isSupabaseConfigured = sb.hasSupabaseEnv;

const impl = isSupabaseConfigured ? sb : local;

export const ensureAuth = impl.ensureAuth;
export const getActiveMembership = impl.getActiveMembership;
export const createGarden = impl.createGarden;
export const peekInvite = impl.peekInvite;
export const joinGarden = impl.joinGarden;
export const recoverGarden = impl.recoverGarden;
export const fetchGardenState = impl.fetchGardenState;
export const waterPlant = impl.waterPlant;
export const addGardenNote = impl.addGardenNote;
export const answerDailyPrompt = impl.answerDailyPrompt;
export const sendPing = impl.sendPing;
export const subscribeGarden = impl.subscribeGarden;
export const getSavedRecoveryCode = impl.getSavedRecoveryCode;
export const clearLocalSession = impl.clearLocalSession;

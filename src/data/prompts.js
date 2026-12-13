/**
 * Gentle, low-pressure daily prompts for two gardeners.
 */

export const DAILY_PROMPTS = [
  'What made you smile today?',
  'What is one small thing you noticed outside today?',
  'What song or sound felt comforting today?',
  'What is something cozy you are looking forward to?',
  'If you could share a warm drink right now, what would it be?',
  'What is a tiny kindness you saw or gave today?',
  'What color felt like today?',
  'What helped you slow down for a moment today?',
  'What is a memory of us that popped into your head recently?',
  'What did the sky look like where you are today?',
  'What is something small you feel grateful for tonight?',
  'What word best fits your day in one breath?',
  'What made you laugh or grin today?',
  'What is one gentle wish for tomorrow?',
];

/**
 * Picks a consistent prompt for the user's local YYYY-MM-DD date.
 */
export function getDailyPrompt(localDateStr) {
  const parts = String(localDateStr || '').split('-').map(Number);
  const seed =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? parts[0] * 372 + parts[1] * 31 + parts[2]
      : new Date().getDate();
  return DAILY_PROMPTS[Math.abs(seed) % DAILY_PROMPTS.length];
}

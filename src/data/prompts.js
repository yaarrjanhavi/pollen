/**
 * Gentle, low-pressure daily prompts for two gardeners (60-day rotation).
 * Zero em dashes, zero guilt, easy to answer in one short line.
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
  'What snack or meal tasted really good today?',
  'If we had a quiet afternoon together right now, what would we do?',
  'What is a tiny detail you appreciate about the other person?',
  'What smell or scent would make tonight feel extra cozy?',
  'What was the calmest five minutes of your day?',
  'If today were weather, what kind of sky would it be?',
  'What is a place you want to visit together someday?',
  'What is something cute or funny you saw recently?',
  'What movie, show, or book feels like a warm blanket to you?',
  'What is one thing you are proud of yourself for today?',
  'What kind of flower or tree did you spot recently?',
  'If you could send a tiny care package right now, what is inside?',
  'What time of day felt best today?',
  'What is a little ritual you never want to lose?',
  'What sound outside makes you feel at home?',
  'What is one thing that felt easier today than last week?',
  'What is your current comfort food or midnight snack?',
  'What made you feel cared for recently?',
  'If we planted a whole greenhouse, what would you put inside?',
  'What is a small habit bringing you peace lately?',
  'What is something silly you want to try together?',
  'What photo on your phone makes you happy whenever you see it?',
  'What is a tiny win from today, no matter how small?',
  'What season feels closest to your mood right now?',
  'What kind of tea, coffee, or treat fits tonight?',
  'What is a nice thing you heard someone say recently?',
  'If today had a gentle soundtrack, what would play?',
  'What is one worry you can set down for tonight?',
  'What corner of your room or desk feels nicest right now?',
  'What is a compliment you still remember?',
  'What animal or bird did you see today?',
  'What is something simple that always cheers you up?',
  'What are you curious to learn or try this month?',
  'What is a favorite rainy-day activity?',
  'What made you feel cozy this week?',
  'What is one tiny plan for the weekend?',
  'What scent from nature do you love most?',
  'What is something you noticed that most people walk past?',
  'What outfit or sweater felt nicest to wear recently?',
  'What is one gentle reminder you needed today?',
  'What light in your day felt prettiest (morning, afternoon, or night)?',
  'What is a funny inside joke or moment you thought about?',
  'What would make tomorrow morning start off softly?',
  'What is one thing you like about where you live right now?',
  'What small surprise would brighten your week?',
  'What are you sending a quiet thank-you for before sleep?',
];

/**
 * Picks a consistent prompt for the user's local YYYY-MM-DD date,
 * advancing strictly by 1 index each calendar day.
 */
export function getDailyPrompt(localDateStr) {
  const parts = String(localDateStr || '').split('-').map(Number);
  let dayIndex;
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    dayIndex = Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
  } else {
    const now = new Date();
    dayIndex = Math.floor(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
    );
  }
  const idx = ((dayIndex % DAILY_PROMPTS.length) + DAILY_PROMPTS.length) % DAILY_PROMPTS.length;
  return DAILY_PROMPTS[idx];
}

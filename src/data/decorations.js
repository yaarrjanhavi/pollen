/**
 * Milestone decorations unlocked by shared watering streaks.
 *
 * HOW TO ADD A NEW DECORATION:
 * 1. Add an entry to `DECORATIONS` below with `id`, `name`, `milestoneDays`, and `description`.
 * 2. Add a corresponding pixel drawing function in `src/components/GardenCanvas.jsx`
 *    and call it inside `drawDecorations()` when `unlockedIds.includes(id)`.
 */

export const DECORATIONS = [
  {
    id: 'butterfly',
    name: 'Monarch Butterfly',
    milestoneDays: 7,
    description: 'Flutters beside your blooms after a 7-day shared streak.',
  },
  {
    id: 'bee',
    name: 'Pollen Bee',
    milestoneDays: 7,
    description: 'A gentle little bee visits after a 7-day shared streak.',
  },
  {
    id: 'bench',
    name: 'Cedar Bench',
    milestoneDays: 14,
    description: 'A quiet wooden bench for two at a 14-day shared streak.',
  },
  {
    id: 'lantern',
    name: 'Garden Lantern',
    milestoneDays: 14,
    description: 'Glows warmly at dusk and night at a 14-day shared streak.',
  },
  {
    id: 'pond',
    name: 'Pebble Pond',
    milestoneDays: 30,
    description: 'A shimmering tiny pond unlocked at a 30-day shared streak.',
  },
  {
    id: 'fireflies',
    name: 'Night Fireflies',
    milestoneDays: 30,
    description: 'Golden fireflies dance around your garden after dark at 30 days.',
  },
];

export const STREAK_MILESTONES = [7, 14, 30];

export function getUnlockedDecorations(bestStreak = 0, currentStreak = 0) {
  const effective = Math.max(Number(bestStreak) || 0, Number(currentStreak) || 0);
  return DECORATIONS.filter((d) => effective >= d.milestoneDays);
}

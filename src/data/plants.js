/**
 * Plant definitions, growth stages, scene color tints, and health states.
 *
 * HOW TO ADD A NEW PLANT TYPE:
 * 1. Add a new entry to `PLANTS` below with a unique key (e.g. `'lavender'`).
 * 2. Update the `plant_type` CHECK constraint in `supabase/schema.sql` to allow the new key.
 * 3. Add a sprite drawer case for your key in `src/components/GardenCanvas.jsx` inside `drawPlant()`.
 *    (Each plant draws stages 0..5 plus variant levels >= 6, and uses `healthState` for drooping.)
 */

export const GROWTH_STAGES = [
  { minPoints: 0, key: 'seed', label: 'Seed', hint: 'Tucked warm in the soil' },
  { minPoints: 3, key: 'sprout', label: 'Sprout', hint: 'First tiny leaves peeking out' },
  { minPoints: 8, key: 'small', label: 'Small Plant', hint: 'Steadily reaching upward' },
  { minPoints: 15, key: 'bud', label: 'Bud', hint: 'Something sweet is forming' },
  { minPoints: 25, key: 'bloom', label: 'Bloom', hint: 'Open to the morning light' },
  { minPoints: 40, key: 'full_bloom', label: 'Full Bloom', hint: 'Flourishing together' },
];

export const PLANTS = {
  cherry_blossom: {
    id: 'cherry_blossom',
    name: 'Cherry Blossom',
    subtitle: 'Soft pink petals on a gentle breeze',
    accent: '#deb3b3',
    deepAccent: '#4f0816',
    bloomColor: '#f3c6cf',
    bloomHighlight: '#fff0f3',
    leafColor: '#5c5530',
    leafLight: '#7d7746',
    potColor: '#9b6b56',
    sceneTint: {
      hillTint: '#6c6848',
      groundTint: '#6a653c',
      skyTint: 'rgba(222, 179, 179, 0.14)',
    },
  },
  sunflower: {
    id: 'sunflower',
    name: 'Sunflower',
    subtitle: 'Warm golden faces turned toward the sun',
    accent: '#f2c94c',
    deepAccent: '#5c3c09',
    bloomColor: '#f2c94c',
    bloomHighlight: '#fae38c',
    leafColor: '#5c5530',
    leafLight: '#858042',
    potColor: '#a66d46',
    sceneTint: {
      hillTint: '#6e6a3d',
      groundTint: '#726a3b',
      skyTint: 'rgba(242, 201, 76, 0.12)',
    },
  },
  tulip: {
    id: 'tulip',
    name: 'Tulip',
    subtitle: 'Quiet spring cups in rose and cream',
    accent: '#deb3b3',
    deepAccent: '#6b182a',
    bloomColor: '#d97b86',
    bloomHighlight: '#f2bfc4',
    leafColor: '#536136',
    leafLight: '#74854d',
    potColor: '#8d715c',
    sceneTint: {
      hillTint: '#5c6a43',
      groundTint: '#5f683e',
      skyTint: 'rgba(186, 201, 207, 0.12)',
    },
  },
  cactus: {
    id: 'cactus',
    name: 'Cactus',
    subtitle: 'Steady desert friend with a bright crown flower',
    accent: '#98a67c',
    deepAccent: '#3d4728',
    bloomColor: '#e89098',
    bloomHighlight: '#f7c8cc',
    leafColor: '#556e43',
    leafLight: '#769160',
    potColor: '#b87654',
    sceneTint: {
      hillTint: '#9c8666',
      groundTint: '#b89f7c',
      skyTint: 'rgba(235, 225, 216, 0.16)',
    },
  },
  bonsai: {
    id: 'bonsai',
    name: 'Bonsai',
    subtitle: 'Patient little tree shaped with calm care',
    accent: '#7a8a59',
    deepAccent: '#3d2817',
    bloomColor: '#768c54',
    bloomHighlight: '#9eb376',
    leafColor: '#5c5530',
    leafLight: '#808b53',
    potColor: '#5c666b',
    sceneTint: {
      hillTint: '#5c6349',
      groundTint: '#666b4c',
      skyTint: 'rgba(186, 201, 207, 0.1)',
    },
  },
};

export const PLANT_LIST = Object.values(PLANTS);

/**
 * Returns stage index (0..5+), metadata, variant number for 40+ points, and progress to next stage.
 */
export function getGrowthStage(totalPoints = 0) {
  const pts = Math.max(0, Number(totalPoints) || 0);
  let stageIndex = 0;
  for (let i = GROWTH_STAGES.length - 1; i >= 0; i--) {
    if (pts >= GROWTH_STAGES[i].minPoints) {
      stageIndex = i;
      break;
    }
  }

  const current = GROWTH_STAGES[stageIndex];
  const next = GROWTH_STAGES[stageIndex + 1] || null;
  // After Full Bloom (40 pts), unlock a new flowering variant every 15 points.
  const variant = pts >= 40 ? Math.floor((pts - 40) / 15) : 0;
  const variantNames = [
    'Classic Bloom',
    'Golden Pollen Crest',
    'Twin Blossoms',
    'Starlight Canopy',
    'Ancient Garden Crown',
  ];

  const nextMilestone = next ? next.minPoints : 40 + (variant + 1) * 15;
  const prevMilestone = next ? current.minPoints : 40 + variant * 15;
  const span = Math.max(1, nextMilestone - prevMilestone);
  const progress = Math.min(1, Math.max(0, (pts - prevMilestone) / span));

  return {
    stageIndex,
    key: current.key,
    label: variant > 0 ? `${current.label} · ${variantNames[Math.min(variant, variantNames.length - 1)]}` : current.label,
    hint: current.hint,
    variant,
    points: pts,
    nextMilestone,
    progress,
    isMaxBaseStage: !next,
  };
}

/**
 * Kind health rules:
 * - Never dies.
 * - >= 3 days without water -> 'thirsty' (drooping)
 * - >= 7 days without water -> 'wilted' (deep droop, muted tones)
 * - Recovers immediately to 'healthy' on the next watering.
 */
export function getPlantHealth(lastWateredAt) {
  if (!lastWateredAt) {
    return { status: 'healthy', daysDry: 0, message: null };
  }
  const diffMs = Date.now() - new Date(lastWateredAt).getTime();
  const daysDry = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (daysDry >= 7) {
    return {
      status: 'wilted',
      daysDry,
      message: 'Resting quietly — a single drop perks it right back up.',
    };
  }
  if (daysDry >= 3) {
    return {
      status: 'thirsty',
      daysDry,
      message: 'Looking a little thirsty — ready for a gentle drink.',
    };
  }
  return { status: 'healthy', daysDry, message: null };
}

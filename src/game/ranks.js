// Rank tiers per mode, set from 2,471 real runs (Oct–Dec 2026). By each player's best score:
// Silver ≈ top 70%, Gold ≈ top 30%, Platinum ≈ top 10%, Diamond ≈ top 1%.
export const TIERS = [
  { id: 'bronze', name: 'Bronze', color: '#cd8a4f' },
  { id: 'silver', name: 'Silver', color: '#c3cbd6' },
  { id: 'gold', name: 'Gold', color: '#ffcf33' },
  { id: 'platinum', name: 'Platinum', color: '#5fe3d3' },
  { id: 'diamond', name: 'Diamond', color: '#8fb4ff' }
];

// Minimum score for Silver, Gold, Platinum and Diamond; any positive score is Bronze.
export const RANK_THRESHOLDS = {
  gridshot: [900, 1350, 1800, 2300],
  strafe: [500, 800, 1050, 1350],
  popin: [400, 850, 1150, 1450],
  skeet: [150, 310, 420, 530],
  spidershot: [950, 1350, 1650, 1950],
  microshot: [750, 1050, 1300, 1600],
  bounce: [400, 750, 1050, 1350],
  survival: [130, 230, 340, 450]
};

// Every tier is split into three, III (lowest) to I.
export const DIVISIONS = ['III', 'II', 'I'];

// All 15 steps of a mode, lowest first, with the score each starts at. A tier's range is cut into equal
// thirds; Diamond has no upper end, so its steps are as wide as Platinum's.
function buildSteps([silver, gold, platinum, diamond]) {
  const starts = [0, silver, gold, platinum, diamond, diamond + (diamond - platinum)];
  return TIERS.flatMap((tier, level) =>
    DIVISIONS.map((division, index) => {
      const width = (starts[level + 1] - starts[level]) / DIVISIONS.length;
      const from = Math.round((starts[level] + index * width) / 10) * 10;
      return { ...tier, level, division, label: `${tier.name} ${division}`, from: Math.max(from, 1) };
    })
  );
}

export const RANK_STEPS = Object.fromEntries(
  Object.entries(RANK_THRESHOLDS).map(([mode, thresholds]) => [mode, buildSteps(thresholds)])
);

// What a new best of `score` earns over the old best: null when the rank stays the same. `from` is null for
// a mode's first rank; `newTier` marks the bigger steps, like Silver I to Gold III.
export function promotionFor(mode, oldScore, score) {
  const before = rankFor(mode, oldScore);
  const rank = rankFor(mode, score);
  if (!rank || (before && rank.from <= before.from)) return null;
  return { rank, from: before, newTier: rank.id !== before?.id };
}

// The rank for a score, plus how far it is to the next one. null for scores of 0 or less.
export function rankFor(mode, score) {
  const steps = RANK_STEPS[mode];
  if (!steps || score <= 0) return null;
  const index = steps.findLastIndex(step => score >= step.from);
  const next = steps[index + 1];
  return { ...steps[index], next: next ? { label: next.label, at: next.from, toGo: next.from - score } : null };
}

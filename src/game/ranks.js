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

// The tier for a score, plus how far it is to the next one. null for scores of 0 or less.
export function rankFor(mode, score) {
  const thresholds = RANK_THRESHOLDS[mode];
  if (!thresholds || score <= 0) return null;
  const level = thresholds.filter(min => score >= min).length;
  const next = level < thresholds.length ? { tier: TIERS[level + 1], at: thresholds[level] } : null;
  return { ...TIERS[level], level, next: next && { ...next, toGo: next.at - score } };
}

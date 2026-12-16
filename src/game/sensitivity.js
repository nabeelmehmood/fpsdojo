// Matching another game's sensitivity. Each game turns a fixed angle per mouse count (its yaw)
// times the in-game sensitivity, regardless of field of view, so copying degrees per count copies
// the feel exactly. Values are the games' defaults for hip-fire. Each game also has its own page at
// /fpsdojo/<slug>/ (scripts/generate-mode-pages.mjs); `example` is a typical sensitivity.
export const GAMES = [
  { id: 'valorant', slug: 'valorant', name: 'Valorant', short: 'Valorant', yaw: 0.07, example: 0.4 },
  { id: 'cs2', slug: 'cs2', name: 'Counter-Strike 2', short: 'CS2', yaw: 0.022, example: 1.2 },
  { id: 'apex', slug: 'apex-legends', name: 'Apex Legends', short: 'Apex', yaw: 0.022, example: 1.5 },
  { id: 'overwatch', slug: 'overwatch-2', name: 'Overwatch 2', short: 'Overwatch 2', yaw: 0.0066, example: 4 },
  { id: 'cod', slug: 'call-of-duty', name: 'Call of Duty (MW / Warzone)', short: 'Call of Duty', yaw: 0.0066, example: 5 },
  // Fortnite shows a percentage; this is per 1%.
  { id: 'fortnite', slug: 'fortnite', name: 'Fortnite', short: 'Fortnite', yaw: 0.005555, example: 7 }
];

export const SENS_LIMITS = { min: 0.001, max: 1000 };
export const DPI_LIMITS = { min: 100, max: 32000 };

export const gameById = id => GAMES.find(game => game.id === id) ?? null;

export const isGameSens = value =>
  value === null ||
  (typeof value === 'object' &&
    Boolean(gameById(value.game)) &&
    Number.isFinite(value.value) &&
    value.value >= SENS_LIMITS.min &&
    value.value <= SENS_LIMITS.max &&
    Number.isInteger(value.dpi) &&
    value.dpi >= DPI_LIMITS.min &&
    value.dpi <= DPI_LIMITS.max);

// The match in a link like ?game=valorant&sens=0.4&dpi=800 (from the game pages), or null.
export function gameSensFromQuery(search) {
  const params = new URLSearchParams(search);
  if (!params.get('game') || !params.get('sens')) return null;
  const gameSens = { game: params.get('game'), value: Number(params.get('sens')), dpi: Number(params.get('dpi') ?? 800) };
  return isGameSens(gameSens) ? gameSens : null;
}

export const degreesPerCount = ({ game, value }) => gameById(game).yaw * value;

// Centimetres of mouse travel for a full turn, for players who think in cm/360.
export const cmPer360 = (degrees, dpi) => (360 / degrees / dpi) * 2.54;

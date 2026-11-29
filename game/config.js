// Neon Rooftop Rumble — shared constants.
// Single source of truth for arena geometry, timing and balance. Every other
// module reads from here so a tuning change happens in exactly one place.
export const VIEW = { W: 1280, H: 720 };
export const GROUND_Y = 620;
export const GRAVITY = 0.75;
export const ROUND_TIME = 60; // seconds on the clock
export const ROUNDS_TO_WIN = 2; // best of 3
export const JUMP_V = -13.5;
export const FIGHTER = { W: 64, H: 150 };
export const METER_MAX = 100;
export const BOLT_COST = 50;
export const WALL_PAD = 70; // fighters cannot leave the rooftop edge
export const MIN_GAP = 56; // body push-apart distance

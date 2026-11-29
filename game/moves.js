// Neon Rooftop Rumble — move data.
// Each move is one row: how far it reaches, how hard it hits, and how long
// each phase lasts (frames at 60fps). Two fighters share the same three moves
// but with different tuning: Volt is quicker and lighter, Ember is slower
// and heavier, so the same button means a different read in each matchup.
export const MOVES = {
  jab: {
    label: 'Jab',
    range: 78,
    damage: { volt: 5, ember: 6 },
    startup: { volt: 4, ember: 5 },
    active: 3,
    recovery: { volt: 8, ember: 10 },
    hitstun: 10,
    blockstun: 6,
    pushback: 6,
    meter: 8,
    height: 92, // strike height above the ground, for the hit spark
  },
  kick: {
    label: 'Roundhouse',
    range: 118,
    damage: { volt: 9, ember: 12 },
    startup: { volt: 8, ember: 11 },
    active: 4,
    recovery: { volt: 14, ember: 18 },
    hitstun: 14,
    blockstun: 9,
    pushback: 13,
    meter: 12,
    height: 78,
  },
  bolt: {
    label: 'Plasma Bolt',
    range: 1280, // a projectile: it crosses the whole stage
    damage: { volt: 12, ember: 15 },
    startup: { volt: 14, ember: 17 },
    active: 1,
    recovery: { volt: 18, ember: 22 },
    hitstun: 16,
    blockstun: 10,
    pushback: 10,
    meter: -50, // costs meter instead of building it
    speed: 9,
    height: 96,
  },
};

// Frames of hitstop (both fighters freeze) on a clean hit, per move.
// Hitstop is what makes a connect feel heavy instead of floaty.
export const HITSTOP = { jab: 5, kick: 8, bolt: 7 };
export const BLOCK_HITSTOP = 3;

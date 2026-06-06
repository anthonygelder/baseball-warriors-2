// ─── Game constants ────────────────────────────────────────────────────────
export const GAME_W = 960;
export const GAME_H = 540;

// Beat-em-up floor band (screen Y coords)
export const FLOOR_TOP    = 310;  // furthest back a character can stand
export const FLOOR_BOTTOM = 470;  // closest to camera
export const FLOOR_MID    = (FLOOR_TOP + FLOOR_BOTTOM) / 2;

// Stage
export const STAGE_WIDTH  = 7680; // 8 screens wide

// Physics
export const GRAVITY      = 1800; // px/s²  (jump arc)
export const WALK_SPEED   = 220;  // px/s
export const Z_SPEED      = 160;  // px/s  (up/down on floor)
export const JUMP_VELOCITY= 700;  // px/s  (initial jump)
export const KNOCKBACK_H  = 340;  // px/s  horizontal knockback from hit
export const KNOCKBACK_V  = 260;  // px/s  vertical knockback from hit

// Scale characters by their Z position so things further back look smaller
export const depthScale = (groundY) => {
  const t = (groundY - FLOOR_TOP) / (FLOOR_BOTTOM - FLOOR_TOP);
  return 0.72 + t * 0.28;  // 0.72 at back, 1.0 at front
};

// Combat
export const LIGHT_DAMAGE  = 8;
export const HEAVY_DAMAGE  = 18;
export const LIGHT_HITSTUN = 280;   // ms
export const HEAVY_HITSTUN = 500;
export const HURT_FLASH_MS = 80;

// Attack timing windows (ms): startup → active (hitbox live) → recovery.
// total = startup + active + recovery. Hitbox only deals damage during `active`,
// so whiffs have real recovery and swings have a readable telegraph.
export const ATTACK_WINDOWS = {
  moose: {
    light: { startup: 80,  active: 90,  recovery: 180 }, // 350 total
    heavy: { startup: 140, active: 100, recovery: 260 }, // 500
    air:   { startup: 60,  active: 160, recovery: 120 }, // 340
  },
  samurai: {
    light: { startup: 60,  active: 70,  recovery: 150 }, // 280
    heavy: { startup: 110, active: 90,  recovery: 200 }, // 400
    air:   { startup: 50,  active: 150, recovery: 110 }, // 310
  },
};

// Jump-attack bounce: upward velocity granted on a connecting air hit (jump-in chains)
export const AIR_BOUNCE_V = 340;

// Grand Slam Meter
export const GS_MAX        = 100;
export const GS_PER_HIT    = 10;
export const GS_SUPER_COST = 25;   // cost of the S special (the full-meter G super is free-on-full)

// Block / guard
export const BLOCK_DAMAGE_MULT = 0.35; // chip damage taken through a held guard (frontal)
export const PERFECT_BLOCK_MS  = 150;  // window (ms after guarding) for a damage-negating perfect block

// Player HP / lives
export const PLAYER_HP     = 100;
export const START_LIVES   = 3;
export const ENEMY_HP = { pitcher: 35, batter: 65, catcher: 55, boss: 360 };

// Wave trigger Z-buffer for hitbox overlap (characters same "lane" if within this)
export const Z_HIT_RANGE   = 40;

// Spritesheet animation data (matches moose_sheet.json / samurai_sheet.json)
export const MOOSE_ANIMS = {
  idle:   { start: 0,  end: 3,  fps: 6,  repeat: -1 },
  walk:   { start: 4,  end: 11, fps: 12, repeat: -1 },
  attack: { start: 12, end: 15, fps: 14, repeat: 0  },
  block:  { start: 16, end: 19, fps: 8,  repeat: -1 },
};
export const SAMURAI_ANIMS = {
  idle:    { start: 0,  end: 3,  fps: 6,  repeat: -1 },
  walk:    { start: 0,  end: 7,  fps: 12, repeat: -1 },
  attack:  { start: 8,  end: 15, fps: 16, repeat: 0  },
  attack2: { start: 16, end: 23, fps: 16, repeat: 0  },
  block:   { start: 24, end: 27, fps: 8,  repeat: -1 },
};

// Enemy spritesheet layout (cols × rows, 64×96 per frame)
export const ENEMY_FW = 64;
export const ENEMY_FH = 96;
export const PITCHER_ANIMS = {
  idle:   { start: 0,  end: 3,  fps: 6,  repeat: -1 },
  windup: { start: 4,  end: 7,  fps: 10, repeat: 0  },
  throw:  { start: 8,  end: 11, fps: 14, repeat: 0  },
  hurt:   { start: 12, end: 13, fps: 10, repeat: 0  },
  death:  { start: 14, end: 15, fps: 6,  repeat: 0  },
};
export const BATTER_ANIMS = {
  idle:   { start: 0,  end: 3,  fps: 6,  repeat: -1 },
  walk:   { start: 4,  end: 7,  fps: 10, repeat: -1 },
  swing:  { start: 8,  end: 12, fps: 14, repeat: 0  },
  hurt:   { start: 13, end: 14, fps: 10, repeat: 0  },
  death:  { start: 15, end: 15, fps: 6,  repeat: 0  },
};
export const CATCHER_ANIMS = {
  idle:    { start: 0,  end: 3,  fps: 6,  repeat: -1 },
  advance: { start: 4,  end: 7,  fps: 10, repeat: -1 },
  block:   { start: 8,  end: 9,  fps: 8,  repeat: -1 },
  hurt:    { start: 10, end: 11, fps: 10, repeat: 0  },
  death:   { start: 12, end: 12, fps: 6,  repeat: 0  },
};

# ⚾ Baseball Warriors

> A 2.5D pixel-art beat 'em up. *Scott Pilgrim* smashed into *Streets of Rage 4* — with baseball.

In the city of **New Baseballmore**, the corrupt **Grand Slam Syndicate** has seized every
league, stadium, and street corner. Eight anthropomorphic athletes — the last free players —
fight back the only way they know how: **hit everything, never tag out.**

This repository contains the **Milestone 1 (M1) Phaser 3 prototype**: two playable characters,
three enemy types, and a full first stage with waves, combos, and a Grand Slam super.

---

## 📑 Table of Contents

- [For Players](#-for-players)
  - [How to Run](#how-to-run)
  - [Controls](#controls)
  - [Characters](#characters)
  - [Enemies](#enemies)
  - [Scoring & Mechanics](#scoring--mechanics)
- [For Developers](#-for-developers)
  - [Tech Stack](#tech-stack)
  - [Project Structure](#project-structure)
  - [Getting Started](#getting-started)
  - [Architecture Overview](#architecture-overview)
  - [The Asset Pipeline](#the-asset-pipeline)
  - [Tuning & Balance](#tuning--balance)
  - [Debugging](#debugging)
- [Roadmap](#-roadmap)
- [Credits](#-credits)

---

## 🎮 For Players

### How to Run

You need [Node.js](https://nodejs.org/) (v18+ recommended; developed on v24).

```bash
npm install      # install dependencies (first time only)
npm run dev      # start the dev server
```

Then open the URL it prints (defaults to **http://localhost:3000**) in your browser.

### Controls

The game is **keyboard only** (arrow keys for movement — no WASD).

| Key | Action |
|-----|--------|
| **← / →** | Move left / right |
| **↑ / ↓** | Move up / down (into and out of the playfield depth) |
| **Z** | Light attack — chains into a 3-hit combo |
| **X** | Heavy attack — wide arc, big knockback |
| **C** | Jump |
| **V** | Block (hold) — reduces incoming damage |
| **S** | Special move |
| **G** | **GRAND SLAM** super (requires a full meter) — wipes the screen |
| **R** | Restart the stage |
| **Enter** | Confirm / start / continue |

### Characters

| Character | Archetype | Feel |
|-----------|-----------|------|
| **The Moose** | All-round / beginner-friendly | Balanced reach and power, enchanted broom-bat |
| **The Samurai** | Speed / combo specialist | Faster attacks, longer reach, two-stage swing |

Pick your fighter on the title screen with **← / →**, then press **Enter**.

### Enemies

| Enemy | Type | Behaviour |
|-------|------|-----------|
| **The Pitcher** (Fox) | Ranged | Keeps its distance, winds up, and hurls baseballs at you |
| **The Batter** (Gorilla) | Heavy melee | Charges in and swings hard — telegraphed but devastating |
| **The Catcher** (Bear) | Shield | Advances and **blocks frontal attacks** with its mitt — flank it |

### Scoring & Mechanics

- **Combos** — landing consecutive hits builds a combo counter (`DOUBLE!`, `TRIPLE!`, …).
  The combo only counts on *connecting* hits and resets if you whiff or get hit.
- **Grand Slam Meter** — fills as you land hits and defeat enemies. When full, press **G**
  to unleash a screen-clearing super.
- **Waves** — each stage section locks until you clear all enemies. Watch for the
  `INCOMING!!` banner.
- **Pickups** — defeated enemies drop coins (score); hot dogs scattered around the stage
  restore HP.
- **Feel the hit** — every connect triggers hit-pause, screen-shake, sparks, and
  Scott-Pilgrim-style onomatopoeia (`CRACK!`, `POW!`).

---

## 🛠 For Developers

### Tech Stack

| Layer | Choice | Notes |
|-------|--------|-------|
| **Engine** | [Phaser 3](https://phaser.io/) (v3.90) | WebGL renderer, `pixelArt: true` |
| **Build / dev server** | [Vite](https://vitejs.dev/) (v5) | ES modules, instant HMR |
| **Language** | Plain JavaScript (ES modules) | No TypeScript yet |
| **Art tooling** | Python 3 + [Pillow](https://python-pillow.org/) | Procedural pixel-art generation |

> **Engine note:** Phaser 3 is the **prototype** engine. The
> [GDD](docs/BASEBALL_WARRIORS_GDD.md) targets **Godot 4** for the full release (native 2D
> physics, one-codebase cross-platform Steam export, GodotSteam for achievements/leaderboards).

### Project Structure

```
baseball warriors 2/
├── index.html              # Vite entry point
├── package.json            # npm scripts & deps
├── vite.config.js          # serves project root so /assets/* resolves
├── generate_assets.py      # procedural pixel-art generator (run once)
│
├── docs/
│   └── BASEBALL_WARRIORS_GDD.md   # full game design document
│
├── src/
│   ├── main.js             # Phaser.Game config; exposes window.__bwGame for debugging
│   ├── config.js           # ALL constants — physics, combat, animation tables
│   ├── scenes/
│   │   ├── PreloadScene.js  # loads assets, registers every animation
│   │   ├── MainMenuScene.js # title + character select
│   │   └── GameScene.js     # main loop: combat, camera, parallax, spawns
│   ├── entities/
│   │   ├── Player.js        # player state machine + Z-axis movement
│   │   └── Enemy.js         # per-type AI (pitcher / batter / catcher)
│   ├── systems/
│   │   └── WaveManager.js   # wave triggers + staggered enemy spawns
│   └── ui/
│       └── HUD.js           # separate scene: HP, meter, score, combos
│
└── assets/
    ├── backgrounds/         # generated stage 1 parallax layers
    ├── spritesheets/        # combined moose / samurai sheets (+ JSON)
    ├── sprites_enemies/     # generated pitcher / batter / catcher sheets
    ├── sprites_moose/       # source moose frames (hand-authored)
    ├── sprites_samurai/     # source samurai frames (hand-authored)
    └── ui/                  # coins, food, sparks, bars, meter segments
```

### Getting Started

```bash
# 1. install JS deps
npm install

# 2. (optional) regenerate art — only needed if you edit generate_assets.py
pip3 install Pillow
python3 generate_assets.py

# 3. run
npm run dev         # http://localhost:3000

# build a static bundle for hosting
npm run build       # outputs to dist/
npm run preview     # preview the production build
```

### Architecture Overview

**Scene flow:** `PreloadScene → MainMenuScene → GameScene` (with `HUDScene` running in
parallel, layered on top). `PreloadScene` loads every texture *and* registers all
animations once, so any scene can play them by key.

**The 2.5D / beat 'em up "Z-axis":** there is **no Phaser physics** driving characters.
Movement and combat are hand-rolled manual position updates. Each character tracks:

- `x` — world position along the stage (0 … `STAGE_WIDTH`)
- `groundY` — position on the floor band (`FLOOR_TOP` … `FLOOR_BOTTOM`); this is the
  "depth" axis you move along with ↑ / ↓
- `jumpHeight` — vertical offset above the ground while jumping

`depthScale(groundY)` shrinks characters toward the back of the playfield (0.72×) and grows
them toward the camera (1.0×) for a faux-3D look. Sprites are positioned in **screen space**
each frame as `screenX = x - camera.scrollX`.

**Combat resolution** lives in `GameScene`:
- Player attacks expose a hitbox via `Player.getHitbox()`; `_checkPlayerHits()` tests it
  against every enemy (X overlap + a generous Z-range check).
- Enemy attacks are pushed as events (`enemyMeleeAttack`, `enemyThrow`) and resolved against
  the player.
- Hits trigger `_triggerHitPause()` (a brief global freeze), screen-shake, sparks, and combo
  increments.

**Events** are the glue between systems (Phaser's scene `events` emitter):
`spawnEnemy`, `enemyThrow`, `enemyMeleeAttack`, `enemyDied`, `waveLocked`, `waveCleared`,
`playerDamaged`, `gsChanged`, `playerCombo`, `grandSlam`, `scoreChanged`, `stageComplete`,
`playerDead`. The HUD listens to these to stay in sync with the game.

**Camera** centers on the player with frame-rate-independent smoothing plus a hard clamp so
the player can never slide off-screen even if frames drop. The three background layers
(buildings, docks, floor) are tiled sprites scrolled via `tilePosition` for parallax.

### The Asset Pipeline

All non-hand-authored art is **generated procedurally** by `generate_assets.py` using
Pillow — drawing primitives with a consistent dark outline + fill pixel-art style.

It produces:
- **Enemy spritesheets** (`sprites_enemies/`) — 64×96 frames, idle/walk/attack/hurt/death
- **Backgrounds** (`backgrounds/`) — dusk sky, warehouse silhouettes, shipping-container
  docks, tiled floor
- **UI** (`ui/`) — coins, hot dogs, hit sparks, HP bars, Grand Slam meter segments, shadows
- **Combined player sheets** (`spritesheets/`) — stitches the individual hand-authored
  moose/samurai frames into uniform-grid sheets and emits matching `*.json` metadata

To add or change art, edit the relevant `draw_*` function and re-run the script. Hand-authored
source frames live in `sprites_moose/` and `sprites_samurai/`.

### Tuning & Balance

**`src/config.js` is the single source of truth for balance.** Tweak there first:

- Floor band (`FLOOR_TOP`, `FLOOR_BOTTOM`), `STAGE_WIDTH`
- Movement: `WALK_SPEED`, `Z_SPEED`, `JUMP_VELOCITY`, `GRAVITY`
- Combat: `LIGHT_DAMAGE`, `HEAVY_DAMAGE`, hitstun, knockback
- Grand Slam meter: `GS_MAX`, `GS_PER_HIT`, `GS_SUPER_COST`
- HP tables: `PLAYER_HP`, `ENEMY_HP`
- Per-animation frame ranges & frame rates

Enemy AI ranges/speeds live at the top of `src/entities/Enemy.js`; wave composition and spawn
timing live in `src/systems/WaveManager.js`.

### Debugging

`main.js` exposes the live Phaser game on `window.__bwGame`, so you can inspect runtime state
from the browser console:

```js
// grab the active gameplay scene
const gs = window.__bwGame.scene.scenes.find(s => s.sys.settings.key === 'GameScene');

gs._player;        // player entity (x, groundY, hp, state, gsPoints, …)
gs._enemies;       // array of live enemies
gs._score;         // current score
gs._camScrollX;    // camera scroll
```

Toggle Arcade physics debug in `src/main.js` (`physics.arcade.debug: true`) if you add
physics bodies later.

---

## 🗺 Roadmap

This is **M1 — the prototype**. Per the [GDD](docs/BASEBALL_WARRIORS_GDD.md):

| Milestone | Goal |
|-----------|------|
| **M1 – Prototype** ✅ | 2 characters, 1 stage, 3 enemy types, waves, combos, Grand Slam |
| **M2 – Vertical Slice** | 3 characters, full Act 1, full HUD, Act 1 OST, Iron Mike boss |
| **M3 – Alpha** | All 4 acts, 6 characters, online co-op, full enemy roster |
| **M4 – Beta** | All 8 characters, polish, accessibility, achievements |
| **M5 – Ship** | Steam release + DLC roadmap (likely on Godot 4) |

Near-term targets: 2-player co-op input, the Bear & Bull characters, the Umpire & Outfielder
enemies, a procedural sound engine, and **Iron Mike the Enforcer** (Act 1 boss).

---

## 🙏 Credits

- **Design:** see [`docs/BASEBALL_WARRIORS_GDD.md`](docs/BASEBALL_WARRIORS_GDD.md)
- **Inspirations:** Streets of Rage 4, TMNT: Shredder's Revenge, River City Girls 2,
  Scott Pilgrim vs. the World, Final Fight
- **Engine:** Phaser 3 (prototype) → Godot 4 (planned full release)

*Baseball Warriors — City by day. Stadiums by night.*

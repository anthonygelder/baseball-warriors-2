import Phaser from 'phaser';
import { FLOOR_TOP, FLOOR_BOTTOM, FLOOR_MID } from '../config.js';

// Stage 1 – Riverside Loading Docks
// Each wave: { triggerX, enemies: [{type, offsetX, offsetZ}] }
const STAGE1_WAVES = [
  {
    triggerX: 900,
    enemies: [
      { type: 'batter',  offsetX:  340, offsetZ:  0,  delay: 0    },
      { type: 'pitcher', offsetX:  540, offsetZ: -40, delay: 800  },
      { type: 'batter',  offsetX:  440, offsetZ:  40, delay: 400  },
    ],
  },
  {
    triggerX: 2100,
    enemies: [
      { type: 'pitcher', offsetX:  380, offsetZ: -50, delay: 0    },
      { type: 'catcher', offsetX:  460, offsetZ:  30, delay: 600  },
      { type: 'pitcher', offsetX:  580, offsetZ: -20, delay: 1200 },
      { type: 'batter',  offsetX:  420, offsetZ:  60, delay: 300  },
    ],
  },
  {
    triggerX: 3300,
    enemies: [
      { type: 'batter',  offsetX:  360, offsetZ: -40, delay: 0    },
      { type: 'batter',  offsetX:  480, offsetZ:  40, delay: 500  },
      { type: 'catcher', offsetX:  560, offsetZ: -10, delay: 800  },
      { type: 'pitcher', offsetX:  700, offsetZ:  20, delay: 1200 },
      { type: 'batter',  offsetX:  400, offsetZ:  60, delay: 200  },
    ],
  },
  {
    triggerX: 4600,
    label: 'MINIBOSS WAVE',
    enemies: [
      { type: 'catcher', offsetX:  360, offsetZ:  0,  delay: 0    },
      { type: 'catcher', offsetX:  500, offsetZ: -50, delay: 600  },
      { type: 'pitcher', offsetX:  660, offsetZ:  30, delay: 0    },
      { type: 'batter',  offsetX:  440, offsetZ:  50, delay: 400  },
      { type: 'batter',  offsetX:  340, offsetZ: -60, delay: 800  },
      { type: 'pitcher', offsetX:  580, offsetZ: -40, delay: 1000 },
    ],
  },
  {
    triggerX: 6200,
    label: 'IRON MIKE — THE ENFORCER',
    enemies: [
      { type: 'boss',    offsetX:  480, offsetZ:  0,  delay: 0    },
      { type: 'catcher', offsetX:  360, offsetZ: -50, delay: 5000 }, // adds arrive once the fight's underway
      { type: 'catcher', offsetX:  600, offsetZ:  50, delay: 5000 },
    ],
  },
];

// Bonus items scattered across stage
export const STAGE1_ITEMS = [
  { type: 'health_food', x: 1600, z: FLOOR_MID },
  { type: 'coin',        x: 1700, z: FLOOR_MID - 30 },
  { type: 'coin',        x: 1750, z: FLOOR_MID + 20 },
  { type: 'health_food', x: 3000, z: FLOOR_MID + 30 },
  { type: 'coin',        x: 3100, z: FLOOR_MID },
  { type: 'health_food', x: 4200, z: FLOOR_MID - 20 },
  { type: 'health_food', x: 5800, z: FLOOR_MID + 40 },
  { type: 'coin',        x: 5900, z: FLOOR_MID },
];

export default class WaveManager {
  constructor(scene) {
    this.scene  = scene;
    this._waves = STAGE1_WAVES.map(w => ({ ...w, triggered: false, cleared: false }));
    this._activeWave  = null;
    this._activeEnemies = [];   // ref to living enemies in current wave
    this._spawnTimers = [];     // pending delayed spawns (cancelled on respawn)
    this._pendingSpawns = 0;    // count of staggered enemies not yet spawned
    this.locked       = false;  // true = scroll locked, player must clear wave
  }

  // Called every frame, passes player world X and the active enemies array
  update(playerX, enemies) {
    this._activeEnemies = enemies;

    // Check if active wave is cleared — but only once every enemy has spawned
    if (this._activeWave && this.locked) {
      const alive = enemies.filter(e => e.alive);
      if (alive.length === 0 && this._pendingSpawns === 0) {
        this._waveCleared();
      }
      return; // don't trigger next wave until current is clear
    }

    // Check wave triggers
    for (const wave of this._waves) {
      if (!wave.triggered && playerX >= wave.triggerX) {
        this._triggerWave(wave, playerX);
        break;
      }
    }
  }

  _triggerWave(wave, playerX) {
    wave.triggered   = true;
    this._activeWave  = wave;
    this.locked       = true;
    this.scene.events.emit('waveLocked', { label: wave.label });

    this._spawnTimers = [];
    this._pendingSpawns = 0;
    const spawnBaseX = playerX + 280;
    for (const eData of wave.enemies) {
      const x = spawnBaseX + eData.offsetX;
      const z = Phaser.Math.Clamp(
        FLOOR_MID + eData.offsetZ,
        FLOOR_TOP + 10,
        FLOOR_BOTTOM - 10
      );
      const delay = eData.delay ?? 0;
      if (delay === 0) {
        this.scene.events.emit('spawnEnemy', { type: eData.type, x, z });
      } else {
        this._pendingSpawns++;
        const t = this.scene.time.delayedCall(delay, () => {
          this._pendingSpawns--;
          this.scene.events.emit('spawnEnemy', { type: eData.type, x, z });
        });
        this._spawnTimers.push(t);
      }
    }
  }

  _waveCleared() {
    if (this._activeWave) this._activeWave.cleared = true;
    this._activeWave = null;
    this.locked      = false;
    this.scene.events.emit('waveCleared');
  }

  // Roll the active (failed) wave back so it re-triggers after a checkpoint respawn
  resetActiveWave() {
    this._spawnTimers.forEach(t => t.remove(false));
    this._spawnTimers = [];
    this._pendingSpawns = 0;
    if (this._activeWave) {
      this._activeWave.triggered = false;
      this._activeWave.cleared   = false;
    }
    this._activeWave = null;
    this.locked      = false;
  }

  allWavesCleared() {
    return this._waves.every(w => w.cleared);
  }
}

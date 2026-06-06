import Phaser from 'phaser';
import Player from '../entities/Player.js';
import Enemy  from '../entities/Enemy.js';
import WaveManager, { STAGE1_ITEMS } from '../systems/WaveManager.js';
import AudioSystem from '../systems/AudioSystem.js';
import {
  GAME_W, GAME_H, STAGE_WIDTH, FLOOR_MID,
  Z_HIT_RANGE, GS_PER_HIT, AIR_BOUNCE_V, START_LIVES, depthScale
} from '../config.js';

const CAM_LERP        = 0.14;  // camera follow smoothing (higher = snappier, frame-rate independent)
const CAM_EDGE_MARGIN = 180;   // the player is never allowed within this many px of a screen edge
const SCORE_PER_KILL = { pitcher: 200, batter: 300, catcher: 250, boss: 5000 };
const HP_RESTORE     = 20;
const COIN_SCORE     = 50;

export default class GameScene extends Phaser.Scene {
  constructor() { super('GameScene'); }

  init(data) {
    this.charKey = data.character || 'moose';
  }

  create() {
    this.cameras.main.setBackgroundColor('#0a0610');

    this._score    = 0;
    this._enemies  = [];
    this._items    = [];
    this._projectiles = [];
    this._effects  = [];
    this._camTargetX = 0;
    this._waveActive = false;
    this._arenaLock  = null;   // {left,right} world bounds while a wave is locked
    this._lives      = START_LIVES;
    this._checkpointX= 280;    // respawn point — advances as waves are cleared
    this._respawning = false;

    this._buildStage();
    this._buildPlayer();
    this._setupInput();
    this._setupWaveManager();
    this._spawnItems();
    this._setupEventHandlers();
    this._audio = new AudioSystem(this);

    // Camera
    this.cameras.main.setBounds(0, 0, STAGE_WIDTH, GAME_H);
    this._camScrollX = 0;

    // Hit-pause state
    this._hitPauseTimer = 0;
  }

  // ── Stage construction ─────────────────────────────────────────────────────

  _buildStage() {
    const H = GAME_H;

    // Sky – static full-screen
    this._bgSky = this.add.image(GAME_W/2, H/2, 'bg_sky')
      .setDisplaySize(GAME_W, H).setScrollFactor(0).setDepth(0);

    // Buildings – parallax 0.25 (tiled so the city repeats across the whole stage)
    this._bgBuildings = this.add.tileSprite(GAME_W/2, H - 270, GAME_W, H * 0.62, 'bg_buildings')
      .setScrollFactor(0).setDepth(1);

    // Docks midground – parallax 0.55 (tile wide)
    this._bgDocks = this.add.tileSprite(GAME_W/2, H - 60, GAME_W, 300, 'bg_docks')
      .setScrollFactor(0).setDepth(2);

    // Floor – scrolls at full speed (tiled)
    this._bgFloor = this.add.tileSprite(GAME_W/2, H - 20, GAME_W, 120, 'bg_floor')
      .setScrollFactor(0).setDepth(3);

    // Dark vignette gradient at bottom
    const gfx = this.add.graphics().setScrollFactor(0).setDepth(4);
    gfx.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 200, 200);
    gfx.fillRect(0, H - 80, GAME_W, 80);

    // Stage-edge end wall (so player knows where stage ends)
    this._endWall = this.add.rectangle(STAGE_WIDTH - 10, H/2, 20, H, 0x220000, 0.8).setDepth(100);
  }

  _buildPlayer() {
    const startX = 280;
    const startZ = FLOOR_MID;
    this._player = new Player(this, startX, startZ, this.charKey);
    this._player.setupKeys(
      this.input.keyboard.createCursorKeys(),
      this.input.keyboard.addKeys({
        Z: 'Z', X: 'X', C: 'C', V: 'V',
        S_key: 'S',
      })
    );
  }

  _setupInput() {
    // Quick-restart
    this.input.keyboard.on('keydown-R', () => {
      this.scene.restart({ character: this.charKey });
    });
    // Grand Slam super (hold LB+RB simulated as G key)
    this.input.keyboard.on('keydown-G', () => {
      this._player.grandSlam();
    });
  }

  _setupWaveManager() {
    this._waveManager = new WaveManager(this);
  }

  _spawnItems() {
    for (const item of STAGE1_ITEMS) {
      const img = this.add.image(item.x, item.z, item.type).setDepth(item.z).setScale(1.2);
      // Bob animation
      this.tweens.add({
        targets: img, y: item.z - 8, duration: 800 + Math.random() * 400,
        yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
      });
      this._items.push({ img, type: item.type, worldX: item.x, worldZ: item.z, collected: false });
    }
  }

  _setupEventHandlers() {
    // Wave events — lock the player into the on-screen arena until it's cleared
    this.events.on('waveLocked',  () => {
      this._waveActive = true;
      // Center the camera on the player as the fight begins, then freeze it there.
      // The arena is derived from this centered position, so the player (clamped to
      // the arena) is guaranteed to sit comfortably inside the frame.
      const maxScroll = Math.max(0, STAGE_WIDTH - GAME_W);
      const camX = Phaser.Math.Clamp(this._player.x - GAME_W / 2, 0, maxScroll);
      this._camScrollX = camX;
      this.cameras.main.scrollX = camX;
      const margin = 90;
      this._arenaLock = { left: camX + margin, right: camX + GAME_W - margin };
      this._showArenaBarriers();
    });
    this.events.on('waveCleared', () => {
      this._waveActive = false;
      this._arenaLock  = null;
      this._hideArenaBarriers();
      // Banking a cleared wave advances the respawn checkpoint
      this._checkpointX = Phaser.Math.Clamp(this._player.x, 280, STAGE_WIDTH - 400);
      this.events.emit('scoreChanged', this._score);
    });

    // Death → spend a life and respawn at checkpoint, or game over if out of lives
    this.events.on('playerDead', () => {
      if (this._respawning) return;
      this._lives -= 1;
      this.events.emit('livesChanged', this._lives);
      if (this._lives > 0) {
        this._respawning = true;
        this.time.delayedCall(1300, () => this._respawnPlayer());
      } else {
        this.events.emit('playerGameOver');
      }
    });

    // Boss charge telegraph
    this.events.on('bossTelegraph', () => {
      this.cameras.main.shake(120, 0.004);
    });
    this.events.on('bossDefeated', () => {
      this.cameras.main.flash(300, 255, 220, 120);
      this.cameras.main.shake(400, 0.012);
      this.events.emit('bossDismiss');
    });

    // Swing arc so attacks read clearly (esp. on whiffs)
    this.events.on('playerAttack', ({ kind }) => this._spawnSwingArc(kind));

    // Guard / special feedback
    this.events.on('perfectBlock', () => {
      this._spawnPickupText(this._player.x, this._player.groundY - 50, 'PERFECT!', '#46c8ff');
      this._spawnHitEffect(this._player.x, this._player.groundY - 70, false);
      this._triggerHitPause(70);
      this.cameras.main.flash(90, 70, 150, 230);
    });
    this.events.on('blocked', () => {
      this._spawnHitEffect(this._player.x, this._player.groundY - 70, false);
    });
    this.events.on('playerSpecial', () => {
      this.cameras.main.shake(140, 0.007);
      this._spawnPickupText(this._player.x, this._player.groundY - 55, 'SPECIAL!', '#ffaa22');
    });

    // Spawn enemy request from WaveManager
    this.events.on('spawnEnemy', ({ type, x, z }) => {
      const enemy = new Enemy(this, x, z, type);
      this._enemies.push(enemy);
      this._spawnEntryEffect(x, z);
    });

    // Enemy threw a baseball
    this.events.on('enemyThrow', ({ x, y, tx, ty, owner }) => {
      this._spawnProjectile(x, y, tx, ty, owner);
    });

    // Enemy melee attack landed – check against player
    this.events.on('enemyMeleeAttack', data => {
      this._checkEnemyHit(data);
    });

    // Enemy died
    this.events.on('enemyDied', ({ x, y, type }) => {
      this._spawnCoins(x, y, 3 + Math.floor(Math.random() * 4));
      this._spawnHitEffect(x, y, true);
      const pts = SCORE_PER_KILL[type] || 200;
      this._score += pts;
      this.events.emit('scoreChanged', this._score);
      this._player.addGSPoints(GS_PER_HIT * 2);
    });

    // Grand Slam super – wipe all enemies
    this.events.on('grandSlam', () => {
      this._doGrandSlam();
    });
  }

  // ── Main update loop ───────────────────────────────────────────────────────

  update(time, delta) {
    const dt = delta / 1000;

    // Hit-pause freezes game updates briefly
    if (this._hitPauseTimer > 0) {
      this._hitPauseTimer -= delta;
      return;
    }

    this._player.update(dt);
    this._updateEnemies(dt);
    if (this._arenaLock) {
      // Keep BOTH the player and the enemies inside the locked arena, otherwise a
      // distance-keeping enemy (the pitcher) can flee past the barrier where the
      // player can't reach it — leaving the wave permanently uncleared.
      this._player.x = Phaser.Math.Clamp(this._player.x, this._arenaLock.left, this._arenaLock.right);
      for (const e of this._enemies) {
        if (e.alive) e.x = Phaser.Math.Clamp(e.x, this._arenaLock.left, this._arenaLock.right);
      }
    }
    this._updateProjectiles(dt);
    this._updateItems();
    this._checkPlayerHits();
    this._updateWaveManager();
    this._updateCamera(dt);
    this._updateParallax();
    this._syncWorldItems();

    // Check stage complete
    if (this._waveManager.allWavesCleared() && this._player.x > STAGE_WIDTH - 400) {
      if (!this._stageComplete) {
        this._stageComplete = true;
        this.events.emit('stageComplete');
      }
    }
  }

  _updateEnemies(dt) {
    const alive = this._enemies.filter(e => e.alive);
    for (const e of alive) e.update(dt, [this._player]);

    // Remove destroyed enemies
    this._enemies = this._enemies.filter(e => {
      if (!e.alive && !e.sprite?.active) return false;
      return true;
    });
  }

  _updateProjectiles(dt) {
    for (const p of this._projectiles) {
      if (!p.active) continue;
      p.x   += p.velX * dt;
      p.y   += p.velY * dt;
      p.age += dt * 1000;

      const camX = this.cameras.main.scrollX;
      p.img.setPosition(p.x - camX, p.y);

      // Check hit with player
      const px = this._player.x, pz = this._player.groundY;
      if (Math.abs(p.x - px) < 40 && Math.abs(p.y - pz) < 50 && this._player.state !== 'dead') {
        if (this._player.state !== 'block') {
          this._player.takeDamage(10, p.x);
          this._spawnHitEffect(p.x, p.y, false);
        }
        p.active = false;
        p.img.destroy();
      }

      // Off-screen or too old
      if (p.age > 3000 || p.x < this.cameras.main.scrollX - 100 || p.x > this.cameras.main.scrollX + GAME_W + 100) {
        p.active = false;
        p.img?.destroy();
      }
    }
    this._projectiles = this._projectiles.filter(p => p.active);
  }

  _updateItems() {
    const p  = this._player;
    const camX = this.cameras.main.scrollX;
    for (const item of this._items) {
      if (item.collected) continue;
      // Show only when near camera
      item.img.setVisible(item.worldX > camX - 100 && item.worldX < camX + GAME_W + 100);
      // Check collection
      if (Math.abs(item.worldX - p.x) < 50 && Math.abs(item.worldZ - p.groundY) < 50) {
        item.collected = true;
        item.img.destroy();
        if (item.type === 'health_food') {
          p.hp = Math.min(p.maxHp, p.hp + HP_RESTORE);
          this.events.emit('playerHealed', p); // green flash, not the red "hurt" one
          this._spawnPickupText(item.worldX, item.worldZ, `+${HP_RESTORE} HP`, '#22cc44');
        } else {
          this._score += COIN_SCORE;
          this.events.emit('scoreChanged', this._score);
          this._spawnPickupText(item.worldX, item.worldZ, `+${COIN_SCORE}`, '#dcb428');
        }
      }
    }
  }

  // ── Combat resolution ──────────────────────────────────────────────────────

  _checkPlayerHits() {
    const hb = this._player.getHitbox();
    if (!hb) return;

    let hitAny = false;
    for (const e of this._enemies) {
      if (!e.alive || e.state === 'dead') continue;

      // One hit per enemy per swing (prevents frame-rate-scaled multi-hits)
      if (this._player._hitTargets.has(e)) continue;

      // Z-range check (generous so same-lane enemies always register)
      if (Math.abs(e.groundY - this._player.groundY) > Z_HIT_RANGE * 2.5) continue;

      // X-range check (hitbox is in world coords)
      const ex = e.x;
      const inRange = hb.owner.facingRight
        ? (ex > hb.worldX && ex < hb.worldX + hb.w)
        : (ex < hb.worldX && ex > hb.worldX - hb.w);

      if (inRange) {
        this._player._hitTargets.add(e);
        e.takeDamage(hb.damage, this._player.x, hb.type);
        this._player.addGSPoints(GS_PER_HIT);
        this._score += Math.floor(hb.damage * 10);
        this.events.emit('scoreChanged', this._score);

        // Combo only counts on actual hits
        this._player._comboCount++;
        this.events.emit('playerCombo', this._player._comboCount);

        // Air hits bounce the player back up for jump-in chains
        if (hb.air) this._player.velJump = Math.max(this._player.velJump, AIR_BOUNCE_V);

        this.events.emit('hitLanded', { type: hb.type, air: hb.air });
        this._spawnHitEffect(e.x, e.groundY - 60, false);
        this._triggerHitPause(hb.type === 'heavy' ? 80 : 45);
        hitAny = true;
      }
    }

    if (hitAny) {
      this.cameras.main.shake(hb.type === 'heavy' ? 100 : 50, hb.type === 'heavy' ? 0.006 : 0.003);
    }
  }

  _checkEnemyHit(data) {
    const p = this._player;
    if (p.state === 'dead') return;

    const dx = Math.abs(p.x - data.x);
    const dz = Math.abs(p.groundY - data.y);

    const hDir = data.dir > 0 ? (p.x > data.x) : (p.x < data.x);
    if (!hDir) return;
    if (dx > data.w) return;
    if (dz > data.h / 2 + 30) return;

    p.takeDamage(data.damage, data.x);
    this._spawnHitEffect(p.x, p.groundY - 80, false);
    this._triggerHitPause(60);
  }

  _updateWaveManager() {
    const aliveEnemies = this._enemies.filter(e => e.alive);
    this._waveManager.update(this._player.x, aliveEnemies);
  }

  // ── Camera ─────────────────────────────────────────────────────────────────

  _updateCamera(dt) {
    const maxScroll = Math.max(0, STAGE_WIDTH - GAME_W);

    // During a wave lock the camera is frozen on the centered arena. The player is
    // clamped to the arena (which sits within the frame), so no follow is needed.
    if (this._arenaLock) {
      this.cameras.main.scrollX = this._camScrollX;
      return;
    }

    // Smoothly center the player, frame-rate independent.
    const target = Phaser.Math.Clamp(this._player.x - GAME_W / 2, 0, maxScroll);
    const smooth = 1 - Math.pow(1 - CAM_LERP, dt * 60);
    this._camScrollX += (target - this._camScrollX) * smooth;

    // Hard guarantee: the player can NEVER get within CAM_EDGE_MARGIN of a screen
    // edge — regardless of frame delta, knockback, or movement speed. This is what
    // makes "character slides off-screen and the camera doesn't follow" impossible.
    const sx = this._player.x - this._camScrollX;
    if (sx > GAME_W - CAM_EDGE_MARGIN) this._camScrollX = this._player.x - (GAME_W - CAM_EDGE_MARGIN);
    if (sx < CAM_EDGE_MARGIN)          this._camScrollX = this._player.x - CAM_EDGE_MARGIN;

    this._camScrollX = Phaser.Math.Clamp(this._camScrollX, 0, maxScroll);
    this.cameras.main.scrollX = this._camScrollX;
  }

  _updateParallax() {
    const scroll = this._camScrollX;
    // All three layers are screen-fixed tileSprites scrolled via tilePosition
    this._bgBuildings.setTilePosition(scroll * 0.25, 0);
    this._bgDocks.setTilePosition(scroll * 0.55, 0);
    this._bgFloor.setTilePosition(scroll, 0);
  }

  _syncWorldItems() {
    const camX = this.cameras.main.scrollX;
    for (const item of this._items) {
      if (!item.collected) {
        item.img.setX(item.worldX - camX);
        item.img.setY(item.worldZ);
        item.img.setDepth(item.worldZ + 10);
      }
    }
    // Sync end wall
    this._endWall.setX(STAGE_WIDTH - 10 - camX);
  }

  // ── Spawn helpers ──────────────────────────────────────────────────────────

  _spawnProjectile(wx, wy, tx, ty, owner) {
    const speed = 480;
    const dx    = tx - wx, dy = ty - wy;
    const len   = Math.hypot(dx, dy) || 1;
    const camX  = this.cameras.main.scrollX;
    const img   = this.add.image(wx - camX, wy, 'baseball_proj').setDepth(wy + 5).setScale(1.3);
    this._projectiles.push({
      x: wx, y: wy, velX: (dx/len)*speed, velY: (dy/len)*speed,
      img, active: true, age: 0,
    });
  }

  _spawnEntryEffect(wx, wz) {
    const camX = this.cameras.main.scrollX;
    const sx = wx - camX;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const gfx = this.add.graphics().setDepth(wz + 10);
      gfx.fillStyle(0xdd2222, 0.8);
      gfx.fillCircle(sx, wz - 40, 5);
      this.tweens.add({
        targets: gfx,
        x: Math.cos(angle) * 40,
        y: Math.sin(angle) * 30,
        alpha: 0,
        duration: 400,
        onComplete: () => gfx.destroy()
      });
    }
  }

  _spawnHitEffect(wx, sy, isBig) {
    const camX = this.cameras.main.scrollX;
    const sx   = wx - camX;
    const spark = this.add.image(sx, sy, 'hit_spark')
      .setDepth(300)
      .setScale(isBig ? 2 : 1)
      .setTint(isBig ? 0xffd700 : 0xffffff);
    this.tweens.add({
      targets: spark,
      scaleX: isBig ? 3 : 2,
      scaleY: isBig ? 3 : 2,
      alpha: 0,
      duration: 250,
      onComplete: () => spark.destroy()
    });

    // Hit text
    const texts = ['CRACK!', 'POW!', 'BAM!', 'WHACK!', 'SMASH!'];
    const txt = this.add.text(sx, sy - 20, isBig ? 'GRAND HIT!' : texts[Math.floor(Math.random()*texts.length)], {
      fontFamily: 'monospace',
      fontSize: isBig ? '22px' : '16px',
      fontStyle: 'bold',
      color: isBig ? '#ffd700' : '#ffffff',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(301);
    this.tweens.add({
      targets: txt, y: sy - 55, alpha: 0, duration: 700, ease: 'Cubic.Out',
      onComplete: () => txt.destroy()
    });
  }

  _spawnCoins(wx, wy, count) {
    const camX = this.cameras.main.scrollX;
    for (let i = 0; i < count; i++) {
      const sx = wx - camX + Phaser.Math.Between(-30, 30);
      const sy = wy - 20;
      const coin = this.add.image(sx, sy, 'coin').setDepth(wy + 20).setScale(1);
      const targetY = wy - Phaser.Math.Between(40, 90);
      this.tweens.add({
        targets: coin, y: targetY, duration: 200, ease: 'Quad.Out',
        onComplete: () => {
          this.tweens.add({
            targets: coin, y: wy + 10, alpha: 0, duration: 600, ease: 'Quad.In',
            onComplete: () => {
              this._score += COIN_SCORE;
              this.events.emit('scoreChanged', this._score);
              coin.destroy();
            }
          });
        }
      });
    }
  }

  _spawnPickupText(wx, wz, text, color) {
    const camX = this.cameras.main.scrollX;
    const t = this.add.text(wx - camX, wz - 30, text, {
      fontFamily: 'monospace', fontSize: '18px', fontStyle: 'bold',
      color, stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(300);
    this.tweens.add({
      targets: t, y: wz - 80, alpha: 0, duration: 900, ease: 'Cubic.Out',
      onComplete: () => t.destroy()
    });
  }

  // ── Effects / mechanics ────────────────────────────────────────────────────

  _triggerHitPause(ms) {
    this._hitPauseTimer = Math.max(this._hitPauseTimer, ms);
  }

  // A quick crescent "swoosh" sweeping in front of the player on every swing
  _spawnSwingArc(kind = 'light') {
    const p = this._player;
    const dir = p.facingRight ? 1 : -1;
    const camX = this.cameras.main.scrollX;
    const sc = depthScale(p.groundY);
    const heavy = kind === 'heavy';
    const cx = p.x - camX + dir * 34 * sc;
    const cy = p.groundY - p.jumpHeight - 78 * sc;
    const radius = (heavy ? 96 : 72) * sc;
    const color = heavy ? 0xffd24a : 0xffffff;
    const dur = heavy ? 190 : 130;

    const g = this.add.graphics().setDepth(p.groundY + 220);
    g.setPosition(cx, cy);
    g.scaleX = dir;                       // mirror for facing

    const span = 1.3;                     // arc length (radians)
    const from = -1.5, to = 0.9;          // sweeps top-front → bottom-front
    this.tweens.addCounter({
      from, to, duration: dur, ease: 'Quad.Out',
      onUpdate: tw => {
        const a = tw.getValue();
        const prog = (a - from) / (to - from);
        g.clear();
        g.lineStyle((heavy ? 9 : 6) * sc, color, 1 - prog * 0.9);
        g.beginPath();
        g.arc(0, 0, radius, a, a + span, false);
        g.strokePath();
      },
      onComplete: () => g.destroy(),
    });
  }

  // Pulsing red edges that signal "clear the room to proceed" during a wave lock
  _showArenaBarriers() {
    this._hideArenaBarriers();
    const mk = x => this.add.rectangle(x, GAME_H / 2, 6, GAME_H, 0xe83232, 0.5)
      .setScrollFactor(0).setDepth(96).setOrigin(0.5);
    this._barrierL = mk(4);
    this._barrierR = mk(GAME_W - 4);
    this.tweens.add({
      targets: [this._barrierL, this._barrierR],
      alpha: 0.12, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
    });
  }

  _hideArenaBarriers() {
    this.tweens.killTweensOf([this._barrierL, this._barrierR].filter(Boolean));
    this._barrierL?.destroy();
    this._barrierR?.destroy();
    this._barrierL = this._barrierR = null;
  }

  // Bring the player back at the last checkpoint, clearing the failed wave
  _respawnPlayer() {
    // Clear the current encounter
    for (const e of this._enemies) e.destroy();
    this._enemies = [];
    for (const p of this._projectiles) p.img?.destroy();
    this._projectiles = [];

    // Roll back the failed wave + release the arena
    this._waveManager.resetActiveWave();
    this._arenaLock = null;
    this._hideArenaBarriers();
    this.events.emit('bossDismiss');    // dismiss any boss HUD bar (no victory fanfare)

    // Revive and snap the camera to the checkpoint
    this._player.revive(this._checkpointX, FLOOR_MID);
    const maxScroll = STAGE_WIDTH - GAME_W;
    this._camScrollX = Phaser.Math.Clamp(this._checkpointX - GAME_W / 2, 0, maxScroll);
    this.cameras.main.scrollX = this._camScrollX;

    this._respawning = false;
  }

  _doGrandSlam() {
    // Hit all enemies with massive damage + knockback
    for (const e of this._enemies) {
      if (!e.alive) continue;
      e.takeDamage(999, this._player.x, 'heavy');
    }
    // Camera shake + screen flash handled by HUD
    this.cameras.main.shake(600, 0.025);
    this.cameras.main.flash(200, 220, 170, 20);
  }
}

import Phaser from 'phaser';
import {
  FLOOR_TOP, FLOOR_BOTTOM, KNOCKBACK_H,
  LIGHT_HITSTUN, HEAVY_HITSTUN, HURT_FLASH_MS,
  ENEMY_HP, Z_HIT_RANGE, depthScale
} from '../config.js';

const STATE = {
  IDLE: 'idle', PATROL: 'patrol', CHASE: 'chase',
  WINDUP: 'windup', ATTACK: 'attack', BLOCK: 'block',
  HURT: 'hurt', DEAD: 'dead',
};

const TYPE_SPEED   = { pitcher: 80, batter: 140, catcher: 105, boss: 95  };
const TYPE_REACH_Z = { pitcher: 60, batter: 55,  catcher: 65,  boss: 64  };
const TYPE_ATTACK_RANGE = { pitcher: 400, batter: 115, catcher: 140, boss: 155 };

export default class Enemy {
  constructor(scene, x, groundY, type) {
    this.scene    = scene;
    this.type     = type;  // 'pitcher' | 'batter' | 'catcher' | 'boss'
    this.state    = STATE.IDLE;

    // Iron Mike (boss) reuses the batter sheet, scaled up + tinted, with its own AI
    this.isBoss   = type === 'boss';
    this._ak      = this.isBoss ? 'batter' : type;   // animation/texture key prefix
    this._scaleMul= this.isBoss ? 1.7 : 1;
    this._chargeCd   = this.isBoss ? 3200 : 0;        // ms until first charge
    this._charging   = false;
    this._chargePhase= null;

    this.x        = x;
    this.groundY  = groundY;
    this.jumpHeight = 0;
    this.velX     = 0;
    this.velZ     = 0;
    this._knockX  = 0;
    this._knockZ  = 0;

    this.facingRight = false;

    this.hp       = ENEMY_HP[type] ?? 40;
    this.maxHp    = this.hp;
    this.alive    = true;

    this._stateTimer   = 0;
    this._attackTimer  = 0;
    this._hurtTimer    = 0;
    this._flashTimer   = 0;
    this._attackPhase  = 0;
    this._windupDone   = false;

    // Pitcher-specific: cooldown between throws
    this._throwCooldown = 0;
    this._projectiles   = [];   // managed by WaveManager / GameScene

    this._buildSprite();
    this._buildHpBar();
    this._buildShadow();
  }

  _buildSprite() {
    const s = this.scene.add.sprite(0, 0, this._ak);
    s.setOrigin(0.5, 1.0);
    s.setDepth(10);
    if (this.isBoss) s.setTint(0x8a93a8);   // metallic Enforcer grey
    this.sprite = s;
    s.play(`${this._ak}_idle`);
    if (this.isBoss) {
      this.scene.events.emit('bossSpawned', { name: 'IRON MIKE — THE ENFORCER', maxHp: this.maxHp });
    }
  }

  _buildHpBar() {
    // Thin red HP bar above enemy — bosses use the big HUD bar instead
    this._hpBarBg   = this.scene.add.rectangle(0, 0, 48, 5, 0x330000).setDepth(50).setVisible(!this.isBoss);
    this._hpBarFill = this.scene.add.rectangle(0, 0, 48, 5, 0xdd2222).setDepth(51).setOrigin(0, 0.5).setVisible(!this.isBoss);
  }

  _buildShadow() {
    this.shadow = this.scene.add.image(0, 0, 'shadow').setDepth(5).setAlpha(0.4).setScale(0.8);
  }

  update(dt, players) {
    if (this.state === STATE.DEAD) return;

    this._updateTimers(dt);

    // Target = nearest alive player
    const target = this._nearestPlayer(players);

    switch (this.type) {
      case 'pitcher': this._aiPitcher(dt, target); break;
      case 'batter':  this._aiBatter(dt, target);  break;
      case 'catcher': this._aiCatcher(dt, target); break;
      case 'boss':    this._aiBoss(dt, target);    break;
    }

    this._applyPhysics(dt);
    this._updateVisuals();
    this._syncSprite();
  }

  _updateTimers(dt) {
    const ms = dt * 1000;
    if (this._hurtTimer   > 0) this._hurtTimer   = Math.max(0, this._hurtTimer   - ms);
    if (this._attackTimer > 0) this._attackTimer = Math.max(0, this._attackTimer - ms);
    if (this._stateTimer  > 0) this._stateTimer  = Math.max(0, this._stateTimer  - ms);
    if (this._throwCooldown>0) this._throwCooldown= Math.max(0, this._throwCooldown- ms);
    if (this._chargeCd     >0) this._chargeCd     = Math.max(0, this._chargeCd     - ms);
    if (this._flashTimer  > 0) {
      this._flashTimer -= ms;
      const vis = Math.floor(this._flashTimer / HURT_FLASH_MS) % 2 === 0;
      this.sprite.setAlpha(vis ? 1 : 0.3);
    } else {
      this.sprite.setAlpha(1);
    }
    if (this._hurtTimer   === 0 && this.state === STATE.HURT)   this.state = STATE.IDLE;
    if (this._attackTimer === 0 && this.state === STATE.ATTACK)  this.state = STATE.IDLE;
    if (this._attackTimer === 0 && this.state === STATE.WINDUP) {
      this._windupDone = true;
      this.state = STATE.ATTACK;
    }
  }

  _nearestPlayer(players) {
    let best = null, bestDist = Infinity;
    for (const p of players) {
      if (p.state === 'dead') continue;
      const d = Math.hypot(p.x - this.x, p.groundY - this.groundY);
      if (d < bestDist) { bestDist = d; best = p; }
    }
    return best;
  }

  // ── Pitcher AI: keep distance, throw when cooldown ready ─────────────────
  _aiPitcher(dt, target) {
    if (!target || this.state === STATE.HURT || this.state === STATE.ATTACK || this.state === STATE.WINDUP) {
      this.velX = 0; this.velZ = 0; return;
    }

    const dx = target.x - this.x;
    const dz = target.groundY - this.groundY;
    const dist = Math.abs(dx);

    this.facingRight = dx > 0;

    // Try to stay at ideal throw distance
    const ideal = TYPE_ATTACK_RANGE.pitcher;
    if (dist < ideal - 60) {
      this.velX = dx > 0 ? -TYPE_SPEED.pitcher : TYPE_SPEED.pitcher;
    } else if (dist > ideal + 80) {
      this.velX = dx > 0 ? TYPE_SPEED.pitcher * 0.5 : -TYPE_SPEED.pitcher * 0.5;
    } else {
      this.velX = 0;
    }

    // Align Z
    if (Math.abs(dz) > 20) this.velZ = dz > 0 ? TYPE_SPEED.pitcher * 0.6 : -TYPE_SPEED.pitcher * 0.6;
    else this.velZ = 0;

    // Throw attack
    if (dist < ideal + 60 && Math.abs(dz) < TYPE_REACH_Z.pitcher && this._throwCooldown === 0) {
      this.velX = 0; this.velZ = 0;
      this.state  = STATE.WINDUP;
      this._attackTimer = 600;
      this._windupDone  = false;
      this.sprite.play('pitcher_windup', true);
      this.sprite.once('animationcomplete', () => {
        if (this.state === STATE.WINDUP || this._windupDone) {
          this._doThrow(target);
        }
      });
    }

    // No dedicated pitcher walk frames authored yet — idle covers move + stand.
    this.sprite.play('pitcher_idle', false);
  }

  _doThrow(target) {
    this.state = STATE.ATTACK;
    this._attackTimer  = 500;
    this._throwCooldown= 2500;
    this.sprite.play('pitcher_throw', true);
    // Emit projectile event to game scene
    this.scene.events.emit('enemyThrow', {
      x: this.x, y: this.groundY,
      tx: target.x, ty: target.groundY,
      owner: this,
    });
  }

  // ── Batter AI: close in and swing ────────────────────────────────────────
  _aiBatter(dt, target) {
    if (!target || this.state === STATE.HURT || this.state === STATE.ATTACK) {
      this.velX = 0; this.velZ = 0; return;
    }

    const dx = target.x - this.x;
    const dz = target.groundY - this.groundY;
    const dist = Math.abs(dx);

    this.facingRight = dx > 0;

    if (dist > TYPE_ATTACK_RANGE.batter || Math.abs(dz) > TYPE_REACH_Z.batter) {
      // Chase — no dead-zone buffer so batter drives all the way to attack range
      const spd = TYPE_SPEED.batter;
      this.velX = dx > 0 ? spd : -spd;
      this.velZ = Math.abs(dz) > 20 ? (dz > 0 ? spd * 0.55 : -spd * 0.55) : 0;
      this.sprite.play('batter_walk', false);
    } else if (dist <= TYPE_ATTACK_RANGE.batter && Math.abs(dz) <= TYPE_REACH_Z.batter && this._stateTimer === 0) {
      // Swing!
      this.velX = 0; this.velZ = 0;
      this.state = STATE.ATTACK;
      this._attackTimer = 700;
      this._stateTimer  = 1200; // swing cooldown
      this.sprite.play('batter_swing', true);
      // Fire the hit on the contact frame, not frame 0 — gives the swing a real telegraph
      this.scene.time.delayedCall(220, () => {
        if (!this.alive || this.state !== STATE.ATTACK) return;
        this.scene.events.emit('enemyMeleeAttack', {
          x: this.x, y: this.groundY,
          dir: this.facingRight ? 1 : -1,
          w: 130, h: 100, damage: 12, hitstun: HEAVY_HITSTUN, owner: this,
        });
      });
    } else {
      this.velX = 0; this.velZ = 0;
      this.sprite.play('batter_idle', false);
    }
  }

  // ── Catcher AI: advance on player, block and swing ───────────────────────
  _aiCatcher(dt, target) {
    if (!target || this.state === STATE.HURT || this.state === STATE.ATTACK) {
      this.velX = 0; this.velZ = 0; return;
    }

    const dx = target.x - this.x;
    const dz = target.groundY - this.groundY;
    const dist = Math.abs(dx);

    this.facingRight = dx > 0;

    // Block when player is attacking in our direction
    const playerAttacking = (target.state === 'attack_l' || target.state === 'attack_h');
    const playerFacingUs  = (dx > 0) === target.facingRight;
    if (playerAttacking && playerFacingUs && dist < 200 && this._stateTimer === 0) {
      this.state = STATE.BLOCK;
      this._stateTimer = 600;
      this.sprite.play('catcher_block', false);
      this.velX = 0; this.velZ = 0;
      return;
    }

    if (dist > TYPE_ATTACK_RANGE.catcher || Math.abs(dz) > TYPE_REACH_Z.catcher + 10) {
      const spd = TYPE_SPEED.catcher;
      this.velX = dx > 0 ? spd : -spd;
      this.velZ = Math.abs(dz) > 20 ? (dz > 0 ? spd * 0.5 : -spd * 0.5) : 0;
      this.sprite.play('catcher_advance', false);
    } else if (this._stateTimer === 0) {
      this.velX = 0; this.velZ = 0;
      this.state = STATE.ATTACK;
      this._attackTimer = 600;
      this._stateTimer  = 1400;
      this.sprite.play('catcher_advance', true);
      // Fire the hit on the contact frame, not frame 0 — gives the swing a real telegraph
      this.scene.time.delayedCall(200, () => {
        if (!this.alive || this.state !== STATE.ATTACK) return;
        this.scene.events.emit('enemyMeleeAttack', {
          x: this.x, y: this.groundY,
          dir: this.facingRight ? 1 : -1,
          w: 100, h: 110, damage: 10, hitstun: LIGHT_HITSTUN, owner: this,
        });
      });
    } else {
      this.velX = 0; this.velZ = 0;
      this.sprite.play('catcher_idle', false);
    }
  }

  // ── Iron Mike (boss) AI: chase + heavy swing, periodic telegraphed charge ────
  _aiBoss(dt, target) {
    if (this._charging) { this._updateCharge(dt, target); return; }
    if (!target || this.state === STATE.HURT || this.state === STATE.ATTACK) {
      this.velX = 0; this.velZ = 0; return;
    }

    const dx = target.x - this.x;
    const dz = target.groundY - this.groundY;
    const dist = Math.abs(dx);
    this.facingRight = dx > 0;

    // Periodic charge when at mid range
    if (this._chargeCd === 0 && dist > 160 && dist < 900 && this._stateTimer === 0) {
      this._startCharge(target);
      return;
    }

    if (dist > TYPE_ATTACK_RANGE.boss || Math.abs(dz) > TYPE_REACH_Z.boss) {
      const spd = TYPE_SPEED.boss;
      this.velX = dx > 0 ? spd : -spd;
      this.velZ = Math.abs(dz) > 20 ? (dz > 0 ? spd * 0.5 : -spd * 0.5) : 0;
      this.sprite.play('batter_walk', false);
    } else if (this._stateTimer === 0) {
      // Heavy swing (hit on the contact frame)
      this.velX = 0; this.velZ = 0;
      this.state = STATE.ATTACK;
      this._attackTimer = 800;
      this._stateTimer  = 1100;
      this.sprite.play('batter_swing', true);
      this.scene.time.delayedCall(240, () => {
        if (!this.alive || this.state !== STATE.ATTACK) return;
        this.scene.events.emit('enemyMeleeAttack', {
          x: this.x, y: this.groundY, dir: this.facingRight ? 1 : -1,
          w: 175, h: 135, damage: 18, hitstun: HEAVY_HITSTUN, owner: this,
        });
      });
    } else {
      this.velX = 0; this.velZ = 0;
      this.sprite.play('batter_idle', false);
    }
  }

  _startCharge(target) {
    this._charging    = true;
    this._chargePhase = 'windup';
    this._chargeDir   = target.x > this.x ? 1 : -1;
    this.facingRight  = this._chargeDir > 0;
    this.velX = 0; this.velZ = 0;
    this._flashTimer  = 600;           // telegraph blink
    this.sprite.play('batter_idle', false);
    this.scene.events.emit('bossTelegraph', this);
    this.scene.time.delayedCall(600, () => {
      if (!this.alive || this._chargePhase !== 'windup') return;
      this._chargePhase = 'dash';
      this._chargeTime  = 700;
      this._chargeHit   = false;
    });
  }

  // Boss keeps hyperarmor through the charge (interrupting it requires spacing/dodging)
  _updateCharge(dt, target) {
    if (this._chargePhase === 'windup') {
      this.velX = 0; this.velZ = 0;
      return;
    }
    // dash phase
    this._chargeTime -= dt * 1000;
    this.velX = this._chargeDir * TYPE_SPEED.boss * 3.2;
    this.velZ = 0;
    this.sprite.play('batter_walk', false);

    if (!this._chargeHit && target &&
        Math.abs(target.x - this.x) < 75 && Math.abs(target.groundY - this.groundY) < 75) {
      this._chargeHit = true;
      this.scene.events.emit('enemyMeleeAttack', {
        x: this.x, y: this.groundY, dir: this._chargeDir,
        w: 95, h: 150, damage: 22, hitstun: HEAVY_HITSTUN, owner: this,
      });
    }

    if (this._chargeTime <= 0) {
      this._charging    = false;
      this._chargePhase = null;
      this._chargeCd    = 4500;
      this._stateTimer  = 600;
      this.state        = STATE.IDLE;
      this.velX = 0;
    }
  }

  _applyPhysics(dt) {
    const decay = 1 - Math.min(1, dt * 10);
    this._knockX *= decay;
    this._knockZ *= decay;

    this.x       += (this.velX + this._knockX) * dt;
    this.groundY += (this.velZ + this._knockZ) * dt;

    this.x       = Phaser.Math.Clamp(this.x, 20, 7660);
    this.groundY = Phaser.Math.Clamp(this.groundY, FLOOR_TOP, FLOOR_BOTTOM);
  }

  _updateVisuals() {
    const sc = depthScale(this.groundY) * this._scaleMul;
    this.sprite.setScale(sc);
    this.sprite.setFlipX(!this.facingRight);

    // HP bar
    const camX = this.scene.cameras.main.scrollX;
    const sx = this.x - camX;
    const sy = this.groundY - 105 * sc;
    this._hpBarBg.setPosition(sx, sy);
    this._hpBarFill.setPosition(sx - 24, sy);
    const pct = this.hp / this.maxHp;
    this._hpBarFill.setSize(48 * pct, 5);
    this._hpBarBg.setDepth(this.groundY + 50);
    this._hpBarFill.setDepth(this.groundY + 51);
  }

  _syncSprite() {
    const camX  = this.scene.cameras.main.scrollX;
    const screenX = this.x - camX;
    const screenY = this.groundY - this.jumpHeight;
    this.sprite.setPosition(screenX, screenY);
    this.sprite.setDepth(this.groundY);
    this.shadow.setPosition(screenX, this.groundY + 2);
    this.shadow.setDepth(this.groundY - 1);
    const sc = depthScale(this.groundY) * this._scaleMul;
    this.shadow.setScale(sc * 0.8, sc * 0.35);
  }

  // Called by CombatSystem when a player hitbox lands on this enemy
  takeDamage(amount, fromX, type = 'light') {
    if (this.state === STATE.DEAD) return;

    // Catcher blocks frontal attacks
    if (this.type === 'catcher' && this.state === STATE.BLOCK) {
      const attackFromRight = fromX > this.x;
      const facingAttacker  = this.facingRight === attackFromRight;
      if (facingAttacker) {
        this._spawnBlockEffect();
        return; // fully blocked
      }
    }

    this.hp = Math.max(0, this.hp - amount);
    if (this.isBoss) this.scene.events.emit('bossDamaged', { hp: this.hp, maxHp: this.maxHp });

    if (this.hp <= 0) {
      this._die();
      return;
    }

    // Boss keeps charging through hits (hyperarmor) and resists knockback
    if (this.isBoss && this._charging) {
      this._flashTimer = HURT_FLASH_MS * 2;
      return;
    }

    const dir = this.x < fromX ? -1 : 1;
    this._knockX    = dir * KNOCKBACK_H * (this.isBoss ? 0.15 : 0.6);
    this._knockZ    = 0;
    this.state      = STATE.HURT;
    this._hurtTimer = type === 'heavy' ? HEAVY_HITSTUN : LIGHT_HITSTUN;
    if (this.isBoss) this._hurtTimer *= 0.4;   // shrugs off hitstun
    this._flashTimer= this._hurtTimer;

    this.sprite.play(`${this._ak}_hurt`, true);
  }

  _die() {
    this.state = STATE.DEAD;
    this.alive = false;
    this._charging = false;
    this._chargePhase = null;
    this.sprite.play(`${this._ak}_death`, true);
    this._hpBarBg.setVisible(false);
    this._hpBarFill.setVisible(false);
    if (this.isBoss) this.scene.events.emit('bossDefeated', this);

    // Coins burst
    this.scene.events.emit('enemyDied', { x: this.x, y: this.groundY, type: this.type });

    this.sprite.once('animationcomplete', () => {
      this.scene.tweens.add({
        targets: this.sprite, alpha: 0, duration: 600,
        onComplete: () => this.destroy()
      });
    });
  }

  _spawnBlockEffect() {
    const camX = this.scene.cameras.main.scrollX;
    const sx   = this.x - camX;
    const sy   = this.groundY - 80;
    const spark = this.scene.add.image(sx, sy, 'hit_spark').setDepth(200);
    this.scene.tweens.add({ targets: spark, scaleX: 2, scaleY: 2, alpha: 0, duration: 300, onComplete: () => spark.destroy() });
  }

  // Returns current hitbox if in attack state
  getHitbox() {
    // Handled via event (enemyMeleeAttack). No direct hitbox polling for enemies.
    return null;
  }

  destroy() {
    this.sprite?.destroy();
    this.shadow?.destroy();
    this._hpBarBg?.destroy();
    this._hpBarFill?.destroy();
    this.alive = false;
  }
}

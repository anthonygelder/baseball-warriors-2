import Phaser from 'phaser';
import {
  GAME_W, GAME_H, FLOOR_TOP, FLOOR_BOTTOM, STAGE_WIDTH,
  WALK_SPEED, Z_SPEED, JUMP_VELOCITY, GRAVITY,
  KNOCKBACK_H, KNOCKBACK_V, HURT_FLASH_MS,
  LIGHT_DAMAGE, HEAVY_DAMAGE, LIGHT_HITSTUN, HEAVY_HITSTUN,
  PLAYER_HP, GS_MAX, GS_PER_HIT, GS_SUPER_COST, depthScale,
  ATTACK_WINDOWS, BLOCK_DAMAGE_MULT, PERFECT_BLOCK_MS
} from '../config.js';

const STATE = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', FALL: 'fall',
  ATTACK_L: 'attack_l', ATTACK_H: 'attack_h', ATTACK_AIR: 'attack_air',
  BLOCK: 'block', HURT: 'hurt', DEAD: 'dead',
};

export default class Player {
  constructor(scene, x, groundY, charKey, playerIndex = 0) {
    this.scene      = scene;
    this.charKey    = charKey;       // 'moose' | 'samurai'
    this.playerIndex= playerIndex;
    this.state      = STATE.IDLE;

    // World position
    this.x        = x;
    this.groundY  = groundY;        // Y on the floor band
    this.jumpHeight = 0;            // pixels above ground (for jumps)
    this.velX     = 0;
    this.velZ     = 0;              // vertical (depth) velocity
    this.velJump  = 0;

    this.facingRight = true;

    // Stats
    this.hp       = PLAYER_HP;
    this.maxHp    = PLAYER_HP;
    // Brief invincibility on spawn so player can orient themselves
    this._invincible = true;
    this._invincTimer= 1500;
    this.gsPoints = 0;              // Grand Slam meter 0-100

    // Combat timers
    this._hurtTimer    = 0;
    this._attackTimer  = 0;
    this._attackPhase  = 0;         // how many attacks in current chain (0-2)
    this._attackChainTimer = 0;
    this._blockActive  = false;
    this._blockHeldMs  = 0;          // time the current guard has been held (perfect-block window)
    this._invincible   = false;
    this._invincTimer  = 0;
    this._hitboxActive = false;
    this._hitboxRect   = null;      // {x,y,w,h} in world coords
    this._hitTargets   = new Set(); // enemies already hit by the current swing
    this._attackTotal  = 0;         // total duration of the active attack (ms)
    this._hbWindow     = { start: 0, end: 0 }; // active-frame window (ms from attack start)

    // Knockback
    this._knockX = 0;
    this._knockZ = 0;

    // Input state (filled by InputSystem)
    this.keys = null;

    // Visual
    this._flashTimer = 0;
    this._comboCount = 0;

    this._buildSprite();
    this._buildShadow();
  }

  _buildSprite() {
    const s = this.scene.add.sprite(0, 0, this.charKey);
    s.setDepth(10);
    s.setOrigin(0.5, 1.0);   // feet at bottom
    this.sprite = s;
    const idle = `${this.charKey}_idle`;
    s.play(idle);
  }

  _buildShadow() {
    this.shadow = this.scene.add.image(0, 0, 'shadow').setDepth(5).setAlpha(0.5);
  }

  setupKeys(cursors, actionKeys) {
    this.cursors    = cursors;
    this.actionKeys = actionKeys;
  }

  update(dt) {
    if (this.state === STATE.DEAD) return;

    this._updateTimers(dt);
    this._handleInput(dt);
    this._applyPhysics(dt);
    this._updateSprite();
    this._updateShadow();
    this._syncSprite();
  }

  _updateTimers(dt) {
    const ms = dt * 1000;

    // Track how long the guard has been held (drives the perfect-block window)
    if (this.state === STATE.BLOCK) this._blockHeldMs += ms;

    if (this._hurtTimer > 0) {
      this._hurtTimer -= ms;
      if (this._hurtTimer <= 0) {
        this._hurtTimer = 0;
        if (this.state === STATE.HURT) this.state = STATE.IDLE;
      }
    }

    if (this._invincTimer > 0) {
      this._invincTimer -= ms;
      if (this._invincTimer <= 0) { this._invincible = false; this._invincTimer = 0; }
    }

    if (this._attackTimer > 0) {
      this._attackTimer -= ms;
      // Hitbox is only live during the active window (startup → active → recovery)
      const elapsed = this._attackTotal - this._attackTimer;
      this._hitboxActive = elapsed >= this._hbWindow.start && elapsed <= this._hbWindow.end;
      if (this._attackTimer <= 0) {
        this._attackTimer = 0;
        this._hitboxActive = false;
        if (this.state === STATE.ATTACK_L || this.state === STATE.ATTACK_H || this.state === STATE.ATTACK_AIR) {
          this.state = STATE.IDLE;
        }
      }
    }

    if (this._attackChainTimer > 0) {
      this._attackChainTimer -= ms;
      if (this._attackChainTimer <= 0) {
        this._attackPhase = 0;
        this._comboCount  = 0;  // no hit landed in time — reset combo
      }
    }

    if (this._flashTimer > 0) {
      this._flashTimer -= ms;
      const vis = Math.floor(this._flashTimer / HURT_FLASH_MS) % 2 === 0;
      this.sprite.setAlpha(vis ? 1 : 0.3);
    } else {
      this.sprite.setAlpha(1);
    }
  }

  _handleInput(dt) {
    if (this.state === STATE.HURT || this.state === STATE.DEAD) return;
    if (!this.cursors) return;

    const cur = this.cursors;
    const act = this.actionKeys;

    const left  = cur.left.isDown;
    const right = cur.right.isDown;
    const up    = cur.up.isDown;
    const down  = cur.down.isDown;

    const lightPressed = act.Z.isDown;
    const heavyPressed = act.X.isDown;
    const jumpPressed  = Phaser.Input.Keyboard.JustDown(act.C);
    const blockHeld    = act.V.isDown;
    const specialPress = Phaser.Input.Keyboard.JustDown(act.S_key);

    // Block
    if (blockHeld && this.jumpHeight === 0 && this.state !== STATE.ATTACK_L && this.state !== STATE.ATTACK_H && this.state !== STATE.ATTACK_AIR) {
      if (this.state !== STATE.BLOCK) this._blockHeldMs = 0;  // just raised the guard → open perfect window
      this.state = STATE.BLOCK;
      this.velX = 0; this.velZ = 0;
      return;
    }

    // Special move (costs meter) — a wide, i-frame-backed reversal swing
    if (specialPress && this.jumpHeight === 0 &&
        this.state !== STATE.ATTACK_L && this.state !== STATE.ATTACK_H && this.state !== STATE.ATTACK_AIR) {
      if (this.doSpecial()) return;
    }

    // Can't move while attacking (unless airborne)
    const attacking = this.state === STATE.ATTACK_L || this.state === STATE.ATTACK_H || this.state === STATE.ATTACK_AIR;

    // Jump
    if (jumpPressed && this.jumpHeight === 0) {
      this.velJump = JUMP_VELOCITY;
      this.state   = STATE.JUMP;
      this._hitboxActive = false;
    }

    // Attack — air attacks while airborne, grounded attacks on the ground
    if (!attacking) {
      if (this.jumpHeight > 0) {
        if (Phaser.Input.Keyboard.JustDown(act.Z)) this._doAirAttack(false);
        else if (Phaser.Input.Keyboard.JustDown(act.X)) this._doAirAttack(true);
      } else {
        if (Phaser.Input.Keyboard.JustDown(act.Z)) this._doLightAttack();
        else if (Phaser.Input.Keyboard.JustDown(act.X)) this._doHeavyAttack();
      }
    }

    // Movement (allowed while in air, blocked during grounded attack)
    if (!attacking || this.jumpHeight > 0) {
      this.velX = 0;
      this.velZ = 0;
      if (left)  { this.velX = -WALK_SPEED; this.facingRight = false; }
      if (right) { this.velX =  WALK_SPEED; this.facingRight = true;  }
      if (up)    this.velZ = -Z_SPEED;
      if (down)  this.velZ =  Z_SPEED;

      if (!attacking) {
        if (this.jumpHeight === 0) {
          this.state = (left || right || up || down) ? STATE.WALK : STATE.IDLE;
        }
      }
    }
  }

  // Set up the active-frame window for an attack and reset the per-swing hit ledger
  _beginAttack(win, lunge = 0) {
    const total = win.startup + win.active + win.recovery;
    this._attackTimer  = total;
    this._attackTotal  = total;
    this._hbWindow     = { start: win.startup, end: win.startup + win.active };
    this._hitboxActive = false;   // becomes live once startup elapses
    this._hitTargets.clear();     // fresh swing — each enemy can be hit once
    // Small forward lunge so the swing carries weight (decays via knockback)
    if (lunge) this._knockX = (this.facingRight ? 1 : -1) * lunge;
  }

  _doLightAttack() {
    this._attackPhase = (this._attackChainTimer > 0) ? (this._attackPhase + 1) % 3 : 0;
    this._attackChainTimer = 500;
    this.state = STATE.ATTACK_L;
    this._beginAttack(ATTACK_WINDOWS[this.charKey].light, 90);

    const reach = this.charKey === 'samurai' ? 140 : 120;
    const dir   = this.facingRight ? 1 : -1;
    this._hitboxRect = {
      x: this.x + dir * 10,
      y: this.groundY - 140,
      w: reach,
      h: 100,
      damage: LIGHT_DAMAGE + this._attackPhase * 4,
      type: 'light',
      hitstun: LIGHT_HITSTUN,
    };

    const animKey = this.charKey === 'samurai' && this._attackPhase === 1
      ? 'samurai_attack2' : `${this.charKey}_attack`;
    this.sprite.play(animKey, true);
    this.scene.events.emit('playerAttack', { kind: 'light' });
  }

  _doHeavyAttack() {
    this.state        = STATE.ATTACK_H;
    this._attackPhase = 0;
    this._attackChainTimer = 0;
    this._beginAttack(ATTACK_WINDOWS[this.charKey].heavy, 150);

    const reach = this.charKey === 'samurai' ? 180 : 220;
    const dir   = this.facingRight ? 1 : -1;
    this._hitboxRect = {
      x: this.x + dir * 10,
      y: this.groundY - 160,
      w: reach,
      h: 130,
      damage: HEAVY_DAMAGE,
      type: 'heavy',
      hitstun: HEAVY_HITSTUN,
    };

    this._comboCount = 0;
    this.sprite.play(`${this.charKey}_attack`, true);
    this.scene.events.emit('playerAttack', { kind: 'heavy' });
  }

  // Air attack: a downward sweep usable only while airborne. On connect the game
  // grants a small bounce (see GameScene) so jump-ins can be chained.
  _doAirAttack(heavy) {
    this.state = STATE.ATTACK_AIR;
    this._attackPhase = 0;
    this._attackChainTimer = 0;
    this._beginAttack(ATTACK_WINDOWS[this.charKey].air);

    const reach = this.charKey === 'samurai' ? 150 : 130;
    const dir   = this.facingRight ? 1 : -1;
    this._hitboxRect = {
      x: this.x + dir * 10,
      y: this.groundY - 150,
      w: reach,
      h: 150,                                    // tall sweep as you fall
      damage: heavy ? HEAVY_DAMAGE : LIGHT_DAMAGE + 4,
      type: heavy ? 'heavy' : 'light',
      hitstun: heavy ? HEAVY_HITSTUN : LIGHT_HITSTUN,
      air: true,
    };

    this.sprite.play(`${this.charKey}_attack`, true);
    this.scene.events.emit('playerAttack', { kind: 'air' });
  }

  // Special move (S): spends GS_SUPER_COST meter for a wide, hard-hitting reversal
  // swing with brief invincibility on startup. Returns false if not enough meter.
  doSpecial() {
    if (this.gsPoints < GS_SUPER_COST) return false;

    this.gsPoints -= GS_SUPER_COST;
    this.scene.events.emit('gsChanged', this);

    this.state = STATE.ATTACK_H;            // reuse heavy state/anim/recovery
    this._attackPhase = 0;
    this._attackChainTimer = 0;
    this._beginAttack(ATTACK_WINDOWS[this.charKey].heavy);
    this._invincible  = true;               // i-frames make it a real reversal
    this._invincTimer = 350;

    const reach = this.charKey === 'samurai' ? 200 : 240;
    const dir   = this.facingRight ? 1 : -1;
    this._hitboxRect = {
      x: this.x + dir * 10,
      y: this.groundY - 160,
      w: reach,
      h: 170,
      damage: Math.floor(HEAVY_DAMAGE * 1.6),
      type: 'heavy',
      hitstun: HEAVY_HITSTUN,
    };
    this._comboCount = 0;

    this.sprite.play(`${this.charKey}_attack`, true);
    this.scene.events.emit('playerAttack', { kind: 'heavy' });
    this.scene.events.emit('playerSpecial', this);
    return true;
  }

  _applyPhysics(dt) {
    // Jump arc
    if (this.velJump !== 0 || this.jumpHeight > 0) {
      this.velJump  -= GRAVITY * dt;
      this.jumpHeight += this.velJump * dt;
      if (this.jumpHeight <= 0) {
        this.jumpHeight = 0;
        this.velJump    = 0;
        if (this.state === STATE.JUMP || this.state === STATE.FALL) this.state = STATE.IDLE;
        this.scene.events.emit('playerLanded', this);
      } else if (this.velJump < 0) {
        this.state = STATE.FALL;
      }
    }

    // Knockback decay
    const decay = 1 - Math.min(1, dt * 8);
    this._knockX *= decay;
    this._knockZ *= decay;

    const totalVX = this.velX + this._knockX;
    const totalVZ = this.velZ + this._knockZ;

    this.x       += totalVX * dt;
    this.groundY += totalVZ * dt;

    // Clamp to stage/floor bounds
    this.x       = Phaser.Math.Clamp(this.x, 20, STAGE_WIDTH - 20);
    this.groundY = Phaser.Math.Clamp(this.groundY, FLOOR_TOP, FLOOR_BOTTOM);
  }

  _updateSprite() {
    const s  = this.sprite;
    const sc = depthScale(this.groundY);
    s.setScale(sc);
    s.setFlipX(!this.facingRight);

    const cur = s.anims.currentAnim?.key;
    const want = (() => {
      switch (this.state) {
        case STATE.WALK:     return `${this.charKey}_walk`;
        case STATE.BLOCK:    return `${this.charKey}_block`;
        case STATE.HURT:     return `${this.charKey}_hurt`;
        case STATE.ATTACK_L:
        case STATE.ATTACK_H:
        case STATE.ATTACK_AIR: return null;  // attack anim started at attack time
        default:             return `${this.charKey}_idle`;
      }
    })();
    if (want && cur !== want) s.play(want, true);
  }

  _updateShadow() {
    const sc = depthScale(this.groundY);
    this.shadow.setScale(sc * 1.2, sc * 0.6);
    this.shadow.setAlpha(0.35 * sc);
  }

  _syncSprite() {
    const camX = this.scene.cameras.main.scrollX;
    const screenX = this.x - camX;
    const screenY = this.groundY - this.jumpHeight;
    this.sprite.setPosition(screenX, screenY);
    this.shadow.setPosition(screenX, this.groundY + 2);
    this.sprite.setDepth(this.groundY + (this.jumpHeight > 0 ? 200 : 0));
    this.shadow.setDepth(this.groundY - 1);
  }

  // Called by CombatSystem when this player's hitbox hits something
  getHitbox() {
    if (!this._hitboxActive || !this._hitboxRect) return null;
    const dir = this.facingRight ? 1 : -1;
    const r   = this._hitboxRect;
    return {
      worldX:  this.x + (dir > 0 ? 0 : -r.w),
      worldY:  this.groundY - 160,
      w:       r.w,
      h:       r.h,
      damage:  r.damage,
      type:    r.type,
      hitstun: r.hitstun,
      air:     r.air === true,
      owner:   this,
    };
  }

  // Called when an enemy attack hits this player
  takeDamage(amount, fromX) {
    if (this._invincible || this.state === STATE.DEAD) return;

    // ── Guard handling ──────────────────────────────────────────────────────
    let chipBlock = false;   // normal block: chip damage but keep guarding
    if (this.state === STATE.BLOCK) {
      const attackerInFront = (fromX > this.x) === this.facingRight;
      if (attackerInFront) {
        if (this._blockHeldMs <= PERFECT_BLOCK_MS) {
          // PERFECT BLOCK — negate all damage, reward meter, stay guarding
          this.addGSPoints(GS_PER_HIT * 2);
          this.scene.events.emit('perfectBlock', this);
          return;
        }
        // Held guard — chip through, no hitstun
        amount = Math.max(1, Math.floor(amount * BLOCK_DAMAGE_MULT));
        chipBlock = true;
        this.scene.events.emit('blocked', this);
      }
      // Hit from behind while blocking → full damage, guard breaks (falls through)
    }

    this.hp = Math.max(0, this.hp - amount);
    this.scene.events.emit('playerDamaged', this);

    if (this.hp <= 0) {
      this.state = STATE.DEAD;
      this.sprite.play(`${this.charKey}_hurt`, true);
      this.scene.events.emit('playerDead', this);
      return;
    }

    const dir = this.x < fromX ? -1 : 1;

    if (chipBlock) {
      // Stay in BLOCK: small shove + brief i-frames, no hurt animation
      this._knockX = dir * KNOCKBACK_H * 0.2;
      this._invincible  = true;
      this._invincTimer = 300;
      return;
    }

    this._knockX = dir * KNOCKBACK_H;
    this._knockZ = 0;

    this.state       = STATE.HURT;
    this._hurtTimer  = LIGHT_HITSTUN;
    this._invincible = true;
    this._invincTimer= 1200;
    this._flashTimer = 1200;

    this.sprite.play(`${this.charKey}_hurt`, true);
    this._hitboxActive = false;
    this._comboCount   = 0;
  }

  // Bring the player back at a checkpoint after losing a life (no scene restart)
  revive(x, z) {
    this.hp = this.maxHp;
    this.state = STATE.IDLE;
    this.x = x; this.groundY = z; this.jumpHeight = 0;
    this.velX = this.velZ = this.velJump = 0;
    this._knockX = this._knockZ = 0;
    this._hurtTimer = this._attackTimer = this._attackChainTimer = 0;
    this._hitboxActive = false;
    this._attackPhase = 0;
    this._comboCount = 0;
    this._blockHeldMs = 0;
    this._invincible = true; this._invincTimer = 2000;  // respawn safety
    this._flashTimer = 2000;
    this.sprite.setAlpha(1);
    this.sprite.play(`${this.charKey}_idle`, true);
    this.scene.events.emit('playerDamaged', this);      // refresh HP bar to full
  }

  addGSPoints(pts) {
    this.gsPoints = Math.min(GS_MAX, this.gsPoints + pts);
    this.scene.events.emit('gsChanged', this);
  }

  // Called when this player triggers GRAND SLAM super
  grandSlam() {
    if (this.gsPoints < GS_MAX) return false;
    this.gsPoints = 0;
    this.scene.events.emit('gsChanged', this);
    this.scene.events.emit('grandSlam', this);
    return true;
  }

  destroy() {
    this.sprite.destroy();
    this.shadow.destroy();
  }
}

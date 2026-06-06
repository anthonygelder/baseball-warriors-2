import Phaser from 'phaser';
import { GAME_W, GAME_H, PLAYER_HP, GS_MAX, START_LIVES } from '../config.js';

export default class HUDScene extends Phaser.Scene {
  constructor() { super({ key: 'HUDScene', active: false }); }

  init(data) {
    this.charKey = data.character || 'moose';
  }

  create() {
    // This scene runs on top of GameScene
    this._buildPlayerHUD();
    this._buildGSMeter();
    this._buildScore();
    this._buildWaveLabel();
    this._buildComboDisplay();
    this._buildStageTitle();
    this._buildBossBar();

    // Listen to game events
    const game = this.scene.get('GameScene');
    game.events.on('playerDamaged', p => this._updateHPBar(p));
    game.events.on('playerHealed',  p => this._updateHPBar(p, true));
    game.events.on('gsChanged',     p => this._updateGS(p));
    game.events.on('playerCombo',   n => this._showCombo(n));
    game.events.on('waveLocked',    d => this._showWaveLabel(d.label));
    game.events.on('waveCleared',   () => this._hideWaveLabel());
    game.events.on('grandSlam',     () => this._flashGrandSlam());
    game.events.on('scoreChanged',  s => this._updateScore(s));
    game.events.on('stageComplete', () => this._showStageClear());
    game.events.on('playerGameOver',() => this._showGameOver());
    game.events.on('livesChanged',  n => this._updateLives(n));
    game.events.on('bossSpawned',   d => this._showBossBar(d));
    game.events.on('bossDamaged',   d => this._updateBossBar(d));
    game.events.on('bossDismiss',   () => this._hideBossBar());

    this._score    = 0;
    this._hp       = PLAYER_HP;
    this._gs       = 0;
    this._comboTimer = null;
  }

  _buildPlayerHUD() {
    const pad = 12;

    // Panel background
    this.add.rectangle(pad, pad, 260, 78, 0x0a0612, 210).setOrigin(0,0).setStrokeStyle(2, 0xb41414);

    // Portrait
    const portrait = this.charKey === 'moose' ? 'moose_portrait' : 'samurai_portrait';
    this.add.image(pad + 46, pad + 38, portrait)
      .setDisplaySize(80, 70).setOrigin(0.5);

    // Character name
    this.add.text(pad + 100, pad + 8, this.charKey.toUpperCase(), {
      fontFamily: 'monospace', fontSize: '14px', fontStyle: 'bold', color: '#dcb428'
    });

    // HP label
    this.add.text(pad + 100, pad + 28, 'HP', {
      fontFamily: 'monospace', fontSize: '11px', color: '#888888'
    });

    // HP bar background
    this._hpBarBg = this.add.rectangle(pad + 122, pad + 28, 120, 12, 0x330000).setOrigin(0, 0).setStrokeStyle(1, 0x660000);

    // HP bar fill (green)
    this._hpBarFill = this.add.rectangle(pad + 123, pad + 29, 118, 10, 0x22cc44).setOrigin(0, 0);

    // HP number
    this._hpText = this.add.text(pad + 246, pad + 26, `${PLAYER_HP}`, {
      fontFamily: 'monospace', fontSize: '11px', color: '#ffffff'
    }).setOrigin(1, 0);

    // SP label
    this.add.text(pad + 100, pad + 46, 'SP', {
      fontFamily: 'monospace', fontSize: '11px', color: '#888888'
    });
    this._spBarBg   = this.add.rectangle(pad + 122, pad + 46, 120, 8,  0x001133).setOrigin(0,0).setStrokeStyle(1, 0x003366);
    this._spBarFill = this.add.rectangle(pad + 123, pad + 47, 0,   6,  0x2266ff).setOrigin(0,0);

    // Lives
    this._livesText = this.add.text(pad + 100, pad + 60, this._livesStr(START_LIVES), {
      fontFamily: 'monospace', fontSize: '12px', fontStyle: 'bold', color: '#e83232'
    });
  }

  _livesStr(n) {
    return 'LIVES ' + (n > 0 ? '♥ '.repeat(n).trim() : '—');
  }

  _buildGSMeter() {
    const y = GAME_H - 30;
    this.add.text(GAME_W/2, y - 22, 'GRAND  SLAM', {
      fontFamily: 'monospace', fontSize: '11px', color: '#888888'
    }).setOrigin(0.5);

    this._gsSegments = [];
    const segW = 46, gap = 4, total = 4;
    const startX = GAME_W/2 - (total * (segW + gap)) / 2;
    for (let i = 0; i < total; i++) {
      const bg   = this.add.image(startX + i * (segW+gap), y, 'gs_empty').setOrigin(0, 0.5);
      const fill = this.add.image(startX + i * (segW+gap), y, 'gs_full').setOrigin(0, 0.5).setAlpha(0);
      this._gsSegments.push({ bg, fill, lit: false });
    }
  }

  _buildScore() {
    this._scoreText = this.add.text(GAME_W - 12, 12, 'SCORE  000000', {
      fontFamily: 'monospace', fontSize: '14px', color: '#dcb428',
      stroke: '#000000', strokeThickness: 3,
    }).setOrigin(1, 0);
  }

  _buildWaveLabel() {
    this._waveLabelBg = this.add.rectangle(GAME_W/2, 60, 320, 36, 0x0a0612, 0)
      .setStrokeStyle(2, 0xb41414).setVisible(false);
    this._waveLabel = this.add.text(GAME_W/2, 60, '', {
      fontFamily: 'monospace', fontSize: '18px', fontStyle:'bold',
      color: '#e83232', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setVisible(false);
  }

  _buildComboDisplay() {
    this._comboText = this.add.text(GAME_W - 12, GAME_H - 60, '', {
      fontFamily: 'monospace', fontSize: '28px', fontStyle:'bold',
      color: '#ffffff', stroke: '#000000', strokeThickness: 5,
    }).setOrigin(1, 1).setAlpha(0);
  }

  _buildStageTitle() {
    this._stageTitleText = this.add.text(GAME_W/2, GAME_H/2 - 40, '', {
      fontFamily: 'monospace', fontSize: '28px', fontStyle:'bold',
      color: '#dcb428', stroke: '#000000', strokeThickness: 6,
    }).setOrigin(0.5).setAlpha(0);
    this._stageSubText = this.add.text(GAME_W/2, GAME_H/2, '', {
      fontFamily: 'monospace', fontSize: '16px',
      color: '#ffffff', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setAlpha(0);

    // Intro title
    this.time.delayedCall(300, () => {
      this._stageTitleText.setText('ACT 1 – STAGE 1').setAlpha(1);
      this._stageSubText.setText('RIVERSIDE LOADING DOCKS').setAlpha(1);
      this.tweens.add({
        targets: [this._stageTitleText, this._stageSubText],
        alpha: 0, duration: 800, delay: 2000,
      });
    });
  }

  _buildBossBar() {
    const cx = GAME_W / 2, y = 92, w = 460;
    this._bossName = this.add.text(cx, y - 16, '', {
      fontFamily: 'monospace', fontSize: '14px', fontStyle: 'bold',
      color: '#e8c832', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(400).setVisible(false);
    this._bossBarBg = this.add.rectangle(cx, y, w, 14, 0x220000)
      .setStrokeStyle(2, 0x882222).setDepth(400).setVisible(false);
    this._bossBarFill = this.add.rectangle(cx - w / 2 + 2, y, w - 4, 10, 0xd01e1e)
      .setOrigin(0, 0.5).setDepth(401).setVisible(false);
    this._bossBarW = w - 4;
  }

  // ── Event handlers ─────────────────────────────────────────────────────────

  _updateLives(n) {
    this._livesText.setText(this._livesStr(n));
    this.tweens.add({ targets: this._livesText, scaleX: 1.3, scaleY: 1.3, duration: 90, yoyo: true });
    this.cameras.main.flash(160, 120, 0, 0, false);
  }

  _showBossBar({ name, maxHp }) {
    this._bossMaxHp = maxHp;
    this._bossName.setText(name).setVisible(true);
    this._bossBarBg.setVisible(true);
    this._bossBarFill.setSize(this._bossBarW, 10).setVisible(true);
  }

  _updateBossBar({ hp, maxHp }) {
    const pct = Math.max(0, hp / (maxHp || this._bossMaxHp || 1));
    this._bossBarFill.setSize(Math.round(this._bossBarW * pct), 10);
  }

  _hideBossBar() {
    this._bossName.setVisible(false);
    this._bossBarBg.setVisible(false);
    this._bossBarFill.setVisible(false);
  }

  _updateHPBar(player, healed = false) {
    const pct = Math.max(0, player.hp / player.maxHp);
    this._hpBarFill.setSize(Math.round(118 * pct), 10);

    // Colour shift
    let col;
    if (pct > 0.5)      col = 0x22cc44;
    else if (pct > 0.25) col = 0xddcc22;
    else                 col = 0xdd2222;
    this._hpBarFill.setFillStyle(col);

    this._hpText.setText(`${Math.ceil(player.hp)}`);

    // Flash red on hit, green on heal
    if (healed) this.cameras.main.flash(120, 0, 160, 40, false);
    else        this.cameras.main.flash(120, 180, 0, 0, false);
  }

  _updateGS(player) {
    const pct  = player.gsPoints / GS_MAX;
    const segs = 4;
    for (let i = 0; i < segs; i++) {
      const segFill = (i + 1) / segs;
      const lit  = pct >= segFill;
      const prev = this._gsSegments[i].lit;
      this._gsSegments[i].fill.setAlpha(lit ? 1 : 0);
      this._gsSegments[i].lit = lit;
      if (lit && !prev) {
        // Pulse when segment fills
        this.tweens.add({
          targets: this._gsSegments[i].fill,
          scaleX: 1.15, scaleY: 1.3, duration: 80, yoyo: true,
        });
      }
    }

    // SP bar (special meter reuse)
    this._spBarFill.setSize(Math.round(118 * pct), 6);
  }

  _showCombo(count) {
    if (count < 2) { this._comboText.setAlpha(0); return; }
    const labels = ['', '', 'DOUBLE!', 'TRIPLE!', 'QUAD!', 'PENTA!',
                    'AMAZING!', 'INCREDIBLE!', 'UNSTOPPABLE!!', 'LEGENDARY!!!'];
    const label = count < labels.length ? labels[count] : `${count} HIT COMBO!`;
    this._comboText.setText(`${count}x  ${label}`).setAlpha(1).setScale(1);
    this.tweens.killTweensOf(this._comboText);
    this.tweens.add({ targets: this._comboText, scaleX: 1.1, scaleY: 1.1, duration: 60, yoyo: true });
    if (this._comboTimer) this._comboTimer.remove();
    this._comboTimer = this.time.delayedCall(1200, () => {
      this.tweens.add({ targets: this._comboText, alpha: 0, duration: 400 });
    });
  }

  _showWaveLabel(customLabel) {
    const txt = customLabel || 'INCOMING!!';
    this._waveLabel.setText(txt).setVisible(true).setScale(2).setAlpha(1);
    this._waveLabelBg.setVisible(true);
    this.tweens.add({ targets: this._waveLabel, scale: 1, duration: 300, ease: 'Back.Out' });
    this.cameras.main.shake(180, 0.006);
  }

  _hideWaveLabel() {
    this.tweens.add({
      targets: [this._waveLabel, this._waveLabelBg],
      alpha: 0, duration: 500,
      onComplete: () => {
        this._waveLabel.setVisible(false);
        this._waveLabelBg.setVisible(false).setAlpha(1);
      }
    });
    // Show "CLEARED!" briefly
    const c = this.add.text(GAME_W/2, 60, 'CLEARED!', {
      fontFamily:'monospace', fontSize:'22px', fontStyle:'bold',
      color:'#22cc44', stroke:'#000000', strokeThickness:5,
    }).setOrigin(0.5);
    this.tweens.add({ targets: c, alpha: 0, y: 40, duration: 1000, delay: 500, onComplete: () => c.destroy() });
  }

  _flashGrandSlam() {
    const flash = this.add.rectangle(GAME_W/2, GAME_H/2, GAME_W, GAME_H, 0xffd700, 0.7).setDepth(1000);
    const txt   = this.add.text(GAME_W/2, GAME_H/2, 'GRAND  SLAM!!', {
      fontFamily:'monospace', fontSize:'56px', fontStyle:'bold',
      color:'#0a0408', stroke:'#ffffff', strokeThickness:6,
    }).setOrigin(0.5).setDepth(1001).setScale(0.1);
    this.tweens.add({ targets: txt, scale: 1, duration: 250, ease: 'Back.Out' });
    this.tweens.add({
      targets: [flash, txt], alpha: 0, duration: 800, delay: 600,
      onComplete: () => { flash.destroy(); txt.destroy(); }
    });
    this.cameras.main.shake(500, 0.02);
    for (const seg of this._gsSegments) seg.fill.setAlpha(0);
  }

  _updateScore(score) {
    this._scoreText.setText(`SCORE  ${String(score).padStart(6,'0')}`);
  }

  _showStageClear() {
    this.time.delayedCall(600, () => {
      this.add.rectangle(GAME_W/2, GAME_H/2, GAME_W, GAME_H, 0x000000, 0.7).setDepth(500);
      this.add.text(GAME_W/2, GAME_H/2 - 50, 'STAGE  CLEAR!', {
        fontFamily:'monospace', fontSize:'48px', fontStyle:'bold',
        color:'#dcb428', stroke:'#000000', strokeThickness:8,
      }).setOrigin(0.5).setDepth(501);
      this.add.text(GAME_W/2, GAME_H/2 + 20, `SCORE  ${String(this._score).padStart(6,'0')}`, {
        fontFamily:'monospace', fontSize:'24px', color:'#ffffff',
      }).setOrigin(0.5).setDepth(501);
      this.add.text(GAME_W/2, GAME_H/2 + 70, 'PRESS ENTER TO CONTINUE', {
        fontFamily:'monospace', fontSize:'16px', color:'#888888',
      }).setOrigin(0.5).setDepth(501);
      this.input.keyboard.once('keydown-ENTER', () => {
        this.scene.stop('GameScene');
        this.scene.stop('HUDScene');
        this.scene.start('MainMenuScene');
      });
    });
  }

  _showGameOver() {
    this.time.delayedCall(800, () => {
      this.add.rectangle(GAME_W/2, GAME_H/2, GAME_W, GAME_H, 0x000000, 0.8).setDepth(500);
      this.add.text(GAME_W/2, GAME_H/2 - 40, 'TAGGED  OUT', {
        fontFamily:'monospace', fontSize:'52px', fontStyle:'bold',
        color:'#e83232', stroke:'#000000', strokeThickness:8,
      }).setOrigin(0.5).setDepth(501);
      this.add.text(GAME_W/2, GAME_H/2 + 30, 'PRESS ENTER TO RETRY', {
        fontFamily:'monospace', fontSize:'18px', color:'#888888',
      }).setOrigin(0.5).setDepth(501);
      this.input.keyboard.once('keydown-ENTER', () => {
        this.scene.stop('GameScene');
        this.scene.stop('HUDScene');
        this.scene.start('MainMenuScene');
      });
    });
  }
}

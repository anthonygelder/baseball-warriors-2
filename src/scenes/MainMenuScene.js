import Phaser from 'phaser';
import { GAME_W, GAME_H } from '../config.js';

export default class MainMenuScene extends Phaser.Scene {
  constructor() { super('MainMenuScene'); }

  create() {
    const W = GAME_W, H = GAME_H;

    // ── Background ─────────────────────────────────────────────────────────
    this.add.image(W/2, H/2, 'bg_sky').setDisplaySize(W, H);
    this.add.image(W/2, H/2 + 80, 'bg_buildings').setDisplaySize(W, H * 0.7).setAlpha(0.9);

    // Dark overlay
    this.add.rectangle(W/2, H/2, W, H, 0x000000, 0.45);

    // ── Title ──────────────────────────────────────────────────────────────
    const title = this.add.text(W/2, 110, 'BASEBALL', {
      fontFamily: '"Courier New", monospace',
      fontSize: '72px',
      fontStyle: 'bold',
      color: '#dcb428',
      stroke: '#0a0408',
      strokeThickness: 8,
    }).setOrigin(0.5);

    this.add.text(W/2, 185, 'WARRIORS', {
      fontFamily: '"Courier New", monospace',
      fontSize: '72px',
      fontStyle: 'bold',
      color: '#e83232',
      stroke: '#0a0408',
      strokeThickness: 8,
    }).setOrigin(0.5);

    this.add.text(W/2, 245, '— ACT 1: THE WAREHOUSE DISTRICT —', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#888888',
    }).setOrigin(0.5);

    // ── Character select ───────────────────────────────────────────────────
    this.add.text(W/2, 295, 'SELECT CHARACTER', {
      fontFamily: 'monospace', fontSize: '20px', color: '#aaaaaa'
    }).setOrigin(0.5);

    this._selected = 'moose';

    // Moose option
    this._mooseBtn = this._makeCharBtn(W/2 - 140, 360, 'THE MOOSE', 'All-Round / Beginner', 'moose');
    this._samuraiBtn = this._makeCharBtn(W/2 + 140, 360, 'THE SAMURAI', 'Speed / Combo', 'samurai');

    this._updateSelection();

    // ── Controls hint ──────────────────────────────────────────────────────
    this.add.text(W/2, 450, 'MOVE: ARROW KEYS   ATTACK: Z   HEAVY: X   JUMP: C   BLOCK: V', {
      fontFamily: 'monospace', fontSize: '11px', color: '#666666'
    }).setOrigin(0.5);

    this.add.text(W/2, 468, 'SPECIAL: S   GRAND SLAM: G   RESTART: R   MUTE: M', {
      fontFamily: 'monospace', fontSize: '11px', color: '#666666'
    }).setOrigin(0.5);

    this.add.text(W/2, 484, 'TIP: ATTACK WHILE JUMPING FOR A DIVE — HITS BOUNCE YOU BACK UP', {
      fontFamily: 'monospace', fontSize: '10px', color: '#555555'
    }).setOrigin(0.5);

    // ── Press Start ────────────────────────────────────────────────────────
    const startText = this.add.text(W/2, 505, '[ PRESS  ENTER  TO  START ]', {
      fontFamily: 'monospace', fontSize: '20px', color: '#dcb428',
      stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5);

    this.tweens.add({
      targets: startText, alpha: 0.1, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
    });

    // Pulse title
    this.tweens.add({
      targets: title, scaleX: 1.02, scaleY: 1.02,
      duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
    });

    // ── Input ──────────────────────────────────────────────────────────────
    this.input.keyboard.on('keydown-LEFT',  () => this._pickChar('moose'));
    this.input.keyboard.on('keydown-RIGHT', () => this._pickChar('samurai'));
    this.input.keyboard.on('keydown-A',     () => this._pickChar('moose'));
    this.input.keyboard.on('keydown-D',     () => this._pickChar('samurai'));
    this.input.keyboard.on('keydown-ENTER', () => this._startGame());
    this.input.keyboard.on('keydown-SPACE', () => this._startGame());
  }

  _makeCharBtn(x, y, name, subtitle, key) {
    const container = this.add.container(x, y);
    const bg  = this.add.rectangle(0, 0, 200, 110, 0x0a0410, 0.85).setStrokeStyle(2, 0x441111);
    const nm  = this.add.text(0, -30, name,     { fontFamily:'monospace', fontSize:'16px', color:'#ffffff', fontStyle:'bold' }).setOrigin(0.5);
    const sub = this.add.text(0, -10, subtitle, { fontFamily:'monospace', fontSize:'11px', color:'#888888' }).setOrigin(0.5);
    const hint= this.add.text(0,  28, key === 'moose' ? '← SELECT' : 'SELECT →', { fontFamily:'monospace', fontSize:'10px', color:'#555555' }).setOrigin(0.5);
    container.add([bg, nm, sub, hint]);
    container.setInteractive(new Phaser.Geom.Rectangle(-100,-55,200,110), Phaser.Geom.Rectangle.Contains);
    container.on('pointerdown', () => { this._pickChar(key); this._startGame(); });
    container.on('pointerover', () => this._pickChar(key));
    container._bg   = bg;
    container._name = nm;
    container._key  = key;
    return container;
  }

  _pickChar(key) {
    this._selected = key;
    this._updateSelection();
  }

  _updateSelection() {
    const sel = this._selected;
    const activeStroke  = 0xdcb428;
    const inactiveStroke= 0x441111;
    this._mooseBtn._bg.setStrokeStyle(2,   sel === 'moose'   ? activeStroke : inactiveStroke);
    this._samuraiBtn._bg.setStrokeStyle(2, sel === 'samurai' ? activeStroke : inactiveStroke);
    this._mooseBtn._name.setColor(sel === 'moose'   ? '#dcb428' : '#aaaaaa');
    this._samuraiBtn._name.setColor(sel === 'samurai' ? '#dcb428' : '#aaaaaa');
  }

  _startGame() {
    this.cameras.main.fade(400, 0, 0, 0);
    this.time.delayedCall(400, () => {
      this.scene.start('GameScene', { character: this._selected });
      this.scene.start('HUDScene',  { character: this._selected });
      this.scene.bringToTop('HUDScene');
    });
  }
}

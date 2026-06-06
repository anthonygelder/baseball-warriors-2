import Phaser from 'phaser';

export default class PreloadScene extends Phaser.Scene {
  constructor() { super('PreloadScene'); }

  preload() {
    const W = this.scale.width, H = this.scale.height;

    // ── Loading bar ────────────────────────────────────────────────────────
    const barBg = this.add.rectangle(W/2, H/2, 400, 24, 0x1a0a1a).setStrokeStyle(2, 0xb41e1e);
    const bar   = this.add.rectangle(W/2 - 198, H/2, 4, 18, 0xdcb428).setOrigin(0, 0.5);
    this.add.text(W/2, H/2 - 30, 'LOADING…', {
      fontFamily: 'monospace', fontSize: '20px', color: '#dcb428'
    }).setOrigin(0.5);

    this.load.on('progress', v => { bar.width = 4 + v * 392; });

    // ── Backgrounds ────────────────────────────────────────────────────────
    this.load.image('bg_sky',       'assets/backgrounds/stage1_sky.png');
    this.load.image('bg_buildings', 'assets/backgrounds/stage1_buildings.png');
    this.load.image('bg_docks',     'assets/backgrounds/stage1_docks.png');
    this.load.image('bg_floor',     'assets/backgrounds/stage1_floor.png');

    // ── Player spritesheets ────────────────────────────────────────────────
    this.load.spritesheet('moose', 'assets/spritesheets/moose_sheet.png',
      { frameWidth: 136, frameHeight: 180 });
    this.load.spritesheet('samurai', 'assets/spritesheets/samurai_sheet.png',
      { frameWidth: 140, frameHeight: 140 });

    // ── Enemy spritesheets ─────────────────────────────────────────────────
    this.load.spritesheet('pitcher', 'assets/sprites_enemies/pitcher_sheet.png',
      { frameWidth: 64, frameHeight: 96 });
    this.load.spritesheet('batter', 'assets/sprites_enemies/batter_sheet.png',
      { frameWidth: 64, frameHeight: 96 });
    this.load.spritesheet('catcher', 'assets/sprites_enemies/catcher_sheet.png',
      { frameWidth: 64, frameHeight: 96 });

    // ── UI ─────────────────────────────────────────────────────────────────
    this.load.image('coin',          'assets/ui/coin.png');
    this.load.image('health_food',   'assets/ui/health_food.png');
    this.load.image('hit_spark',     'assets/ui/hit_spark.png');
    this.load.image('gs_empty',      'assets/ui/gs_segment_empty.png');
    this.load.image('gs_full',       'assets/ui/gs_segment_full.png');
    this.load.image('hud_frame',     'assets/ui/hud_frame.png');
    this.load.image('baseball_proj', 'assets/ui/baseball_projectile.png');
    this.load.image('shadow',        'assets/ui/shadow.png');
    this.load.image('hp_bar_bg',     'assets/ui/hp_bar_bg.png');
    this.load.image('hp_bar_fill',   'assets/ui/hp_bar_fill.png');
    this.load.image('title_logo',    'assets/ui/title_logo.png');
    this.load.image('stage_banner',  'assets/ui/stage_banner.png');

    // ── Moose HUD assets ───────────────────────────────────────────────────
    this.load.image('moose_portrait', 'assets/sprites_moose/hud_portrait.png');
    this.load.image('moose_face',     'assets/sprites_moose/hud_face_icon.png');
    this.load.image('samurai_portrait','assets/sprites_samurai/combat_a_pose1.png');
  }

  create() {
    // Register animations (done once here, available globally)
    this._createPlayerAnims();
    this._createEnemyAnims();
    this.scene.start('MainMenuScene');
  }

  _createPlayerAnims() {
    // Moose
    this.anims.create({ key:'moose_idle',   frames: this.anims.generateFrameNumbers('moose',{start:0, end:3}),   frameRate:6,  repeat:-1 });
    this.anims.create({ key:'moose_walk',   frames: this.anims.generateFrameNumbers('moose',{start:4, end:11}),  frameRate:12, repeat:-1 });
    this.anims.create({ key:'moose_attack', frames: this.anims.generateFrameNumbers('moose',{start:12,end:15}),  frameRate:14, repeat:0  });
    this.anims.create({ key:'moose_block',  frames: this.anims.generateFrameNumbers('moose',{start:16,end:19}),  frameRate:8,  repeat:-1 });
    this.anims.create({ key:'moose_hurt',   frames: this.anims.generateFrameNumbers('moose',{start:16,end:17}),  frameRate:10, repeat:0  });

    // Samurai
    this.anims.create({ key:'samurai_idle',    frames: this.anims.generateFrameNumbers('samurai',{start:0, end:3}),  frameRate:6,  repeat:-1 });
    this.anims.create({ key:'samurai_walk',    frames: this.anims.generateFrameNumbers('samurai',{start:0, end:7}),  frameRate:12, repeat:-1 });
    this.anims.create({ key:'samurai_attack',  frames: this.anims.generateFrameNumbers('samurai',{start:8, end:15}), frameRate:18, repeat:0  });
    this.anims.create({ key:'samurai_attack2', frames: this.anims.generateFrameNumbers('samurai',{start:16,end:23}), frameRate:18, repeat:0  });
    this.anims.create({ key:'samurai_block',   frames: this.anims.generateFrameNumbers('samurai',{start:24,end:27}), frameRate:8,  repeat:-1 });
    this.anims.create({ key:'samurai_hurt',    frames: this.anims.generateFrameNumbers('samurai',{start:24,end:25}), frameRate:10, repeat:0  });
  }

  _createEnemyAnims() {
    // Pitcher
    this.anims.create({ key:'pitcher_idle',   frames: this.anims.generateFrameNumbers('pitcher',{start:0, end:3}),  frameRate:6,  repeat:-1 });
    this.anims.create({ key:'pitcher_windup', frames: this.anims.generateFrameNumbers('pitcher',{start:4, end:7}),  frameRate:10, repeat:0  });
    this.anims.create({ key:'pitcher_throw',  frames: this.anims.generateFrameNumbers('pitcher',{start:8, end:11}), frameRate:14, repeat:0  });
    this.anims.create({ key:'pitcher_hurt',   frames: this.anims.generateFrameNumbers('pitcher',{start:12,end:13}), frameRate:10, repeat:0  });
    this.anims.create({ key:'pitcher_death',  frames: this.anims.generateFrameNumbers('pitcher',{start:14,end:15}), frameRate:6,  repeat:0  });

    // Batter
    this.anims.create({ key:'batter_idle',  frames: this.anims.generateFrameNumbers('batter',{start:0, end:3}),  frameRate:6,  repeat:-1 });
    this.anims.create({ key:'batter_walk',  frames: this.anims.generateFrameNumbers('batter',{start:4, end:7}),  frameRate:10, repeat:-1 });
    this.anims.create({ key:'batter_swing', frames: this.anims.generateFrameNumbers('batter',{start:8, end:12}), frameRate:14, repeat:0  });
    this.anims.create({ key:'batter_hurt',  frames: this.anims.generateFrameNumbers('batter',{start:13,end:14}), frameRate:10, repeat:0  });
    this.anims.create({ key:'batter_death', frames: this.anims.generateFrameNumbers('batter',{start:15,end:15}), frameRate:6,  repeat:0  });

    // Catcher
    this.anims.create({ key:'catcher_idle',    frames: this.anims.generateFrameNumbers('catcher',{start:0, end:3}),  frameRate:6,  repeat:-1 });
    this.anims.create({ key:'catcher_advance', frames: this.anims.generateFrameNumbers('catcher',{start:4, end:7}),  frameRate:10, repeat:-1 });
    this.anims.create({ key:'catcher_block',   frames: this.anims.generateFrameNumbers('catcher',{start:8, end:9}),  frameRate:8,  repeat:-1 });
    this.anims.create({ key:'catcher_hurt',    frames: this.anims.generateFrameNumbers('catcher',{start:10,end:11}), frameRate:10, repeat:0  });
    this.anims.create({ key:'catcher_death',   frames: this.anims.generateFrameNumbers('catcher',{start:12,end:12}), frameRate:6,  repeat:0  });
  }
}

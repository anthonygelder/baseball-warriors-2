import Phaser from 'phaser';
import PreloadScene  from './scenes/PreloadScene.js';
import MainMenuScene from './scenes/MainMenuScene.js';
import GameScene     from './scenes/GameScene.js';
import HUDScene      from './ui/HUD.js';
import { GAME_W, GAME_H } from './config.js';

const config = {
  type: Phaser.AUTO,
  width:  GAME_W,
  height: GAME_H,
  backgroundColor: '#0a0610',
  pixelArt: true,
  antialias: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
  scene: [PreloadScene, MainMenuScene, GameScene, HUDScene],
};

const phaserGame = new Phaser.Game(config);
// Debug handle — lets preview_eval inspect live state
window.__bwGame = phaserGame;

// Kingdom Clash — Shared Premium Sprite Asset Manifest & Preloader
import Phaser from 'phaser';
import { HD_BUILDING_SPRITE_KEYS, HD_PROP_SPRITE_KEYS } from '../config.js';

export const BUILDING_SPRITE_KEYS = HD_BUILDING_SPRITE_KEYS;
export const PROP_SPRITE_KEYS = HD_PROP_SPRITE_KEYS;

export function queueAllSprites(scene) {
  for (const key of BUILDING_SPRITE_KEYS) {
    const texKey = `hd_bldg_${key}`;
    if (!scene.textures.exists(texKey)) {
      scene.load.image(texKey, `/assets/buildings/${key}.png`);
    }
  }
  for (const key of PROP_SPRITE_KEYS) {
    const texKey = `prop_${key}`;
    if (!scene.textures.exists(texKey)) {
      scene.load.image(texKey, `/assets/props/${key}.png`);
    }
  }
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    const w = this.scale.width || window.innerWidth;
    const h = this.scale.height || window.innerHeight;
    const cx = w / 2;
    const cy = h / 2;

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x284d20, 0x284d20, 0x162b12, 0x162b12, 1);
    bg.fillRect(0, 0, w, h);

    const title = this.add.text(cx, cy - 36, 'KINGDOM CLASH', {
      fontFamily: 'Fredoka, Nunito, sans-serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#ffe066',
      stroke: '#3b2416',
      strokeThickness: 7,
    }).setOrigin(0.5);

    const subtitle = this.add.text(cx, cy + 4, 'Polishing your kingdom...', {
      fontFamily: 'Nunito, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#e6d4b3',
    }).setOrigin(0.5);

    const barW = Math.min(280, w - 60);
    const barBg = this.add.rectangle(cx, cy + 36, barW, 14, 0x1a1008, 0.9).setStrokeStyle(2.5, 0xe0a93f);
    const barFill = this.add.rectangle(cx - barW / 2 + 3, cy + 36, 0, 8, 0xffcf33, 1).setOrigin(0, 0.5);

    this.load.on('progress', (val) => {
      barFill.width = Math.max(8, (barW - 6) * val);
    });

    this.load.on('complete', () => {
      title.destroy();
      subtitle.destroy();
      barBg.destroy();
      barFill.destroy();
    });

    queueAllSprites(this);
  }

  create() {
    const bridge = this.game.registry.get('bridge');
    this.scene.start('VillageScene', { bridge });
  }
}

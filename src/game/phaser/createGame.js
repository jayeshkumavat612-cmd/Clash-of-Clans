import Phaser from 'phaser';
import { BootScene } from './assetLoader.js';
import { VillageScene } from './VillageScene.js';
import { BattleScene } from './BattleScene.js';

export function createKingdomGame(container, bridge) {
  if (container) {
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
  }

  const width = Math.max(320, container?.clientWidth || window.innerWidth);
  const height = Math.max(240, container?.clientHeight || window.innerHeight);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: container,
    backgroundColor: '#24471b',
    width,
    height,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width,
      height,
    },
    input: {
      activePointers: 3,
      touch: { capture: true },
    },
    scene: [BootScene, VillageScene, BattleScene],
    render: {
      antialias: true,
      pixelArt: false,
      roundPixels: false,
      powerPreference: 'high-performance',
    },
    callbacks: {
      preBoot: (g) => {
        g.registry.set('bridge', bridge);
      },
    },
  });

  game.registry.set('bridge', bridge);
  return game;
}

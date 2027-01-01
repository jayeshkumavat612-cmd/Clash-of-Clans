// Kingdom Clash — Premium Interactive Village Scene (Phaser 3)
// Renders studio-quality 3D-cartoon building sprites, auto-tiling stone walls,
// organic painted terrain, soft shadows, campfire/magic/smoke VFX, and smooth camera.
import Phaser from 'phaser';
import {
  GRID_COLS,
  GRID_ROWS,
  TILE_SIZE,
  MAP_PAD_LEFT,
  MAP_PAD_TOP,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  BUILDING_DEFS,
} from '../config.js';
import { isPlacementValid } from '../gameState.js';
import {
  ensurePhaserBuildingTexture,
  ensurePhaserTroopTexture,
  computeWallMask,
  hasHdBuildingSprite,
} from '../textures.js';
import { createEnvironmentLayer, gridToWorld, worldToGrid } from './mapRenderer.js';
import { soundEngine } from '../audio.js';

function getBuildingDisplayScale(type, size, texKey, texManager) {
  if (type === 'wall') {
    const tex = texManager.get(texKey);
    const frame = tex?.getSourceImage();
    const w = frame?.width || 68;
    return (TILE_SIZE * 1.03) / w;
  }
  const tex = texManager.get(texKey);
  const frame = tex?.getSourceImage();
  const w = frame?.width || size * TILE_SIZE;
  const h = frame?.height || size * TILE_SIZE;
  // Scale HD sprites generously to sit naturally on their tile footprint with 3D height
  const targetSpan = {
    town_hall: size * TILE_SIZE * 1.24,
    army_camp: size * TILE_SIZE * 1.08,
    archer_tower: size * TILE_SIZE * 1.48,
    laboratory: size * TILE_SIZE * 1.32,
    gold_mine: size * TILE_SIZE * 1.22,
    gold_storage: size * TILE_SIZE * 1.16,
    elixir_collector: size * TILE_SIZE * 1.24,
    elixir_storage: size * TILE_SIZE * 1.16,
    barracks: size * TILE_SIZE * 1.18,
    cannon: size * TILE_SIZE * 1.12,
    mortar: size * TILE_SIZE * 1.14,
    wizard_tower: size * TILE_SIZE * 1.34,
    air_defence: size * TILE_SIZE * 1.22,
    spell_factory: size * TILE_SIZE * 1.18,
    deco_fountain: size * TILE_SIZE * 1.08,
    deco_tree: TILE_SIZE * 1.48,
    deco_statue: TILE_SIZE * 1.34,
  }[type] || size * TILE_SIZE * 1.16;

  return targetSpan / Math.max(w, h);
}

export class VillageScene extends Phaser.Scene {
  constructor() {
    super('VillageScene');
    this.buildingViews = new Map();
    this.ambientTroops = [];
    this.selectedId = null;
    this.placementMode = null;
    this.ghostObj = null;
    this.selectionGfx = null;
    this.gridGfx = null;
    this.isDragging = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0 };
    this.camStart = { x: 0, y: 0 };
    this.pinchDist = 0;
    this.latestState = null;
    this.bridge = null;
    this.draggingGhost = false;
    this.isSceneReady = false;
    this.targetZoom = 0.86;
    this.fxTimer = 0;
  }

  init(data) {
    this.bridge = data?.bridge || this.game.registry.get('bridge');
  }

  create() {
    this.buildingViews = new Map();
    this.ambientTroops = [];
    this.selectedId = null;
    this.placementMode = null;
    this.ghostObj = null;
    this.isDragging = false;
    this.draggingGhost = false;
    this.dragMoved = false;
    this.isSceneReady = true;

    this.events.once('shutdown', () => {
      this.isSceneReady = false;
      this.buildingViews.clear();
      this.ambientTroops = [];
      this.ghostObj = null;
    });
    this.events.once('destroy', () => {
      this.isSceneReady = false;
      this.buildingViews.clear();
      this.ambientTroops = [];
      this.ghostObj = null;
    });

    this.bridge = this.bridge || this.game.registry.get('bridge');
    const state = this.bridge?.getState?.();
    this.latestState = state;
    createEnvironmentLayer(this, { graphicsQuality: state?.settings?.graphicsQuality || 'high' });

    // Subtle placement grid (hidden during normal view!)
    this.gridGfx = this.add.graphics();
    this.gridGfx.setDepth(5);
    this.gridGfx.setVisible(false);

    // Selection ring graphics
    this.selectionGfx = this.add.graphics();
    this.selectionGfx.setDepth(6);

    // Configure camera centered on the walled starter village compound
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    const computeFit = () => {
      const vw = Math.max(320, this.scale.width || window.innerWidth);
      const vh = Math.max(240, this.scale.height || window.innerHeight);
      return Phaser.Math.Clamp(Math.min(vw / (14.2 * TILE_SIZE), vh / (14.8 * TILE_SIZE)), 0.56, 1.04);
    };
    const center = gridToWorld(9.5, 9.6, 1);
    cam.centerOn(center.x, center.y);
    this.targetZoom = computeFit();
    cam.setZoom(this.targetZoom);
    const onResize = () => {
      this.targetZoom = Phaser.Math.Clamp(this.targetZoom, 0.48, 1.85);
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));

    // Soft drifting sunlight clouds
    this.spawnAmbientClouds();

    // Pointer / Touch controls
    this.input.addPointer(2);
    this.setupInput();

    // Initial render unconditionally during create()
    if (state) this.syncState(state);

    this.bridge?.onSceneReady?.(this);
  }

  spawnAmbientClouds() {
    const quality = this.latestState?.settings?.graphicsQuality || 'high';
    if (quality === 'low') return;
    for (let i = 0; i < 4; i++) {
      const cloud = this.add.ellipse(
        Math.random() * WORLD_WIDTH,
        110 + Math.random() * (WORLD_HEIGHT - 220),
        220 + Math.random() * 140,
        66 + Math.random() * 32,
        0xffffff,
        0.11
      );
      cloud.setDepth(999);
      this.tweens.add({
        targets: cloud,
        x: WORLD_WIDTH + 260,
        duration: 46000 + Math.random() * 24000,
        repeat: -1,
        onRepeat: () => {
          cloud.x = -260;
          cloud.y = 110 + Math.random() * (WORLD_HEIGHT - 220);
        },
      });
    }
  }

  setupInput() {
    this.input.on('pointerdown', (pointer) => {
      soundEngine.unlock();
      if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
        this.pinchDist = Phaser.Math.Distance.Between(
          this.input.pointer1.x, this.input.pointer1.y,
          this.input.pointer2.x, this.input.pointer2.y
        );
        return;
      }

      const wp = pointer.positionToCamera(this.cameras.main);
      if (this.placementMode) {
        const g = worldToGrid(wp.x, wp.y);
        const def = BUILDING_DEFS[this.placementMode.type];
        const half = Math.floor(def.size / 2);
        const inFootprint =
          g.gx >= this.placementMode.gx && g.gx < this.placementMode.gx + def.size &&
          g.gy >= this.placementMode.gy && g.gy < this.placementMode.gy + def.size;
        if (inFootprint) {
          this.draggingGhost = true;
          this.dragMoved = false;
          this.dragStart = { x: pointer.x, y: pointer.y };
          return;
        }
        this.isDragging = true;
        this.dragMoved = false;
        this.dragStart = { x: pointer.x, y: pointer.y };
        this.camStart = { x: this.cameras.main.scrollX, y: this.cameras.main.scrollY };
        this._pendingGhostTap = { gx: g.gx - half, gy: g.gy - half };
        return;
      }

      this.isDragging = true;
      this.dragMoved = false;
      this.dragStart = { x: pointer.x, y: pointer.y };
      this.camStart = { x: this.cameras.main.scrollX, y: this.cameras.main.scrollY };
    });

    this.input.on('pointermove', (pointer) => {
      if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
        const dist = Phaser.Math.Distance.Between(
          this.input.pointer1.x, this.input.pointer1.y,
          this.input.pointer2.x, this.input.pointer2.y
        );
        if (this.pinchDist > 0) {
          const delta = (dist - this.pinchDist) * 0.004;
          this.targetZoom = Phaser.Math.Clamp(this.targetZoom + delta, 0.45, 1.85);
        }
        this.pinchDist = dist;
        return;
      }

      if (this.draggingGhost && this.placementMode) {
        const wp = pointer.positionToCamera(this.cameras.main);
        const def = BUILDING_DEFS[this.placementMode.type];
        const g = worldToGrid(wp.x, wp.y);
        const nx = Phaser.Math.Clamp(g.gx - Math.floor(def.size / 2), 0, GRID_COLS - def.size);
        const ny = Phaser.Math.Clamp(g.gy - Math.floor(def.size / 2), 0, GRID_ROWS - def.size);
        if (nx !== this.placementMode.gx || ny !== this.placementMode.gy) {
          this.placementMode.gx = nx;
          this.placementMode.gy = ny;
          this.placementMode.valid = isPlacementValid(
            this.latestState.buildings,
            this.placementMode.type,
            nx,
            ny,
            this.placementMode.buildingId || null
          );
          this.updateGhostVisual();
          this.bridge?.onPlacementUpdate?.({ ...this.placementMode });
        }
        return;
      }

      if (!this.isDragging) return;
      const dx = pointer.x - this.dragStart.x;
      const dy = pointer.y - this.dragStart.y;
      if (Math.hypot(dx, dy) > 8) this.dragMoved = true;
      if (this.dragMoved) {
        const cam = this.cameras.main;
        cam.scrollX = this.camStart.x - dx / cam.zoom;
        cam.scrollY = this.camStart.y - dy / cam.zoom;
      }
    });

    this.input.on('pointerup', (pointer) => {
      if (this.draggingGhost) {
        this.draggingGhost = false;
        return;
      }
      const wasMoved = this.dragMoved;
      this.isDragging = false;
      this.dragMoved = false;
      this.pinchDist = 0;

      if (!wasMoved) {
        const wp = pointer.positionToCamera(this.cameras.main);
        if (this.placementMode && this._pendingGhostTap) {
          const def = BUILDING_DEFS[this.placementMode.type];
          const nx = Phaser.Math.Clamp(this._pendingGhostTap.gx, 0, GRID_COLS - def.size);
          const ny = Phaser.Math.Clamp(this._pendingGhostTap.gy, 0, GRID_ROWS - def.size);
          this.placementMode.gx = nx;
          this.placementMode.gy = ny;
          this.placementMode.valid = isPlacementValid(
            this.latestState.buildings,
            this.placementMode.type,
            nx,
            ny,
            this.placementMode.buildingId || null
          );
          this.updateGhostVisual();
          this.bridge?.onPlacementUpdate?.({ ...this.placementMode });
          this._pendingGhostTap = null;
          return;
        }
        this.handleWorldTap(wp.x, wp.y);
      }
      this._pendingGhostTap = null;
    });

    this.input.on('wheel', (_pointer, _objs, _dx, dy) => {
      this.targetZoom = Phaser.Math.Clamp(this.targetZoom - dy * 0.0011, 0.45, 1.85);
    });
  }

  zoomBy(delta) {
    this.targetZoom = Phaser.Math.Clamp(this.targetZoom + delta, 0.45, 1.85);
  }

  handleWorldTap(wx, wy) {
    if (!this.latestState) return;
    for (const [id, view] of this.buildingViews.entries()) {
      if (view.bubble && view.bubble.visible) {
        const bx = view.container.x;
        const by = view.container.y - view.bubbleOffsetY;
        if (Phaser.Math.Distance.Between(wx, wy, bx, by) < 32) {
          this.bridge?.onCollectResource?.(id);
          return;
        }
      }
    }

    const g = worldToGrid(wx, wy);
    const hit = this.latestState.buildings.find((b) => {
      const def = BUILDING_DEFS[b.type];
      if (!def) return false;
      return g.gx >= b.gx && g.gx < b.gx + def.size && g.gy >= b.gy && g.gy < b.gy + def.size;
    });

    if (hit) {
      if ((hit.type === 'gold_mine' || hit.type === 'elixir_collector') && Math.floor(hit.stored || 0) >= 15 && this.selectedId === hit.id) {
        this.bridge?.onCollectResource?.(hit.id);
        return;
      }
      this.selectBuilding(hit.id);
      const view = this.buildingViews.get(hit.id);
      if (view) {
        this.tweens.killTweensOf(view.sprite);
        this.tweens.add({
          targets: view.sprite,
          scaleX: view.baseScaleX * 1.07,
          scaleY: view.baseScaleY * 0.93,
          duration: 95,
          yoyo: true,
          ease: 'Quad.easeOut',
          onComplete: () => view.sprite.setScale(view.baseScaleX, view.baseScaleY),
        });
      }
    } else {
      this.selectBuilding(null);
    }
  }

  selectBuilding(id) {
    this.selectedId = id;
    if (id && !this.placementMode) {
      this.drawGridOverlay(0.11);
    } else if (!this.placementMode) {
      this.gridGfx.setVisible(false);
    }
    this.drawSelectionRing();
    this.bridge?.onSelectBuilding?.(id);
  }

  startPlacement(modeObj) {
    if (!this.latestState) return;
    const def = BUILDING_DEFS[modeObj.type];
    if (!def) return;
    this.selectBuilding(null);
    this.placementMode = {
      ...modeObj,
      valid: isPlacementValid(this.latestState.buildings, modeObj.type, modeObj.gx, modeObj.gy, modeObj.buildingId || null),
    };
    this.drawGridOverlay(0.28);
    this.createGhostVisual();
    this.updateGhostVisual();
    const pos = gridToWorld(modeObj.gx, modeObj.gy, def.size);
    this.cameras.main.pan(pos.x, pos.y, 260, 'Quad.easeOut');
    this.bridge?.onPlacementUpdate?.({ ...this.placementMode });
  }

  cancelPlacement() {
    this.placementMode = null;
    this.draggingGhost = false;
    this.gridGfx.setVisible(false);
    if (this.ghostObj) {
      this.ghostObj.container.destroy();
      this.ghostObj = null;
    }
    this.bridge?.onPlacementUpdate?.(null);
  }

  drawGridOverlay(alpha = 0.25) {
    this.gridGfx.clear();
    this.gridGfx.setVisible(true);
    const x0 = MAP_PAD_LEFT * TILE_SIZE;
    const y0 = MAP_PAD_TOP * TILE_SIZE;
    this.gridGfx.lineStyle(1, 0xffffff, alpha);
    for (let c = 0; c <= GRID_COLS; c++) {
      this.gridGfx.moveTo(x0 + c * TILE_SIZE, y0);
      this.gridGfx.lineTo(x0 + c * TILE_SIZE, y0 + GRID_ROWS * TILE_SIZE);
    }
    for (let r = 0; r <= GRID_ROWS; r++) {
      this.gridGfx.moveTo(x0, y0 + r * TILE_SIZE);
      this.gridGfx.lineTo(x0 + GRID_COLS * TILE_SIZE, y0 + r * TILE_SIZE);
    }
    this.gridGfx.strokePath();
  }

  createGhostVisual() {
    if (this.ghostObj) this.ghostObj.container.destroy();
    const pm = this.placementMode;
    const def = BUILDING_DEFS[pm.type];
    const container = this.add.container(0, 0);
    container.setDepth(500);
    const pad = this.add.graphics();
    const texKey = ensurePhaserBuildingTexture(this, pm.type, 1, TILE_SIZE, 0);
    const sprite = this.add.image(0, def.size === 1 ? -4 : -14, texKey);
    const sc = getBuildingDisplayScale(pm.type, def.size, texKey, this.textures);
    sprite.setScale(sc);
    sprite.setAlpha(0.86);
    container.add([pad, sprite]);
    this.ghostObj = { container, pad, sprite, size: def.size };
  }

  updateGhostVisual() {
    if (!this.ghostObj || !this.placementMode) return;
    const { gx, gy, valid, type } = this.placementMode;
    const def = BUILDING_DEFS[type];
    const pos = gridToWorld(gx, gy, def.size);
    this.ghostObj.container.setPosition(pos.x, pos.y);
    const w = def.size * TILE_SIZE;
    this.ghostObj.pad.clear();
    this.ghostObj.pad.fillStyle(valid ? 0x2ecc71 : 0xe74c3c, 0.42);
    this.ghostObj.pad.lineStyle(3, valid ? 0x69f0ae : 0xff6b6b, 0.95);
    this.ghostObj.pad.fillRoundedRect(-w / 2 + 2, -w / 2 + 2, w - 4, w - 4, 10);
    this.ghostObj.pad.strokeRoundedRect(-w / 2 + 2, -w / 2 + 2, w - 4, w - 4, 10);
    this.ghostObj.sprite.setTint(valid ? 0xffffff : 0xff9e9e);
  }

  drawSelectionRing() {
    this.selectionGfx.clear();
    if (!this.selectedId || !this.latestState) return;
    const b = this.latestState.buildings.find((x) => x.id === this.selectedId);
    if (!b) return;
    const def = BUILDING_DEFS[b.type];
    if (!def) return;
    const pos = gridToWorld(b.gx, b.gy, def.size);
    const w = def.size * TILE_SIZE;

    if (def.defense?.range) {
      const rPx = def.defense.range * TILE_SIZE;
      this.selectionGfx.fillStyle(0x4fc3f7, 0.12);
      this.selectionGfx.lineStyle(2.5, 0xb3e5fc, 0.78);
      this.selectionGfx.fillCircle(pos.x, pos.y, rPx);
      this.selectionGfx.strokeCircle(pos.x, pos.y, rPx);
    }

    this.selectionGfx.fillStyle(0xffcf33, 0.18);
    this.selectionGfx.lineStyle(3.5, 0xffe680, 0.95);
    this.selectionGfx.fillRoundedRect(pos.x - w / 2 - 2, pos.y - w / 2 - 2, w + 4, w + 4, 12);
    this.selectionGfx.strokeRoundedRect(pos.x - w / 2 - 2, pos.y - w / 2 - 2, w + 4, w + 4, 12);
  }

  spawnCollectFX(gx, gy, resourceType, amount) {
    const pos = gridToWorld(gx, gy, 2);
    const isGold = resourceType === 'gold';
    const color = isGold ? 0xffd54f : 0xe040fb;
    const txt = this.add.text(pos.x, pos.y - 52, `+${amount}`, {
      fontFamily: 'Fredoka, sans-serif',
      fontSize: '26px',
      fontStyle: 'bold',
      color: isGold ? '#ffe066' : '#f5a8ff',
      stroke: '#2c1810',
      strokeThickness: 6,
    }).setOrigin(0.5).setDepth(750);
    this.tweens.add({
      targets: txt,
      y: pos.y - 122,
      alpha: 0,
      scale: 1.15,
      duration: 1150,
      ease: 'Quad.easeOut',
      onComplete: () => txt.destroy(),
    });
    for (let i = 0; i < 12; i++) {
      const p = this.add.circle(pos.x, pos.y - 28, 6 + Math.random() * 2, color, 1).setDepth(740);
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.25;
      const dist = 38 + Math.random() * 44;
      this.tweens.add({
        targets: p,
        x: pos.x + Math.cos(angle) * dist,
        y: pos.y - 28 + Math.sin(angle) * dist - 28,
        scale: 0.1,
        alpha: 0,
        duration: 620 + Math.random() * 200,
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  spawnAmbientParticle(b, view) {
    const pos = { x: view.container.x, y: view.container.y };
    if (b.type === 'army_camp') {
      // Rising crackling campfire ember
      const ember = this.add.circle(pos.x + (Math.random() - 0.5) * 16, pos.y - 4, 2.8, Math.random() > 0.4 ? 0xffab00 : 0xff5722, 0.9).setDepth(420);
      this.tweens.add({
        targets: ember,
        x: ember.x + (Math.random() - 0.5) * 20,
        y: ember.y - 48 - Math.random() * 26,
        alpha: 0,
        scale: 0.2,
        duration: 950 + Math.random() * 450,
        onComplete: () => ember.destroy(),
      });
    } else if (b.type === 'elixir_collector' || b.type === 'elixir_storage') {
      // Floating luminous purple magic mote
      const orb = this.add.circle(pos.x + (Math.random() - 0.5) * 32, pos.y - 16, 3.2, 0xf062ff, 0.85).setDepth(420);
      this.tweens.add({
        targets: orb,
        y: orb.y - 36 - Math.random() * 22,
        alpha: 0,
        scale: 0.25,
        duration: 1100,
        onComplete: () => orb.destroy(),
      });
    } else if (b.type === 'gold_mine' || b.type === 'gold_storage') {
      // Gleaming gold sparkle glint
      const glint = this.add.star(pos.x + (Math.random() - 0.5) * 44, pos.y - 10 + (Math.random() - 0.5) * 28, 4, 2, 6, 0xfff59d, 0.95).setDepth(420);
      this.tweens.add({
        targets: glint,
        scale: 0.1,
        angle: 90,
        alpha: 0,
        duration: 720,
        onComplete: () => glint.destroy(),
      });
    } else if (b.type === 'town_hall' || b.type === 'barracks') {
      // Soft chimney / forge smoke puff
      const puff = this.add.circle(pos.x + (b.type === 'town_hall' ? 24 : 18), pos.y - 54, 5, 0xf5f5f5, 0.34).setDepth(415);
      this.tweens.add({
        targets: puff,
        x: puff.x + 18,
        y: puff.y - 44,
        scale: 2.2,
        alpha: 0,
        duration: 2100,
        onComplete: () => puff.destroy(),
      });
    } else if (b.type === 'spell_factory' || b.type === 'wizard_tower' || b.type === 'laboratory') {
      // Shimmering arcane sparkle
      const col = b.type === 'spell_factory' ? 0x69f0ae : 0x40c4ff;
      const orb = this.add.circle(pos.x + (Math.random() - 0.5) * 28, pos.y - 26, 3.5, col, 0.9).setDepth(425);
      this.tweens.add({
        targets: orb,
        y: orb.y - 34,
        alpha: 0,
        scale: 0.2,
        duration: 950,
        onComplete: () => orb.destroy(),
      });
    }
  }

  syncState(state) {
    if (!state || !this.isSceneReady || !this.sys || !this.add) return;
    this.latestState = state;
    const seen = new Set();
    const now = Date.now();

    for (const b of state.buildings) {
      seen.add(b.id);
      const def = BUILDING_DEFS[b.type];
      if (!def) continue;
      const pos = gridToWorld(b.gx, b.gy, def.size);
      const wallMask = b.type === 'wall' ? computeWallMask(state.buildings, b.gx, b.gy) : 0;
      const texKey = ensurePhaserBuildingTexture(this, b.type, b.level, TILE_SIZE, wallMask);
      const flipX = b.type === 'wall' ? 1 : (b.rot || 0) % 2 === 1 ? -1 : 1;
      const baseScale = getBuildingDisplayScale(b.type, def.size, texKey, this.textures);
      const isHd = hasHdBuildingSprite(b.type);
      const spriteYOffset = b.type === 'wall' ? 0 : b.type === 'archer_tower' ? -24 : b.type === 'laboratory' ? -18 : isHd ? -12 : -10;

      let view = this.buildingViews.get(b.id);
      if (!view) {
        const container = this.add.container(pos.x, pos.y);
        const shadowBase = this.add.graphics();
        // Soft natural top-left-lit elliptical contact shadow beneath every building
        if (!def.isWall && !def.isTrap) {
          const rx = def.size * TILE_SIZE * (def.isDecoration ? 0.36 : 0.54);
          const ry = def.size * TILE_SIZE * (def.isDecoration ? 0.2 : 0.32);
          shadowBase.fillStyle(0x13260f, 0.3);
          shadowBase.fillEllipse(8, def.size * TILE_SIZE * 0.14, rx * 2, ry * 2);
          shadowBase.fillStyle(0x13260f, 0.18);
          shadowBase.fillEllipse(10, def.size * TILE_SIZE * 0.18, rx * 2.18, ry * 2.2);
        }

        // Subtle warm/magical ground glow halo under special buildings
        let glowHalo = null;
        if (b.type === 'deco_lantern') {
          glowHalo = this.add.circle(0, -14, 34, 0xffe066, 0.24);
        } else if (b.type === 'army_camp') {
          glowHalo = this.add.circle(0, 6, 36, 0xff9800, 0.22);
        } else if (b.type === 'elixir_collector' || b.type === 'elixir_storage') {
          glowHalo = this.add.circle(0, -8, 34, 0xe040fb, 0.18);
        } else if (b.type === 'spell_factory' || b.type === 'wizard_tower') {
          glowHalo = this.add.circle(0, -12, 34, 0x40c4ff, 0.18);
        }

        const sprite = this.add.image(0, spriteYOffset, texKey);
        sprite.setScale(baseScale * flipX, baseScale);

        const timerBg = this.add.rectangle(0, -def.size * TILE_SIZE * 0.62, 66, 11, 0x1b2631, 0.92).setStrokeStyle(1.8, 0xf1c40f);
        const timerFill = this.add.rectangle(-30, -def.size * TILE_SIZE * 0.62, 0, 7, 0x2ecc71, 1).setOrigin(0, 0.5);
        const timerText = this.add.text(0, -def.size * TILE_SIZE * 0.62 - 15, '', {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '13px',
          color: '#fff',
          stroke: '#1b2631',
          strokeThickness: 3,
        }).setOrigin(0.5);

        const bubbleOffsetY = def.size * TILE_SIZE * 0.62 + 12;
        const bubble = this.add.container(0, -bubbleOffsetY);
        const bBg = this.add.circle(0, 0, 19, 0xffffff, 0.97).setStrokeStyle(3, b.type === 'gold_mine' ? 0xf39c12 : 0x9b59b6);
        const bDot = this.add.circle(0, 0, 10, b.type === 'gold_mine' ? 0xffd54f : 0xe040fb);
        const bShine = this.add.circle(-3.5, -3.5, 3.2, 0xffffff, 0.85);
        bubble.add([bBg, bDot, bShine]);
        bubble.setVisible(false);

        const lvlBg = this.add.circle(def.size * TILE_SIZE * 0.36, def.size * TILE_SIZE * 0.34, 11, 0x253545, 0.96).setStrokeStyle(2.2, 0xffd447);
        const lvlText = this.add.text(def.size * TILE_SIZE * 0.36, def.size * TILE_SIZE * 0.34, String(b.level), {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fff',
        }).setOrigin(0.5);

        const children = glowHalo
          ? [shadowBase, glowHalo, sprite, lvlBg, lvlText, timerBg, timerFill, timerText, bubble]
          : [shadowBase, sprite, lvlBg, lvlText, timerBg, timerFill, timerText, bubble];
        container.add(children);

        view = {
          container,
          sprite,
          glowHalo,
          lvlBg,
          lvlText,
          timerBg,
          timerFill,
          timerText,
          bubble,
          bubbleOffsetY,
          baseScaleX: baseScale * flipX,
          baseScaleY: baseScale,
          spriteYOffset,
        };
        this.buildingViews.set(b.id, view);
      }

      view.container.setPosition(pos.x, pos.y);
      // Sort depth cleanly by bottom edge of footprint so tall front buildings overlap properly
      view.container.setDepth(10 + (b.gy + def.size) * 10 + (def.isWall ? -2 : 0));
      view.baseScaleX = baseScale * flipX;
      view.baseScaleY = baseScale;
      if (view.sprite.texture.key !== texKey) {
        view.sprite.setTexture(texKey);
      }
      view.sprite.setPosition(0, spriteYOffset);
      view.sprite.setScale(baseScale * flipX, baseScale);

      // Subtle gilded tint differentiation for higher upgraded levels of HD sprites
      if (isHd && b.level >= 4) view.sprite.setTint(0xfff4d6);
      else view.sprite.clearTint();

      const showLvl = b.level > 1 && b.type !== 'wall' && b.type !== 'hidden_trap' && !b.type.startsWith('deco_');
      view.lvlBg.setVisible(showLvl);
      view.lvlText.setVisible(showLvl);
      if (showLvl) view.lvlText.setText(String(b.level));

      const hideUnderGhost = this.placementMode?.mode === 'move' && this.placementMode.buildingId === b.id;
      view.container.setAlpha(hideUnderGhost ? 0.3 : 1);

      if (b.buildEnd > 0 && b.buildEnd > now) {
        const total = Math.max(1000, b.buildEnd - (b.buildStart || b.buildEnd - 10000));
        const left = Math.max(0, b.buildEnd - now);
        const pct = Phaser.Math.Clamp(1 - left / total, 0.04, 1);
        view.timerBg.setVisible(true);
        view.timerFill.setVisible(true);
        view.timerFill.width = 60 * pct;
        view.timerText.setVisible(true);
        view.timerText.setText(`${Math.ceil(left / 1000)}s`);
        view.sprite.setAlpha(0.76);
      } else {
        view.timerBg.setVisible(false);
        view.timerFill.setVisible(false);
        view.timerText.setVisible(false);
        view.sprite.setAlpha(1);
      }

      if ((b.type === 'gold_mine' || b.type === 'elixir_collector') && Math.floor(b.stored || 0) >= 12) {
        view.bubble.setVisible(true);
        view.bubble.y = -view.bubbleOffsetY + Math.sin(this.time.now * 0.005 + b.gx) * 4.5;
      } else {
        view.bubble.setVisible(false);
      }
    }

    for (const [id, view] of this.buildingViews.entries()) {
      if (!seen.has(id)) {
        view.container.destroy();
        this.buildingViews.delete(id);
      }
    }

    this.syncAmbientTroops(state);
    this.drawSelectionRing();
  }

  syncAmbientTroops(state) {
    const camp = state.buildings.find((b) => b.type === 'army_camp');
    if (!camp) return;
    const desired = [];
    for (const [tid, cnt] of Object.entries(state.army || {})) {
      const show = Math.min(cnt || 0, tid === 'dragon' ? 2 : 3);
      for (let i = 0; i < show; i++) desired.push(tid);
    }
    const capped = desired.slice(0, 10);
    while (this.ambientTroops.length > capped.length) {
      this.ambientTroops.pop().sprite.destroy();
    }
    const campPos = gridToWorld(camp.gx, camp.gy, 3);
    capped.forEach((tid, idx) => {
      const key = ensurePhaserTroopTexture(this, tid);
      if (!this.ambientTroops[idx]) {
        const angle = (idx / Math.max(1, capped.length)) * Math.PI * 2;
        const sprite = this.add.image(
          campPos.x + Math.cos(angle) * 48,
          campPos.y + Math.sin(angle) * 32,
          key
        ).setScale(0.68).setDepth(250);
        this.ambientTroops.push({ sprite, troopId: tid, angle, radius: 42 + (idx % 3) * 14, speed: 0.36 + Math.random() * 0.36, phase: Math.random() * 6.28 });
      } else if (this.ambientTroops[idx].troopId !== tid) {
        this.ambientTroops[idx].troopId = tid;
        this.ambientTroops[idx].sprite.setTexture(key);
      }
    });
  }

  update(_time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    const now = Date.now();

    // Smooth camera zoom interpolation
    const cam = this.cameras.main;
    if (Math.abs(cam.zoom - this.targetZoom) > 0.002) {
      cam.setZoom(Phaser.Math.Linear(cam.zoom, this.targetZoom, Math.min(1, dt * 11)));
    }

    // Ambient bubble float, glow pulse & construction countdown
    for (const [id, view] of this.buildingViews.entries()) {
      const b = this.latestState?.buildings?.find((x) => x.id === id);
      if (!b) continue;
      if (view.bubble.visible) {
        view.bubble.y = -view.bubbleOffsetY + Math.sin(now * 0.005 + b.gx * 0.9) * 5;
      }
      if (view.glowHalo) {
        view.glowHalo.setAlpha(0.16 + Math.sin(now * 0.004 + b.gx) * 0.08);
      }
      if (b.buildEnd > 0 && b.buildEnd > now) {
        const left = Math.max(0, b.buildEnd - now);
        view.timerText.setText(`${Math.ceil(left / 1000)}s`);
        const total = Math.max(1000, b.buildEnd - (b.buildStart || b.buildEnd - 10000));
        view.timerFill.width = 60 * Phaser.Math.Clamp(1 - left / total, 0.04, 1);
      }
    }

    // Ambient particles (campfire embers, elixir sparkles, gold glints, chimney smoke)
    const quality = this.latestState?.settings?.graphicsQuality || 'high';
    if (quality !== 'low' && this.latestState) {
      this.fxTimer += dt;
      if (this.fxTimer >= (quality === 'high' ? 0.36 : 0.72)) {
        this.fxTimer = 0;
        for (const b of this.latestState.buildings) {
          if (Math.random() > 0.42) continue;
          const view = this.buildingViews.get(b.id);
          if (view) this.spawnAmbientParticle(b, view);
        }
      }
    }

    // Wandering army camp troops
    const camp = this.latestState?.buildings?.find((b) => b.type === 'army_camp');
    if (camp && this.ambientTroops.length > 0) {
      const cp = gridToWorld(camp.gx, camp.gy, 3);
      for (const t of this.ambientTroops) {
        t.phase += dt * 2.2;
        t.angle += dt * t.speed * 0.28;
        const tx = cp.x + Math.cos(t.angle) * t.radius;
        const ty = cp.y + Math.sin(t.angle) * (t.radius * 0.68) + Math.abs(Math.sin(t.phase)) * -4;
        t.sprite.setPosition(tx, ty);
        t.sprite.setFlipX(Math.sin(t.angle) > 0);
        t.sprite.setDepth(20 + ty * 0.1);
      }
    }
  }
}

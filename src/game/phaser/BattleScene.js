// Kingdom Clash — Real-Time Battle Scene (Phaser 3)
import Phaser from 'phaser';
import {
  GRID_COLS,
  GRID_ROWS,
  TILE_SIZE,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  BUILDING_DEFS,
  SPELL_DEFS,
  BATTLE_DURATION_SEC,
  getTroopStats,
} from '../config.js';
import { ensurePhaserBuildingTexture, ensurePhaserTroopTexture, computeWallMask, hasHdBuildingSprite } from '../textures.js';
import { createEnvironmentLayer, gridToWorld, worldToGrid } from './mapRenderer.js';
import { soundEngine } from '../audio.js';

export class BattleScene extends Phaser.Scene {
  constructor() {
    super('BattleScene');
    this.bridge = null;
    this.enemyBase = null;
    this.buildings = [];
    this.troops = [];
    this.projectiles = [];
    this.activeSpells = [];
    this.availableTroops = {};
    this.deployedTroops = {};
    this.availableSpells = {};
    this.usedSpells = {};
    this.troopLevels = {};
    this.selectedUnit = null; // { kind: 'troop'|'spell', id }
    this.timeRemaining = BATTLE_DURATION_SEC;
    this.battleStarted = false;
    this.battleEnded = false;
    this.destroyedCount = 0;
    this.totalDestructible = 0;
    this.thDestroyed = false;
    this.zoneGfx = null;
    this.hudSyncAccum = 0;
    this.isDragging = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0 };
    this.camStart = { x: 0, y: 0 };
    this.lastTapDeployAt = 0;
  }

  init(data) {
    this.bridge = data?.bridge || this.game.registry.get('bridge');
    this.payload = data?.battleData;
  }

  create() {
    soundEngine.setBattleMode(true);
    const data = this.payload;
    if (!data) return;
    this.enemyBase = data.enemyBase;
    this.availableTroops = { ...(data.army || {}) };
    this.deployedTroops = {};
    this.availableSpells = { ...(data.spells || {}) };
    this.usedSpells = {};
    this.troopLevels = { ...(data.troopLevels || {}) };
    this.timeRemaining = BATTLE_DURATION_SEC;
    this.battleStarted = false;
    this.battleEnded = false;
    this.destroyedCount = 0;
    this.thDestroyed = false;
    this.troops = [];
    this.projectiles = [];
    this.activeSpells = [];

    createEnvironmentLayer(this, { isBattle: true, graphicsQuality: data.graphicsQuality || 'high' });

    // Camera fit enemy base
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    const center = gridToWorld(GRID_COLS / 2 - 0.5, GRID_ROWS / 2 - 0.5, 1);
    cam.centerOn(center.x, center.y);
    const fitZoom = Math.min(this.scale.width / (GRID_COLS * TILE_SIZE * 0.96), this.scale.height / (GRID_ROWS * TILE_SIZE * 0.96));
    cam.setZoom(Phaser.Math.Clamp(fitZoom, 0.56, 1.02));

    // Render enemy buildings with HD sprites, auto-tiling walls & contact shadows
    this.buildings = this.enemyBase.buildings.map((b) => {
      const def = BUILDING_DEFS[b.type];
      const pos = gridToWorld(b.gx, b.gy, def.size);
      const wallMask = b.type === 'wall' ? computeWallMask(this.enemyBase.buildings, b.gx, b.gy) : 0;
      const texKey = ensurePhaserBuildingTexture(this, b.type, b.level, TILE_SIZE, wallMask);
      const isHiddenTrap = Boolean(def.isTrap);
      const isDeco = Boolean(def.isDecoration);
      const isHd = hasHdBuildingSprite(b.type);
      const spriteYOffset = b.type === 'wall' ? 0 : b.type === 'archer_tower' ? -22 : isHd ? -12 : -8;
      const tex = this.textures.get(texKey);
      const frame = tex?.getSourceImage();
      const targetSpan = b.type === 'wall' ? TILE_SIZE * 1.03 : b.type === 'archer_tower' ? def.size * TILE_SIZE * 1.45 : def.size * TILE_SIZE * 1.2;
      const sc = frame ? targetSpan / Math.max(frame.width || 64, frame.height || 64) : 1;

      if (!isHiddenTrap && !def.isWall && !isDeco) {
        this.add.ellipse(pos.x + 6, pos.y + def.size * TILE_SIZE * 0.14, def.size * TILE_SIZE * 1.02, def.size * TILE_SIZE * 0.56, 0x13260f, 0.28).setDepth(3);
      }

      const sprite = this.add.image(pos.x, pos.y + spriteYOffset, texKey);
      sprite.setScale(sc);
      sprite.setDepth(10 + (b.gy + def.size) * 10 + (def.isWall ? -2 : 0));
      if (isHiddenTrap) sprite.setVisible(false);

      const hpBg = this.add.rectangle(pos.x, pos.y - def.size * TILE_SIZE * 0.45, Math.max(26, def.size * 24), 6, 0x111827, 0.85).setDepth(300).setVisible(false);
      const hpFill = this.add.rectangle(pos.x - Math.max(24, def.size * 24 - 2) / 2, pos.y - def.size * TILE_SIZE * 0.45, Math.max(24, def.size * 24 - 2), 4, 0x2ecc71, 1).setOrigin(0, 0.5).setDepth(301).setVisible(false);

      return {
        ...b,
        def,
        x: pos.x,
        y: pos.y,
        hp: b.maxHp,
        cooldown: 0.4 + Math.random() * 0.4,
        sprite,
        hpBg,
        hpFill,
        countsForPct: !def.isWall && !isHiddenTrap && !isDeco,
        destroyed: false,
        triggered: false,
      };
    });

    this.totalDestructible = Math.max(1, this.buildings.filter((b) => b.countsForPct).length);

    // Subtle red deploy restriction border around enemy core
    this.zoneGfx = this.add.graphics().setDepth(4);
    this.drawDeployHint();

    // Auto-select first available troop
    const firstTroop = Object.entries(this.availableTroops).find(([, c]) => c > 0);
    if (firstTroop) this.selectedUnit = { kind: 'troop', id: firstTroop[0] };

    this.setupInput();
    this.pushHudUpdate();
  }

  drawDeployHint() {
    this.zoneGfx.clear();
    if (this.battleEnded) return;
    // Show light red halo around non-wall enemy buildings so players clearly know where to deploy outside
    this.zoneGfx.fillStyle(0xe74c3c, 0.14);
    this.zoneGfx.lineStyle(2, 0xe74c3c, 0.3);
    for (const b of this.buildings) {
      if (b.destroyed || b.def.isTrap || b.def.isDecoration) continue;
      const w = (b.size + 1.5) * TILE_SIZE;
      this.zoneGfx.fillRoundedRect(b.x - w / 2, b.y - w / 2, w, w, 14);
    }
  }

  isDeployAllowed(wx, wy, isSpell) {
    if (isSpell) return true;
    const g = worldToGrid(wx, wy);
    if (g.gx < -2 || g.gx > GRID_COLS + 1 || g.gy < -2 || g.gy > GRID_ROWS + 1) return false;
    // Prevent deploying directly inside living enemy buildings (allow outside/edges)
    for (const b of this.buildings) {
      if (b.destroyed || b.def.isTrap || b.def.isDecoration) continue;
      const pad = 0.45 * TILE_SIZE;
      const half = (b.size * TILE_SIZE) / 2 + pad;
      if (Math.abs(wx - b.x) < half && Math.abs(wy - b.y) < half) return false;
    }
    return true;
  }

  setupInput() {
    this.input.on('pointerdown', (p) => {
      soundEngine.unlock();
      this.isDragging = true;
      this.dragMoved = false;
      this.dragStart = { x: p.x, y: p.y };
      this.camStart = { x: this.cameras.main.scrollX, y: this.cameras.main.scrollY };
    });

    this.input.on('pointermove', (p) => {
      if (!this.isDragging) return;
      const dx = p.x - this.dragStart.x;
      const dy = p.y - this.dragStart.y;
      if (Math.hypot(dx, dy) > 10) this.dragMoved = true;
      if (this.dragMoved) {
        const cam = this.cameras.main;
        cam.scrollX = this.camStart.x - dx / cam.zoom;
        cam.scrollY = this.camStart.y - dy / cam.zoom;
      }
    });

    this.input.on('pointerup', (p) => {
      const moved = this.dragMoved;
      this.isDragging = false;
      this.dragMoved = false;
      if (!moved && !this.battleEnded) {
        const wp = p.positionToCamera(this.cameras.main);
        this.tryDeploy(wp.x, wp.y);
      }
    });

    this.input.on('wheel', (_p, _o, _dx, dy) => {
      const cam = this.cameras.main;
      cam.setZoom(Phaser.Math.Clamp(cam.zoom - dy * 0.001, 0.45, 1.8));
    });
  }

  setSelectedUnit(unit) {
    this.selectedUnit = unit;
  }

  zoomBy(delta) {
    const cam = this.cameras.main;
    this.tweens.add({ targets: cam, zoom: Phaser.Math.Clamp(cam.zoom + delta, 0.45, 1.8), duration: 160 });
  }

  tryDeploy(wx, wy) {
    if (!this.selectedUnit || this.battleEnded) return;
    if (this.selectedUnit.kind === 'spell') {
      const sid = this.selectedUnit.id;
      if ((this.availableSpells[sid] || 0) <= 0) return;
      this.castSpell(sid, wx, wy);
      return;
    }

    const tid = this.selectedUnit.id;
    if ((this.availableTroops[tid] || 0) <= 0) return;
    if (!this.isDeployAllowed(wx, wy, false)) {
      soundEngine.error();
      const ring = this.add.circle(wx, wy, 20, 0xe74c3c, 0.5).setDepth(500);
      this.tweens.add({ targets: ring, scale: 1.8, alpha: 0, duration: 280, onComplete: () => ring.destroy() });
      return;
    }

    this.battleStarted = true;
    this.availableTroops[tid] -= 1;
    this.deployedTroops[tid] = (this.deployedTroops[tid] || 0) + 1;

    const lvl = this.troopLevels[tid] || 1;
    const stats = getTroopStats(tid, lvl);
    const key = ensurePhaserTroopTexture(this, tid);
    const sprite = this.add.image(wx, wy, key);
    const baseScale = tid === 'giant' ? 1.05 : tid === 'dragon' ? 1.18 : 0.78;
    sprite.setScale(baseScale * 0.4);
    sprite.setDepth(stats.isFlying ? 420 : 10 + wy * 0.1);
    this.tweens.add({ targets: sprite, scale: baseScale, duration: 160, ease: 'Back.easeOut' });

    // Spawn burst ring
    const ring = this.add.circle(wx, wy, 12, 0xf1c40f, 0.6).setDepth(5);
    this.tweens.add({ targets: ring, scale: 2.2, alpha: 0, duration: 300, onComplete: () => ring.destroy() });

    const hpBg = this.add.rectangle(wx, wy - 28, 30, 5, 0x111827, 0.85).setDepth(450).setVisible(false);
    const hpFill = this.add.rectangle(wx - 14, wy - 28, 28, 3, 0x2ecc71, 1).setOrigin(0, 0.5).setDepth(451).setVisible(false);

    this.troops.push({
      id: `ut_${Date.now()}_${Math.random()}`,
      troopId: tid,
      stats,
      x: wx,
      y: wy,
      hp: stats.hp,
      maxHp: stats.hp,
      cooldown: 0,
      phase: Math.random() * 6,
      baseScale,
      sprite,
      hpBg,
      hpFill,
      rageTimer: 0,
      dead: false,
    });

    soundEngine.deploy();
    // Auto-switch to next available troop if this stack is exhausted
    if (this.availableTroops[tid] <= 0) {
      const nextTroop = Object.entries(this.availableTroops).find(([, c]) => c > 0);
      if (nextTroop) {
        this.selectedUnit = { kind: 'troop', id: nextTroop[0] };
        this.bridge?.onAutoSelectUnit?.(this.selectedUnit);
      }
    }
    this.pushHudUpdate();
  }

  castSpell(sid, wx, wy) {
    const def = SPELL_DEFS[sid];
    if (!def) return;
    this.battleStarted = true;
    this.availableSpells[sid] -= 1;
    this.usedSpells[sid] = (this.usedSpells[sid] || 0) + 1;
    const rPx = def.radius * TILE_SIZE;

    if (sid === 'lightning') {
      soundEngine.lightning();
      this.cameras.main.shake(220, 0.01);
      // Sky bolt
      const bolt = this.add.rectangle(wx, wy - 180, 14, 380, 0xe1f5fe, 0.95).setDepth(700);
      const glow = this.add.circle(wx, wy, rPx, 0x40c4ff, 0.45).setDepth(680);
      this.tweens.add({ targets: [bolt, glow], alpha: 0, scaleX: 1.4, duration: 420, onComplete: () => { bolt.destroy(); glow.destroy(); } });
      for (const b of this.buildings) {
        if (b.destroyed || b.def.isTrap || b.def.isDecoration) continue;
        if (Phaser.Math.Distance.Between(wx, wy, b.x, b.y) <= rPx + b.size * TILE_SIZE * 0.4) {
          this.damageBuilding(b, def.damage);
        }
      }
    } else {
      soundEngine.spell();
      const col = sid === 'heal' ? 0x2ecc71 : 0xbb6bd9;
      const ring = this.add.circle(wx, wy, rPx, col, 0.25).setStrokeStyle(4, col, 0.9).setDepth(8);
      this.tweens.add({ targets: ring, alpha: 0.4, duration: 450, yoyo: true, repeat: -1 });
      this.activeSpells.push({ sid, def, x: wx, y: wy, rPx, timeLeft: def.duration, ring });
    }
    this.pushHudUpdate();
  }

  findTroopTarget(t) {
    if (t.stats.preferred === 'damaged_ally') {
      let best = null;
      let bestScore = Infinity;
      for (const other of this.troops) {
        if (other.dead || other.id === t.id || other.stats.isFlying || other.hp >= other.maxHp) continue;
        const d = Phaser.Math.Distance.Between(t.x, t.y, other.x, other.y);
        if (d < bestScore) {
          bestScore = d;
          best = other;
        }
      }
      if (!best) {
        // Follow nearest ground ally even if full HP
        for (const other of this.troops) {
          if (other.dead || other.id === t.id || other.stats.isFlying) continue;
          const d = Phaser.Math.Distance.Between(t.x, t.y, other.x, other.y);
          if (d < bestScore) { bestScore = d; best = other; }
        }
      }
      return best;
    }

    const living = this.buildings.filter((b) => !b.destroyed && !b.def.isTrap && !b.def.isDecoration);
    if (living.length === 0) return null;

    let pool = living.filter((b) => !b.def.isWall);
    if (pool.length === 0) pool = living;

    if (t.stats.preferred === 'defense') {
      const defs = pool.filter((b) => b.def.category === 'defence' && !b.def.isWall);
      if (defs.length > 0) pool = defs;
    }

    let best = null;
    let bestDist = Infinity;
    for (const b of pool) {
      const d = Phaser.Math.Distance.Between(t.x, t.y, b.x, b.y) - b.size * TILE_SIZE * 0.35;
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  findDefenseTarget(b) {
    const dDef = b.def.defense;
    if (!dDef) return null;
    const rangePx = dDef.range * TILE_SIZE;
    const minPx = (dDef.minRange || 0) * TILE_SIZE;
    let best = null;
    let bestDist = Infinity;
    for (const t of this.troops) {
      if (t.dead) continue;
      if (dDef.targetType === 'ground' && t.stats.isFlying) continue;
      if (dDef.targetType === 'air' && !t.stats.isFlying) continue;
      const d = Phaser.Math.Distance.Between(b.x, b.y, t.x, t.y);
      if (d <= rangePx && d >= minPx && d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  spawnProjectile(fromX, fromY, target, opts) {
    const speed = opts.speed || 280;
    const color = opts.color || 0xffffff;
    const radius = opts.radius || 5;
    const obj = this.add.circle(fromX, fromY, radius, color, 1).setDepth(520);
    if (opts.type === 'cannonball') obj.setStrokeStyle(2, 0x111827);
    if (opts.type === 'fire') obj.setScale(1.4);
    this.projectiles.push({
      obj,
      x: fromX,
      y: fromY,
      startX: fromX,
      startY: fromY,
      tx: target.x,
      ty: target.y,
      target,
      speed,
      dmg: opts.dmg,
      splash: opts.splash || 0,
      fromTroop: Boolean(opts.fromTroop),
      arcHeight: opts.arcHeight || 0,
      progress: 0,
      duration: Math.max(0.12, Phaser.Math.Distance.Between(fromX, fromY, target.x, target.y) / speed),
      type: opts.type,
    });
  }

  damageBuilding(b, dmg) {
    if (b.destroyed) return;
    b.hp = Math.max(0, b.hp - dmg);
    b.hpBg.setVisible(true);
    b.hpFill.setVisible(true);
    const fullW = Math.max(24, b.size * 24 - 2);
    b.hpFill.width = fullW * (b.hp / b.maxHp);
    b.hpFill.setFillStyle(b.hp / b.maxHp < 0.35 ? 0xe74c3c : b.hp / b.maxHp < 0.65 ? 0xf1c40f : 0x2ecc71);

    // Hit flash
    b.sprite.setTint(0xffb4b4);
    this.time.delayedCall(75, () => {
      if (!b.destroyed) b.sprite.clearTint();
    });

    if (b.hp <= 0) {
      b.destroyed = true;
      b.hpBg.setVisible(false);
      b.hpFill.setVisible(false);
      b.sprite.setVisible(false);
      if (b.countsForPct) this.destroyedCount += 1;
      if (b.type === 'town_hall') this.thDestroyed = true;

      // Rubble crater
      const crater = this.add.ellipse(b.x, b.y + 4, b.size * TILE_SIZE * 0.85, b.size * TILE_SIZE * 0.6, 0x3e2723, 0.72).setDepth(3);
      this.add.ellipse(b.x - 4, b.y, b.size * TILE_SIZE * 0.45, b.size * TILE_SIZE * 0.32, 0x6d4c41, 0.65).setDepth(3);
      // Explosion particles
      this.spawnExplosion(b.x, b.y, b.size >= 3 ? 22 : 12);
      soundEngine.explosion();
      if (b.type === 'town_hall') {
        this.cameras.main.shake(420, 0.015);
      } else {
        this.cameras.main.shake(110, 0.004);
      }
      this.drawDeployHint();
      this.pushHudUpdate();
      if (this.getDestructionPct() >= 100) {
        this.endBattle();
      }
      return crater;
    }
  }

  damageTroop(t, dmg) {
    if (t.dead) return;
    t.hp = Math.max(0, t.hp - dmg);
    t.hpBg.setVisible(true);
    t.hpFill.setVisible(true);
    t.hpFill.width = 28 * (t.hp / t.maxHp);
    t.hpFill.setFillStyle(t.hp / t.maxHp < 0.35 ? 0xe74c3c : 0x2ecc71);
    t.sprite.setTint(0xff9999);
    this.time.delayedCall(70, () => {
      if (!t.dead) t.sprite.clearTint();
    });
    if (t.hp <= 0) {
      t.dead = true;
      t.hpBg.destroy();
      t.hpFill.destroy();
      this.tweens.add({
        targets: t.sprite,
        alpha: 0,
        scale: 0.2,
        y: t.y - 12,
        duration: 240,
        onComplete: () => t.sprite.destroy(),
      });
    }
  }

  spawnExplosion(x, y, count = 12) {
    const colors = [0xff5722, 0xffc107, 0x795548, 0xfff59d];
    for (let i = 0; i < count; i++) {
      const p = this.add.circle(x, y, 5 + Math.random() * 6, colors[i % colors.length], 1).setDepth(600);
      const a = Math.random() * Math.PI * 2;
      const d = 24 + Math.random() * 52;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        scale: 0.1,
        alpha: 0,
        duration: 380 + Math.random() * 240,
        onComplete: () => p.destroy(),
      });
    }
  }

  getDestructionPct() {
    if (this.totalDestructible <= 0) return 0;
    return Math.min(100, Math.round((this.destroyedCount / this.totalDestructible) * 100));
  }

  getStars() {
    const pct = this.getDestructionPct();
    let stars = 0;
    if (pct >= 50) stars += 1;
    if (this.thDestroyed) stars += 1;
    if (pct >= 100) stars += 1;
    return Math.min(3, stars);
  }

  getTroopsRemainingCount() {
    const undeployed = Object.values(this.availableTroops).reduce((a, b) => a + (b || 0), 0);
    const alive = this.troops.filter((t) => !t.dead).length;
    return undeployed + alive;
  }

  surrender() {
    if (this.battleEnded) return;
    this.endBattle();
  }

  endBattle() {
    if (this.battleEnded) return;
    this.battleEnded = true;
    soundEngine.setBattleMode(false);
    const pct = this.getDestructionPct();
    const stars = this.getStars();
    const victory = stars >= 1;
    const lootFactor = Math.max(0.08 * (pct > 0 ? 1 : 0), pct / 100);
    const goldEarned = Math.round(this.enemyBase.maxGold * lootFactor * (this.thDestroyed ? 1.1 : 1));
    const elixirEarned = Math.round(this.enemyBase.maxElixir * lootFactor * (this.thDestroyed ? 1.1 : 1));
    const gemsEarned = victory ? Math.round(this.enemyBase.bonusGems * (stars / 3)) : 0;
    const trophyDelta = victory
      ? Math.round(this.enemyBase.trophyWin * (0.55 + stars * 0.15))
      : -this.enemyBase.trophyLose;
    const xpEarned = Math.round(15 + pct * 0.6 + stars * 20);

    if (victory) soundEngine.victory();
    else soundEngine.defeat();

    this.bridge?.onBattleEnd?.({
      victory,
      stars,
      destruction: pct,
      thDestroyed: this.thDestroyed,
      destroyedCount: this.destroyedCount,
      goldEarned,
      elixirEarned,
      gemsEarned,
      trophyDelta,
      xpEarned,
      enemyName: this.enemyBase.name,
      difficulty: this.enemyBase.difficulty,
      deployedTroops: this.deployedTroops,
      usedSpells: this.usedSpells,
    });
  }

  pushHudUpdate() {
    this.bridge?.onBattleHudUpdate?.({
      timeRemaining: Math.ceil(this.timeRemaining),
      destruction: this.getDestructionPct(),
      stars: this.getStars(),
      thDestroyed: this.thDestroyed,
      availableTroops: { ...this.availableTroops },
      availableSpells: { ...this.availableSpells },
      troopsAlive: this.troops.filter((t) => !t.dead).length,
      troopsLeft: this.getTroopsRemainingCount(),
    });
  }

  update(_time, delta) {
    if (this.battleEnded) return;
    const dt = Math.min(0.05, delta / 1000);

    if (this.battleStarted) {
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.endBattle();
        return;
      }
    }

    // Active spells (Heal / Rage)
    for (let i = this.activeSpells.length - 1; i >= 0; i--) {
      const sp = this.activeSpells[i];
      sp.timeLeft -= dt;
      if (sp.sid === 'heal') {
        const healPerSec = sp.def.healTotal / sp.def.duration;
        for (const t of this.troops) {
          if (t.dead) continue;
          if (Phaser.Math.Distance.Between(sp.x, sp.y, t.x, t.y) <= sp.rPx) {
            t.hp = Math.min(t.maxHp, t.hp + healPerSec * dt);
            t.hpFill.width = 28 * (t.hp / t.maxHp);
          }
        }
      } else if (sp.sid === 'rage') {
        for (const t of this.troops) {
          if (t.dead) continue;
          if (Phaser.Math.Distance.Between(sp.x, sp.y, t.x, t.y) <= sp.rPx) {
            t.rageTimer = 0.35;
          }
        }
      }
      if (sp.timeLeft <= 0) {
        sp.ring.destroy();
        this.activeSpells.splice(i, 1);
      }
    }

    // Hidden trap detection
    for (const b of this.buildings) {
      if (!b.def.isTrap || b.destroyed || b.triggered) continue;
      for (const t of this.troops) {
        if (t.dead || t.stats.isFlying) continue;
        if (Phaser.Math.Distance.Between(b.x, b.y, t.x, t.y) < TILE_SIZE * 0.72) {
          b.triggered = true;
          b.destroyed = true;
          b.sprite.setVisible(true);
          const lvlData = b.def.levels[Math.min(b.level - 1, b.def.levels.length - 1)];
          const splashPx = (lvlData.splash || 1.4) * TILE_SIZE;
          this.spawnExplosion(b.x, b.y, 16);
          soundEngine.explosion();
          this.cameras.main.shake(180, 0.008);
          for (const victim of this.troops) {
            if (!victim.dead && !victim.stats.isFlying && Phaser.Math.Distance.Between(b.x, b.y, victim.x, victim.y) <= splashPx) {
              this.damageTroop(victim, lvlData.trapDmg || 180);
            }
          }
          this.time.delayedCall(250, () => b.sprite.setVisible(false));
          break;
        }
      }
    }

    // Troop AI & movement
    for (const t of this.troops) {
      if (t.dead) continue;
      t.cooldown -= dt;
      if (t.rageTimer > 0) {
        t.rageTimer -= dt;
        t.sprite.setTint(0xe0aaff);
      }
      const speedMult = t.rageTimer > 0 ? 1.55 : 1.0;
      const dmgMult = t.rageTimer > 0 ? 1.65 : 1.0;

      const target = this.findTroopTarget(t);
      if (!target) continue;

      const dist = Phaser.Math.Distance.Between(t.x, t.y, target.x, target.y);
      const targetRadius = (target.size || 1) * TILE_SIZE * 0.36;
      const effectiveRange = t.stats.range * TILE_SIZE + targetRadius;

      if (t.stats.preferred === 'damaged_ally') {
        if (dist <= t.stats.range * TILE_SIZE) {
          if (target.hp < target.maxHp && t.cooldown <= 0) {
            t.cooldown = t.stats.attackRate;
            target.hp = Math.min(target.maxHp, target.hp + t.stats.healPerSec * t.stats.attackRate);
            target.hpFill.width = 28 * (target.hp / target.maxHp);
            soundEngine.heal();
            const beam = this.add.line(0, 0, t.x, t.y, target.x, target.y, 0x69f0ae, 0.8).setOrigin(0).setLineWidth(3).setDepth(430);
            this.tweens.add({ targets: beam, alpha: 0, duration: 240, onComplete: () => beam.destroy() });
          }
        } else {
          const ang = Math.atan2(target.y - t.y, target.x - t.x);
          t.x += Math.cos(ang) * t.stats.speed * speedMult * dt;
          t.y += Math.sin(ang) * t.stats.speed * speedMult * dt;
        }
      } else if (dist <= effectiveRange) {
        if (t.cooldown <= 0) {
          t.cooldown = t.stats.attackRate;
          const dmg = t.stats.dps * t.stats.attackRate * dmgMult;
          if (t.stats.projectile === 'arrow') {
            soundEngine.arrow();
            this.spawnProjectile(t.x, t.y - 8, target, { type: 'arrow', color: 0xa9dfbf, radius: 4, speed: 340, dmg, fromTroop: true });
          } else if (t.stats.projectile === 'magic') {
            soundEngine.magic();
            this.spawnProjectile(t.x, t.y - 10, target, { type: 'magic', color: 0x40c4ff, radius: 7, speed: 270, dmg, splash: t.stats.splash || 0.8, fromTroop: true });
          } else if (t.stats.projectile === 'fire') {
            soundEngine.fire();
            this.spawnProjectile(t.x, t.y - 12, target, { type: 'fire', color: 0xff9800, radius: 9, speed: 240, dmg, splash: t.stats.splash || 1.0, fromTroop: true });
          } else {
            // Melee strike lunge
            soundEngine.sword();
            this.damageBuilding(target, dmg);
            const ang = Math.atan2(target.y - t.y, target.x - t.x);
            this.tweens.add({
              targets: t.sprite,
              x: t.x + Math.cos(ang) * 8,
              y: t.y + Math.sin(ang) * 8,
              duration: 70,
              yoyo: true,
            });
          }
        }
      } else {
        // Move toward target; if ground troop bumps into a wall, attack the wall!
        const ang = Math.atan2(target.y - t.y, target.x - t.x);
        const nx = t.x + Math.cos(ang) * t.stats.speed * speedMult * dt;
        const ny = t.y + Math.sin(ang) * t.stats.speed * speedMult * dt;

        let blockedByWall = null;
        if (!t.stats.isFlying) {
          for (const b of this.buildings) {
            if (b.destroyed || !b.def.isWall) continue;
            if (Phaser.Math.Distance.Between(nx, ny, b.x, b.y) < TILE_SIZE * 0.56) {
              blockedByWall = b;
              break;
            }
          }
        }
        if (blockedByWall) {
          if (t.cooldown <= 0) {
            t.cooldown = t.stats.attackRate;
            soundEngine.sword();
            this.damageBuilding(blockedByWall, t.stats.dps * t.stats.attackRate * dmgMult * 1.15);
          }
        } else {
          t.x = nx;
          t.y = ny;
        }
        t.sprite.setFlipX(Math.cos(ang) < 0);
      }

      t.phase += dt * (t.stats.isFlying ? 5 : 8) * speedMult;
      const bob = Math.sin(t.phase) * (t.stats.isFlying ? 5 : 2.5);
      t.sprite.setPosition(t.x, t.y + bob);
      if (!t.stats.isFlying) t.sprite.setDepth(10 + t.y * 0.1);
      t.hpBg.setPosition(t.x, t.y - 26);
      t.hpFill.setPosition(t.x - 14, t.y - 26);
    }

    // Defense buildings firing
    for (const b of this.buildings) {
      if (b.destroyed || !b.def.defense) continue;
      b.cooldown -= dt;
      if (b.cooldown <= 0) {
        const target = this.findDefenseTarget(b);
        if (target) {
          const dDef = b.def.defense;
          const lvlData = b.def.levels[Math.min(b.level - 1, b.def.levels.length - 1)];
          b.cooldown = dDef.fireRate;
          const dmg = (lvlData.dps || 20) * dDef.fireRate;
          if (dDef.projectile === 'cannonball') {
            soundEngine.cannon();
            this.spawnProjectile(b.x, b.y - 16, target, { type: 'cannonball', color: 0x263238, radius: 6, speed: 300, dmg });
          } else if (dDef.projectile === 'arrow') {
            soundEngine.arrow();
            this.spawnProjectile(b.x, b.y - 32, target, { type: 'arrow', color: 0xffe082, radius: 4, speed: 380, dmg });
          } else if (dDef.projectile === 'mortar') {
            soundEngine.cannon();
            this.spawnProjectile(b.x, b.y - 18, target, { type: 'mortar', color: 0xff7043, radius: 8, speed: 165, dmg, splash: dDef.splash, arcHeight: 90 });
          } else if (dDef.projectile === 'magic') {
            soundEngine.magic();
            this.spawnProjectile(b.x, b.y - 36, target, { type: 'magic', color: 0xb388ff, radius: 7, speed: 270, dmg, splash: dDef.splash });
          } else if (dDef.projectile === 'rocket') {
            soundEngine.fire();
            this.spawnProjectile(b.x, b.y - 28, target, { type: 'rocket', color: 0xef5350, radius: 6, speed: 350, dmg, splash: dDef.splash });
          }
        }
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += dt / p.duration;
      if (p.target && !p.target.dead && !p.target.destroyed && p.type !== 'mortar') {
        p.tx = p.target.x;
        p.ty = p.target.y;
      }
      const tNorm = Math.min(1, p.progress);
      p.x = Phaser.Math.Linear(p.startX, p.tx, tNorm);
      p.y = Phaser.Math.Linear(p.startY, p.ty, tNorm) - Math.sin(tNorm * Math.PI) * p.arcHeight;
      p.obj.setPosition(p.x, p.y);

      if (tNorm >= 1) {
        if (p.fromTroop) {
          if (p.splash > 0) {
            const sPx = p.splash * TILE_SIZE;
            this.spawnExplosion(p.tx, p.ty, 7);
            for (const b of this.buildings) {
              if (b.destroyed || b.def.isTrap || b.def.isDecoration) continue;
              if (Phaser.Math.Distance.Between(p.tx, p.ty, b.x, b.y) <= sPx + b.size * TILE_SIZE * 0.35) {
                this.damageBuilding(b, p.dmg * 0.85);
              }
            }
          } else if (p.target && !p.target.destroyed) {
            this.damageBuilding(p.target, p.dmg);
          }
        } else {
          if (p.splash > 0) {
            const sPx = p.splash * TILE_SIZE;
            this.spawnExplosion(p.tx, p.ty, 8);
            for (const victim of this.troops) {
              if (victim.dead) continue;
              if (p.type === 'mortar' && victim.stats.isFlying) continue;
              if (Phaser.Math.Distance.Between(p.tx, p.ty, victim.x, victim.y) <= sPx) {
                this.damageTroop(victim, p.dmg);
              }
            }
          } else if (p.target && !p.target.dead) {
            this.damageTroop(p.target, p.dmg);
          }
        }
        p.obj.destroy();
        this.projectiles.splice(i, 1);
      }
    }

    // Check defeat / all-troops-down condition
    if (this.battleStarted && this.getTroopsRemainingCount() === 0) {
      this.endBattle();
      return;
    }

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.25) {
      this.hudSyncAccum = 0;
      this.pushHudUpdate();
    }
  }
}

// Kingdom Clash — Premium Hybrid Sprite & Procedural Texture Renderer
// Uses studio-quality preloaded 3D-cartoon PNG sprites for flagship buildings/props,
// seamlessly paired with heavily shaded 3D-lit painted Canvas2D renderers for
// Barracks, Elixir Storage, Wizard Tower, Air Defence, Hero Statue, and auto-tiling Walls.

import { HD_BUILDING_SPRITE_KEYS } from './config.js';

const HD_SET = new Set(HD_BUILDING_SPRITE_KEYS);
const _iconCache = new Map();

export function hasHdBuildingSprite(type) {
  return HD_SET.has(type);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawShadow(ctx, cx, cy, rx, ry, alpha = 0.32) {
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx);
  g.addColorStop(0, `rgba(18, 36, 14, ${alpha})`);
  g.addColorStop(1, 'rgba(18, 36, 14, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDetailedStoneBlock(ctx, x, y, w, h, topCol = '#dcd3c6', frontCol = '#9b8d7e', sideCol = '#756658', r = 6) {
  ctx.save();
  // Front extrusion with masonry bevel
  const fg = ctx.createLinearGradient(x, y, x, y + h);
  fg.addColorStop(0, frontCol);
  fg.addColorStop(1, sideCol);
  ctx.fillStyle = fg;
  roundRect(ctx, x, y + 10, w, h - 2, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(42, 30, 22, 0.72)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle horizontal brick seams on front face
  ctx.strokeStyle = 'rgba(54, 40, 30, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h * 0.56);
  ctx.lineTo(x + w - 4, y + h * 0.56);
  ctx.moveTo(x + w * 0.35, y + h * 0.28);
  ctx.lineTo(x + w * 0.35, y + h * 0.56);
  ctx.moveTo(x + w * 0.68, y + h * 0.56);
  ctx.lineTo(x + w * 0.68, y + h - 2);
  ctx.stroke();

  // Sunlit top cap
  const tg = ctx.createLinearGradient(x, y, x, y + h * 0.6);
  tg.addColorStop(0, '#f3ede3');
  tg.addColorStop(0.28, topCol);
  tg.addColorStop(1, frontCol);
  ctx.fillStyle = tg;
  roundRect(ctx, x, y, w, Math.max(14, h - 14), r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(42, 30, 22, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Warm top-left rim highlight
  ctx.strokeStyle = 'rgba(255, 248, 224, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y + 2);
  ctx.lineTo(x + w - r, y + 2);
  ctx.stroke();
  ctx.restore();
}

export function drawConnectedWallToCanvas(ctx, level, mask, width, height) {
  // mask bits: 1=N, 2=E, 4=S, 8=W
  ctx.clearRect(0, 0, width, height);
  const s = Math.min(width, height) / 64;
  ctx.save();
  ctx.scale(s, s);
  const lvl = Math.max(1, Math.min(5, level || 1));

  // Level material palettes: Timber-Stone -> Granite -> Iron-Slate -> Gilded Citadel -> Obsidian
  const palettes = [
    { top: '#dfd3be', front: '#9c8a72', side: '#6e5e4b', cap: '#efe6d5', trim: '#b8a282' },
    { top: '#cfd8dc', front: '#8496a0', side: '#54646d', cap: '#e7edf0', trim: '#90a4ae' },
    { top: '#a7b6c2', front: '#607280', side: '#3b4954', cap: '#cbd6de', trim: '#e0a93f' },
    { top: '#f7d972', front: '#c69324', side: '#8a600e', cap: '#fff0ab', trim: '#ffe680' },
    { top: '#596370', front: '#2c3440', side: '#151920', cap: '#8692a2', trim: '#ff7043' },
  ];
  const p = palettes[lvl - 1];

  const hasN = (mask & 1) !== 0;
  const hasE = (mask & 2) !== 0;
  const hasS = (mask & 4) !== 0;
  const hasW = (mask & 8) !== 0;
  const connections = (hasN ? 1 : 0) + (hasE ? 1 : 0) + (hasS ? 1 : 0) + (hasW ? 1 : 0);
  const isCorner = (hasN && hasE) || (hasE && hasS) || (hasS && hasW) || (hasW && hasN) || connections !== 2;

  // Soft cast ground shadow (sunlit top-left -> shadow bottom-right)
  ctx.fillStyle = 'rgba(18, 36, 14, 0.34)';
  ctx.fillRect(16, 22, 42, 34);
  if (hasE) ctx.fillRect(36, 28, 28, 26);
  if (hasW) ctx.fillRect(0, 28, 28, 26);
  if (hasN) ctx.fillRect(18, 0, 34, 34);
  if (hasS) ctx.fillRect(18, 32, 34, 32);

  // Horizontal connecting arms
  if (hasW) drawDetailedStoneBlock(ctx, -2, 16, 30, 36, p.top, p.front, p.side, 2);
  if (hasE) drawDetailedStoneBlock(ctx, 36, 16, 30, 36, p.top, p.front, p.side, 2);

  // Vertical connecting arms
  if (hasN) drawDetailedStoneBlock(ctx, 16, -2, 32, 36, p.top, p.front, p.side, 2);
  if (hasS) drawDetailedStoneBlock(ctx, 16, 30, 32, 36, p.top, p.front, p.side, 2);

  // Center fortified pillar / bastion on corners, ends, or standalone walls
  if (isCorner || connections === 0) {
    drawDetailedStoneBlock(ctx, 10, 10, 44, 44, p.top, p.front, p.side, 6);
    // Corner battlements (crenellations)
    [[12, 8], [40, 8], [12, 22], [40, 22]].forEach(([bx, by]) => {
      ctx.fillStyle = p.cap;
      roundRect(ctx, bx, by, 12, 10, 2.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(35, 25, 18, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });
    // Ornamental gold/iron stud for Lv3+
    if (lvl >= 3) {
      ctx.fillStyle = p.trim;
      ctx.beginPath();
      ctx.arc(32, 22, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(35,25,18,0.6)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  } else {
    // Smooth walkway crenellation on straight runs
    if (hasE && hasW) {
      drawDetailedStoneBlock(ctx, 0, 16, 64, 36, p.top, p.front, p.side, 2);
      ctx.fillStyle = p.cap;
      for (const bx of [6, 26, 46]) {
        roundRect(ctx, bx, 13, 12, 8, 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(35,25,18,0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    } else if (hasN && hasS) {
      drawDetailedStoneBlock(ctx, 16, 0, 32, 64, p.top, p.front, p.side, 2);
      ctx.fillStyle = p.cap;
      for (const by of [6, 26, 46]) {
        roundRect(ctx, 15, by, 8, 12, 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(35,25,18,0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

export function drawBuildingToCanvas(ctx, type, level, width, height, opts = {}) {
  ctx.clearRect(0, 0, width, height);
  if (type === 'wall') {
    drawConnectedWallToCanvas(ctx, level, opts.wallMask || 0, width, height);
    return;
  }

  const cx = width / 2;
  const cy = height / 2;
  const s = Math.min(width, height) / 140;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  const lvl = Math.max(1, Math.min(5, level || 1));

  if (type === 'barracks') {
    // Rich 3D-shaded military training hall with timber beams, shingled roof, shields, weapon rack & lantern
    drawShadow(ctx, 6, 40, 56, 22, 0.36);
    drawDetailedStoneBlock(ctx, -50, 2, 100, 46, '#d9cfc0', '#968470', '#635345', 9);
    // Warm cream/stone walls
    const wg = ctx.createLinearGradient(-42, -26, 42, 34);
    wg.addColorStop(0, '#eee2cc');
    wg.addColorStop(0.55, '#d5c2a6');
    wg.addColorStop(1, '#aa9276');
    ctx.fillStyle = wg;
    roundRect(ctx, -40, -22, 80, 52, 6);
    ctx.fill();
    ctx.strokeStyle = '#382315';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Timber corner posts & beams
    ctx.fillStyle = '#6d4428';
    ctx.fillRect(-40, -22, 8, 52);
    ctx.fillRect(32, -22, 8, 52);
    ctx.fillRect(-40, 4, 80, 6);
    ctx.strokeStyle = '#382315';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-40, -22, 8, 52);
    ctx.strokeRect(32, -22, 8, 52);

    // Open arched wooden doorway
    ctx.fillStyle = '#261409';
    ctx.beginPath();
    ctx.arc(0, 14, 13, Math.PI, 0);
    ctx.lineTo(13, 30);
    ctx.lineTo(-13, 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8b5e38';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Weapon rack beside doorway (spears + round shield)
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.arc(24, 19, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f1c40f';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.strokeStyle = '#cfd8dc';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-26, 28); ctx.lineTo(-22, 2);
    ctx.moveTo(-20, 28); ctx.lineTo(-17, 4);
    ctx.stroke();

    // Glowing amber wall lantern
    const lGlow = ctx.createRadialGradient(-16, 12, 1, -16, 12, 14);
    lGlow.addColorStop(0, 'rgba(255, 224, 102, 0.85)');
    lGlow.addColorStop(1, 'rgba(255, 224, 102, 0)');
    ctx.fillStyle = lGlow;
    ctx.beginPath(); ctx.arc(-16, 12, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.arc(-16, 12, 3.8, 0, Math.PI * 2); ctx.fill();

    // Sloped layered shingled burgundy roof
    const roofCol = lvl >= 4 ? '#6c2d8a' : lvl >= 3 ? '#1e5b96' : '#a92a22';
    const rg = ctx.createLinearGradient(-48, -56, 48, -8);
    rg.addColorStop(0, lvl >= 4 ? '#a155c4' : lvl >= 3 ? '#3b8ad1' : '#d64538');
    rg.addColorStop(0.5, roofCol);
    rg.addColorStop(1, '#4c1412');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(-52, -14);
    ctx.lineTo(0, -56);
    ctx.lineTo(52, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2d140c';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Shingle row arcs
    ctx.strokeStyle = 'rgba(40,12,8,0.32)';
    ctx.lineWidth = 1.6;
    for (const ry of [-22, -32, -42]) {
      const halfW = (ry + 56) * 1.15;
      ctx.beginPath();
      ctx.moveTo(-halfW, ry);
      ctx.lineTo(halfW, ry);
      ctx.stroke();
    }

    // Golden ridge trim
    ctx.strokeStyle = '#f4d03f';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-48, -16);
    ctx.lineTo(0, -53);
    ctx.lineTo(48, -16);
    ctx.stroke();

    // Crossed steel swords emblem on gable
    ctx.fillStyle = '#382315';
    ctx.beginPath(); ctx.arc(0, -28, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f4d03f'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = '#eef4f7'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, -21); ctx.lineTo(7, -35);
    ctx.moveTo(7, -21); ctx.lineTo(-7, -35);
    ctx.stroke();
  } else if (type === 'elixir_storage') {
    // Rich 3D crystal dome encased in ornate brass/iron cage filled with luminous purple elixir
    drawShadow(ctx, 5, 38, 50, 20, 0.34);
    drawDetailedStoneBlock(ctx, -46, 8, 92, 42, '#dcd5c9', '#948778', '#5e5245', 14);
    // Subtle magical underglow
    const mg = ctx.createRadialGradient(0, -6, 6, 0, -6, 48);
    mg.addColorStop(0, 'rgba(224, 64, 251, 0.45)');
    mg.addColorStop(1, 'rgba(224, 64, 251, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(0, -6, 48, 0, Math.PI * 2); ctx.fill();
    // Glass outer shell
    ctx.fillStyle = 'rgba(244, 232, 255, 0.52)';
    ctx.beginPath(); ctx.arc(0, -10, 38, 0, Math.PI * 2); ctx.fill();
    // Swirling luminous purple liquid
    const lg = ctx.createRadialGradient(-10, -22, 4, 0, -4, 36);
    lg.addColorStop(0, '#ff9ef5');
    lg.addColorStop(0.4, '#c23be8');
    lg.addColorStop(0.85, '#6a1b9a');
    lg.addColorStop(1, '#360a58');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(0, -8, 32, 0, Math.PI * 2); ctx.fill();
    // Floating bright sparkles inside liquid
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    [[-10, -12, 3.2], [8, -4, 4], [2, -22, 2.5], [-14, 4, 2.2]].forEach(([bx, by, br]) => {
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    });
    // Specular curved glass highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-6, -14, 22, Math.PI * 1.08, Math.PI * 1.56); ctx.stroke();
    // Ornate brass & iron cage ribs
    const metal = lvl >= 3 ? '#e8b93a' : '#78909c';
    ctx.strokeStyle = metal;
    ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.arc(0, -10, 37, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -10, 37, 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -10, 16, 37, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(30, 22, 16, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, -10, 40, 0, Math.PI * 2); ctx.stroke();
    // Crown finial on top
    ctx.fillStyle = '#e8b93a';
    roundRect(ctx, -14, -52, 28, 10, 4); ctx.fill(); ctx.stroke();
  } else if (type === 'wizard_tower') {
    // Detailed spiraling amethyst-and-slate stone arcane tower with floating cyan-violet orb
    drawShadow(ctx, 6, 42, 46, 18, 0.36);
    drawDetailedStoneBlock(ctx, -40, 10, 80, 38, '#b8a9cc', '#786490', '#483a5d', 14);
    const tg = ctx.createLinearGradient(-32, -32, 32, 34);
    tg.addColorStop(0, '#a389d4');
    tg.addColorStop(0.5, '#644499');
    tg.addColorStop(1, '#311b58');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-34, 34);
    ctx.lineTo(-22, -30);
    ctx.lineTo(22, -30);
    ctx.lineTo(34, 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1b0f30';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    // Spiraling stone ledge bands
    ctx.strokeStyle = '#e5b842';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-28, 8); ctx.quadraticCurveTo(0, 18, 28, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-24, -12); ctx.quadraticCurveTo(0, -2, 24, -12); ctx.stroke();
    // Gold balcony collar
    drawDetailedStoneBlock(ctx, -30, -34, 60, 18, '#f9dc7a', '#d6a122', '#8f6409', 6);
    // Luminous rune windows
    ctx.fillStyle = '#80e8ff';
    ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 18, 5, 0, Math.PI * 2); ctx.fill();
    // Floating glowing crystal orb aura
    const aura = ctx.createRadialGradient(0, -48, 3, 0, -48, 30);
    aura.addColorStop(0, 'rgba(255,255,255,0.95)');
    aura.addColorStop(0.35, 'rgba(64,196,255,0.85)');
    aura.addColorStop(0.7, 'rgba(138,43,226,0.45)');
    aura.addColorStop(1, 'rgba(138,43,226,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, -48, 30, 0, Math.PI * 2); ctx.fill();
    const og = ctx.createRadialGradient(-4, -52, 2, 0, -48, 16);
    og.addColorStop(0, '#ffffff');
    og.addColorStop(0.5, '#40c4ff');
    og.addColorStop(1, '#651fff');
    ctx.fillStyle = og;
    ctx.beginPath(); ctx.arc(0, -48, 16, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'air_defence') {
    // Detailed wooden-and-iron launch rack packed with vibrant red/cream sky rockets
    drawShadow(ctx, 5, 36, 44, 18, 0.34);
    drawDetailedStoneBlock(ctx, -40, 8, 80, 40, '#dfd6c8', '#988876', '#615344', 10);
    // Heavy oak & iron crate rack
    const cg = ctx.createLinearGradient(-28, -16, 28, 22);
    cg.addColorStop(0, '#a36b3f'); cg.addColorStop(1, '#5d3518');
    ctx.fillStyle = cg;
    roundRect(ctx, -28, -14, 56, 36, 6);
    ctx.fill(); ctx.strokeStyle = '#2d1a0c'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = '#546e7a';
    ctx.fillRect(-28, -2, 56, 5);
    ctx.fillRect(-28, 10, 56, 5);
    // Three vivid striped sky rockets pointing skyward
    [[-15, -42], [0, -54], [15, -42]].forEach(([rx, topY]) => {
      // Brass fins
      ctx.fillStyle = '#e5b842';
      ctx.beginPath(); ctx.moveTo(rx - 10, topY + 34); ctx.lineTo(rx - 5, topY + 22); ctx.lineTo(rx - 5, topY + 36); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(rx + 10, topY + 34); ctx.lineTo(rx + 5, topY + 22); ctx.lineTo(rx + 5, topY + 36); ctx.closePath(); ctx.fill();
      // Rocket body
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(rx - 6, topY + 14, 12, 26);
      ctx.fillStyle = '#d9362b';
      ctx.fillRect(rx - 6, topY + 22, 12, 7);
      ctx.strokeStyle = '#2a1c14'; ctx.lineWidth = 1.8;
      ctx.strokeRect(rx - 6, topY + 14, 12, 26);
      // Conical warhead
      ctx.fillStyle = '#e53935';
      ctx.beginPath(); ctx.moveTo(rx - 7.5, topY + 14); ctx.lineTo(rx, topY - 4); ctx.lineTo(rx + 7.5, topY + 14); ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  } else if (type === 'deco_statue') {
    drawShadow(ctx, 4, 34, 30, 12, 0.3);
    drawDetailedStoneBlock(ctx, -28, 8, 56, 36, '#f4f0e8', '#b8b0a4', '#7e766b', 8);
    // Gleaming golden knight statue
    const gg = ctx.createLinearGradient(-14, -42, 14, 14);
    gg.addColorStop(0, '#fff3a1'); gg.addColorStop(0.5, '#f1c40f'); gg.addColorStop(1, '#a97409');
    ctx.fillStyle = gg;
    ctx.strokeStyle = '#6e4a06'; ctx.lineWidth = 2;
    roundRect(ctx, -13, -24, 26, 38, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -34, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Shield
    ctx.beginPath(); ctx.ellipse(-14, -4, 9, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Raised broadsword
    ctx.fillStyle = '#fff9c4';
    ctx.fillRect(12, -56, 5, 42); ctx.strokeRect(12, -56, 5, 42);
  } else if (type === 'deco_tree') {
    drawShadow(ctx, 4, 28, 28, 12, 0.28);
    ctx.fillStyle = '#5d3a22'; ctx.fillRect(-7, 2, 14, 24);
    [['#144a19', 12, 34], ['#1f6b24', -8, 28], ['#389c3a', -26, 22]].forEach(([c, y, w]) => {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(-w, y + 8); ctx.lineTo(0, y - 24); ctx.lineTo(w, y + 8); ctx.closePath();
      ctx.fill(); ctx.strokeStyle = '#0f3613'; ctx.lineWidth = 1.6; ctx.stroke();
    });
  } else if (type === 'deco_banner') {
    drawShadow(ctx, 3, 30, 18, 8, 0.28);
    ctx.fillStyle = '#6d4428'; ctx.fillRect(-4, -44, 8, 74);
    ctx.fillStyle = '#e5b842'; ctx.beginPath(); ctx.arc(0, -47, 6.5, 0, Math.PI * 2); ctx.fill();
    const bg = ctx.createLinearGradient(0, -40, 34, -8);
    bg.addColorStop(0, '#e53935'); bg.addColorStop(1, '#8c1616');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(4, -40); ctx.lineTo(36, -33); ctx.lineTo(25, -20); ctx.lineTo(36, -7); ctx.lineTo(4, -2); ctx.closePath();
    ctx.fill(); ctx.strokeStyle = '#f4d03f'; ctx.lineWidth = 2.6; ctx.stroke();
  } else if (type === 'deco_lantern') {
    drawShadow(ctx, 3, 30, 16, 7, 0.25);
    const glow = ctx.createRadialGradient(0, -28, 3, 0, -28, 32);
    glow.addColorStop(0, 'rgba(255, 228, 120, 0.85)');
    glow.addColorStop(1, 'rgba(255, 228, 120, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -28, 32, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#37474f'; ctx.fillRect(-4, -22, 8, 52);
    ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(0, -28, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 2.2; ctx.stroke();
  } else if (type === 'hidden_trap') {
    ctx.fillStyle = 'rgba(72, 92, 100, 0.65)';
    ctx.beginPath(); ctx.ellipse(0, 4, 28, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f39c12'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
    const bg = ctx.createRadialGradient(-4, -2, 2, 0, 4, 14);
    bg.addColorStop(0, '#607d8b'); bg.addColorStop(1, '#1a2327');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 4, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5722'; ctx.beginPath(); ctx.arc(0, -11, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    // Fallback for any HD icon rendered into Canvas2D when outside Phaser
    drawDetailedStoneBlock(ctx, -38, -14, 76, 56, '#d9cfc0', '#968470', '#635345', 10);
  }

  ctx.restore();
}

export function drawTroopToCanvas(ctx, troopId, width, height) {
  ctx.clearRect(0, 0, width, height);
  const s = Math.min(width, height) / 64;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(s, s);

  if (troopId === 'warrior') {
    drawShadow(ctx, 0, 21, 15, 6);
    ctx.fillStyle = '#e67e22'; roundRect(ctx, -10, -4, 20, 20, 6); ctx.fill(); ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffcc99'; ctx.beginPath(); ctx.arc(0, -11, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f1c40f'; ctx.beginPath(); ctx.arc(0, -14, 10, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(-11, 5, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#eceff1'; ctx.fillRect(10, -15, 5, 23); ctx.fillStyle = '#f1c40f'; ctx.fillRect(7, 4, 11, 3);
  } else if (troopId === 'archer') {
    drawShadow(ctx, 0, 21, 13, 5);
    ctx.fillStyle = '#27ae60'; roundRect(ctx, -9, -4, 18, 20, 6); ctx.fill(); ctx.strokeStyle = '#145a32'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(0, -11, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2ecc71'; ctx.beginPath(); ctx.arc(0, -13, 10, Math.PI * 0.9, Math.PI * 0.1); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#d35400'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(10, 0, 11, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(13, -10); ctx.lineTo(13, 10); ctx.stroke();
  } else if (troopId === 'giant') {
    drawShadow(ctx, 0, 23, 21, 8);
    ctx.fillStyle = '#8d6e63'; roundRect(ctx, -16, -8, 32, 28, 10); ctx.fill(); ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#f39c12'; ctx.fillRect(-15, 8, 30, 5);
    ctx.fillStyle = '#ffab91'; ctx.beginPath(); ctx.arc(0, -15, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d35400'; ctx.beginPath(); ctx.arc(0, -10, 10, 0.1, Math.PI - 0.1); ctx.fill();
    ctx.fillStyle = '#ffab91'; ctx.beginPath(); ctx.arc(-18, 6, 7, 0, Math.PI * 2); ctx.arc(18, 6, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (troopId === 'wizard') {
    drawShadow(ctx, 0, 21, 14, 5);
    ctx.fillStyle = '#2980b9'; ctx.beginPath(); ctx.moveTo(-12, 18); ctx.lineTo(-8, -4); ctx.lineTo(8, -4); ctx.lineTo(12, 18); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#154360'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(0, -9, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f618d'; ctx.beginPath(); ctx.moveTo(-13, -11); ctx.lineTo(0, -28); ctx.lineTo(13, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#795548'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(13, 18); ctx.lineTo(13, -14); ctx.stroke();
    ctx.fillStyle = '#40c4ff'; ctx.beginPath(); ctx.arc(13, -16, 6, 0, Math.PI * 2); ctx.fill();
  } else if (troopId === 'knight') {
    drawShadow(ctx, 0, 21, 16, 7);
    ctx.fillStyle = '#b0bec5'; roundRect(ctx, -12, -4, 24, 22, 6); ctx.fill(); ctx.strokeStyle = '#263238'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(-5, -2, 10, 20);
    ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(0, -12, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#263238'; ctx.fillRect(-6, -13, 12, 3);
    ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.moveTo(-2, -22); ctx.quadraticCurveTo(6, -32, 12, -18); ctx.lineTo(0, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f1c40f'; ctx.beginPath(); ctx.moveTo(11, 14); ctx.lineTo(17, -24); ctx.lineTo(20, 14); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#7d6608'; ctx.lineWidth = 1.5; ctx.stroke();
  } else if (troopId === 'healer') {
    drawShadow(ctx, 0, 24, 14, 5, 0.2);
    ctx.fillStyle = '#fff9c4'; ctx.strokeStyle = '#f4d03f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(-15, -4, 12, 7, -0.45, 0, Math.PI * 2); ctx.ellipse(15, -4, 12, 7, 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-10, 14); ctx.lineTo(-6, -6); ctx.lineTo(6, -6); ctx.lineTo(10, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(0, -12, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(0, -24, 9, 3, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (troopId === 'dragon') {
    drawShadow(ctx, 0, 24, 22, 8, 0.22);
    ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#2d0a0a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(-28, -16); ctx.lineTo(-22, 8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(28, -16); ctx.lineTo(22, 8); ctx.lineTo(6, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.ellipse(0, 2, 13, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f39c12'; ctx.beginPath(); ctx.ellipse(0, 5, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(0, -12, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f9e79f';
    ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(-14, -28); ctx.lineTo(-3, -21); ctx.closePath();
    ctx.moveTo(8, -18); ctx.lineTo(14, -28); ctx.lineTo(3, -21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(-4, -13, 2.2, 0, Math.PI * 2); ctx.arc(4, -13, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

export function getBuildingIconUrl(type, level = 1) {
  if (HD_SET.has(type)) return `/assets/buildings/${type}.png`;
  if (type === 'deco_tree') return '/assets/props/pine_tree.png';
  const key = `b_${type}_${level}`;
  if (_iconCache.has(key)) return _iconCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  drawBuildingToCanvas(ctx, type, level, 96, 96, { wallMask: 10 });
  const url = canvas.toDataURL();
  _iconCache.set(key, url);
  return url;
}

export function getTroopIconUrl(troopId) {
  const key = `t_${troopId}`;
  if (_iconCache.has(key)) return _iconCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 72;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  drawTroopToCanvas(ctx, troopId, 72, 72);
  const url = canvas.toDataURL();
  _iconCache.set(key, url);
  return url;
}

export function computeWallMask(buildings, gx, gy) {
  let mask = 0;
  for (const b of buildings) {
    if (b.type !== 'wall' || b.destroyed) continue;
    if (b.gx === gx && b.gy === gy - 1) mask |= 1; // N
    if (b.gx === gx + 1 && b.gy === gy) mask |= 2; // E
    if (b.gx === gx && b.gy === gy + 1) mask |= 4; // S
    if (b.gx === gx - 1 && b.gy === gy) mask |= 8; // W
  }
  return mask;
}

export function ensurePhaserBuildingTexture(scene, type, level = 1, tileSize = 56, wallMask = 0) {
  // Prefer high-detail preloaded 3D-cartoon PNG sprites when available!
  if (HD_SET.has(type)) {
    const hdKey = `hd_bldg_${type}`;
    if (scene.textures.exists(hdKey)) return hdKey;
  }
  if (type === 'deco_tree' && scene.textures.exists('prop_pine_tree')) {
    return 'prop_pine_tree';
  }

  const key = type === 'wall' ? `wall_${level}_m${wallMask}` : `bldg_${type}_${level}`;
  if (scene.textures.exists(key)) return key;

  const sizes = { town_hall: 3, army_camp: 3, wall: 1, hidden_trap: 1, deco_tree: 1, deco_statue: 1, deco_banner: 1, deco_lantern: 1 };
  const gridSize = sizes[type] || 2;
  const px = type === 'wall' ? 68 : Math.round(gridSize * tileSize * 1.3);
  try {
    const texCanvas = scene.textures.createCanvas(key, px, px);
    if (texCanvas) {
      const ctx = texCanvas.getContext();
      drawBuildingToCanvas(ctx, type, level, px, px, { wallMask });
      texCanvas.refresh();
      return key;
    }
  } catch (err) {
    console.error('[KingdomClash] Failed to render texture:', key, err);
  }
  const gfx = scene.make.graphics({ x: 0, y: 0, add: false });
  gfx.fillStyle(0xc0392b, 1);
  gfx.fillRoundedRect(4, 4, px - 8, px - 8, 10);
  gfx.generateTexture(key, px, px);
  gfx.destroy();
  return key;
}

export function ensurePhaserTroopTexture(scene, troopId) {
  const key = `troop_${troopId}`;
  if (scene.textures.exists(key)) return key;
  const px = 64;
  try {
    const texCanvas = scene.textures.createCanvas(key, px, px);
    if (texCanvas) {
      const ctx = texCanvas.getContext();
      drawTroopToCanvas(ctx, troopId, px, px);
      texCanvas.refresh();
      return key;
    }
  } catch (err) {
    console.error('[KingdomClash] Failed to render troop texture:', key, err);
  }
  const gfx = scene.make.graphics({ x: 0, y: 0, add: false });
  gfx.fillStyle(0xe67e22, 1);
  gfx.fillCircle(px / 2, px / 2, px / 3);
  gfx.generateTexture(key, px, px);
  gfx.destroy();
  return key;
}

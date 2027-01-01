// Kingdom Clash — Premium Painted Natural Fantasy Valley Terrain Renderer
// Replaces flat checkerboard with organic sunlit meadow patches, dirt roads,
// cobblestone plazas, pebbles, wildflowers, animated river, and soft dappled light.
import {
  GRID_COLS,
  GRID_ROWS,
  TILE_SIZE,
  MAP_PAD_LEFT,
  MAP_PAD_TOP,
  WORLD_COLS,
  WORLD_ROWS,
  WORLD_WIDTH,
  WORLD_HEIGHT,
} from '../config.js';

export function gridToWorld(gx, gy, size = 1) {
  return {
    x: (MAP_PAD_LEFT + gx + size / 2) * TILE_SIZE,
    y: (MAP_PAD_TOP + gy + size / 2) * TILE_SIZE,
  };
}

export function worldToGrid(wx, wy) {
  return {
    gx: Math.floor(wx / TILE_SIZE) - MAP_PAD_LEFT,
    gy: Math.floor(wy / TILE_SIZE) - MAP_PAD_TOP,
  };
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawRoundedBlob(ctx, x, y, rx, ry, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.restore();
}

function buildPaintedTerrainTexture(scene, isBattle) {
  const key = isBattle ? 'terrain_battle_v2' : 'terrain_village_v2';
  if (scene.textures.exists(key)) return key;

  const tex = scene.textures.createCanvas(key, WORLD_WIDTH, WORLD_HEIGHT);
  const ctx = tex.getContext();
  const rand = seededRand(isBattle ? 7331 : 2026);

  // 1. Base rich valley grass gradient (warmer sunlit top-left -> cooler forest bottom-right)
  const bg = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  if (isBattle) {
    bg.addColorStop(0, '#5a943c');
    bg.addColorStop(0.5, '#4b8033');
    bg.addColorStop(1, '#3b6629');
  } else {
    bg.addColorStop(0, '#72b84b');
    bg.addColorStop(0.5, '#5ca13c');
    bg.addColorStop(1, '#447d2f');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 2. Soft organic meadow colour patches (eliminates flat checkerboard look!)
  const patchPalette = isBattle
    ? ['rgba(122,179,68,0.28)', 'rgba(65,112,42,0.26)', 'rgba(138,188,82,0.18)', 'rgba(54,92,34,0.24)']
    : ['rgba(150,214,88,0.28)', 'rgba(72,135,44,0.24)', 'rgba(176,222,96,0.20)', 'rgba(58,112,37,0.24)'];
  for (let i = 0; i < 160; i++) {
    const px = rand() * WORLD_WIDTH;
    const py = rand() * WORLD_HEIGHT;
    const rx = 50 + rand() * 140;
    const ry = 35 + rand() * 95;
    const col = patchPalette[Math.floor(rand() * patchPalette.length)];
    const g = ctx.createRadialGradient(px, py, 6, px, py, Math.max(rx, ry));
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(92,161,60,0)');
    ctx.fillStyle = g;
    drawRoundedBlob(ctx, px, py, rx, ry, rand() * Math.PI);
    ctx.fill();
  }

  // 3. Subtle warm clearing in the center buildable area so village pops brightly
  const gx0 = MAP_PAD_LEFT * TILE_SIZE;
  const gy0 = MAP_PAD_TOP * TILE_SIZE;
  const gw = GRID_COLS * TILE_SIZE;
  const gh = GRID_ROWS * TILE_SIZE;
  const clearingGrad = ctx.createRadialGradient(
    gx0 + gw * 0.5, gy0 + gh * 0.48, 80,
    gx0 + gw * 0.5, gy0 + gh * 0.48, gw * 0.62
  );
  clearingGrad.addColorStop(0, isBattle ? 'rgba(145,198,84,0.26)' : 'rgba(174,228,104,0.34)');
  clearingGrad.addColorStop(0.7, 'rgba(120,185,68,0.08)');
  clearingGrad.addColorStop(1, 'rgba(60,115,38,0)');
  ctx.fillStyle = clearingGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 4. Organic painted grass blade clusters across entire meadow
  for (let i = 0; i < 650; i++) {
    const bx = rand() * WORLD_WIDTH;
    const by = rand() * WORLD_HEIGHT;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(54, 102, 32, 0.34)' : 'rgba(166, 224, 96, 0.30)';
    ctx.lineWidth = 1.6 + rand() * 0.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx - 3, by - 5, bx - 5, by - 8 - rand() * 4);
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + 2, by - 6, bx + 4, by - 9 - rand() * 4);
    ctx.stroke();
  }

  // 5. Softly rounded natural forest edge / dirt path frame around buildable area
  ctx.save();
  ctx.strokeStyle = isBattle ? 'rgba(58, 92, 40, 0.25)' : 'rgba(72, 118, 42, 0.22)';
  ctx.lineWidth = 10;
  ctx.setLineDash([18, 14]);
  ctx.strokeRect(gx0, gy0, gw, gh);
  ctx.restore();

  // 6. Winding natural dirt roads & cobblestone Town Hall plaza (village mode)
  const riverY = (MAP_PAD_TOP + GRID_ROWS + 1.35) * TILE_SIZE;
  const bridgeX = (MAP_PAD_LEFT + GRID_COLS / 2) * TILE_SIZE;

  if (!isBattle) {
    const plaza = gridToWorld(8, 8, 3);
    const drawDirtStroke = (x1, y1, x2, y2, width) => {
      // Soft grass-to-dirt outer blend
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(154, 130, 82, 0.38)';
      ctx.lineWidth = width + 22;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      // Main packed dirt path
      ctx.strokeStyle = 'rgba(202, 169, 114, 0.86)';
      ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      // Sunlit center highlight
      ctx.strokeStyle = 'rgba(226, 200, 148, 0.5)';
      ctx.lineWidth = width * 0.45;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.restore();
    };

    // Main avenue from wooden bridge through gate up to Town Hall
    drawDirtStroke(bridgeX, riverY - 26, bridgeX, plaza.y + 42, 56);
    // Horizontal cross-avenues inside compound
    drawDirtStroke(gx0 + 5.1 * TILE_SIZE, plaza.y + 104, gx0 + 14.9 * TILE_SIZE, plaza.y + 104, 34);
    drawDirtStroke(gx0 + 5.1 * TILE_SIZE, plaza.y - 102, gx0 + 14.9 * TILE_SIZE, plaza.y - 102, 26);
    drawDirtStroke(gx0 + 7.6 * TILE_SIZE, plaza.y - 102, gx0 + 7.6 * TILE_SIZE, plaza.y + 104, 24);
    drawDirtStroke(gx0 + 12.2 * TILE_SIZE, plaza.y - 102, gx0 + 12.2 * TILE_SIZE, plaza.y + 104, 24);

    // Ornate rounded cobblestone Town Hall courtyard plaza
    const pGrad = ctx.createRadialGradient(plaza.x, plaza.y, 18, plaza.x, plaza.y, 128);
    pGrad.addColorStop(0, '#d8c39e');
    pGrad.addColorStop(0.75, '#bfa57c');
    pGrad.addColorStop(1, 'rgba(166, 138, 96, 0)');
    ctx.fillStyle = pGrad;
    drawRoundedBlob(ctx, plaza.x, plaza.y + 4, 128, 108);
    ctx.fill();

    // Subtle cobblestone pavers along the road & plaza
    for (let i = 0; i < 95; i++) {
      const rx = bridgeX + (rand() - 0.5) * 34;
      const ry = plaza.y + 92 + rand() * (riverY - plaza.y - 135);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(232,222,200,0.62)' : 'rgba(182,168,142,0.55)';
      drawRoundedBlob(ctx, rx, ry, 7 + rand() * 8, 4.5 + rand() * 4, rand() * 0.6);
      ctx.fill();
    }
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const rr = 82 + (rand() - 0.5) * 14;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(222,210,185,0.58)' : 'rgba(176,162,138,0.52)';
      drawRoundedBlob(ctx, plaza.x + Math.cos(ang) * rr, plaza.y + Math.sin(ang) * (rr * 0.8), 9, 6, ang);
      ctx.fill();
    }
  }

  // 7. Delicate painted wildflowers, clover patches & tiny stones
  const flowerCols = ['#fff59d', '#ffffff', '#f8bbd0', '#ffe082', '#b3e5fc'];
  for (let i = 0; i < 120; i++) {
    const fx = rand() * WORLD_WIDTH;
    const fy = rand() * WORLD_HEIGHT;
    if (fy > riverY - 45 && fy < riverY + 66) continue;
    if (rand() > 0.35) {
      // Wildflower cluster
      const col = flowerCols[Math.floor(rand() * flowerCols.length)];
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(fx, fy, 2.4 + rand() * 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f9a825';
      ctx.beginPath(); ctx.arc(fx, fy, 1.0, 0, Math.PI * 2); ctx.fill();
    } else {
      // Small mossy meadow pebble
      ctx.fillStyle = 'rgba(40, 62, 32, 0.25)';
      drawRoundedBlob(ctx, fx + 1, fy + 2, 5, 3); ctx.fill();
      ctx.fillStyle = '#9aa8a4';
      drawRoundedBlob(ctx, fx, fy, 4.5, 2.8); ctx.fill();
      ctx.fillStyle = '#cfd8dc';
      drawRoundedBlob(ctx, fx - 1, fy - 0.8, 2.2, 1.3); ctx.fill();
    }
  }

  // 8. Layered meandering river with sandy bank, shallow turquoise & deep blue center
  const traceRiver = (yOff) => {
    ctx.beginPath();
    ctx.moveTo(0, riverY + yOff - 40);
    for (let x = 0; x <= WORLD_WIDTH; x += 48) {
      ctx.lineTo(x, riverY + yOff - 36 + Math.sin(x * 0.0072) * 16);
    }
    ctx.lineTo(WORLD_WIDTH, riverY + yOff + 68);
    for (let x = WORLD_WIDTH; x >= 0; x -= 48) {
      ctx.lineTo(x, riverY + yOff + 64 + Math.sin(x * 0.0072 + 0.45) * 16);
    }
    ctx.closePath();
  };

  // Sandy bank
  traceRiver(0);
  ctx.fillStyle = '#cbb07c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(112, 92, 52, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Outer shallow turquoise water
  traceRiver(0);
  ctx.save();
  ctx.clip();
  const wGrad = ctx.createLinearGradient(0, riverY - 36, 0, riverY + 62);
  wGrad.addColorStop(0, '#6ed8e8');
  wGrad.addColorStop(0.28, '#29a8d8');
  wGrad.addColorStop(0.55, '#197bbd');
  wGrad.addColorStop(0.82, '#2aa8d8');
  wGrad.addColorStop(1, '#7de0ec');
  ctx.fillStyle = wGrad;
  ctx.fillRect(0, riverY - 60, WORLD_WIDTH, 150);

  // Foam shoreline streaks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 32) {
    const yy = riverY - 29 + Math.sin(x * 0.0072) * 16;
    if (x === 0) ctx.moveTo(x, yy);
    else ctx.lineTo(x, yy);
  }
  ctx.stroke();
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 32) {
    const yy = riverY + 57 + Math.sin(x * 0.0072 + 0.45) * 16;
    if (x === 0) ctx.moveTo(x, yy);
    else ctx.lineTo(x, yy);
  }
  ctx.stroke();
  ctx.restore();

  // 9. Detailed shaded wooden arched bridge with side rails & brass lanterns
  ctx.fillStyle = 'rgba(18, 42, 62, 0.36)';
  ctx.fillRect(bridgeX - 54, riverY - 32, 118, 112);
  ctx.fillStyle = '#5d3a22';
  ctx.fillRect(bridgeX - 60, riverY - 40, 120, 108);
  for (let py = riverY - 34; py < riverY + 62; py += 12) {
    ctx.fillStyle = py % 24 === 0 ? '#9e6b43' : '#8c5c36';
    ctx.fillRect(bridgeX - 52, py, 104, 10);
    ctx.fillStyle = 'rgba(255,224,180,0.22)';
    ctx.fillRect(bridgeX - 52, py, 104, 2);
  }
  // Wooden side balustrades
  ctx.fillStyle = '#4e2f1a';
  ctx.fillRect(bridgeX - 60, riverY - 44, 10, 116);
  ctx.fillRect(bridgeX + 50, riverY - 44, 10, 116);
  // Warm golden bridge lantern posts
  [[-55, -40], [55, -40], [-55, 64], [55, 64]].forEach(([dx, dy]) => {
    const lx = bridgeX + dx;
    const ly = riverY + dy;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 22);
    glow.addColorStop(0, 'rgba(255, 224, 102, 0.72)');
    glow.addColorStop(1, 'rgba(255, 224, 102, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.arc(lx, ly, 5.5, 0, Math.PI * 2); ctx.fill();
  });

  // 10. Subtle warm sunlit atmospheric vignette
  const sun = ctx.createRadialGradient(WORLD_WIDTH * 0.2, WORLD_HEIGHT * 0.14, 40, WORLD_WIDTH * 0.2, WORLD_HEIGHT * 0.14, WORLD_WIDTH * 0.85);
  sun.addColorStop(0, 'rgba(255, 248, 204, 0.14)');
  sun.addColorStop(0.55, 'rgba(255, 248, 204, 0)');
  sun.addColorStop(1, 'rgba(18, 40, 16, 0.18)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  tex.refresh();
  return key;
}

export function createEnvironmentLayer(scene, options = {}) {
  const isBattle = Boolean(options.isBattle);
  const terrainKey = buildPaintedTerrainTexture(scene, isBattle);
  const terrainImg = scene.add.image(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, terrainKey);
  terrainImg.setDepth(0);

  const riverY = (MAP_PAD_TOP + GRID_ROWS + 1.35) * TILE_SIZE;
  const rand = seededRand(isBattle ? 90210 : 42069);

  // Place lush forest border using generated 3D-cartoon tree sprites if loaded, else rich painted fallback
  const hasOak = scene.textures.exists('prop_oak_tree');
  const hasPine = scene.textures.exists('prop_pine_tree');
  const decoGfx = scene.add.graphics().setDepth(2);

  for (let r = 0; r < WORLD_ROWS; r++) {
    for (let c = 0; c < WORLD_COLS; c++) {
      const insideGrid =
        c >= MAP_PAD_LEFT && c < MAP_PAD_LEFT + GRID_COLS &&
        r >= MAP_PAD_TOP && r < MAP_PAD_TOP + GRID_ROWS;
      if (insideGrid) continue;
      const wx = (c + 0.5) * TILE_SIZE + (rand() - 0.5) * 18;
      const wy = (r + 0.5) * TILE_SIZE + (rand() - 0.5) * 18;
      if (wy > riverY - 52 && wy < riverY + 76) continue;
      if (rand() < 0.22) continue;

      if (rand() > 0.22) {
        const useOak = rand() > 0.45;
        // Soft natural contact shadow
        decoGfx.fillStyle(0x1b3314, 0.3);
        decoGfx.fillEllipse(wx + 5, wy + 18, 42, 16);

        if ((useOak && hasOak) || (!useOak && hasPine)) {
          const sp = scene.add.image(wx, wy + 2, useOak ? 'prop_oak_tree' : 'prop_pine_tree');
          const sc = 0.42 + rand() * 0.22;
          sp.setScale(sc);
          sp.setFlipX(rand() > 0.5);
          sp.setDepth(6 + wy * 0.08);
        } else {
          // Layered lush painted fallback tree
          decoGfx.fillStyle(0x5d4037, 1);
          decoGfx.fillRect(wx - 4, wy + 2, 8, 16);
          if (useOak) {
            decoGfx.fillStyle(0x1b5e20, 1); decoGfx.fillCircle(wx + 2, wy - 4, 20);
            decoGfx.fillStyle(0x2e7d32, 1); decoGfx.fillCircle(wx, wy - 8, 18);
            decoGfx.fillStyle(0x55a838, 1); decoGfx.fillCircle(wx - 6, wy - 12, 11);
          } else {
            decoGfx.fillStyle(0x154d1b, 1); decoGfx.fillTriangle(wx - 20, wy + 8, wx, wy - 24, wx + 20, wy + 8);
            decoGfx.fillStyle(0x246b28, 1); decoGfx.fillTriangle(wx - 15, wy - 4, wx, wy - 32, wx + 15, wy - 4);
            decoGfx.fillStyle(0x3a943c, 1); decoGfx.fillTriangle(wx - 9, wy - 14, wx, wy - 36, wx + 9, wy - 14);
          }
        }
      } else {
        // Detailed shaded boulder cluster + bush
        decoGfx.fillStyle(0x1d3616, 0.28);
        decoGfx.fillEllipse(wx + 3, wy + 10, 32, 13);
        decoGfx.fillStyle(0x607d8b, 1); decoGfx.fillCircle(wx, wy + 2, 12);
        decoGfx.fillStyle(0x90a4ae, 1); decoGfx.fillCircle(wx - 3, wy - 2, 8);
        decoGfx.fillStyle(0xcfd8dc, 0.7); decoGfx.fillCircle(wx - 5, wy - 5, 4);
        decoGfx.fillStyle(0x546e7a, 1); decoGfx.fillCircle(wx + 10, wy + 6, 7);
        // Little mossy bush tuft
        decoGfx.fillStyle(0x2e7d32, 1); decoGfx.fillCircle(wx - 12, wy + 7, 7);
        decoGfx.fillStyle(0x55a838, 1); decoGfx.fillCircle(wx - 14, wy + 4, 4.5);
      }
    }
  }

  // Animated water shimmer ripples
  const sparkles = [];
  if (options.graphicsQuality !== 'low') {
    for (let i = 0; i < 18; i++) {
      const sp = scene.add.ellipse(
        rand() * WORLD_WIDTH,
        riverY + (rand() - 0.5) * 48,
        22 + rand() * 22,
        3.5,
        0xe0f7fa,
        0.58
      );
      sp.setDepth(1);
      sparkles.push(sp);
    }
    scene.tweens.add({
      targets: sparkles,
      x: '+=58',
      alpha: 0.14,
      duration: 2800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  return { terrainImg, decoGfx, sparkles };
}

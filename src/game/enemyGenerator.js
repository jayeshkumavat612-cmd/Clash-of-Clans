// Enemy Village Generator — Handcrafted layouts scaled by difficulty tier
import { BUILDING_DEFS, DIFFICULTY_TIERS } from './config.js';

function makeBuilding(id, type, level, gx, gy) {
  const def = BUILDING_DEFS[type];
  const lvl = Math.max(1, Math.min(level, def.maxLevel));
  const hp = def.levels[lvl - 1].hp;
  return {
    id,
    type,
    level: lvl,
    gx,
    gy,
    size: def.size,
    hp,
    maxHp: hp,
    destroyed: false,
    triggered: false,
  };
}

function addWallRing(list, x0, y0, x1, y1, level, gapCoords = []) {
  let idx = list.length;
  const gapSet = new Set(gapCoords.map(([x, y]) => `${x},${y}`));
  for (let x = x0; x <= x1; x++) {
    if (!gapSet.has(`${x},${y0}`)) list.push(makeBuilding(`ew_${idx++}`, 'wall', level, x, y0));
    if (!gapSet.has(`${x},${y1}`)) list.push(makeBuilding(`ew_${idx++}`, 'wall', level, x, y1));
  }
  for (let y = y0 + 1; y < y1; y++) {
    if (!gapSet.has(`${x0},${y}`)) list.push(makeBuilding(`ew_${idx++}`, 'wall', level, x0, y));
    if (!gapSet.has(`${x1},${y}`)) list.push(makeBuilding(`ew_${idx++}`, 'wall', level, x1, y));
  }
}

export function generateEnemyBase(tierId = 'easy', seedOffset = 0) {
  const tier = DIFFICULTY_TIERS.find((t) => t.id === tierId) || DIFFICULTY_TIERS[0];
  const jitter = () => (seedOffset === 0 ? 0 : Math.floor((Math.sin(seedOffset * 12.9898) * 43758.5453) % 2));
  const buildings = [];
  let i = 1;
  const push = (type, lvl, gx, gy) => buildings.push(makeBuilding(`eb_${i++}`, type, lvl, gx, gy));

  if (tierId === 'easy') {
    push('town_hall', 1, 8, 8);
    push('gold_mine', 1, 5, 7);
    push('gold_mine', 1, 12, 7);
    push('elixir_collector', 1, 5, 11);
    push('gold_storage', 1, 12, 11);
    push('cannon', 1, 8, 12);
    push('archer_tower', 1, 9, 5);
    push('hidden_trap', 1, 7, 13);
    push('deco_banner', 1, 7, 8);
    push('deco_banner', 1, 11, 8);
    // Partial friendly wall
    addWallRing(buildings, 7, 7, 11, 11, 1, [[9, 11], [10, 11], [7, 7], [11, 7]]);
  } else if (tierId === 'medium') {
    push('town_hall', 2, 8, 8);
    push('gold_mine', 2, 4, 6);
    push('elixir_collector', 2, 14, 6);
    push('gold_storage', 2, 6, 9);
    push('elixir_storage', 2, 12, 9);
    push('barracks', 2, 5, 13);
    push('cannon', 2, 8, 12);
    push('cannon', 2, 9, 5);
    push('archer_tower', 2, 12, 12);
    push('mortar', 1, 6, 5);
    push('hidden_trap', 1, 9, 14);
    push('hidden_trap', 1, 11, 7);
    addWallRing(buildings, 5, 7, 14, 11, 2, [[5, 7], [14, 7], [9, 11]]);
  } else if (tierId === 'hard') {
    push('town_hall', 3, 8, 8);
    push('gold_mine', 3, 3, 5);
    push('elixir_collector', 3, 15, 5);
    push('gold_storage', 3, 6, 8);
    push('elixir_storage', 3, 12, 8);
    push('army_camp', 2, 3, 12);
    push('barracks', 3, 14, 12);
    push('cannon', 3, 8, 12);
    push('cannon', 3, 10, 5);
    push('archer_tower', 3, 5, 10);
    push('archer_tower', 3, 13, 10);
    push('mortar', 2, 7, 5);
    push('wizard_tower', 1, 11, 12);
    push('air_defence', 2, 6, 12);
    push('hidden_trap', 2, 9, 14);
    push('hidden_trap', 2, 4, 9);
    push('hidden_trap', 2, 15, 9);
    addWallRing(buildings, 5, 4, 14, 14, 3, [[9, 14], [10, 4]]);
  } else if (tierId === 'expert') {
    push('town_hall', 4, 8, 8);
    push('gold_storage', 4, 6, 6);
    push('elixir_storage', 4, 12, 6);
    push('gold_mine', 4, 2, 8);
    push('elixir_collector', 4, 16, 8);
    push('barracks', 4, 3, 14);
    push('laboratory', 3, 15, 14);
    push('cannon', 4, 8, 12);
    push('cannon', 4, 8, 5);
    push('cannon', 4, 12, 10);
    push('archer_tower', 4, 5, 10);
    push('archer_tower', 4, 12, 12);
    push('mortar', 3, 6, 12);
    push('mortar', 3, 10, 5);
    push('wizard_tower', 2, 5, 7);
    push('wizard_tower', 2, 13, 7);
    push('air_defence', 3, 6, 9);
    push('air_defence', 3, 11, 8);
    push('hidden_trap', 2, 9, 15);
    push('hidden_trap', 2, 4, 6);
    push('hidden_trap', 2, 15, 6);
    push('hidden_trap', 2, 9, 3);
    addWallRing(buildings, 4, 4, 14, 14, 4, [[9, 14], [10, 4]]);
  } else {
    // Legendary — Dragon's Peak
    push('town_hall', 5, 8, 8);
    push('gold_storage', 5, 6, 6);
    push('elixir_storage', 5, 12, 6);
    push('gold_mine', 5, 2, 4);
    push('elixir_collector', 5, 16, 4);
    push('gold_mine', 5, 2, 14);
    push('elixir_collector', 5, 16, 14);
    push('cannon', 5, 8, 12);
    push('cannon', 5, 10, 12);
    push('cannon', 5, 9, 5);
    push('archer_tower', 5, 5, 11);
    push('archer_tower', 5, 13, 11);
    push('archer_tower', 5, 5, 7);
    push('archer_tower', 5, 13, 7);
    push('mortar', 4, 7, 5);
    push('mortar', 4, 11, 5);
    push('wizard_tower', 3, 6, 9);
    push('wizard_tower', 3, 12, 9);
    push('air_defence', 4, 8, 11);
    push('air_defence', 4, 10, 6);
    push('hidden_trap', 3, 9, 15);
    push('hidden_trap', 3, 4, 10);
    push('hidden_trap', 3, 15, 10);
    push('hidden_trap', 3, 9, 3);
    addWallRing(buildings, 4, 4, 15, 14, 5, []);
  }

  // Filter out any accidental overlap keeping earlier priority buildings
  const accepted = [];
  for (const b of buildings) {
    if (b.gx < 1 || b.gy < 1 || b.gx + b.size > 19 || b.gy + b.size > 19) continue;
    const overlap = accepted.some((o) => b.gx < o.gx + o.size && b.gx + b.size > o.gx && b.gy < o.gy + o.size && b.gy + b.size > o.gy);
    if (!overlap) accepted.push(b);
  }

  const baseGold = Math.round((750 + jitter() * 80) * tier.lootMult);
  const baseElixir = Math.round((700 + jitter() * 70) * tier.lootMult);

  return {
    id: `${tier.id}_${seedOffset}`,
    tierId: tier.id,
    name: tier.name,
    difficulty: tier.difficulty,
    difficultyColor: tier.color,
    thLevel: tier.thLevel,
    trophyWin: tier.trophyWin,
    trophyLose: tier.trophyLose,
    bonusGems: tier.bonusGems,
    maxGold: baseGold,
    maxElixir: baseElixir,
    buildings: accepted,
  };
}

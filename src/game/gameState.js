// Kingdom Clash — Central Game State Engine & Economy Logic
import {
  GRID_COLS,
  GRID_ROWS,
  BUILDING_DEFS,
  TROOP_DEFS,
  SPELL_DEFS,
  ACHIEVEMENT_DEFS,
  MISSION_DEFS,
  DAILY_REWARDS,
  PLAYER_XP_FOR_LEVEL,
  getTroopStats,
  gemCostForSeconds,
} from './config.js';
import { saveGameSync, loadGameSync, clearSave } from './storage.js';

let _idCounter = 1;
export function nextUid(prefix = 'b') {
  return `${prefix}_${Date.now().toString(36)}_${(_idCounter++).toString(36)}`;
}

export function createInitialState() {
  const now = Date.now();
  // Build a complete protective wall ring surrounding the main village (x: 4..15, y: 4..15)
  // with a scenic front south entrance gate (x: 9..10, y: 15) leading to the main bridge road.
  const walls = [];
  let wi = 1;
  for (let x = 4; x <= 15; x++) {
    walls.push({ id: `w_${wi++}`, type: 'wall', level: 1, gx: x, gy: 4, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 });
    if (x !== 9 && x !== 10) {
      walls.push({ id: `w_${wi++}`, type: 'wall', level: 1, gx: x, gy: 15, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 });
    }
  }
  for (let y = 5; y <= 14; y++) {
    walls.push({ id: `w_${wi++}`, type: 'wall', level: 1, gx: 4, gy: y, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 });
    walls.push({ id: `w_${wi++}`, type: 'wall', level: 1, gx: 15, gy: y, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 });
  }

  return {
    player: {
      name: 'Commander',
      level: 1,
      xp: 0,
      trophies: 120,
      clanId: null,
      clanName: null,
      avatar: 'crown',
    },
    resources: {
      gold: 1500,
      elixir: 1300,
      gems: 150,
    },
    buildings: [
      // Complete starter kingdom compound (zero overlaps, balanced layout)
      { id: 'th_start', type: 'town_hall', level: 2, gx: 8, gy: 8, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'gm_start', type: 'gold_mine', level: 1, gx: 5, gy: 8, rot: 0, buildEnd: 0, buildStart: 0, stored: 120, lastCollectAt: now },
      { id: 'ec_start', type: 'elixir_collector', level: 1, gx: 12, gy: 8, rot: 0, buildEnd: 0, buildStart: 0, stored: 120, lastCollectAt: now },
      { id: 'gs_start', type: 'gold_storage', level: 1, gx: 5, gy: 5, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'es_start', type: 'elixir_storage', level: 1, gx: 12, gy: 5, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'bk_start', type: 'barracks', level: 1, gx: 5, gy: 12, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'ac_start', type: 'army_camp', level: 1, gx: 12, gy: 12, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'cn_start', type: 'cannon', level: 1, gx: 8, gy: 12, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'at_start', type: 'archer_tower', level: 1, gx: 9, gy: 5, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      // Surrounding village perimeter walls
      ...walls,
      // Starter decorations inside & outside the village
      { id: 'd_1', type: 'deco_banner', level: 1, gx: 8, gy: 16, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'd_2', type: 'deco_banner', level: 1, gx: 11, gy: 16, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'd_3', type: 'deco_lantern', level: 1, gx: 7, gy: 9, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'd_4', type: 'deco_lantern', level: 1, gx: 11, gy: 9, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'd_fount', type: 'deco_fountain', level: 1, gx: 16, gy: 9, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'd_5', type: 'deco_tree', level: 1, gx: 2, gy: 3, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'd_6', type: 'deco_tree', level: 1, gx: 17, gy: 3, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'd_7', type: 'deco_tree', level: 1, gx: 2, gy: 16, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'd_8', type: 'deco_tree', level: 1, gx: 17, gy: 16, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'd_9', type: 'deco_tree', level: 1, gx: 1, gy: 9, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
      { id: 'd_10', type: 'deco_tree', level: 1, gx: 18, gy: 13, rot: 0, buildEnd: 0, buildStart: 0, stored: 0 },
    ],
    army: {
      warrior: 8,
      archer: 6,
      giant: 0,
      wizard: 0,
      knight: 0,
      healer: 0,
      dragon: 0,
    },
    troopLevels: {
      warrior: 1,
      archer: 1,
      giant: 1,
      wizard: 1,
      knight: 1,
      healer: 1,
      dragon: 1,
    },
    spells: {
      heal: 0,
      rage: 0,
      lightning: 0,
    },
    trainingQueue: [], // [{ id, troopId, endTime, duration }]
    spellQueue: [],    // [{ id, spellId, endTime, duration }]
    activeResearch: null, // { troopId, targetLevel, endTime, duration }
    stats: {
      goldMinesBuilt: 1,
      goldCollected: 0,
      elixirCollected: 0,
      warriorsTrained: 8,
      troopsTrained: 14,
      battlesWon: 0,
      battlesPlayed: 0,
      buildingsDestroyed: 0,
      threeStarWins: 0,
      upgradesCompleted: 0,
    },
    claimedAchievements: [],
    claimedMissions: [],
    dailyReward: {
      streak: 0,
      lastClaimDate: null, // 'YYYY-MM-DD'
    },
    settings: {
      soundEnabled: true,
      musicEnabled: true,
      graphicsQuality: 'high', // 'low' | 'medium' | 'high'
    },
    lastSavedAt: now,
    lastTickAt: now,
  };
}

export function getTownHallLevel(state) {
  const th = state.buildings.find((b) => b.type === 'town_hall');
  return th ? th.level : 1;
}

export function getStorageCapacities(state) {
  let goldCap = 0;
  let elixirCap = 0;
  for (const b of state.buildings) {
    const def = BUILDING_DEFS[b.type];
    if (!def) continue;
    const lvlData = def.levels[Math.min(b.level - 1, def.levels.length - 1)];
    // Completed buildings contribute full capacity; upgrading buildings keep prior level
    const effLevel = b.buildEnd > 0 && b.level === 1 && !b.isUpgrading ? 0 : b.level;
    if (effLevel <= 0) continue;
    const data = b.isUpgrading ? def.levels[Math.max(0, b.level - 2)] : lvlData;
    if (data.goldCap) goldCap += data.goldCap;
    if (data.elixirCap) elixirCap += data.elixirCap;
  }
  return { goldCap: Math.max(1000, goldCap), elixirCap: Math.max(1000, elixirCap) };
}

export function getArmyCapacity(state) {
  let cap = 0;
  for (const b of state.buildings) {
    if (b.type === 'army_camp') {
      const def = BUILDING_DEFS.army_camp;
      if (b.buildEnd > 0 && !b.isUpgrading) continue;
      const lvlIdx = Math.max(0, Math.min(b.level - 1, def.levels.length - 1));
      cap += def.levels[lvlIdx].housing || 0;
    }
  }
  return Math.max(15, cap);
}

export function getArmyUsed(state) {
  let used = 0;
  for (const [tid, count] of Object.entries(state.army || {})) {
    const def = TROOP_DEFS[tid];
    if (def) used += def.housing * (count || 0);
  }
  return used;
}

export function getQueuedHousing(state) {
  let used = 0;
  for (const item of state.trainingQueue || []) {
    const def = TROOP_DEFS[item.troopId];
    if (def) used += def.housing;
  }
  return used;
}

export function getMaxBarracksLevel(state) {
  let maxLvl = 0;
  for (const b of state.buildings) {
    if (b.type === 'barracks') {
      const lvl = b.buildEnd > 0 && !b.isUpgrading ? 0 : b.level;
      if (lvl > maxLvl) maxLvl = lvl;
    }
  }
  return maxLvl;
}

export function getBarracksSpeedMult(state) {
  let total = 0;
  for (const b of state.buildings) {
    if (b.type === 'barracks' && (b.buildEnd <= 0 || b.isUpgrading)) {
      const lvl = Math.max(1, Math.min(b.level, BUILDING_DEFS.barracks.levels.length));
      total += BUILDING_DEFS.barracks.levels[lvl - 1].speedMult || 1;
    }
  }
  return Math.max(1, total);
}

export function getLabLevel(state) {
  const lab = state.buildings.find((b) => b.type === 'laboratory');
  if (!lab) return 0;
  if (lab.buildEnd > 0 && !lab.isUpgrading) return 0;
  return lab.level;
}

export function getSpellFactoryInfo(state) {
  const sf = state.buildings.find((b) => b.type === 'spell_factory');
  if (!sf || (sf.buildEnd > 0 && !sf.isUpgrading)) return { level: 0, spellCap: 0 };
  const lvlData = BUILDING_DEFS.spell_factory.levels[Math.min(sf.level - 1, BUILDING_DEFS.spell_factory.levels.length - 1)];
  return { level: sf.level, spellCap: lvlData.spellCap || 0 };
}

export function getSpellsUsed(state) {
  return Object.values(state.spells || {}).reduce((a, b) => a + (b || 0), 0);
}

export function getMetricValue(state, metric) {
  switch (metric) {
    case 'townHallLevel':
      return getTownHallLevel(state);
    case 'defenseCount':
      return state.buildings.filter((b) => BUILDING_DEFS[b.type]?.category === 'defence' && !BUILDING_DEFS[b.type]?.isWall && !BUILDING_DEFS[b.type]?.isTrap).length;
    case 'goldMinesBuilt':
      return Math.max(state.stats.goldMinesBuilt || 0, state.buildings.filter((b) => b.type === 'gold_mine').length);
    default:
      return state.stats[metric] || 0;
  }
}

export function isPlacementValid(buildings, type, gx, gy, ignoreId = null) {
  const def = BUILDING_DEFS[type];
  if (!def) return false;
  const size = def.size;
  if (gx < 0 || gy < 0 || gx + size > GRID_COLS || gy + size > GRID_ROWS) return false;
  for (const b of buildings) {
    if (b.id === ignoreId) continue;
    const bDef = BUILDING_DEFS[b.type];
    if (!bDef) continue;
    const bs = bDef.size;
    const overlap = gx < b.gx + bs && gx + size > b.gx && gy < b.gy + bs && gy + size > b.gy;
    if (overlap) return false;
  }
  return true;
}

export function findOpenSpot(buildings, type) {
  const def = BUILDING_DEFS[type];
  if (!def) return null;
  const cx = Math.floor(GRID_COLS / 2 - def.size / 2);
  const cy = Math.floor(GRID_ROWS / 2 - def.size / 2);
  for (let radius = 0; radius < GRID_COLS; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
        const gx = cx + dx;
        const gy = cy + dy;
        if (isPlacementValid(buildings, type, gx, gy)) return { gx, gy };
      }
    }
  }
  return null;
}

export function addXp(state, amount) {
  if (!amount || amount <= 0) return state;
  let xp = state.player.xp + amount;
  let level = state.player.level;
  let leveledUp = false;
  while (xp >= PLAYER_XP_FOR_LEVEL(level)) {
    xp -= PLAYER_XP_FOR_LEVEL(level);
    level += 1;
    leveledUp = true;
  }
  return {
    state: {
      ...state,
      player: { ...state.player, xp, level },
      resources: leveledUp ? { ...state.resources, gems: state.resources.gems + 10 } : state.resources,
    },
    leveledUp,
    newLevel: level,
  };
}

export function countBuildingType(state, type) {
  return state.buildings.filter((b) => b.type === type).length;
}

export function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function canClaimDailyReward(state) {
  return state.dailyReward?.lastClaimDate !== getTodayKey();
}

export function getClaimableBadgeCount(state) {
  let count = 0;
  if (canClaimDailyReward(state)) count += 1;
  for (const a of ACHIEVEMENT_DEFS) {
    if (!state.claimedAchievements.includes(a.id) && getMetricValue(state, a.metric) >= a.target) count += 1;
  }
  for (const m of MISSION_DEFS) {
    if (!state.claimedMissions.includes(m.id) && getMetricValue(state, m.metric) >= m.target) count += 1;
  }
  return count;
}

export function loadOrCreateState() {
  const loaded = loadGameSync();
  if (!loaded || !Array.isArray(loaded.buildings) || loaded.buildings.length === 0 || !loaded.buildings.some((b) => b.type === 'town_hall')) {
    const fresh = createInitialState();
    saveGameSync(fresh);
    return fresh;
  }
  const base = createInitialState();
  const merged = {
    ...base,
    ...loaded,
    player: { ...base.player, ...(loaded.player || {}) },
    resources: {
      gold: Math.max(0, Number(loaded.resources?.gold ?? base.resources.gold)),
      elixir: Math.max(0, Number(loaded.resources?.elixir ?? base.resources.elixir)),
      gems: Math.max(0, Number(loaded.resources?.gems ?? base.resources.gems)),
    },
    army: { ...base.army, ...(loaded.army || {}) },
    troopLevels: { ...base.troopLevels, ...(loaded.troopLevels || {}) },
    spells: { ...base.spells, ...(loaded.spells || {}) },
    stats: { ...base.stats, ...(loaded.stats || {}) },
    dailyReward: { ...base.dailyReward, ...(loaded.dailyReward || {}) },
    settings: { ...base.settings, ...(loaded.settings || {}) },
    claimedAchievements: Array.isArray(loaded.claimedAchievements) ? loaded.claimedAchievements : [],
    claimedMissions: Array.isArray(loaded.claimedMissions) ? loaded.claimedMissions : [],
    trainingQueue: Array.isArray(loaded.trainingQueue) ? loaded.trainingQueue : [],
    spellQueue: Array.isArray(loaded.spellQueue) ? loaded.spellQueue : [],
  };
  // Advance offline time
  const ticked = tickState(merged, Date.now());
  return ticked.state;
}

export function tickState(state, now = Date.now()) {
  const dtSec = Math.max(0, Math.min(3600 * 12, (now - (state.lastTickAt || now)) / 1000));
  const hasExpiredTimers =
    state.buildings.some((b) => b.buildEnd > 0 && now >= b.buildEnd) ||
    (state.trainingQueue.length > 0 && now >= state.trainingQueue[0].endTime) ||
    (state.spellQueue.length > 0 && now >= state.spellQueue[0].endTime) ||
    (state.activeResearch && now >= state.activeResearch.endTime);
  if (dtSec < 0.05 && !hasExpiredTimers) return { state, events: [] };

  const events = [];
  let changed = false;
  let nextBuildings = state.buildings;
  let nextStats = state.stats;
  let xpToGain = 0;

  // Buildings: construction/upgrade completion & resource generation
  let bModified = false;
  const updatedBuildings = state.buildings.map((b) => {
    const def = BUILDING_DEFS[b.type];
    if (!def) return b;
    let nb = b;

    if (nb.buildEnd > 0 && now >= nb.buildEnd) {
      bModified = true;
      changed = true;
      const lvlData = def.levels[Math.min(nb.level - 1, def.levels.length - 1)];
      xpToGain += lvlData.xp || 10;
      const wasUpgrade = Boolean(nb.isUpgrading);
      if (wasUpgrade) {
        nextStats = { ...nextStats, upgradesCompleted: (nextStats.upgradesCompleted || 0) + 1 };
      }
      events.push({
        type: wasUpgrade ? 'upgrade_done' : 'build_done',
        buildingId: nb.id,
        buildingType: nb.type,
        level: nb.level,
      });
      nb = { ...nb, buildEnd: 0, buildStart: 0, isUpgrading: false };
    }

    if ((nb.type === 'gold_mine' || nb.type === 'elixir_collector') && (nb.buildEnd <= 0 || nb.isUpgrading)) {
      const lvlIdx = Math.max(0, Math.min(nb.level - 1, def.levels.length - 1));
      const lvlData = def.levels[lvlIdx];
      const ratePerSec = (lvlData.prodPerMin || 30) / 60;
      const cap = lvlData.cap || 300;
      const curStored = nb.stored || 0;
      if (curStored < cap) {
        const added = ratePerSec * dtSec;
        const nextStored = Math.min(cap, curStored + added);
        if (Math.floor(nextStored) !== Math.floor(curStored) || Math.abs(nextStored - curStored) > 0.25) {
          bModified = true;
          changed = true;
          nb = { ...nb, stored: nextStored };
        }
      }
    }
    return nb;
  });
  if (bModified) nextBuildings = updatedBuildings;

  // Training queue completion
  let nextArmy = state.army;
  let nextTraining = state.trainingQueue;
  if (state.trainingQueue.length > 0 && now >= state.trainingQueue[0].endTime) {
    nextArmy = { ...state.army };
    const remaining = [];
    let completed = 0;
    for (const item of state.trainingQueue) {
      if (now >= item.endTime) {
        nextArmy[item.troopId] = (nextArmy[item.troopId] || 0) + 1;
        completed += 1;
        changed = true;
        nextStats = {
          ...nextStats,
          troopsTrained: (nextStats.troopsTrained || 0) + 1,
          warriorsTrained: (nextStats.warriorsTrained || 0) + (item.troopId === 'warrior' ? 1 : 0),
        };
        events.push({ type: 'troop_trained', troopId: item.troopId });
      } else {
        remaining.push(item);
      }
    }
    if (completed > 0) nextTraining = remaining;
  }

  // Spell queue completion
  let nextSpells = state.spells;
  let nextSpellQueue = state.spellQueue;
  if (state.spellQueue.length > 0 && now >= state.spellQueue[0].endTime) {
    nextSpells = { ...state.spells };
    const remaining = [];
    for (const item of state.spellQueue) {
      if (now >= item.endTime) {
        nextSpells[item.spellId] = (nextSpells[item.spellId] || 0) + 1;
        changed = true;
        events.push({ type: 'spell_ready', spellId: item.spellId });
      } else {
        remaining.push(item);
      }
    }
    nextSpellQueue = remaining;
  }

  // Research completion
  let nextTroopLevels = state.troopLevels;
  let nextResearch = state.activeResearch;
  if (state.activeResearch && now >= state.activeResearch.endTime) {
    const r = state.activeResearch;
    nextTroopLevels = { ...state.troopLevels, [r.troopId]: r.targetLevel };
    nextResearch = null;
    xpToGain += 45;
    changed = true;
    events.push({ type: 'research_done', troopId: r.troopId, level: r.targetLevel });
  }

  let nextState = {
    ...state,
    buildings: nextBuildings,
    army: nextArmy,
    trainingQueue: nextTraining,
    spells: nextSpells,
    spellQueue: nextSpellQueue,
    troopLevels: nextTroopLevels,
    activeResearch: nextResearch,
    stats: nextStats,
    lastTickAt: now,
  };

  if (xpToGain > 0) {
    const res = addXp(nextState, xpToGain);
    nextState = res.state;
    if (res.leveledUp) events.push({ type: 'level_up', level: res.newLevel });
  }

  return { state: nextState, changed, events };
}

// Actions helper — all return { state, ok, error, toast?, event? }
export const GameActions = {
  placeNewBuilding(state, type, gx, gy) {
    const def = BUILDING_DEFS[type];
    if (!def) return { state, ok: false, error: 'Unknown building.' };
    const thLvl = getTownHallLevel(state);
    if (def.thReq > thLvl) return { state, ok: false, error: `Requires Town Hall Level ${def.thReq}.` };
    const currentCount = countBuildingType(state, type);
    const maxCount = def.maxCount(thLvl);
    if (currentCount >= maxCount) return { state, ok: false, error: `Maximum ${maxCount} reached for TH${thLvl}.` };
    if (!isPlacementValid(state.buildings, type, gx, gy)) {
      return { state, ok: false, error: 'Blocked! Choose an open grass tile.' };
    }
    const cost = def.levels[0].cost;
    const currency = def.currency;
    if ((state.resources[currency] || 0) < cost) {
      return { state, ok: false, error: `Not enough ${currency}!` };
    }
    const now = Date.now();
    const buildTime = def.levels[0].buildTime || 0;
    const id = nextUid(type);
    const newBldg = {
      id,
      type,
      level: 1,
      gx,
      gy,
      rot: 0,
      buildStart: buildTime > 0 ? now : 0,
      buildEnd: buildTime > 0 ? now + buildTime * 1000 : 0,
      isUpgrading: false,
      stored: 0,
      lastCollectAt: now,
    };
    let nextState = {
      ...state,
      resources: { ...state.resources, [currency]: Math.max(0, state.resources[currency] - cost) },
      buildings: [...state.buildings, newBldg],
      stats: {
        ...state.stats,
        goldMinesBuilt: (state.stats.goldMinesBuilt || 0) + (type === 'gold_mine' ? 1 : 0),
      },
    };
    if (buildTime === 0) {
      nextState = addXp(nextState, def.levels[0].xp || 5).state;
    }
    saveGameSync(nextState);
    return { state: nextState, ok: true, buildingId: id, toast: `${def.name} placed!` };
  },

  moveBuilding(state, id, gx, gy) {
    const b = state.buildings.find((x) => x.id === id);
    if (!b) return { state, ok: false, error: 'Building not found.' };
    if (!isPlacementValid(state.buildings, b.type, gx, gy, id)) {
      return { state, ok: false, error: 'Cannot place here.' };
    }
    const nextState = {
      ...state,
      buildings: state.buildings.map((x) => (x.id === id ? { ...x, gx, gy } : x)),
    };
    saveGameSync(nextState);
    return { state: nextState, ok: true };
  },

  rotateBuilding(state, id) {
    const nextState = {
      ...state,
      buildings: state.buildings.map((x) => (x.id === id ? { ...x, rot: ((x.rot || 0) + 1) % 4 } : x)),
    };
    saveGameSync(nextState);
    return { state: nextState, ok: true };
  },

  upgradeBuilding(state, id) {
    const b = state.buildings.find((x) => x.id === id);
    if (!b) return { state, ok: false, error: 'Building not found.' };
    const def = BUILDING_DEFS[b.type];
    if (b.buildEnd > 0) return { state, ok: false, error: 'Already under construction.' };
    if (b.level >= def.maxLevel) return { state, ok: false, error: 'Already at max level!' };
    const nextLvl = b.level + 1;
    const lvlData = def.levels[nextLvl - 1];
    const currency = def.currency;
    if (state.resources[currency] < lvlData.cost) {
      return { state, ok: false, error: `Not enough ${currency}!` };
    }
    const now = Date.now();
    const buildTime = lvlData.buildTime || 0;
    let nextState = {
      ...state,
      resources: { ...state.resources, [currency]: Math.max(0, state.resources[currency] - lvlData.cost) },
      buildings: state.buildings.map((x) =>
        x.id === id
          ? {
              ...x,
              level: nextLvl,
              buildStart: buildTime > 0 ? now : 0,
              buildEnd: buildTime > 0 ? now + buildTime * 1000 : 0,
              isUpgrading: buildTime > 0,
            }
          : x
      ),
    };
    if (buildTime === 0) {
      nextState.stats = { ...nextState.stats, upgradesCompleted: (nextState.stats.upgradesCompleted || 0) + 1 };
      nextState = addXp(nextState, lvlData.xp || 10).state;
    }
    saveGameSync(nextState);
    return { state: nextState, ok: true, toast: `${def.name} upgrading to Lv.${nextLvl}!` };
  },

  finishBuildingWithGems(state, id) {
    const b = state.buildings.find((x) => x.id === id);
    if (!b || b.buildEnd <= 0) return { state, ok: false, error: 'Not building.' };
    const secLeft = Math.max(0, (b.buildEnd - Date.now()) / 1000);
    const gemCost = gemCostForSeconds(secLeft);
    if (state.resources.gems < gemCost) return { state, ok: false, error: `Need ${gemCost} Gems.` };
    const def = BUILDING_DEFS[b.type];
    const lvlData = def.levels[Math.min(b.level - 1, def.levels.length - 1)];
    const wasUpgrading = Boolean(b.isUpgrading);
    let nextState = {
      ...state,
      resources: { ...state.resources, gems: Math.max(0, state.resources.gems - gemCost) },
      buildings: state.buildings.map((x) => (x.id === id ? { ...x, buildEnd: 0, buildStart: 0, isUpgrading: false } : x)),
      stats: wasUpgrading
        ? { ...state.stats, upgradesCompleted: (state.stats.upgradesCompleted || 0) + 1 }
        : state.stats,
    };
    nextState = addXp(nextState, lvlData.xp || 10).state;
    saveGameSync(nextState);
    return { state: nextState, ok: true, toast: `${def.name} finished!` };
  },

  sellBuilding(state, id) {
    const b = state.buildings.find((x) => x.id === id);
    if (!b) return { state, ok: false, error: 'Not found.' };
    const def = BUILDING_DEFS[b.type];
    if (!def.sellable) return { state, ok: false, error: 'Cannot sell Town Hall.' };
    const refund = Math.floor((def.levels[0].cost || 0) * 0.5);
    const caps = getStorageCapacities(state);
    const cur = def.currency;
    const capKey = cur === 'gold' ? 'goldCap' : cur === 'elixir' ? 'elixirCap' : null;
    const nextVal = capKey ? Math.min(caps[capKey], state.resources[cur] + refund) : state.resources[cur] + refund;
    const nextState = {
      ...state,
      resources: { ...state.resources, [cur]: nextVal },
      buildings: state.buildings.filter((x) => x.id !== id),
    };
    saveGameSync(nextState);
    return { state: nextState, ok: true, toast: `Sold ${def.name} (+${refund} ${cur})` };
  },

  collectResource(state, id) {
    const b = state.buildings.find((x) => x.id === id);
    if (!b) return { state, ok: false, amount: 0 };
    if (b.type !== 'gold_mine' && b.type !== 'elixir_collector') return { state, ok: false, amount: 0 };
    const amount = Math.floor(b.stored || 0);
    if (amount <= 0) return { state, ok: false, amount: 0 };
    const caps = getStorageCapacities(state);
    const isGold = b.type === 'gold_mine';
    const key = isGold ? 'gold' : 'elixir';
    const cap = isGold ? caps.goldCap : caps.elixirCap;
    const room = Math.max(0, cap - state.resources[key]);
    if (room <= 0) {
      return { state, ok: false, amount: 0, error: `${isGold ? 'Gold' : 'Elixir'} storage is full!` };
    }
    const collected = Math.min(amount, room);
    const nextState = {
      ...state,
      resources: { ...state.resources, [key]: state.resources[key] + collected },
      buildings: state.buildings.map((x) => (x.id === id ? { ...x, stored: Math.max(0, (x.stored || 0) - collected) } : x)),
      stats: {
        ...state.stats,
        goldCollected: (state.stats.goldCollected || 0) + (isGold ? collected : 0),
        elixirCollected: (state.stats.elixirCollected || 0) + (!isGold ? collected : 0),
      },
    };
    saveGameSync(nextState);
    return { state: nextState, ok: true, amount: collected, resourceType: key, gx: b.gx, gy: b.gy };
  },

  collectAllResources(state) {
    let cur = state;
    let totalGold = 0;
    let totalElixir = 0;
    for (const b of state.buildings) {
      if (b.type === 'gold_mine' || b.type === 'elixir_collector') {
        const res = GameActions.collectResource(cur, b.id);
        if (res.ok) {
          cur = res.state;
          if (res.resourceType === 'gold') totalGold += res.amount;
          else totalElixir += res.amount;
        }
      }
    }
    return { state: cur, totalGold, totalElixir };
  },

  trainTroop(state, troopId) {
    const def = TROOP_DEFS[troopId];
    if (!def) return { state, ok: false, error: 'Unknown troop.' };
    const maxB = getMaxBarracksLevel(state);
    if (maxB < def.barracksReq) return { state, ok: false, error: `Requires Barracks Lv.${def.barracksReq}.` };
    const cap = getArmyCapacity(state);
    const used = getArmyUsed(state) + getQueuedHousing(state);
    if (used + def.housing > cap) return { state, ok: false, error: 'Army Camp is full!' };
    if (state.resources.elixir < def.cost) return { state, ok: false, error: 'Not enough Elixir!' };

    const speedMult = getBarracksSpeedMult(state);
    const duration = Math.max(1.5, Math.round((def.trainTime / speedMult) * 10) / 10);
    const now = Date.now();
    const lastEnd = state.trainingQueue.length > 0 ? Math.max(now, state.trainingQueue[state.trainingQueue.length - 1].endTime) : now;
    const item = { id: nextUid('tr'), troopId, duration, endTime: lastEnd + duration * 1000 };
    const nextState = {
      ...state,
      resources: { ...state.resources, elixir: Math.max(0, state.resources.elixir - def.cost) },
      trainingQueue: [...state.trainingQueue, item],
    };
    saveGameSync(nextState);
    return { state: nextState, ok: true };
  },

  cancelTraining(state, itemId) {
    const item = state.trainingQueue.find((x) => x.id === itemId);
    if (!item) return { state, ok: false };
    const def = TROOP_DEFS[item.troopId];
    const caps = getStorageCapacities(state);
    const remaining = state.trainingQueue.filter((x) => x.id !== itemId);
    // Recompute chain endTimes
    let cursor = Date.now();
    const rebuilt = remaining.map((it) => {
      cursor = cursor + it.duration * 1000;
      return { ...it, endTime: cursor };
    });
    const nextState = {
      ...state,
      resources: { ...state.resources, elixir: Math.min(caps.elixirCap, state.resources.elixir + (def?.cost || 0)) },
      trainingQueue: rebuilt,
    };
    saveGameSync(nextState);
    return { state: nextState, ok: true };
  },

  finishTrainingWithGems(state) {
    if (state.trainingQueue.length === 0) return { state, ok: false };
    const now = Date.now();
    const lastEnd = state.trainingQueue[state.trainingQueue.length - 1].endTime;
    const gemCost = gemCostForSeconds(Math.max(0, (lastEnd - now) / 1000));
    if (state.resources.gems < gemCost) return { state, ok: false, error: `Need ${gemCost} Gems.` };
    const nextArmy = { ...state.army };
    let trained = 0;
    let warriors = 0;
    for (const item of state.trainingQueue) {
      nextArmy[item.troopId] = (nextArmy[item.troopId] || 0) + 1;
      trained += 1;
      if (item.troopId === 'warrior') warriors += 1;
    }
    const nextState = {
      ...state,
      resources: { ...state.resources, gems: Math.max(0, state.resources.gems - gemCost) },
      army: nextArmy,
      trainingQueue: [],
      stats: {
        ...state.stats,
        troopsTrained: (state.stats.troopsTrained || 0) + trained,
        warriorsTrained: (state.stats.warriorsTrained || 0) + warriors,
      },
    };
    saveGameSync(nextState);
    return { state: nextState, ok: true, toast: 'All troops ready!' };
  },

  brewSpell(state, spellId) {
    const def = SPELL_DEFS[spellId];
    if (!def) return { state, ok: false, error: 'Unknown spell.' };
    const sf = getSpellFactoryInfo(state);
    if (sf.level < def.sfReq) return { state, ok: false, error: `Requires Spell Factory Lv.${def.sfReq}.` };
    if (getSpellsUsed(state) + state.spellQueue.length >= sf.spellCap) {
      return { state, ok: false, error: 'Spell capacity full!' };
    }
    if (state.resources.elixir < def.cost) return { state, ok: false, error: 'Not enough Elixir!' };
    const now = Date.now();
    const lastEnd = state.spellQueue.length > 0 ? Math.max(now, state.spellQueue[state.spellQueue.length - 1].endTime) : now;
    const item = { id: nextUid('sp'), spellId, duration: def.brewTime, endTime: lastEnd + def.brewTime * 1000 };
    const nextState = {
      ...state,
      resources: { ...state.resources, elixir: Math.max(0, state.resources.elixir - def.cost) },
      spellQueue: [...state.spellQueue, item],
    };
    saveGameSync(nextState);
    return { state: nextState, ok: true };
  },

  researchTroop(state, troopId) {
    const labLvl = getLabLevel(state);
    if (labLvl <= 0) return { state, ok: false, error: 'Build a Laboratory first!' };
    if (state.activeResearch) return { state, ok: false, error: 'Research already in progress.' };
    const curLvl = state.troopLevels[troopId] || 1;
    const maxAllowed = BUILDING_DEFS.laboratory.levels[Math.min(labLvl - 1, BUILDING_DEFS.laboratory.levels.length - 1)].maxTroopLvl;
    if (curLvl >= maxAllowed) return { state, ok: false, error: `Upgrade Laboratory to research Lv.${curLvl + 1}.` };
    if (curLvl >= 5) return { state, ok: false, error: 'Max troop level reached!' };
    const stats = getTroopStats(troopId, curLvl);
    if (state.resources.elixir < stats.upgradeCost) return { state, ok: false, error: 'Not enough Elixir!' };
    const now = Date.now();
    const nextState = {
      ...state,
      resources: { ...state.resources, elixir: Math.max(0, state.resources.elixir - stats.upgradeCost) },
      activeResearch: { troopId, targetLevel: curLvl + 1, duration: stats.upgradeTime, endTime: now + stats.upgradeTime * 1000 },
    };
    saveGameSync(nextState);
    return { state: nextState, ok: true, toast: `Researching ${stats.name} Lv.${curLvl + 1}!` };
  },

  applyBattleResult(state, result) {
    const caps = getStorageCapacities(state);
    const nextGold = Math.min(caps.goldCap, state.resources.gold + (result.goldEarned || 0));
    const nextElixir = Math.min(caps.elixirCap, state.resources.elixir + (result.elixirEarned || 0));
    const nextGems = state.resources.gems + (result.gemsEarned || 0);
    const nextTrophies = Math.max(0, state.player.trophies + (result.trophyDelta || 0));

    // Deduct deployed troops & spells
    const nextArmy = { ...state.army };
    for (const [tid, count] of Object.entries(result.deployedTroops || {})) {
      nextArmy[tid] = Math.max(0, (nextArmy[tid] || 0) - count);
    }
    const nextSpells = { ...state.spells };
    for (const [sid, count] of Object.entries(result.usedSpells || {})) {
      nextSpells[sid] = Math.max(0, (nextSpells[sid] || 0) - count);
    }

    let nextState = {
      ...state,
      player: { ...state.player, trophies: nextTrophies },
      resources: { gold: nextGold, elixir: nextElixir, gems: nextGems },
      army: nextArmy,
      spells: nextSpells,
      stats: {
        ...state.stats,
        battlesPlayed: (state.stats.battlesPlayed || 0) + 1,
        battlesWon: (state.stats.battlesWon || 0) + (result.victory ? 1 : 0),
        buildingsDestroyed: (state.stats.buildingsDestroyed || 0) + (result.destroyedCount || 0),
        threeStarWins: (state.stats.threeStarWins || 0) + (result.stars === 3 ? 1 : 0),
      },
    };
    nextState = addXp(nextState, result.xpEarned || 0).state;
    saveGameSync(nextState);
    return nextState;
  },

  claimAchievement(state, achId) {
    const ach = ACHIEVEMENT_DEFS.find((a) => a.id === achId);
    if (!ach || state.claimedAchievements.includes(achId)) return { state, ok: false };
    if (getMetricValue(state, ach.metric) < ach.target) return { state, ok: false };
    let nextState = {
      ...state,
      resources: { ...state.resources, gems: state.resources.gems + ach.rewardGems },
      claimedAchievements: [...state.claimedAchievements, achId],
    };
    nextState = addXp(nextState, ach.rewardXp).state;
    saveGameSync(nextState);
    return { state: nextState, ok: true, toast: `Claimed +${ach.rewardGems} Gems!` };
  },

  claimMission(state, mId) {
    const m = MISSION_DEFS.find((x) => x.id === mId);
    if (!m || state.claimedMissions.includes(mId)) return { state, ok: false };
    if (getMetricValue(state, m.metric) < m.target) return { state, ok: false };
    const caps = getStorageCapacities(state);
    let nextState = {
      ...state,
      resources: {
        gold: Math.min(caps.goldCap, state.resources.gold + m.rewardGold),
        elixir: Math.min(caps.elixirCap, state.resources.elixir + m.rewardElixir),
        gems: state.resources.gems + m.rewardGems,
      },
      claimedMissions: [...state.claimedMissions, mId],
    };
    nextState = addXp(nextState, m.rewardXp).state;
    saveGameSync(nextState);
    return { state: nextState, ok: true, toast: `Mission reward claimed!` };
  },

  claimDailyReward(state) {
    if (!canClaimDailyReward(state)) return { state, ok: false, error: 'Already claimed today!' };
    const dayIdx = (state.dailyReward?.streak || 0) % DAILY_REWARDS.length;
    const reward = DAILY_REWARDS[dayIdx];
    const caps = getStorageCapacities(state);
    let nextState = {
      ...state,
      resources: {
        gold: Math.min(caps.goldCap, state.resources.gold + reward.gold),
        elixir: Math.min(caps.elixirCap, state.resources.elixir + reward.elixir),
        gems: state.resources.gems + reward.gems,
      },
      dailyReward: {
        streak: (state.dailyReward?.streak || 0) + 1,
        lastClaimDate: getTodayKey(),
      },
    };
    nextState = addXp(nextState, 30 + dayIdx * 10).state;
    saveGameSync(nextState);
    return { state: nextState, ok: true, toast: `Day ${reward.day} reward claimed!` };
  },

  updateSettings(state, partial) {
    const nextState = { ...state, settings: { ...state.settings, ...partial } };
    saveGameSync(nextState);
    return nextState;
  },

  updateProfile(state, partial) {
    const nextState = { ...state, player: { ...state.player, ...partial } };
    saveGameSync(nextState);
    return nextState;
  },

  grantClanXp(state, xp) {
    const res = addXp(state, xp);
    saveGameSync(res.state);
    return res.state;
  },

  resetGame() {
    clearSave();
    const fresh = createInitialState();
    saveGameSync(fresh);
    return fresh;
  },
};

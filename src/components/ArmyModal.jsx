import React, { useState } from 'react';
import { Shield, FlaskConical, Lock, X, Gem, Sparkles, Plus } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { TROOP_LIST, SPELL_LIST, getTroopStats, gemCostForSeconds, BUILDING_DEFS } from '../game/config.js';
import {
  getArmyCapacity,
  getArmyUsed,
  getQueuedHousing,
  getMaxBarracksLevel,
  getLabLevel,
  getSpellFactoryInfo,
  getSpellsUsed,
} from '../game/gameState.js';
import { getTroopIconUrl } from '../game/textures.js';
import { soundEngine } from '../game/audio.js';

export function ArmyModal({
  state,
  initialTab = 'train',
  onClose,
  onTrainTroop,
  onCancelTraining,
  onFinishTrainingGems,
  onBrewSpell,
  onResearchTroop,
}) {
  const [tab, setTab] = useState(initialTab);
  const cap = getArmyCapacity(state);
  const used = getArmyUsed(state);
  const queued = getQueuedHousing(state);
  const maxBarracks = getMaxBarracksLevel(state);
  const labLvl = getLabLevel(state);
  const sf = getSpellFactoryInfo(state);
  const spellsUsed = getSpellsUsed(state);
  const now = Date.now();

  const lastQueueEnd = state.trainingQueue.length > 0 ? state.trainingQueue[state.trainingQueue.length - 1].endTime : now;
  const trainGemCost = gemCostForSeconds(Math.max(0, (lastQueueEnd - now) / 1000));

  const tabs = [
    { id: 'train', label: `Barracks (${used}/${cap})`, badge: state.trainingQueue.length },
    { id: 'lab', label: 'Laboratory', badge: state.activeResearch ? 1 : 0 },
    { id: 'spells', label: `Spells (${spellsUsed}/${sf.spellCap})`, badge: state.spellQueue.length },
  ];

  return (
    <Modal title="Army Management" icon={Shield} onClose={onClose} tabs={tabs} activeTab={tab} onTabChange={setTab}>
      {tab === 'train' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#3b2416', marginBottom: 4 }}>
                Army Housing: {used} ready + {queued} queued / {cap}
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${Math.min(100, ((used + queued) / cap) * 100)}%` }} />
              </div>
            </div>
            {state.trainingQueue.length > 0 && (
              <button className="game-btn green" onClick={() => { soundEngine.click(); onFinishTrainingGems(); }}>
                <Gem size={14} /> Finish ({trainGemCost})
              </button>
            )}
          </div>

          <div className="queue-strip">
            {state.trainingQueue.length === 0 ? (
              <span style={{ fontSize: 12.5, color: '#7a5d42', fontWeight: 700, paddingLeft: 6 }}>
                Training queue empty — tap a troop below to train!
              </span>
            ) : (
              state.trainingQueue.map((item, idx) => {
                const left = idx === 0 ? Math.max(0, Math.ceil((item.endTime - now) / 1000)) : Math.ceil(item.duration);
                return (
                  <div
                    key={item.id}
                    className="queue-chip"
                    onClick={() => { soundEngine.click(); onCancelTraining(item.id); }}
                    title="Tap to cancel & refund Elixir"
                  >
                    <img src={getTroopIconUrl(item.troopId)} alt={item.troopId} />
                    <span>{left}s</span>
                    <X size={13} color="#c0392b" />
                  </div>
                );
              })
            )}
          </div>

          <div className="card-grid">
            {TROOP_LIST.map((def) => {
              const lvl = state.troopLevels[def.id] || 1;
              const stats = getTroopStats(def.id, lvl);
              const locked = maxBarracks < def.barracksReq;
              const owned = state.army[def.id] || 0;
              const full = used + queued + def.housing > cap;
              const canAfford = state.resources.elixir >= def.cost;

              return (
                <div key={def.id} className={`game-card ${locked ? 'locked' : ''}`}>
                  <div className="card-art">
                    <img src={getTroopIconUrl(def.id)} alt={def.name} />
                    <span className="card-count-pill">×{owned}</span>
                  </div>
                  <div className="card-name">{def.name} <span style={{ fontSize: 11, color: '#8e5a23' }}>Lv.{lvl}</span></div>
                  <div className="card-desc">{def.description}</div>
                  <div className="card-stats-row">
                    <span className="stat-chip">HP {stats.hp}</span>
                    <span className="stat-chip">{stats.healPerSec ? `Heal ${stats.healPerSec}/s` : `DPS ${stats.dps}`}</span>
                    <span className="stat-chip">Space {def.housing}</span>
                    <span className="stat-chip">{def.trainTime}s</span>
                  </div>
                  {locked ? (
                    <button className="game-btn brown full" disabled>
                      <Lock size={14} /> Barracks Lv.{def.barracksReq}
                    </button>
                  ) : (
                    <button
                      className="game-btn purple full"
                      disabled={full || !canAfford}
                      onClick={() => { soundEngine.click(); onTrainTroop(def.id); }}
                    >
                      <Plus size={14} /> Train (<FlaskConical size={13} /> {def.cost})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'lab' && (
        <>
          {labLvl === 0 ? (
            <div style={{ textAlign: 'center', padding: 28, fontWeight: 800, color: '#5d3a22' }}>
              Build a <strong>Laboratory</strong> from the Shop (unlocks at Town Hall Lv.2) to permanently upgrade your troops!
            </div>
          ) : (
            <>
              {state.activeResearch && (
                <div className="row-item" style={{ marginBottom: 14, borderColor: '#2980b9' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img src={getTroopIconUrl(state.activeResearch.troopId)} alt="" style={{ width: 42, height: 42 }} />
                    <div>
                      <div style={{ fontWeight: 800 }}>
                        Researching {getTroopStats(state.activeResearch.troopId).name} Lv.{state.activeResearch.targetLevel}
                      </div>
                      <div style={{ fontSize: 12, color: '#5e4430' }}>
                        {Math.max(0, Math.ceil((state.activeResearch.endTime - now) / 1000))}s remaining
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div className="card-grid">
                {TROOP_LIST.map((def) => {
                  const curLvl = state.troopLevels[def.id] || 1;
                  const maxAllowed = BUILDING_DEFS.laboratory.levels[Math.min(labLvl - 1, BUILDING_DEFS.laboratory.levels.length - 1)].maxTroopLvl;
                  const stats = getTroopStats(def.id, curLvl);
                  const nextStats = getTroopStats(def.id, curLvl + 1);
                  const cappedByLab = curLvl >= maxAllowed;
                  const maxed = curLvl >= 5;
                  const canAfford = state.resources.elixir >= stats.upgradeCost;

                  return (
                    <div key={def.id} className="game-card">
                      <div className="card-art">
                        <img src={getTroopIconUrl(def.id)} alt={def.name} />
                        <span className="card-count-pill">Lv.{curLvl}</span>
                      </div>
                      <div className="card-name">{def.name}</div>
                      <div className="card-stats-row">
                        <span className="stat-chip">HP: {stats.hp} → {nextStats.hp}</span>
                        <span className="stat-chip">
                          {stats.healPerSec ? `Heal: ${stats.healPerSec}→${nextStats.healPerSec}` : `DPS: ${stats.dps}→${nextStats.dps}`}
                        </span>
                      </div>
                      {maxed ? (
                        <button className="game-btn brown full" disabled>Max Level</button>
                      ) : cappedByLab ? (
                        <button className="game-btn brown full" disabled>
                          <Lock size={13} /> Upgrade Lab
                        </button>
                      ) : (
                        <button
                          className="game-btn blue full"
                          disabled={Boolean(state.activeResearch) || !canAfford}
                          onClick={() => { soundEngine.click(); onResearchTroop(def.id); }}
                        >
                          <FlaskConical size={13} /> {stats.upgradeCost} ({stats.upgradeTime}s)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      {tab === 'spells' && (
        <>
          {sf.level === 0 ? (
            <div style={{ textAlign: 'center', padding: 28, fontWeight: 800, color: '#5d3a22' }}>
              Build a <strong>Spell Factory</strong> from the Shop (unlocks at Town Hall Lv.2) to brew battle spells!
            </div>
          ) : (
            <>
              {state.spellQueue.length > 0 && (
                <div className="queue-strip">
                  {state.spellQueue.map((it, idx) => (
                    <div key={it.id} className="queue-chip">
                      <Sparkles size={16} color="#8e44ad" />
                      <span>{it.spellId} ({idx === 0 ? Math.max(0, Math.ceil((it.endTime - now) / 1000)) : it.duration}s)</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="card-grid">
                {SPELL_LIST.map((sp) => {
                  const locked = sf.level < sp.sfReq;
                  const owned = state.spells[sp.id] || 0;
                  const full = spellsUsed + state.spellQueue.length >= sf.spellCap;
                  const canAfford = state.resources.elixir >= sp.cost;
                  return (
                    <div key={sp.id} className={`game-card ${locked ? 'locked' : ''}`}>
                      <div className="card-art" style={{ background: `radial-gradient(circle, ${sp.color}55, transparent)` }}>
                        <Sparkles size={42} color={sp.color} />
                        <span className="card-count-pill">×{owned}</span>
                      </div>
                      <div className="card-name">{sp.name}</div>
                      <div className="card-desc">{sp.description}</div>
                      <div className="card-stats-row">
                        <span className="stat-chip">Radius {sp.radius}</span>
                        <span className="stat-chip">{sp.brewTime}s</span>
                      </div>
                      {locked ? (
                        <button className="game-btn brown full" disabled>
                          <Lock size={13} /> Factory Lv.{sp.sfReq}
                        </button>
                      ) : (
                        <button
                          className="game-btn purple full"
                          disabled={full || !canAfford}
                          onClick={() => { soundEngine.click(); onBrewSpell(sp.id); }}
                        >
                          <FlaskConical size={13} /> Brew ({sp.cost})
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </Modal>
  );
}

import React from 'react';
import { Info, ArrowUpCircle, Coins, FlaskConical, Gem, Heart, Zap, Shield } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { BUILDING_DEFS, gemCostForSeconds } from '../game/config.js';
import { getBuildingIconUrl } from '../game/textures.js';

export function BuildingInfoModal({ state, building, onClose, onUpgrade, onFinishGems }) {
  if (!building) return null;
  const def = BUILDING_DEFS[building.type];
  if (!def) return null;
  const curLvl = def.levels[Math.min(building.level - 1, def.levels.length - 1)];
  const nextLvl = building.level < def.maxLevel ? def.levels[building.level] : null;
  const isBuilding = building.buildEnd > 0 && building.buildEnd > Date.now();
  const secLeft = isBuilding ? Math.max(0, Math.ceil((building.buildEnd - Date.now()) / 1000)) : 0;
  const CurrencyIcon = def.currency === 'gold' ? Coins : def.currency === 'elixir' ? FlaskConical : Gem;

  return (
    <Modal title={`${def.name} — Level ${building.level}`} icon={Info} onClose={onClose} narrow>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 14 }}>
        <div className="card-art" style={{ width: 96, height: 96, flexShrink: 0 }}>
          <img src={getBuildingIconUrl(building.type, building.level)} alt={def.name} style={{ width: 82, height: 82 }} />
        </div>
        <div>
          <div style={{ fontSize: 13.5, color: '#4e342e', marginBottom: 8 }}>{def.description}</div>
          <div className="card-stats-row">
            <span className="stat-chip"><Heart size={11} style={{ verticalAlign: -2 }} /> HP: {curLvl.hp}{nextLvl ? ` → ${nextLvl.hp}` : ''}</span>
            {curLvl.dps != null && (
              <span className="stat-chip"><Zap size={11} style={{ verticalAlign: -2 }} /> DPS: {curLvl.dps}{nextLvl ? ` → ${nextLvl.dps}` : ''}</span>
            )}
            {curLvl.prodPerMin != null && (
              <span className="stat-chip">Prod: {curLvl.prodPerMin}/m{nextLvl ? ` → ${nextLvl.prodPerMin}/m` : ''}</span>
            )}
            {curLvl.cap != null && (
              <span className="stat-chip">Cap: {curLvl.cap}{nextLvl ? ` → ${nextLvl.cap}` : ''}</span>
            )}
            {curLvl.goldCap != null && (
              <span className="stat-chip">Gold Cap: +{curLvl.goldCap}{nextLvl ? ` → +${nextLvl.goldCap}` : ''}</span>
            )}
            {curLvl.elixirCap != null && (
              <span className="stat-chip">Elixir Cap: +{curLvl.elixirCap}{nextLvl ? ` → +${nextLvl.elixirCap}` : ''}</span>
            )}
            {curLvl.housing != null && (
              <span className="stat-chip"><Shield size={11} style={{ verticalAlign: -2 }} /> Housing: +{curLvl.housing}{nextLvl ? ` → +${nextLvl.housing}` : ''}</span>
            )}
            {curLvl.spellCap != null && (
              <span className="stat-chip">Spell Cap: {curLvl.spellCap}{nextLvl ? ` → ${nextLvl.spellCap}` : ''}</span>
            )}
            {def.defense && (
              <span className="stat-chip">Targets: {def.defense.targetType.toUpperCase()} • Range: {def.defense.range}</span>
            )}
          </div>
        </div>
      </div>

      {isBuilding ? (
        <button className="game-btn green full" onClick={() => { onFinishGems(building.id); onClose(); }}>
          <Gem size={16} /> Finish Now ({gemCostForSeconds(secLeft)} Gems • {secLeft}s left)
        </button>
      ) : nextLvl ? (
        <button
          className="game-btn green full"
          disabled={state.resources[def.currency] < nextLvl.cost}
          onClick={() => { onUpgrade(building.id); onClose(); }}
        >
          <ArrowUpCircle size={16} /> Upgrade to Lv.{building.level + 1} — <CurrencyIcon size={15} /> {nextLvl.cost.toLocaleString()} ({nextLvl.buildTime}s)
        </button>
      ) : (
        <div style={{ textAlign: 'center', fontWeight: 800, color: '#1f9a53', padding: 8 }}>
          ★ Maximum Level Reached ★
        </div>
      )}
    </Modal>
  );
}

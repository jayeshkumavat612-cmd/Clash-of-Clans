import React, { useState } from 'react';
import { Store, Coins, FlaskConical, Gem, Lock } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { BUILDING_LIST, SHOP_CATEGORIES } from '../game/config.js';
import { getTownHallLevel, countBuildingType } from '../game/gameState.js';
import { getBuildingIconUrl } from '../game/textures.js';
import { soundEngine } from '../game/audio.js';

export function ShopModal({ state, onClose, onBuyBuilding }) {
  const [tab, setTab] = useState('resources');
  const thLvl = getTownHallLevel(state);
  const items = BUILDING_LIST.filter((b) => b.category === tab && b.id !== 'town_hall');

  return (
    <Modal
      title="Kingdom Shop"
      icon={Store}
      onClose={onClose}
      tabs={SHOP_CATEGORIES}
      activeTab={tab}
      onTabChange={setTab}
    >
      <div className="card-grid">
        {items.map((def) => {
          const count = countBuildingType(state, def.id);
          const max = def.maxCount(thLvl);
          const lockedByTh = def.thReq > thLvl;
          const maxedOut = !lockedByTh && count >= max;
          const cost = def.levels[0].cost;
          const canAfford = (state.resources[def.currency] || 0) >= cost;
          const CurIcon = def.currency === 'gold' ? Coins : def.currency === 'elixir' ? FlaskConical : Gem;

          return (
            <div key={def.id} className={`game-card ${lockedByTh || maxedOut ? 'locked' : ''}`}>
              <div className="card-art">
                <img src={getBuildingIconUrl(def.id, 1)} alt={def.name} />
                <span className="card-count-pill">{count}/{max}</span>
              </div>
              <div className="card-name">{def.name}</div>
              <div className="card-desc">{def.description}</div>
              <div className="card-stats-row">
                <span className="stat-chip">Size: {def.size}×{def.size}</span>
                <span className="stat-chip">HP: {def.levels[0].hp}</span>
              </div>
              {lockedByTh ? (
                <button className="game-btn brown full" disabled>
                  <Lock size={14} /> Needs TH Lv.{def.thReq}
                </button>
              ) : maxedOut ? (
                <button className="game-btn brown full" disabled>
                  Max Built ({max}/{max})
                </button>
              ) : (
                <button
                  className={`game-btn full ${def.currency === 'gold' ? 'gold' : def.currency === 'elixir' ? 'purple' : 'green'}`}
                  disabled={!canAfford}
                  onClick={() => {
                    soundEngine.click();
                    onBuyBuilding(def.id);
                  }}
                >
                  <CurIcon size={15} /> {cost.toLocaleString()}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

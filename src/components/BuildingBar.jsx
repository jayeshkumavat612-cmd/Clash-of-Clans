import React from 'react';
import {
  Info,
  ArrowUpCircle,
  Move,
  RotateCw,
  Trash2,
  Coins,
  FlaskConical,
  Gem,
  Check,
  X,
  Swords,
  Sparkles,
} from 'lucide-react';
import { BUILDING_DEFS, gemCostForSeconds } from '../game/config.js';
import { soundEngine } from '../game/audio.js';

export function BuildingBar({
  state,
  selectedBuilding,
  placementMode,
  onConfirmPlacement,
  onCancelPlacement,
  onInfo,
  onUpgrade,
  onMove,
  onRotate,
  onSell,
  onCollect,
  onFinishGems,
  onOpenArmyTab,
}) {
  if (placementMode) {
    const def = BUILDING_DEFS[placementMode.type];
    return (
      <div className="building-bar">
        <div className="building-bar-title">
          {placementMode.mode === 'new' ? `Place ${def?.name}` : `Move ${def?.name}`} — Drag or tap grass
        </div>
        <div className="building-bar-actions">
          <button
            className="ctx-btn green"
            disabled={!placementMode.valid}
            onClick={() => {
              soundEngine.click();
              onConfirmPlacement();
            }}
          >
            <Check size={16} strokeWidth={3} /> Confirm
          </button>
          <button
            className="ctx-btn red"
            onClick={() => {
              soundEngine.click();
              onCancelPlacement();
            }}
          >
            <X size={16} strokeWidth={3} /> Cancel
          </button>
        </div>
      </div>
    );
  }

  if (!selectedBuilding) return null;
  const def = BUILDING_DEFS[selectedBuilding.type];
  if (!def) return null;
  const isBuilding = selectedBuilding.buildEnd > 0 && selectedBuilding.buildEnd > Date.now();
  const secLeft = isBuilding ? Math.max(0, Math.ceil((selectedBuilding.buildEnd - Date.now()) / 1000)) : 0;
  const finishGems = gemCostForSeconds(secLeft);
  const canUpgrade = !isBuilding && selectedBuilding.level < def.maxLevel;
  const nextLvlData = canUpgrade ? def.levels[selectedBuilding.level] : null;
  const storedAmt = Math.floor(selectedBuilding.stored || 0);
  const isResource = selectedBuilding.type === 'gold_mine' || selectedBuilding.type === 'elixir_collector';

  return (
    <div className="building-bar">
      <div className="building-bar-title">
        {def.name} (Lv.{selectedBuilding.level}{isBuilding ? ` • ${secLeft}s` : ''})
      </div>
      <div className="building-bar-actions">
        <button className="ctx-btn blue" onClick={() => { soundEngine.click(); onInfo(selectedBuilding); }}>
          <Info size={15} /> Info
        </button>

        {isResource && storedAmt > 0 && (
          <button className="ctx-btn amber" onClick={() => onCollect(selectedBuilding.id)}>
            {selectedBuilding.type === 'gold_mine' ? <Coins size={15} /> : <FlaskConical size={15} />}
            Collect {storedAmt}
          </button>
        )}

        {selectedBuilding.type === 'barracks' && !isBuilding && (
          <button className="ctx-btn purple" onClick={() => { soundEngine.click(); onOpenArmyTab('train'); }}>
            <Swords size={15} /> Train
          </button>
        )}
        {selectedBuilding.type === 'laboratory' && !isBuilding && (
          <button className="ctx-btn purple" onClick={() => { soundEngine.click(); onOpenArmyTab('lab'); }}>
            <FlaskConical size={15} /> Research
          </button>
        )}
        {selectedBuilding.type === 'spell_factory' && !isBuilding && (
          <button className="ctx-btn purple" onClick={() => { soundEngine.click(); onOpenArmyTab('spells'); }}>
            <Sparkles size={15} /> Brew
          </button>
        )}

        {isBuilding ? (
          <button className="ctx-btn green" onClick={() => onFinishGems(selectedBuilding.id)}>
            <Gem size={14} /> Finish ({finishGems})
          </button>
        ) : (
          canUpgrade && (
            <button
              className="ctx-btn green"
              onClick={() => onUpgrade(selectedBuilding.id)}
              title={`Cost: ${nextLvlData.cost} ${def.currency}`}
            >
              <ArrowUpCircle size={15} /> Upgrade ({nextLvlData.cost})
            </button>
          )
        )}

        <button className="ctx-btn blue" onClick={() => { soundEngine.click(); onMove(selectedBuilding); }}>
          <Move size={15} /> Move
        </button>

        {def.rotatable && (
          <button className="ctx-btn amber" onClick={() => { soundEngine.click(); onRotate(selectedBuilding.id); }}>
            <RotateCw size={15} />
          </button>
        )}

        {def.sellable && (
          <button className="ctx-btn red" onClick={() => { soundEngine.click(); onSell(selectedBuilding.id); }} title="Sell for 50% cost">
            <Trash2 size={15} />
          </button>
        )}
      </div>
    </div>
  );
}

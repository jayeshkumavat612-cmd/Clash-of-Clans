import React from 'react';
import { Star, Flag, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import { TROOP_LIST, SPELL_LIST } from '../game/config.js';
import { getTroopIconUrl } from '../game/textures.js';
import { soundEngine } from '../game/audio.js';

export function BattleHUD({ hud, enemyBase, selectedUnit, onSelectUnit, onSurrender, onZoom }) {
  if (!hud || !enemyBase) return null;
  const mins = Math.floor(hud.timeRemaining / 60);
  const secs = String(hud.timeRemaining % 60).padStart(2, '0');

  const troopEntries = TROOP_LIST.filter((t) => (hud.availableTroops[t.id] || 0) > 0 || selectedUnit?.id === t.id);
  const spellEntries = SPELL_LIST.filter((s) => (hud.availableSpells[s.id] || 0) > 0 || selectedUnit?.id === s.id);

  return (
    <>
      <div className="battle-top">
        <div className="battle-panel" style={{ alignItems: 'flex-start' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, color: '#fff3d6' }}>
            {enemyBase.name}
          </div>
          <div style={{ fontSize: 11, fontWeight: 800, color: enemyBase.difficultyColor }}>
            {enemyBase.difficulty} • TH Lv.{enemyBase.thLevel}
          </div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#ffe082', marginTop: 2 }}>
            Troops Remaining: {hud.troopsLeft}
          </div>
        </div>

        <div className="battle-panel">
          <div style={{ fontSize: 10, fontWeight: 800, color: '#e6d4b3' }}>TIME LEFT</div>
          <div className="battle-timer" style={{ color: hud.timeRemaining < 30 ? '#ff6b6b' : '#ffe066' }}>
            {mins}:{secs}
          </div>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: '#a9dfbf' }}>
            Tap outside red zone to deploy
          </div>
        </div>

        <div className="battle-panel" style={{ minWidth: 112 }}>
          <div style={{ fontSize: 10, fontWeight: 800, color: '#e6d4b3' }}>DESTRUCTION</div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: '#fff', lineHeight: 1.05 }}>
            {hud.destruction}%
          </div>
          <div className="battle-stars">
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                size={16}
                fill={hud.stars >= n ? '#ffcf33' : '#3a2c22'}
                color={hud.stars >= n ? '#fff59d' : '#7a6454'}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="map-controls" style={{ top: '42%' }}>
        <button className="icon-btn" onClick={() => onZoom(0.2)} title="Zoom In"><ZoomIn size={18} /></button>
        <button className="icon-btn" onClick={() => onZoom(-0.2)} title="Zoom Out"><ZoomOut size={18} /></button>
      </div>

      <div className="battle-bottom">
        <div className="deploy-tray">
          {troopEntries.map((t) => {
            const count = hud.availableTroops[t.id] || 0;
            const isSelected = selectedUnit?.kind === 'troop' && selectedUnit?.id === t.id;
            return (
              <button
                key={t.id}
                className={`deploy-slot ${isSelected ? 'selected' : ''} ${count === 0 ? 'empty' : ''}`}
                disabled={count === 0}
                onClick={() => {
                  soundEngine.click();
                  onSelectUnit({ kind: 'troop', id: t.id });
                }}
              >
                <span className="deploy-count">×{count}</span>
                <img src={getTroopIconUrl(t.id)} alt={t.name} />
                <span className="deploy-label">{t.name}</span>
              </button>
            );
          })}

          {spellEntries.map((s) => {
            const count = hud.availableSpells[s.id] || 0;
            const isSelected = selectedUnit?.kind === 'spell' && selectedUnit?.id === s.id;
            return (
              <button
                key={s.id}
                className={`deploy-slot spell ${isSelected ? 'selected' : ''} ${count === 0 ? 'empty' : ''}`}
                disabled={count === 0}
                onClick={() => {
                  soundEngine.click();
                  onSelectUnit({ kind: 'spell', id: s.id });
                }}
              >
                <span className="deploy-count" style={{ background: '#c06cf5', color: '#fff' }}>×{count}</span>
                <Sparkles size={32} color={s.color} style={{ margin: '4px 0' }} />
                <span className="deploy-label">{s.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>

        <button
          className="game-btn red"
          style={{ padding: '12px 16px', flexShrink: 0 }}
          onClick={() => {
            soundEngine.click();
            onSurrender();
          }}
        >
          <Flag size={16} /> End Raid
        </button>
      </div>
    </>
  );
}

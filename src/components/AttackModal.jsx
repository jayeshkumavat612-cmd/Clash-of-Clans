import React from 'react';
import { Swords, Coins, FlaskConical, Gem, Trophy, ShieldAlert } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { DIFFICULTY_TIERS } from '../game/config.js';
import { generateEnemyBase } from '../game/enemyGenerator.js';
import { getArmyUsed } from '../game/gameState.js';
import { soundEngine } from '../game/audio.js';

export function AttackModal({ state, onClose, onStartBattle, onOpenArmy }) {
  const armyUsed = getArmyUsed(state);
  const totalTroops = Object.values(state.army || {}).reduce((a, b) => a + (b || 0), 0);

  return (
    <Modal title="Choose Raid Target" icon={Swords} onClose={onClose}>
      {totalTroops === 0 && (
        <div className="row-item" style={{ background: '#fdecea', borderColor: '#e74c3c', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#922b21', fontWeight: 800 }}>
            <ShieldAlert size={20} /> Your army is empty! Train troops before attacking.
          </div>
          <button className="game-btn purple" onClick={() => { soundEngine.click(); onOpenArmy(); }}>
            Open Barracks
          </button>
        </div>
      )}

      <div style={{ fontSize: 13, fontWeight: 800, color: '#4d2c15', marginBottom: 10 }}>
        Ready Army: {totalTroops} units ({armyUsed} housing) — Select a kingdom village to raid:
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {DIFFICULTY_TIERS.map((tier) => {
          const preview = generateEnemyBase(tier.id, 0);
          return (
            <div key={tier.id} className="row-item" style={{ flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 700, color: '#3b2416' }}>
                    {tier.name}
                  </span>
                  <span
                    style={{
                      background: tier.color,
                      color: '#fff',
                      fontSize: 10.5,
                      fontWeight: 900,
                      padding: '2px 8px',
                      borderRadius: 99,
                      textShadow: '0 1px 2px rgba(0,0,0,0.35)',
                    }}
                  >
                    {tier.difficulty} • TH{tier.thLevel}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 12, fontSize: 12.5, fontWeight: 800, color: '#5d3a22', flexWrap: 'wrap' }}>
                  <span><Coins size={13} style={{ verticalAlign: -2, color: '#d49000' }} /> {preview.maxGold.toLocaleString()}</span>
                  <span><FlaskConical size={13} style={{ verticalAlign: -2, color: '#8b1fb8' }} /> {preview.maxElixir.toLocaleString()}</span>
                  <span><Gem size={13} style={{ verticalAlign: -2, color: '#119660' }} /> +{tier.bonusGems}</span>
                  <span><Trophy size={13} style={{ verticalAlign: -2, color: '#d68910' }} /> +{tier.trophyWin} / -{tier.trophyLose}</span>
                </div>
              </div>
              <button
                className="game-btn red"
                disabled={totalTroops === 0}
                onClick={() => {
                  soundEngine.click();
                  onStartBattle(tier.id);
                }}
              >
                <Swords size={16} /> Attack!
              </button>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

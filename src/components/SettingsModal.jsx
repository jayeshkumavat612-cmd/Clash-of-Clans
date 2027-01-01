import React, { useState } from 'react';
import { Settings, Volume2, Music, Sparkles, RotateCcw, HelpCircle, Info, User } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { soundEngine } from '../game/audio.js';

export function SettingsModal({ state, initialTab = 'general', onClose, onUpdateSettings, onUpdateProfile, onResetGame }) {
  const [tab, setTab] = useState(initialTab);
  const [confirmReset, setConfirmReset] = useState(false);
  const [nameInput, setNameInput] = useState(state.player.name);

  const tabs = [
    { id: 'general', label: 'Settings' },
    { id: 'help', label: 'Help' },
    { id: 'about', label: 'About' },
  ];

  const handleSaveName = () => {
    const clean = nameInput.trim().slice(0, 16);
    if (clean.length >= 2) {
      soundEngine.click();
      onUpdateProfile({ name: clean });
    }
  };

  return (
    <Modal title="Settings & Profile" icon={Settings} onClose={onClose} tabs={tabs} activeTab={tab} onTabChange={setTab} narrow>
      {tab === 'general' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="row-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            <div style={{ fontWeight: 800, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
              <User size={16} /> Commander Name
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="kc-input" value={nameInput} onChange={(e) => setNameInput(e.target.value)} maxLength={16} />
              <button className="game-btn gold" onClick={handleSaveName}>Save</button>
            </div>
          </div>

          <div className="row-item">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              <Volume2 size={18} /> Sound Effects
            </div>
            <button
              className={`game-btn ${state.settings.soundEnabled ? 'green' : 'brown'}`}
              onClick={() => onUpdateSettings({ soundEnabled: !state.settings.soundEnabled })}
            >
              {state.settings.soundEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="row-item">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              <Music size={18} /> Background Music
            </div>
            <button
              className={`game-btn ${state.settings.musicEnabled ? 'green' : 'brown'}`}
              onClick={() => onUpdateSettings({ musicEnabled: !state.settings.musicEnabled })}
            >
              {state.settings.musicEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="row-item">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              <Sparkles size={18} /> Graphics Quality
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {['low', 'medium', 'high'].map((q) => (
                <button
                  key={q}
                  className={`tab-btn ${state.settings.graphicsQuality === q ? 'active' : ''}`}
                  style={{ textTransform: 'capitalize', padding: '5px 10px' }}
                  onClick={() => { soundEngine.click(); onUpdateSettings({ graphicsQuality: q }); }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="row-item" style={{ background: '#fdecea', borderColor: '#e74c3c', flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <div style={{ fontWeight: 800, color: '#922b21', display: 'flex', alignItems: 'center', gap: 6 }}>
              <RotateCcw size={16} /> Danger Zone — Reset Kingdom
            </div>
            {!confirmReset ? (
              <button className="game-btn red" onClick={() => { soundEngine.click(); setConfirmReset(true); }}>
                Reset Game Progress
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="game-btn red" style={{ flex: 1 }} onClick={() => { onResetGame(); setConfirmReset(false); onClose(); }}>
                  Yes, Wipe Everything
                </button>
                <button className="game-btn brown" onClick={() => setConfirmReset(false)}>
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'help' && (
        <div style={{ fontSize: 13.5, lineHeight: 1.55, color: '#3b2416' }}>
          <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <HelpCircle size={17} /> How to Play Kingdom Clash
          </div>
          <ul style={{ paddingLeft: 18, marginTop: 4 }}>
            <li><strong>Build & Expand:</strong> Open the <em>Shop</em> to buy Gold Mines, Elixir Collectors, Storages, Barracks, Army Camps, Defenses, Walls, Traps, and Decorations.</li>
            <li><strong>Move & Upgrade:</strong> Tap any building in your village to view info, upgrade it, move it across the grid, rotate it, or sell it.</li>
            <li><strong>Collect Resources:</strong> Tap the floating coin/elixir bubbles above mines & collectors (or use the glowing button on the right) to gather resources.</li>
            <li><strong>Train & Research:</strong> Use <em>Army</em> to train 7 fantasy troop types, brew spells in the Spell Factory, and upgrade troops in the Laboratory.</li>
            <li><strong>Raid & Conquer:</strong> Hit <em>Attack</em> to pick an enemy village. Select a troop or spell at the bottom and tap outside the red zone to deploy!</li>
            <li><strong>Auto-Save:</strong> Progress saves automatically to your browser storage — even resource production & timers advance while you are away!</li>
          </ul>
        </div>
      )}

      {tab === 'about' && (
        <div style={{ textAlign: 'center', padding: '12px 6px', color: '#3b2416' }}>
          <Info size={32} color="#d49000" />
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: '8px 0 4px' }}>KINGDOM CLASH</h3>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: '#7a5d42', marginBottom: 12 }}>Version 1.0 • Original Strategy Game</div>
          <p style={{ fontSize: 13.5, lineHeight: 1.5 }}>
            A complete 2D real-time village-building and battle strategy game built with React, Phaser 3, HTML5 Canvas procedural art, and Web Audio synthesized soundscapes.
          </p>
          <p style={{ fontSize: 12, color: '#6e5034', marginTop: 10 }}>
            All artwork, characters, audio, and code are original creations. Architecture includes a Firebase-compatible multiplayer adapter ready for online sync.
          </p>
        </div>
      )}
    </Modal>
  );
}

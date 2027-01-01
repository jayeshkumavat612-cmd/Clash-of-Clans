import React from 'react';
import { Coins, FlaskConical, Gem, Settings, Trophy, Volume2, VolumeX } from 'lucide-react';
import { PLAYER_XP_FOR_LEVEL } from '../game/config.js';
import { getStorageCapacities } from '../game/gameState.js';
import { soundEngine } from '../game/audio.js';

export function TopBar({ state, onOpenSettings, onOpenProfile, onToggleSound }) {
  const caps = getStorageCapacities(state);
  const xpNeed = PLAYER_XP_FOR_LEVEL(state.player.level);
  const xpPct = Math.min(100, (state.player.xp / xpNeed) * 100);
  const goldPct = Math.min(100, (state.resources.gold / caps.goldCap) * 100);
  const elixirPct = Math.min(100, (state.resources.elixir / caps.elixirCap) * 100);

  return (
    <header className="top-bar">
      <div
        className="profile-pill"
        onClick={() => {
          soundEngine.click();
          onOpenProfile();
        }}
        title="View Profile & Progress"
      >
        <div className="level-badge">{state.player.level}</div>
        <div className="profile-meta">
          <div className="profile-name-row">
            <span>{state.player.name}</span>
          </div>
          <div className="xp-track">
            <div className="xp-fill" style={{ width: `${xpPct}%` }} />
          </div>
          <div className="trophy-chip">
            <Trophy size={11} />
            <span>{state.player.trophies}</span>
            {state.player.clanName && <span style={{ color: '#e6d4b3', marginLeft: 4 }}>• {state.player.clanName}</span>}
          </div>
        </div>
      </div>

      <div className="resources-cluster">
        <div className="res-pill gold" title={`Gold: ${Math.floor(state.resources.gold)} / ${caps.goldCap}`}>
          <div className="res-icon gold"><Coins size={14} strokeWidth={2.6} /></div>
          <div className="res-val">
            <span className="res-num">{Math.floor(state.resources.gold).toLocaleString()}</span>
            <span className="res-sub">/ {caps.goldCap.toLocaleString()}</span>
          </div>
          <div className="res-cap-bar" style={{ width: `${goldPct}%` }} />
        </div>

        <div className="res-pill elixir" title={`Elixir: ${Math.floor(state.resources.elixir)} / ${caps.elixirCap}`}>
          <div className="res-icon elixir"><FlaskConical size={14} strokeWidth={2.6} /></div>
          <div className="res-val">
            <span className="res-num">{Math.floor(state.resources.elixir).toLocaleString()}</span>
            <span className="res-sub">/ {caps.elixirCap.toLocaleString()}</span>
          </div>
          <div className="res-cap-bar" style={{ width: `${elixirPct}%` }} />
        </div>

        <div className="res-pill gems" title={`Gems: ${Math.floor(state.resources.gems)}`}>
          <div className="res-icon gems"><Gem size={14} strokeWidth={2.6} /></div>
          <div className="res-val">
            <span className="res-num">{Math.floor(state.resources.gems).toLocaleString()}</span>
            <span className="res-sub">Gems</span>
          </div>
        </div>

        <button
          className="icon-btn"
          onClick={() => {
            onToggleSound();
          }}
          title={state.settings.soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
        >
          {state.settings.soundEnabled ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </button>

        <button
          className="icon-btn"
          onClick={() => {
            soundEngine.click();
            onOpenSettings();
          }}
          title="Settings"
        >
          <Settings size={19} />
        </button>
      </div>
    </header>
  );
}

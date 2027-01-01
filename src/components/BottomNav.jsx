import React from 'react';
import { Store, Swords, Shield, Award, Users } from 'lucide-react';
import { soundEngine } from '../game/audio.js';
import { getClaimableBadgeCount } from '../game/gameState.js';

export function BottomNav({ state, onOpenShop, onOpenArmy, onOpenAttack, onOpenClan, onOpenAchievements }) {
  const claimBadge = getClaimableBadgeCount(state);
  const queueCount = (state.trainingQueue?.length || 0) + (state.spellQueue?.length || 0);

  return (
    <nav className="bottom-nav">
      <div className="bottom-group">
        <button
          className="nav-btn attack"
          onClick={() => {
            soundEngine.click();
            onOpenAttack();
          }}
        >
          <Swords size={24} strokeWidth={2.4} />
          <span>Attack</span>
        </button>
        <button
          className="nav-btn"
          onClick={() => {
            soundEngine.click();
            onOpenArmy();
          }}
        >
          <Shield size={21} strokeWidth={2.3} />
          <span>Army</span>
          {queueCount > 0 && <span className="nav-badge" style={{ background: '#2980b9' }}>{queueCount}</span>}
        </button>
      </div>

      <div className="bottom-group">
        <button
          className="nav-btn"
          onClick={() => {
            soundEngine.click();
            onOpenClan();
          }}
        >
          <Users size={21} strokeWidth={2.3} />
          <span>Clan</span>
        </button>
        <button
          className="nav-btn"
          onClick={() => {
            soundEngine.click();
            onOpenAchievements();
          }}
        >
          <Award size={21} strokeWidth={2.3} />
          <span>Rewards</span>
          {claimBadge > 0 && <span className="nav-badge">{claimBadge}</span>}
        </button>
        <button
          className="nav-btn"
          onClick={() => {
            soundEngine.click();
            onOpenShop();
          }}
        >
          <Store size={21} strokeWidth={2.3} />
          <span>Shop</span>
        </button>
      </div>
    </nav>
  );
}

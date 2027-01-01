import React, { useState } from 'react';
import { Award, Gem, Coins, FlaskConical, Check, Calendar } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { ACHIEVEMENT_DEFS, MISSION_DEFS, DAILY_REWARDS } from '../game/config.js';
import { getMetricValue, canClaimDailyReward } from '../game/gameState.js';
import { soundEngine } from '../game/audio.js';

export function AchievementsModal({ state, onClose, onClaimAchievement, onClaimMission, onClaimDaily }) {
  const dailyReady = canClaimDailyReward(state);
  const achBadge = ACHIEVEMENT_DEFS.filter((a) => !state.claimedAchievements.includes(a.id) && getMetricValue(state, a.metric) >= a.target).length;
  const misBadge = MISSION_DEFS.filter((m) => !state.claimedMissions.includes(m.id) && getMetricValue(state, m.metric) >= m.target).length;

  const [tab, setTab] = useState(dailyReady ? 'daily' : misBadge > 0 ? 'missions' : 'achievements');
  const nextDayIdx = (state.dailyReward?.streak || 0) % DAILY_REWARDS.length;

  const tabs = [
    { id: 'achievements', label: 'Achievements', badge: achBadge },
    { id: 'missions', label: 'Missions', badge: misBadge },
    { id: 'daily', label: 'Daily Rewards', badge: dailyReady ? 1 : 0 },
  ];

  return (
    <Modal title="Rewards & Progression" icon={Award} onClose={onClose} tabs={tabs} activeTab={tab} onTabChange={setTab}>
      {tab === 'achievements' && (
        <div>
          {ACHIEVEMENT_DEFS.map((a) => {
            const val = getMetricValue(state, a.metric);
            const claimed = state.claimedAchievements.includes(a.id);
            const done = val >= a.target;
            return (
              <div key={a.id} className="row-item" style={{ flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 210 }}>
                  <div style={{ fontWeight: 800, fontSize: 15, color: '#3b2416' }}>{a.title}</div>
                  <div style={{ fontSize: 12, color: '#5e4430', marginBottom: 6 }}>{a.desc}</div>
                  <div className="progress-track">
                    <div className="progress-fill amber" style={{ width: `${Math.min(100, (val / a.target) * 100)}%` }} />
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#6b4c33', marginTop: 3 }}>
                    {Math.min(val, a.target)} / {a.target} &nbsp;•&nbsp; Reward: <Gem size={11} style={{ verticalAlign: -2 }} /> {a.rewardGems} + {a.rewardXp} XP
                  </div>
                </div>
                {claimed ? (
                  <span style={{ color: '#1f9a53', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Check size={16} /> Claimed
                  </span>
                ) : (
                  <button
                    className="game-btn green"
                    disabled={!done}
                    onClick={() => { soundEngine.upgradeDone(); onClaimAchievement(a.id); }}
                  >
                    <Gem size={14} /> Claim
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'missions' && (
        <div>
          {MISSION_DEFS.map((m) => {
            const val = getMetricValue(state, m.metric);
            const claimed = state.claimedMissions.includes(m.id);
            const done = val >= m.target;
            return (
              <div key={m.id} className="row-item" style={{ flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 210 }}>
                  <div style={{ fontWeight: 800, fontSize: 15, color: '#3b2416' }}>{m.title}</div>
                  <div style={{ fontSize: 12, color: '#5e4430', marginBottom: 6 }}>{m.desc}</div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${Math.min(100, (val / m.target) * 100)}%` }} />
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#6b4c33', marginTop: 3, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span>{Math.min(val, m.target)}/{m.target}</span>
                    <span><Coins size={11} style={{ verticalAlign: -2 }} /> {m.rewardGold}</span>
                    <span><FlaskConical size={11} style={{ verticalAlign: -2 }} /> {m.rewardElixir}</span>
                    <span><Gem size={11} style={{ verticalAlign: -2 }} /> {m.rewardGems}</span>
                  </div>
                </div>
                {claimed ? (
                  <span style={{ color: '#1f9a53', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Check size={16} /> Done
                  </span>
                ) : (
                  <button
                    className="game-btn gold"
                    disabled={!done}
                    onClick={() => { soundEngine.upgradeDone(); onClaimMission(m.id); }}
                  >
                    Claim
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'daily' && (
        <div>
          <div style={{ textAlign: 'center', marginBottom: 12 }}>
            <Calendar size={26} color="#d49000" />
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>7-Day Login Streak</div>
            <div style={{ fontSize: 12.5, color: '#5e4430' }}>Current streak: <strong>{state.dailyReward?.streak || 0} days</strong></div>
          </div>
          <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', marginBottom: 14 }}>
            {DAILY_REWARDS.map((r, idx) => {
              const isToday = idx === nextDayIdx;
              const isPast = idx < nextDayIdx;
              return (
                <div
                  key={r.day}
                  className="game-card"
                  style={{
                    textAlign: 'center',
                    borderColor: isToday ? '#d49000' : isPast ? '#2ecc71' : '#c5a375',
                    background: isToday ? '#fff5c2' : undefined,
                  }}
                >
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, color: '#3b2416' }}>Day {r.day}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 800 }}><Coins size={11} /> {r.gold}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 800 }}><FlaskConical size={11} /> {r.elixir}</div>
                  <div style={{ fontSize: 12, fontWeight: 900, color: '#119660' }}><Gem size={11} /> {r.gems}</div>
                  {isPast && <div style={{ fontSize: 10, color: '#1f9a53', fontWeight: 900 }}>✓ CLAIMED</div>}
                </div>
              );
            })}
          </div>
          <button
            className="game-btn green full"
            disabled={!dailyReady}
            onClick={() => { soundEngine.upgradeDone(); onClaimDaily(); }}
          >
            {dailyReady ? `Claim Day ${DAILY_REWARDS[nextDayIdx].day} Reward!` : 'Already Claimed Today — Come Back Tomorrow!'}
          </button>
        </div>
      )}
    </Modal>
  );
}

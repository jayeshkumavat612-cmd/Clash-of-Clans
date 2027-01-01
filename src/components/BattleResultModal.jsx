import React from 'react';
import { Star, Coins, FlaskConical, Gem, Trophy, Home, Award } from 'lucide-react';
import { Modal } from './Modal.jsx';

export function BattleResultModal({ result, onReturn }) {
  if (!result) return null;

  return (
    <Modal
      title={result.victory ? 'VICTORY!' : 'DEFEAT'}
      icon={result.victory ? Award : Star}
      onClose={onReturn}
      narrow
    >
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 8 }}>
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              size={44}
              fill={result.stars >= n ? '#ffcf33' : '#c5b49b'}
              color={result.stars >= n ? '#d49000' : '#8c7860'}
              style={{ transform: n === 2 ? 'scale(1.18) translateY(-6px)' : 'none' }}
            />
          ))}
        </div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 700, color: result.victory ? '#1f9a53' : '#c0392b' }}>
          {result.destruction}% Destroyed
        </div>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#5d3a22' }}>
          {result.enemyName} ({result.difficulty}) {result.thDestroyed ? '• Town Hall Crushed!' : ''}
        </div>
      </div>

      <div className="row-item" style={{ justifyContent: 'space-around', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div style={{ textAlign: 'center' }}>
          <Coins size={22} color="#d49000" />
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>+{result.goldEarned.toLocaleString()}</div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#6b4c33' }}>Gold</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <FlaskConical size={22} color="#8b1fb8" />
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>+{result.elixirEarned.toLocaleString()}</div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#6b4c33' }}>Elixir</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <Gem size={22} color="#119660" />
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>+{result.gemsEarned}</div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#6b4c33' }}>Gems</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <Trophy size={22} color="#d68910" />
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: result.trophyDelta >= 0 ? '#1f9a53' : '#c0392b' }}>
            {result.trophyDelta >= 0 ? `+${result.trophyDelta}` : result.trophyDelta}
          </div>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#6b4c33' }}>Trophies</div>
        </div>
      </div>

      <div style={{ textAlign: 'center', fontSize: 13, fontWeight: 800, color: '#2980b9', marginBottom: 14 }}>
        +{result.xpEarned} Commander XP earned
      </div>

      <button className="game-btn green full" style={{ padding: '12px' }} onClick={onReturn}>
        <Home size={18} /> Return to Village
      </button>
    </Modal>
  );
}

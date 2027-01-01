import React, { useState } from 'react';
import { Users, Shield, Trophy, Send, LogOut, PlusCircle, Gift } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { multiplayerAdapter } from '../services/multiplayerAdapter.js';
import { soundEngine } from '../game/audio.js';

export function ClanModal({ state, onClose, onUpdateClan, onDonateXp, onToast }) {
  const [clans, setClans] = useState(() => multiplayerAdapter.getClans());
  const [tab, setTab] = useState(state.player.clanId ? 'myclan' : 'browse');
  const [chatText, setChatText] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const myClan = clans.find((c) => c.id === state.player.clanId) || null;
  const leaderboard = multiplayerAdapter.getLeaderboard(state.player);

  const refreshClans = () => setClans(multiplayerAdapter.getClans());

  const handleJoin = (clan) => {
    const joined = multiplayerAdapter.joinClan(clan.id, state.player);
    if (joined) {
      onUpdateClan(joined.id, joined.name);
      refreshClans();
      setTab('myclan');
      onToast(`Joined ${joined.name}!`, 'success');
    }
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (newName.trim().length < 3) {
      onToast('Clan name must be at least 3 characters.', 'error');
      return;
    }
    const colors = ['#c0392b', '#2980b9', '#27ae60', '#8e44ad', '#d35400'];
    const created = multiplayerAdapter.createClan({
      name: newName,
      description: newDesc,
      badgeColor: colors[Math.floor(Math.random() * colors.length)],
      player: state.player,
    });
    onUpdateClan(created.id, created.name);
    setNewName('');
    setNewDesc('');
    refreshClans();
    setTab('myclan');
    onToast(`Founded ${created.name}!`, 'success');
  };

  const handleLeave = () => {
    if (!myClan) return;
    multiplayerAdapter.leaveClan(myClan.id, state.player.name);
    onUpdateClan(null, null);
    refreshClans();
    setTab('browse');
    onToast('Left clan.');
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!myClan || !chatText.trim()) return;
    multiplayerAdapter.postMessage(myClan.id, state.player.name, chatText);
    setChatText('');
    refreshClans();
  };

  const handleRequestTroops = () => {
    if (!myClan) return;
    multiplayerAdapter.postMessage(myClan.id, state.player.name, '🛡️ Requesting reinforcements for my next raid!');
    refreshClans();
    onToast('Reinforcement request posted!', 'success');
  };

  const handleDonate = () => {
    if (!myClan) return;
    multiplayerAdapter.donateToMember(myClan.id, state.player.name);
    onDonateXp(15);
    refreshClans();
    onToast('Donated troops! (+15 XP)', 'success');
  };

  const tabs = [
    ...(myClan ? [{ id: 'myclan', label: 'My Clan' }] : []),
    { id: 'browse', label: 'Browse Clans' },
    { id: 'create', label: 'Create Clan' },
    { id: 'leaderboard', label: 'Leaderboard' },
  ];

  return (
    <Modal title="Clans & Rankings" icon={Users} onClose={onClose} tabs={tabs} activeTab={tab} onTabChange={setTab}>
      {tab === 'myclan' && myClan && (
        <div>
          <div className="row-item" style={{ background: '#fff8e1', borderColor: myClan.badgeColor }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 46, height: 46, borderRadius: 12, background: myClan.badgeColor, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', border: '2px solid #ffe066' }}>
                <Shield size={24} />
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700 }}>{myClan.name} <span style={{ fontSize: 12, color: '#7a5d42' }}>{myClan.tag}</span></div>
                <div style={{ fontSize: 12, color: '#5e4430' }}>{myClan.description}</div>
              </div>
            </div>
            <button className="game-btn red" onClick={() => { soundEngine.click(); handleLeave(); }}>
              <LogOut size={14} /> Leave
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <button className="game-btn blue" onClick={() => { soundEngine.click(); handleRequestTroops(); }}>
              Request Troops
            </button>
            <button className="game-btn green" onClick={() => { soundEngine.click(); handleDonate(); }}>
              <Gift size={14} /> Donate Troops (+15 XP)
            </button>
          </div>

          <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Clan Chat</div>
          <div style={{ maxHeight: 165, overflowY: 'auto', background: '#fffdf7', border: '2px solid #c5a375', borderRadius: 12, padding: 8, marginBottom: 8 }}>
            {(myClan.messages || []).map((m) => (
              <div key={m.id} style={{ marginBottom: 6, fontSize: 12.5, color: m.system ? '#2980b9' : '#2c1a0e', fontStyle: m.system ? 'italic' : 'normal' }}>
                {!m.system && <strong>{m.sender}: </strong>}
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleSend} style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
            <input className="kc-input" value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Write a message to your clan..." />
            <button type="submit" className="game-btn gold"><Send size={15} /></button>
          </form>

          <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Members ({myClan.members.length})</div>
          {myClan.members.map((m, i) => (
            <div key={i} className="row-item">
              <div>
                <strong>{m.name}</strong> <span style={{ fontSize: 11, color: '#8e5a23', fontWeight: 800 }}>• {m.role} • Lv.{m.level}</span>
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#5d3a22' }}>
                Donated: {m.donated || 0} &nbsp;|&nbsp; <Trophy size={12} style={{ verticalAlign: -2, color: '#d68910' }} /> {m.trophies}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'browse' && (
        <div>
          <div style={{ fontSize: 12, color: '#6e5034', fontWeight: 700, marginBottom: 10 }}>
            Local Multiplayer-Ready Mode (Firebase Firestore compatible adapter ready for live sync)
          </div>
          {clans.map((c) => {
            const isMine = state.player.clanId === c.id;
            return (
              <div key={c.id} className="row-item">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 12, background: c.badgeColor, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', flexShrink: 0 }}>
                    <Shield size={22} />
                  </div>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 16 }}>{c.name} <span style={{ fontSize: 11, color: '#7a5d42' }}>{c.tag}</span></div>
                    <div style={{ fontSize: 12, color: '#5e4430' }}>{c.members.length} members • {c.description}</div>
                  </div>
                </div>
                {isMine ? (
                  <button className="game-btn brown" onClick={() => setTab('myclan')}>Open</button>
                ) : (
                  <button className="game-btn green" disabled={Boolean(state.player.clanId)} onClick={() => { soundEngine.click(); handleJoin(c); }}>
                    Join
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'create' && (
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label style={{ fontSize: 12.5, fontWeight: 800, display: 'block', marginBottom: 4 }}>Clan Name</label>
            <input className="kc-input" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={22} placeholder="e.g., Golden Knights" />
          </div>
          <div>
            <label style={{ fontSize: 12.5, fontWeight: 800, display: 'block', marginBottom: 4 }}>Description</label>
            <input className="kc-input" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} maxLength={120} placeholder="Share strategies, donate troops, conquer!" />
          </div>
          <button type="submit" className="game-btn green" disabled={Boolean(state.player.clanId)}>
            <PlusCircle size={16} /> Create Clan
          </button>
          {state.player.clanId && <div style={{ fontSize: 12, color: '#c0392b', fontWeight: 700 }}>Leave your current clan before creating a new one.</div>}
        </form>
      )}

      {tab === 'leaderboard' && (
        <div>
          {leaderboard.map((p, idx) => (
            <div key={idx} className="row-item" style={p.isSelf ? { borderColor: '#d49000', background: '#fff6d1' } : undefined}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 26, fontFamily: 'var(--font-display)', fontSize: 17, color: idx < 3 ? '#d49000' : '#5e4430' }}>
                  #{idx + 1}
                </span>
                <div>
                  <div style={{ fontWeight: 800 }}>{p.name} {p.isSelf && '(You)'}</div>
                  <div style={{ fontSize: 11.5, color: '#6e5034' }}>Lv.{p.level} • Clan: {p.clan}</div>
                </div>
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, color: '#b77900' }}>
                <Trophy size={14} style={{ verticalAlign: -2 }} /> {p.trophies}
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

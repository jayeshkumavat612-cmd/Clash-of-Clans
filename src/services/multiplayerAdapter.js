// Firebase-compatible Multiplayer Architecture Adapter
// Uses a local persistent mock backend out of the box.
// To connect live Firebase Firestore, configure FIREBASE_CONFIG and swap the adapter methods.

const CLAN_KEY = 'kingdom_clash_clans_v1';

export const FIREBASE_READY_SCHEMA = {
  collections: {
    players: 'players/{uid} -> { name, level, trophies, townHallLevel, villageSnapshot, updatedAt }',
    clans: 'clans/{clanId} -> { name, tag, badge, desc, members[], messages[], trophySum }',
    raids: 'raids/{raidId} -> { attackerUid, defenderUid, stars, destruction, loot, replayEvents[], createdAt }',
  },
};

const DEFAULT_CLANS = [
  {
    id: 'clan_valiant',
    name: 'Valiant Vanguard',
    tag: '#KCV901',
    badgeColor: '#c0392b',
    description: 'Friendly kingdom builders sharing troops and conquering raids together!',
    minTrophies: 0,
    members: [
      { name: 'Sir Cedric', role: 'Leader', level: 12, trophies: 680, donated: 42 },
      { name: 'Elena Swift', role: 'Co-Leader', level: 9, trophies: 510, donated: 28 },
      { name: 'Bram Ironfist', role: 'Elder', level: 7, trophies: 340, donated: 16 },
      { name: 'Lyra Star', role: 'Member', level: 5, trophies: 215, donated: 9 },
    ],
    messages: [
      { id: 'msg1', sender: 'Sir Cedric', text: 'Welcome to Valiant Vanguard! Need Warriors or Wizards? Just request!', ts: Date.now() - 3600000 },
      { id: 'msg2', sender: 'Elena Swift', text: 'Just got 3 stars on Ironwood Hamlet with Giants + Archers!', ts: Date.now() - 1200000 },
    ],
  },
  {
    id: 'clan_emerald',
    name: 'Emerald Keepers',
    tag: '#KCE442',
    badgeColor: '#27ae60',
    description: 'Tactical village architects aiming for the top of the valley leaderboard.',
    minTrophies: 0,
    members: [
      { name: 'Thornwarden', role: 'Leader', level: 14, trophies: 820, donated: 55 },
      { name: 'Mira Oak', role: 'Elder', level: 8, trophies: 430, donated: 22 },
      { name: 'Dorian Gale', role: 'Member', level: 6, trophies: 290, donated: 12 },
    ],
    messages: [
      { id: 'msg3', sender: 'Thornwarden', text: 'Keep your Air Defence near your storages once dragons appear!', ts: Date.now() - 2400000 },
    ],
  },
  {
    id: 'clan_obsidian',
    name: 'Dragon Slayers',
    tag: '#KCD777',
    badgeColor: '#8e44ad',
    description: 'Fearless raiders hunting 3-star victories across every citadel.',
    minTrophies: 50,
    members: [
      { name: 'Ignis Rex', role: 'Leader', level: 16, trophies: 1050, donated: 88 },
      { name: 'Vex Ember', role: 'Co-Leader', level: 11, trophies: 620, donated: 39 },
    ],
    messages: [
      { id: 'msg4', sender: 'Ignis Rex', text: 'Who dares scout Dragon’s Peak tonight?', ts: Date.now() - 1800000 },
    ],
  },
];

function loadClans() {
  try {
    const raw = localStorage.getItem(CLAN_KEY);
    if (!raw) return DEFAULT_CLANS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CLANS;
  } catch {
    return DEFAULT_CLANS;
  }
}

function saveClans(clans) {
  try {
    localStorage.setItem(CLAN_KEY, JSON.stringify(clans));
  } catch {
    // ignore
  }
}

export const multiplayerAdapter = {
  mode: 'local', // Switch to 'firebase' when live credentials are supplied

  getClans() {
    return loadClans();
  },

  createClan({ name, description, badgeColor, player }) {
    const clans = loadClans();
    const id = 'clan_' + Date.now();
    const tag = '#KC' + Math.floor(1000 + Math.random() * 9000);
    const clan = {
      id,
      name: name.trim().slice(0, 22),
      tag,
      badgeColor: badgeColor || '#2980b9',
      description: (description || 'A rising kingdom clan!').trim().slice(0, 120),
      minTrophies: 0,
      members: [
        { name: player.name, role: 'Leader', level: player.level, trophies: player.trophies, donated: 0, isSelf: true },
      ],
      messages: [
        { id: 'sys_' + Date.now(), sender: 'System', text: `${player.name} founded ${name.trim()}!`, ts: Date.now(), system: true },
      ],
    };
    clans.unshift(clan);
    saveClans(clans);
    return clan;
  },

  joinClan(clanId, player) {
    const clans = loadClans();
    const clan = clans.find((c) => c.id === clanId);
    if (!clan) return null;
    if (!clan.members.some((m) => m.isSelf || m.name === player.name)) {
      clan.members.push({ name: player.name, role: 'Member', level: player.level, trophies: player.trophies, donated: 0, isSelf: true });
      clan.messages.push({ id: 'sys_' + Date.now(), sender: 'System', text: `${player.name} joined the clan!`, ts: Date.now(), system: true });
    }
    saveClans(clans);
    return clan;
  },

  leaveClan(clanId, playerName) {
    const clans = loadClans();
    const clan = clans.find((c) => c.id === clanId);
    if (clan) {
      clan.members = clan.members.filter((m) => !m.isSelf && m.name !== playerName);
      clan.messages.push({ id: 'sys_' + Date.now(), sender: 'System', text: `${playerName} left the clan.`, ts: Date.now(), system: true });
      saveClans(clans);
    }
  },

  postMessage(clanId, sender, text, extra = {}) {
    const clans = loadClans();
    const clan = clans.find((c) => c.id === clanId);
    if (!clan) return null;
    const msg = { id: 'm_' + Date.now() + Math.random().toString(36).slice(2, 5), sender, text: text.trim().slice(0, 180), ts: Date.now(), ...extra };
    clan.messages.push(msg);
    if (clan.messages.length > 40) clan.messages = clan.messages.slice(-40);
    saveClans(clans);
    return clan;
  },

  donateToMember(clanId, playerName) {
    const clans = loadClans();
    const clan = clans.find((c) => c.id === clanId);
    if (!clan) return null;
    const self = clan.members.find((m) => m.isSelf || m.name === playerName);
    if (self) self.donated = (self.donated || 0) + 1;
    clan.messages.push({ id: 'don_' + Date.now(), sender: 'System', text: `${playerName} donated reinforcements to the clan! (+15 XP)`, ts: Date.now(), system: true });
    saveClans(clans);
    return clan;
  },

  getLeaderboard(player) {
    const seeded = [
      { name: 'Ignis Rex', level: 16, trophies: 1050, clan: 'Dragon Slayers' },
      { name: 'Thornwarden', level: 14, trophies: 820, clan: 'Emerald Keepers' },
      { name: 'Sir Cedric', level: 12, trophies: 680, clan: 'Valiant Vanguard' },
      { name: 'Vex Ember', level: 11, trophies: 620, clan: 'Dragon Slayers' },
      { name: 'Elena Swift', level: 9, trophies: 510, clan: 'Valiant Vanguard' },
      { name: 'Mira Oak', level: 8, trophies: 430, clan: 'Emerald Keepers' },
      { name: 'Bram Ironfist', level: 7, trophies: 340, clan: 'Valiant Vanguard' },
      { name: 'Dorian Gale', level: 6, trophies: 290, clan: 'Emerald Keepers' },
      { name: 'Lyra Star', level: 5, trophies: 215, clan: 'Valiant Vanguard' },
      { name: player.name, level: player.level, trophies: player.trophies, clan: player.clanName || 'None', isSelf: true },
    ];
    return seeded.sort((a, b) => b.trophies - a.trophies);
  },
};

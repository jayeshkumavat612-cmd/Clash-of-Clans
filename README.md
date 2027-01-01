# KINGDOM CLASH — 2D Real-Time Village-Building & Strategy Game

A complete, polished, original 2D real-time strategy and village-building game built with **React 18**, **Phaser 3**, **HTML5 Canvas procedural graphics**, **Web Audio API synthesized soundscapes**, and persistent **LocalStorage/IndexedDB** saving.

## Features

- **Interactive Fantasy Village (`VillageScene`)**
  - 20×20 buildable grass grid surrounded by animated rivers, wooden bridges, trees, wildflowers, and drifting clouds.
  - Smooth pan, mouse-wheel zoom, pinch-to-zoom, and +/- zoom controls.
  - Drag-and-drop building placement & relocation with real-time valid (green) / blocked (red) collision highlighting.
- **Complete Building System (16 functional buildings + 5 decorations)**
  - **Main:** Town Hall (Lv.1–5, unlocks new buildings & boosts capacities)
  - **Resources:** Gold Mine, Gold Storage, Elixir Collector, Elixir Storage
  - **Military:** Barracks, Army Camp, Laboratory, Spell Factory
  - **Defence:** Cannon, Archer Tower, Mortar, Wizard Tower, Air Defence, Walls, Hidden Trap
  - **Decorations:** Royal Pine, Crystal Fountain, Hero Statue, Kingdom Banner, Glow Lantern
  - Move, rotate, upgrade with timers, finish instantly with Gems, sell eligible buildings, and inspect stats.
- **Resource Management**
  - Gold, Elixir, and Gems with dynamic storage caps, offline & live production, floating collect bubbles, animated sparkle popups, and a one-tap Collect All button.
- **Army, Spells & Laboratory**
  - **7 Original Troops:** Warrior, Archer, Giant, Wizard, Knight, Healer (flying), and Dragon (flying).
  - Real-time Barracks training queue with cancellation/refunds and Gem finish.
  - **3 Battle Spells:** Healing, Rage, and Lightning.
  - Laboratory troop upgrades (Lv.1–5).
- **Real-Time Battle System (`BattleScene`)**
  - 5 difficulty tiers from **Goblin Outpost (Easy)** to **Dragon's Peak (Legendary)**.
  - Smart troop AI (Giants prioritize defenses, Healers restore wounded allies, Dragons fly over walls, ground units breach walls).
  - Active defense targeting (ground / air / splash mortar arcs / wizard magic / air defense rockets / hidden bomb traps).
  - 3-star victory system (50% destruction, Town Hall destroyed, 100% destruction), battle timer, loot rewards, trophies, and Commander XP.
- **Progression, Clans & Settings**
  - Commander Levels & XP, Trophies, 12 Achievements, 5 Missions, and 7-day Daily Rewards.
  - Local Firebase-compatible **Clan** system (`src/services/multiplayerAdapter.js`) with clan creation/joining, chat, troop requests, donations, and leaderboard.
  - Settings for Sound FX, Music, Graphics Quality, Commander Name, Help, About, and Reset Game with confirmation.
- **Auto-Save & Offline Catch-Up**
  - Automatic persistence to `localStorage` with `IndexedDB` mirroring.

## Getting Started

### Prerequisites
- Node.js 18+ (tested on Node v24)

### Install & Run Locally

```bash
npm install
npm run dev
```

*(On Windows PowerShell if script execution policy blocks `npm`, use `npm.cmd install` and `npm.cmd run dev`.)*

Open the displayed local URL (default `http://localhost:5173`) in your browser.

### Production Build

```bash
npm run build
npm run preview
```

## Project Structure

```
src/
├── App.jsx
├── main.jsx
├── index.css
├── game/
│   ├── config.js          # All balance data & definitions
│   ├── gameState.js       # Economy, timers, validation, actions
│   ├── storage.js         # LocalStorage + IndexedDB persistence
│   ├── enemyGenerator.js  # Difficulty-scaled enemy base generator
│   ├── audio.js           # Procedural Web Audio music & SFX
│   ├── textures.js        # Procedural 2D cartoon canvas renderer
│   └── phaser/
│       ├── createGame.js
│       ├── mapRenderer.js
│       ├── VillageScene.js
│       └── BattleScene.js
├── services/
│   └── multiplayerAdapter.js  # Firebase-ready clan & leaderboard adapter
└── components/            # React HUD & modals
```

## Firebase Multiplayer Readiness

`src/services/multiplayerAdapter.js` documents the Firestore schema (`players`, `clans`, `raids`) and isolates all social/clan operations behind a clean adapter so live Firebase Auth & Firestore can be plugged in without rewriting UI or Phaser scenes.

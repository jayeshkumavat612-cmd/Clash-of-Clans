import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ZoomIn, ZoomOut, Coins } from 'lucide-react';
import {
  loadOrCreateState,
  tickState,
  GameActions,
  findOpenSpot,
} from './game/gameState.js';
import { saveGameSync } from './game/storage.js';
import { generateEnemyBase } from './game/enemyGenerator.js';
import { createKingdomGame } from './game/phaser/createGame.js';
import { soundEngine } from './game/audio.js';

import { TopBar } from './components/TopBar.jsx';
import { BottomNav } from './components/BottomNav.jsx';
import { BuildingBar } from './components/BuildingBar.jsx';
import { ShopModal } from './components/ShopModal.jsx';
import { ArmyModal } from './components/ArmyModal.jsx';
import { AttackModal } from './components/AttackModal.jsx';
import { BattleHUD } from './components/BattleHUD.jsx';
import { BattleResultModal } from './components/BattleResultModal.jsx';
import { ClanModal } from './components/ClanModal.jsx';
import { AchievementsModal } from './components/AchievementsModal.jsx';
import { BuildingInfoModal } from './components/BuildingInfoModal.jsx';
import { SettingsModal } from './components/SettingsModal.jsx';
import { ToastContainer } from './components/ToastContainer.jsx';

export default function App() {
  const [state, setState] = useState(() => loadOrCreateState());
  const stateRef = useRef(state);
  stateRef.current = state;

  const [activeModal, setActiveModal] = useState(null); // null | 'shop' | 'army' | 'attack' | 'clan' | 'achievements' | 'settings' | 'info'
  const [armyInitialTab, setArmyInitialTab] = useState('train');
  const [settingsTab, setSettingsTab] = useState('general');
  const [selectedId, setSelectedId] = useState(null);
  const [infoBuildingId, setInfoBuildingId] = useState(null);
  const [placementMode, setPlacementMode] = useState(null);

  // Battle state
  const [inBattle, setInBattle] = useState(false);
  const [currentEnemyBase, setCurrentEnemyBase] = useState(null);
  const [battleHud, setBattleHud] = useState(null);
  const [selectedBattleUnit, setSelectedBattleUnit] = useState(null);
  const [battleResult, setBattleResult] = useState(null);
  const battleSeedRef = useRef(0);

  // Toasts
  const [toasts, setToasts] = useState([]);
  const addToast = useCallback((text, kind = '') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, text, kind }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2600);
  }, []);

  // Phaser container & refs
  const canvasHostRef = useRef(null);
  const gameRef = useRef(null);
  const villageSceneRef = useRef(null);
  const battleSceneRef = useRef(null);

  const commitState = useCallback((next) => {
    stateRef.current = next;
    setState(next);
    const vScene = villageSceneRef.current || gameRef.current?.scene?.getScene('VillageScene');
    if (vScene && vScene.isSceneReady) {
      vScene.syncState(next);
    }
  }, []);

  const handleCollectResource = useCallback((id) => {
    const res = GameActions.collectResource(stateRef.current, id);
    if (res.ok) {
      commitState(res.state);
      if (res.resourceType === 'gold') soundEngine.coin();
      else soundEngine.elixir();
      villageSceneRef.current?.spawnCollectFX?.(res.gx, res.gy, res.resourceType, res.amount);
    } else if (res.error) {
      soundEngine.error();
      addToast(res.error, 'error');
    }
  }, [commitState, addToast]);

  // Apply initial audio settings
  useEffect(() => {
    soundEngine.setSettings({
      soundEnabled: state.settings.soundEnabled,
      musicEnabled: state.settings.musicEnabled,
    });
  }, [state.settings.soundEnabled, state.settings.musicEnabled]);

  // Initialize Phaser game once
  useEffect(() => {
    if (!canvasHostRef.current || gameRef.current) return;

    const bridge = {
      getState: () => stateRef.current,
      onSceneReady: (scene) => {
        if (scene.scene.key === 'VillageScene') {
          villageSceneRef.current = scene;
          scene.syncState(stateRef.current);
        }
      },
      onSelectBuilding: (id) => {
        setSelectedId(id);
      },
      onPlacementUpdate: (pm) => {
        setPlacementMode(pm);
      },
      onCollectResource: (id) => {
        handleCollectResource(id);
      },
      onBattleHudUpdate: (hud) => {
        setBattleHud(hud);
      },
      onAutoSelectUnit: (unit) => {
        setSelectedBattleUnit(unit);
      },
      onBattleEnd: (res) => {
        setBattleResult(res);
        const updated = GameActions.applyBattleResult(stateRef.current, res);
        commitState(updated);
      },
    };

    const game = createKingdomGame(canvasHostRef.current, bridge);
    gameRef.current = game;

    return () => {
      game.destroy(true);
      if (canvasHostRef.current) {
        while (canvasHostRef.current.firstChild) {
          canvasHostRef.current.removeChild(canvasHostRef.current.firstChild);
        }
      }
      gameRef.current = null;
      villageSceneRef.current = null;
      battleSceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Periodic game tick: timers, production, training, auto-save
  useEffect(() => {
    let saveCounter = 0;
    const interval = setInterval(() => {
      const { state: next, changed, events } = tickState(stateRef.current, Date.now());
      if (changed) {
        commitState(next);
        for (const ev of events) {
          if (ev.type === 'upgrade_done' || ev.type === 'build_done') {
            soundEngine.upgradeDone();
            addToast(`${ev.type === 'upgrade_done' ? 'Upgrade' : 'Construction'} finished!`, 'success');
          } else if (ev.type === 'level_up') {
            soundEngine.upgradeDone();
            addToast(`Level Up! Commander Lv.${ev.level} (+10 Gems)`, 'success');
          } else if (ev.type === 'research_done') {
            soundEngine.upgradeDone();
            addToast(`Research complete! Lv.${ev.level}`, 'success');
          } else if (ev.type === 'spell_ready') {
            soundEngine.magic();
          }
        }
        if (events.length > 0) saveGameSync(next);
      }
      saveCounter += 1;
      if (saveCounter >= 6) {
        saveCounter = 0;
        saveGameSync(stateRef.current);
      }
    }, 500);

    const onBeforeUnload = () => saveGameSync(stateRef.current);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [commitState, addToast]);

  // Actions
  const handleBuyBuilding = (type) => {
    const spot = findOpenSpot(stateRef.current.buildings, type);
    if (!spot) {
      addToast('No open space in your village!', 'error');
      return;
    }
    setActiveModal(null);
    villageSceneRef.current?.startPlacement({ mode: 'new', type, gx: spot.gx, gy: spot.gy });
  };

  const handleConfirmPlacement = () => {
    if (!placementMode) return;
    if (placementMode.mode === 'new') {
      const res = GameActions.placeNewBuilding(stateRef.current, placementMode.type, placementMode.gx, placementMode.gy);
      if (res.ok) {
        soundEngine.build();
        commitState(res.state);
        villageSceneRef.current?.cancelPlacement();
        addToast(res.toast, 'success');
      } else {
        soundEngine.error();
        addToast(res.error, 'error');
      }
    } else {
      const res = GameActions.moveBuilding(stateRef.current, placementMode.buildingId, placementMode.gx, placementMode.gy);
      if (res.ok) {
        soundEngine.build();
        commitState(res.state);
        villageSceneRef.current?.cancelPlacement();
        villageSceneRef.current?.selectBuilding(placementMode.buildingId);
      } else {
        soundEngine.error();
        addToast(res.error, 'error');
      }
    }
  };

  const handleCancelPlacement = () => {
    villageSceneRef.current?.cancelPlacement();
  };

  const handleUpgrade = (id) => {
    const res = GameActions.upgradeBuilding(stateRef.current, id);
    if (res.ok) {
      soundEngine.build();
      commitState(res.state);
      addToast(res.toast, 'success');
    } else {
      soundEngine.error();
      addToast(res.error, 'error');
    }
  };

  const handleFinishGems = (id) => {
    const res = GameActions.finishBuildingWithGems(stateRef.current, id);
    if (res.ok) {
      soundEngine.upgradeDone();
      commitState(res.state);
      addToast(res.toast, 'success');
    } else {
      soundEngine.error();
      addToast(res.error, 'error');
    }
  };

  const handleMove = (b) => {
    villageSceneRef.current?.startPlacement({ mode: 'move', type: b.type, buildingId: b.id, gx: b.gx, gy: b.gy });
  };

  const handleRotate = (id) => {
    const res = GameActions.rotateBuilding(stateRef.current, id);
    if (res.ok) commitState(res.state);
  };

  const handleSell = (id) => {
    const res = GameActions.sellBuilding(stateRef.current, id);
    if (res.ok) {
      soundEngine.coin();
      commitState(res.state);
      villageSceneRef.current?.selectBuilding(null);
      addToast(res.toast);
    } else {
      soundEngine.error();
      addToast(res.error, 'error');
    }
  };

  const handleCollectAll = () => {
    const { state: next, totalGold, totalElixir } = GameActions.collectAllResources(stateRef.current);
    if (totalGold > 0 || totalElixir > 0) {
      commitState(next);
      soundEngine.coin();
      const parts = [];
      if (totalGold > 0) parts.push(`+${totalGold} Gold`);
      if (totalElixir > 0) parts.push(`+${totalElixir} Elixir`);
      addToast(`Collected ${parts.join(' & ')}!`, 'success');
    } else {
      addToast('Storages full or nothing ready yet.');
    }
  };

  const handleStartBattle = (tierId) => {
    const game = gameRef.current;
    if (!game) return;
    battleSeedRef.current += 1;
    const enemyBase = generateEnemyBase(tierId, battleSeedRef.current);
    setActiveModal(null);
    setSelectedId(null);
    villageSceneRef.current?.cancelPlacement();
    setCurrentEnemyBase(enemyBase);
    setBattleResult(null);
    setInBattle(true);

    const firstTroop = Object.entries(stateRef.current.army || {}).find(([, c]) => c > 0);
    setSelectedBattleUnit(firstTroop ? { kind: 'troop', id: firstTroop[0] } : null);

    game.scene.stop('VillageScene');
    game.scene.start('BattleScene', {
      bridge: game.registry.get('bridge'),
      battleData: {
        enemyBase,
        army: stateRef.current.army,
        spells: stateRef.current.spells,
        troopLevels: stateRef.current.troopLevels,
        graphicsQuality: stateRef.current.settings.graphicsQuality,
      },
    });
    battleSceneRef.current = game.scene.getScene('BattleScene');
  };

  const handleReturnFromBattle = () => {
    const game = gameRef.current;
    setBattleResult(null);
    setInBattle(false);
    setBattleHud(null);
    setCurrentEnemyBase(null);
    soundEngine.setBattleMode(false);
    if (game) {
      game.scene.stop('BattleScene');
      game.scene.start('VillageScene', { bridge: game.registry.get('bridge') });
      villageSceneRef.current = game.scene.getScene('VillageScene');
    }
  };

  const handleSelectBattleUnit = (unit) => {
    setSelectedBattleUnit(unit);
    const scene = gameRef.current?.scene?.getScene('BattleScene');
    scene?.setSelectedUnit?.(unit);
  };

  const selectedBuilding = selectedId ? state.buildings.find((b) => b.id === selectedId) : null;
  const infoBuilding = infoBuildingId ? state.buildings.find((b) => b.id === infoBuildingId) : null;
  const hasReadyCollect = state.buildings.some(
    (b) => (b.type === 'gold_mine' || b.type === 'elixir_collector') && Math.floor(b.stored || 0) >= 15
  );

  return (
    <div className="app-root">
      <div className="game-canvas-host" ref={canvasHostRef} />

      <ToastContainer toasts={toasts} />

      {!inBattle ? (
        <>
          <TopBar
            state={state}
            onOpenSettings={() => { setSettingsTab('general'); setActiveModal('settings'); }}
            onOpenProfile={() => { setSettingsTab('general'); setActiveModal('settings'); }}
            onToggleSound={() => {
              const nextEnabled = !state.settings.soundEnabled;
              const next = GameActions.updateSettings(stateRef.current, { soundEnabled: nextEnabled, musicEnabled: nextEnabled });
              commitState(next);
            }}
          />

          <div className="map-controls">
            {hasReadyCollect && (
              <button className="collect-all-btn" onClick={handleCollectAll} title="Collect All Resources">
                <Coins size={20} strokeWidth={2.5} />
              </button>
            )}
            <button className="icon-btn" onClick={() => villageSceneRef.current?.zoomBy?.(0.2)} title="Zoom In">
              <ZoomIn size={18} />
            </button>
            <button className="icon-btn" onClick={() => villageSceneRef.current?.zoomBy?.(-0.2)} title="Zoom Out">
              <ZoomOut size={18} />
            </button>
          </div>

          <BuildingBar
            state={state}
            selectedBuilding={selectedBuilding}
            placementMode={placementMode}
            onConfirmPlacement={handleConfirmPlacement}
            onCancelPlacement={handleCancelPlacement}
            onInfo={(b) => { setInfoBuildingId(b.id); setActiveModal('info'); }}
            onUpgrade={handleUpgrade}
            onMove={handleMove}
            onRotate={handleRotate}
            onSell={handleSell}
            onCollect={handleCollectResource}
            onFinishGems={handleFinishGems}
            onOpenArmyTab={(t) => { setArmyInitialTab(t); setActiveModal('army'); }}
          />

          <BottomNav
            state={state}
            onOpenShop={() => setActiveModal('shop')}
            onOpenArmy={() => { setArmyInitialTab('train'); setActiveModal('army'); }}
            onOpenAttack={() => setActiveModal('attack')}
            onOpenClan={() => setActiveModal('clan')}
            onOpenAchievements={() => setActiveModal('achievements')}
          />
        </>
      ) : (
        <BattleHUD
          hud={battleHud}
          enemyBase={currentEnemyBase}
          selectedUnit={selectedBattleUnit}
          onSelectUnit={handleSelectBattleUnit}
          onSurrender={() => gameRef.current?.scene?.getScene('BattleScene')?.surrender?.()}
          onZoom={(d) => gameRef.current?.scene?.getScene('BattleScene')?.zoomBy?.(d)}
        />
      )}

      {/* Modals */}
      {activeModal === 'shop' && (
        <ShopModal state={state} onClose={() => setActiveModal(null)} onBuyBuilding={handleBuyBuilding} />
      )}

      {activeModal === 'army' && (
        <ArmyModal
          state={state}
          initialTab={armyInitialTab}
          onClose={() => setActiveModal(null)}
          onTrainTroop={(tid) => {
            const res = GameActions.trainTroop(stateRef.current, tid);
            if (res.ok) commitState(res.state);
            else { soundEngine.error(); addToast(res.error, 'error'); }
          }}
          onCancelTraining={(itemId) => {
            const res = GameActions.cancelTraining(stateRef.current, itemId);
            if (res.ok) commitState(res.state);
          }}
          onFinishTrainingGems={() => {
            const res = GameActions.finishTrainingWithGems(stateRef.current);
            if (res.ok) { soundEngine.upgradeDone(); commitState(res.state); addToast(res.toast, 'success'); }
            else { soundEngine.error(); addToast(res.error, 'error'); }
          }}
          onBrewSpell={(sid) => {
            const res = GameActions.brewSpell(stateRef.current, sid);
            if (res.ok) { soundEngine.magic(); commitState(res.state); }
            else { soundEngine.error(); addToast(res.error, 'error'); }
          }}
          onResearchTroop={(tid) => {
            const res = GameActions.researchTroop(stateRef.current, tid);
            if (res.ok) { soundEngine.magic(); commitState(res.state); addToast(res.toast, 'success'); }
            else { soundEngine.error(); addToast(res.error, 'error'); }
          }}
        />
      )}

      {activeModal === 'attack' && (
        <AttackModal
          state={state}
          onClose={() => setActiveModal(null)}
          onStartBattle={handleStartBattle}
          onOpenArmy={() => { setArmyInitialTab('train'); setActiveModal('army'); }}
        />
      )}

      {activeModal === 'clan' && (
        <ClanModal
          state={state}
          onClose={() => setActiveModal(null)}
          onUpdateClan={(clanId, clanName) => commitState(GameActions.updateProfile(stateRef.current, { clanId, clanName }))}
          onDonateXp={(xp) => commitState(GameActions.grantClanXp(stateRef.current, xp))}
          onToast={addToast}
        />
      )}

      {activeModal === 'achievements' && (
        <AchievementsModal
          state={state}
          onClose={() => setActiveModal(null)}
          onClaimAchievement={(id) => {
            const res = GameActions.claimAchievement(stateRef.current, id);
            if (res.ok) { commitState(res.state); addToast(res.toast, 'success'); }
          }}
          onClaimMission={(id) => {
            const res = GameActions.claimMission(stateRef.current, id);
            if (res.ok) { commitState(res.state); addToast(res.toast, 'success'); }
          }}
          onClaimDaily={() => {
            const res = GameActions.claimDailyReward(stateRef.current);
            if (res.ok) { commitState(res.state); addToast(res.toast, 'success'); }
          }}
        />
      )}

      {activeModal === 'info' && infoBuilding && (
        <BuildingInfoModal
          state={state}
          building={infoBuilding}
          onClose={() => setActiveModal(null)}
          onUpgrade={handleUpgrade}
          onFinishGems={handleFinishGems}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          state={state}
          initialTab={settingsTab}
          onClose={() => setActiveModal(null)}
          onUpdateSettings={(partial) => commitState(GameActions.updateSettings(stateRef.current, partial))}
          onUpdateProfile={(partial) => { commitState(GameActions.updateProfile(stateRef.current, partial)); addToast('Profile updated!', 'success'); }}
          onResetGame={() => {
            const fresh = GameActions.resetGame();
            setSelectedId(null);
            villageSceneRef.current?.cancelPlacement();
            commitState(fresh);
            addToast('Kingdom reset to fresh start!');
          }}
        />
      )}

      {battleResult && <BattleResultModal result={battleResult} onReturn={handleReturnFromBattle} />}
    </div>
  );
}

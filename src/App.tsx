import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { InventoryModal } from './components/InventoryModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { TitleScreen } from './components/TitleScreen';
import { createInitialProgress } from './data/gameData';
import { GameEngine } from './engine/GameEngine';
import type { GameSaveData, GamePhase, HighScoreEntry, HudSnapshot, PlayerProgressState } from './types/game';

type ActiveDrawer = 'none' | 'inventory' | 'skills';

const SAVES_KEY = 'silicon-egypt:saves';
const SCORES_KEY = 'silicon-egypt:high-scores';
const SETTINGS_KEY = 'silicon-egypt:audio-settings';

function isGameSave(value: unknown): value is GameSaveData {
  if (!value || typeof value !== 'object') return false;
  const save = value as Partial<GameSaveData>;
  return typeof save.id === 'string'
    && typeof save.name === 'string'
    && typeof save.savedAt === 'string'
    && !!save.progress
    && typeof save.progress === 'object'
    && !!save.progress.equipped
    && !!save.progress.consumables
    && !!save.playerPosition
    && Number.isFinite(save.hp)
    && Number.isFinite(save.mana)
    && Number.isFinite(save.shield)
    && Number.isFinite(save.playerPosition.x)
    && Number.isFinite(save.playerPosition.z)
    && Number.isFinite(save.wave)
    && Number.isFinite(save.score)
    && Number.isFinite(save.kills);
}

function loadCollection<T>(key: string, isEntry: (value: unknown) => value is T): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isEntry) : [];
  } catch (error) {
    console.error(`Unable to load ${key} from local storage:`, error);
    return [];
  }
}

function isHighScore(value: unknown): value is HighScoreEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<HighScoreEntry>;
  return typeof entry.id === 'string'
    && typeof entry.name === 'string'
    && typeof entry.achievedAt === 'string'
    && Number.isFinite(entry.score)
    && Number.isFinite(entry.wave)
    && Number.isFinite(entry.kills);
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [progress, setProgress] = useState<PlayerProgressState>(() => createInitialProgress());
  const [drawer, setDrawer] = useState<ActiveDrawer>('none');
  const [saves, setSaves] = useState<GameSaveData[]>(() => loadCollection(SAVES_KEY, isGameSave));
  const [newAdventureName, setNewAdventureName] = useState('My Adventure');
  const [highScores, setHighScores] = useState<HighScoreEntry[]>(() => loadCollection(SCORES_KEY, isHighScore));
  const [storageNotice, setStorageNotice] = useState('');
  const [musicEnabled, setMusicEnabled] = useState(() => {
    try {
      const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') as { musicEnabled?: unknown };
      return typeof settings.musicEnabled === 'boolean' ? settings.musicEnabled : true;
    } catch (error) {
      console.error('Unable to load audio settings:', error);
      return true;
    }
  });
  const [volume, setVolume] = useState(() => {
    try {
      const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') as { volume?: unknown };
      return typeof settings.volume === 'number' && Number.isFinite(settings.volume)
        ? Math.max(0, Math.min(1, settings.volume))
        : 0.7;
    } catch (error) {
      console.error('Unable to load audio settings:', error);
      return 0.7;
    }
  });

  const drawerRef = useRef<ActiveDrawer>('none');
  drawerRef.current = drawer;
  const savesRef = useRef(saves);
  savesRef.current = saves;
  const newAdventureNameRef = useRef(newAdventureName);
  newAdventureNameRef.current = newAdventureName;
  const activeSaveIdRef = useRef<string | null>(null);
  const activeSaveNameRef = useRef('My Adventure');

  const phaseRef = useRef(hud?.phase ?? 'title');
  phaseRef.current = hud?.phase ?? 'title';
  const recordedRunRef = useRef('');

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(
      mount,
      (snapshot) => setHud(snapshot),
      (prog) => setProgress(prog),
    );
    engineRef.current = engine;
    engine.setVolume(volume);
    engine.setMusicEnabled(musicEnabled);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setMusicEnabled(musicEnabled);
    engineRef.current?.setVolume(volume);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ musicEnabled, volume }));
    } catch (error) {
      console.error('Unable to save audio settings:', error);
      setStorageNotice('Audio settings could not be saved in this browser.');
    }
  }, [musicEnabled, volume]);

  const openDrawer = useCallback((next: ActiveDrawer) => {
    const eng = engineRef.current;
    if (!eng) return;

    if (drawerRef.current === next) {
      setDrawer('none');
      eng.resumeGame();
      return;
    }

    if (phaseRef.current === 'playing') {
      eng.pauseGame();
    }
    setDrawer(next);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawer('none');
    engineRef.current?.resumeGame();
  }, []);

  const toggleMusic = useCallback(() => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    engineRef.current?.setMusicEnabled(next);
    if (next) engineRef.current?.startTitleMusic();
  }, [musicEnabled]);

  const changeVolume = useCallback((next: number) => {
    setVolume(next);
    engineRef.current?.setVolume(next);
    engineRef.current?.startTitleMusic();
  }, []);

  const saveGame = useCallback((name: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    const saved = engine.saveGame(name.trim());
    const next = [saved, ...savesRef.current].slice(0, 20);
    try {
      localStorage.setItem(SAVES_KEY, JSON.stringify(next));
      savesRef.current = next;
      activeSaveIdRef.current = saved.id;
      activeSaveNameRef.current = saved.name;
      setSaves(next);
      setStorageNotice(`Saved "${saved.name}".`);
    } catch (error) {
      console.error('Unable to save game:', error);
      setStorageNotice('The game could not be saved. Check this browser’s storage settings.');
    }
  }, []);

  const saveCheckpoint = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || (phaseRef.current !== 'playing' && phaseRef.current !== 'paused')) return;

    const checkpointId = activeSaveIdRef.current
      ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const checkpoint = {
      ...engine.saveGame(activeSaveNameRef.current),
      id: checkpointId,
    };
    const next = [checkpoint, ...savesRef.current.filter((save) => save.id !== checkpointId)].slice(0, 20);
    try {
      localStorage.setItem(SAVES_KEY, JSON.stringify(next));
      activeSaveIdRef.current = checkpointId;
      savesRef.current = next;
      setSaves(next);
    } catch (error) {
      console.error('Unable to save automatic checkpoint:', error);
      setStorageNotice('Automatic checkpoint could not be saved. Check this browser’s storage settings.');
    }
  }, []);

  const loadGame = useCallback((save: GameSaveData) => {
    setDrawer('none');
    activeSaveIdRef.current = save.id;
    activeSaveNameRef.current = save.name === 'Automatic Checkpoint' ? 'My Adventure' : save.name;
    engineRef.current?.loadGame(save);
  }, []);

  const startNewRun = useCallback((name: string) => {
    activeSaveIdRef.current = null;
    activeSaveNameRef.current = name.trim() || 'My Adventure';
    engineRef.current?.startGame();
  }, []);

  const startOrContinue = useCallback(() => {
    const engine = engineRef.current;
    const latestSave = savesRef.current[0];
    if (engine && latestSave) loadGame(latestSave);
    else startNewRun(newAdventureNameRef.current);
  }, [loadGame, startNewRun]);

  useEffect(() => {
    if (hud?.phase !== 'playing' && hud?.phase !== 'paused') return;
    if (hud.phase === 'paused') saveCheckpoint();

    const checkpointTimer = window.setInterval(saveCheckpoint, 10_000);
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') saveCheckpoint();
    };
    window.addEventListener('pagehide', saveCheckpoint);
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      window.clearInterval(checkpointTimer);
      window.removeEventListener('pagehide', saveCheckpoint);
      document.removeEventListener('visibilitychange', saveWhenHidden);
    };
  }, [hud?.phase, saveCheckpoint]);

  useEffect(() => {
    if (!hud || (hud.phase !== 'gameover' && hud.phase !== 'victory')) return;
    const runKey = `${hud.phase}:${hud.score}:${hud.wave}:${hud.kills}`;
    if (recordedRunRef.current === runKey) return;
    recordedRunRef.current = runKey;
    const entry: HighScoreEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: 'Silicon Princess',
      score: hud.score,
      wave: hud.wave,
      kills: hud.kills,
      achievedAt: new Date().toISOString(),
    };
    const next = [...highScores, entry].sort((a, b) => b.score - a.score).slice(0, 10);
    try {
      localStorage.setItem(SCORES_KEY, JSON.stringify(next));
      setHighScores(next);
    } catch (error) {
      console.error('Unable to save high score:', error);
      setStorageNotice('The run ended, but its high score could not be saved.');
    }
  }, [hud, highScores]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;
      if (
        e.target instanceof HTMLElement
        && e.target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }

      if (phaseRef.current === 'title') {
        if (e.target instanceof HTMLElement && e.target.closest('button')) return;
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          const latestSave = savesRef.current[0];
          if (latestSave) loadGame(latestSave);
          else startNewRun(newAdventureNameRef.current);
        }
        return;
      }

      if (e.code === 'KeyI') {
        e.preventDefault();
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
          openDrawer('inventory');
        }
      } else if (e.code === 'KeyK') {
        e.preventDefault();
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
          openDrawer('skills');
        }
      } else if (e.code === 'Escape') {
        e.preventDefault();
        if (drawerRef.current !== 'none') {
          closeDrawer();
        } else if (phaseRef.current === 'playing') {
          eng.pauseGame();
        } else if (phaseRef.current === 'paused') {
          eng.resumeGame();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openDrawer, closeDrawer, loadGame, startNewRun]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060913]">
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {hud?.phase === 'title' && (
        <TitleScreen
          onStart={startOrContinue}
          onNewRun={() => startNewRun(newAdventureName)}
          newAdventureName={newAdventureName}
          onNewAdventureNameChange={setNewAdventureName}
          saves={saves}
          highScores={highScores}
          musicEnabled={musicEnabled}
          volume={volume}
          onLoad={loadGame}
          onToggleMusic={toggleMusic}
          onVolumeChange={changeVolume}
          onActivateMusic={() => engineRef.current?.startTitleMusic()}
        />
      )}

      {hud && hud.phase !== 'title' && (
        <GameHud
          hud={hud}
          progress={progress}
          musicEnabled={musicEnabled}
          volume={volume}
          onToggleMusic={toggleMusic}
          onVolumeChange={changeVolume}
          onPause={() => engineRef.current?.pauseGame()}
          onOpenInventory={() => openDrawer('inventory')}
          onOpenSkills={() => openDrawer('skills')}
          onCastSpell={(id) => engineRef.current?.castSpell(id)}
          onUseConsumable={(type) => engineRef.current?.useConsumable(type)}
        />
      )}

      {drawer === 'inventory' && hud && (
        <InventoryModal
          progress={progress}
          stats={hud.stats}
          onClose={closeDrawer}
          onEquip={(id) => engineRef.current?.equipItem(id)}
          onUpgrade={(id) => engineRef.current?.upgradeItem(id)}
          onSalvage={(id) => engineRef.current?.salvageItem(id)}
        />
      )}

      {drawer === 'skills' && (
        <SkillTreeModal
          progress={progress}
          onClose={closeDrawer}
          onAllocate={(id) => engineRef.current?.allocateSkill(id)}
          onRespec={() => engineRef.current?.respecSkills()}
        />
      )}

      {drawer === 'none' && hud && (
        <GameModals
          phase={hud.phase}
          hud={hud}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => {
            setDrawer('none');
            engineRef.current?.restartGame();
          }}
          onContinueEndless={() => engineRef.current?.continueEndless()}
          onSave={saveGame}
          onMainMenu={() => {
            setDrawer('none');
            engineRef.current?.returnToTitle();
          }}
        />
      )}
      {storageNotice && (
        <div role="status" className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg border border-cyan-500/50 bg-[#090e1a] px-4 py-2 text-sm text-cyan-100 shadow-xl">
          {storageNotice}
          <button type="button" onClick={() => setStorageNotice('')} className="ml-3 text-cyan-300 cursor-pointer">
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

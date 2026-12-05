import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { InventoryModal } from './components/InventoryModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { TitleScreen } from './components/TitleScreen';
import { createInitialProgress } from './data/gameData';
import { GameEngine } from './engine/GameEngine';
import type { HudSnapshot, PlayerProgressState } from './types/game';

type ActiveDrawer = 'none' | 'inventory' | 'skills';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [progress, setProgress] = useState<PlayerProgressState>(() => createInitialProgress());
  const [drawer, setDrawer] = useState<ActiveDrawer>('none');
  const [muted, setMuted] = useState(false);

  const drawerRef = useRef<ActiveDrawer>('none');
  drawerRef.current = drawer;

  const phaseRef = useRef(hud?.phase ?? 'title');
  phaseRef.current = hud?.phase ?? 'title';

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(
      mount,
      (snapshot) => setHud(snapshot),
      (prog) => setProgress(prog),
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;

      if (phaseRef.current === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          eng.startGame();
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
  }, [openDrawer, closeDrawer]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060913]">
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {hud?.phase === 'title' && (
        <TitleScreen onStart={() => engineRef.current?.startGame()} />
      )}

      {hud && hud.phase !== 'title' && (
        <GameHud
          hud={hud}
          progress={progress}
          muted={muted}
          onToggleMute={() => {
            if (engineRef.current) setMuted(engineRef.current.toggleMute());
          }}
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
        />
      )}
    </div>
  );
}

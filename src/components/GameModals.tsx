import type { GamePhase, HudSnapshot } from '../types/game';

interface GameModalsProps {
  phase: GamePhase;
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onContinueEndless: () => void;
}

export function GameModals({
  phase,
  hud,
  onResume,
  onRestart,
  onContinueEndless,
}: GameModalsProps) {
  if (phase !== 'paused' && phase !== 'gameover' && phase !== 'victory') {
    return null;
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#04070f]/82">
      <div className="w-full max-w-md bg-[#0b1120] border border-slate-700/80 rounded-2xl p-7 text-center shadow-2xl">
        {phase === 'paused' && (
          <>
            <h2 className="font-display text-2xl font-bold text-amber-50 mb-2">
              Simulation Paused
            </h2>
            <p className="text-xs text-slate-400 mb-6">
              Wave {hud.wave} · Score {hud.score} · Enemies Defeated {hud.kills}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                Resume Adventure
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 text-sm font-medium cursor-pointer"
              >
                Restart Run
              </button>
            </div>
          </>
        )}

        {phase === 'gameover' && (
          <>
            <h2 className="font-display text-2xl font-bold text-rose-400 mb-2">
              Halo Shattered
            </h2>
            <p className="text-sm text-slate-300 mb-5">
              Fell on Wave {hud.wave} with {hud.kills} enemies defeated and {hud.score} points.
            </p>
            <button
              type="button"
              onClick={onRestart}
              className="w-full py-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              Rise Again
            </button>
          </>
        )}

        {phase === 'victory' && (
          <>
            <h2 className="font-display text-2xl font-bold text-amber-300 mb-2">
              Rift Sovereign Triumphant
            </h2>
            <p className="text-sm text-slate-300 mb-6">
              The Apex Anubis Mech-Warden has fallen! Final Score: {hud.score} · Level {hud.level}.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onContinueEndless}
                className="w-full py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                Enter Endless Surge (Wave {hud.wave + 1})
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 text-sm font-medium cursor-pointer"
              >
                Start New Run
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

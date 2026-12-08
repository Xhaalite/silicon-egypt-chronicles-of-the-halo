import { useState } from 'react';
import { PLAYER_PORTRAIT_URL } from '../data/gameData';
import type { GameSaveData, HighScoreEntry } from '../types/game';

interface TitleScreenProps {
  onStart: () => void;
  onNewRun: () => void;
  newAdventureName: string;
  onNewAdventureNameChange: (name: string) => void;
  saves: GameSaveData[];
  highScores: HighScoreEntry[];
  musicEnabled: boolean;
  volume: number;
  onLoad: (save: GameSaveData) => void;
  onToggleMusic: () => void;
  onVolumeChange: (volume: number) => void;
  onActivateMusic: () => void;
}

export function TitleScreen({
  onStart,
  onNewRun,
  newAdventureName,
  onNewAdventureNameChange,
  saves,
  highScores,
  musicEnabled,
  volume,
  onLoad,
  onToggleMusic,
  onVolumeChange,
  onActivateMusic,
}: TitleScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [showScores, setShowScores] = useState(false);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none bg-gradient-to-r from-[#060913]/92 via-[#060913]/55 to-transparent">
      {/* Top quiet header */}
      <div className="flex items-center justify-between text-xs tracking-wider text-slate-400">
        <span>Silicon Egypt · Sector 01</span>
        <span>3D Cyber-Fantasy Action Adventure</span>
      </div>

      {/* Left-aligned Hero Lockup leaving center/right open for live 3D character orbit */}
      <div className="max-w-lg pointer-events-auto" onPointerDownCapture={onActivateMusic}>
        <div className="flex items-center gap-4 mb-6">
          <div className="relative w-20 h-24 rounded-lg overflow-hidden border border-cyan-400/50 bg-[#0b1222] shrink-0 shadow-lg">
            {!imgFailed ? (
              <img
                src={PLAYER_PORTRAIT_URL}
                alt="Princess of Silicon Egypt wielding the Cyber-Trident Staff"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-cyan-950 to-amber-950 text-cyan-300 text-xs font-display">
                HALO
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-medium text-cyan-300 tracking-wide mb-1 italic">
              Princess Katruyah in...
            </p>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight text-amber-50 leading-none text-balance">
              SILICON EGYPT
            </h1>
            <p className="font-display text-sm md:text-base text-amber-300/90 mt-1.5 tracking-wide">
              Chronicles of the Halo
            </p>
          </div>
        </div>

        {/* Bespoke inline SVG Divider & Emblem */}
        <svg viewBox="0 0 360 22" className="w-72 h-5 mb-5" aria-hidden="true">
          <line x1="0" y1="11" x2="148" y2="11" stroke="rgba(34,211,238,0.45)" strokeWidth="1.5" />
          <polygon
            points="180,2 192,11 180,20 168,11"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="1.8"
          />
          <circle cx="180" cy="11" r="3" fill="#22d3ee" />
          <line
            x1="212"
            y1="11"
            x2="360"
            y2="11"
            stroke="rgba(245,158,11,0.45)"
            strokeWidth="1.5"
          />
        </svg>

        <p className="text-sm md:text-base text-slate-300 leading-relaxed mb-7 max-w-md">
          How long can you survive? Master staff and sword combos, fire pulse guns, or equip Hex
          Hacker mode to breach enemy and tower systems. Shatter the Crimson Rift legions with
          arcane spells and forged relics. Activate your halo power to turn the tide of battle!
        </p>

        <label className="mb-3 flex max-w-sm items-center gap-3 text-xs text-slate-300">
          New adventure name
          <input
            type="text"
            value={newAdventureName}
            onChange={(event) => onNewAdventureNameChange(event.target.value)}
            maxLength={32}
            aria-label="New adventure name"
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#090e1a]/90 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="px-7 py-3.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 active:scale-[0.99] text-slate-950 font-display font-bold text-base tracking-wide transition-all cursor-pointer shadow-lg shadow-cyan-500/20"
          >
            {saves.length > 0 ? 'Continue Adventure' : 'Enter the Rift'}
          </button>
          {saves.length > 0 && (
            <button
              type="button"
              onClick={onNewRun}
              className="px-4 py-3 rounded-lg border border-slate-600 hover:border-rose-400 text-slate-200 text-sm cursor-pointer"
            >
              Start New Run
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowScores((current) => !current)}
            className="px-4 py-3 rounded-lg border border-slate-600 hover:border-amber-400 text-slate-200 text-sm cursor-pointer"
          >
            {showScores ? 'Back' : 'High Scores'}
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            className="px-4 py-3 rounded-lg border border-slate-600 hover:border-cyan-400 text-slate-200 text-sm cursor-pointer"
          >
            Music: {musicEnabled ? 'On' : 'Off'}
          </button>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            Volume
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={(event) => onVolumeChange(Number(event.target.value))}
              aria-label="Game volume"
              className="w-24 accent-cyan-400"
            />
          </label>
        </div>

        <div className="mt-5 max-w-md rounded-xl border border-slate-700/80 bg-[#090e1a]/90 p-4">
          {showScores ? (
            <>
              <h2 className="font-display text-lg font-bold text-amber-200 mb-3">
                Hall of Champions
              </h2>
              {highScores.length === 0 ? (
                <p className="text-sm text-slate-400">No completed runs yet.</p>
              ) : (
                <ol className="space-y-2">
                  {highScores.slice(0, 10).map((entry, index) => (
                    <li key={entry.id} className="flex justify-between gap-4 text-sm">
                      <span className="text-slate-200">
                        {index + 1}. {entry.name}
                      </span>
                      <span className="font-mono-num text-cyan-300">{entry.score}</span>
                      <span className="text-slate-400">Wave {entry.wave}</span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : (
            <>
              <h2 className="font-display text-lg font-bold text-cyan-200 mb-3">
                Saved Adventures
              </h2>
              {saves.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No saved adventures yet. A checkpoint is created automatically as you play.
                </p>
              ) : (
                <ul
                  aria-label="Saved adventures"
                  className="max-h-64 space-y-2 overflow-y-auto pr-2 custom-scroll"
                >
                  {saves.map((save) => (
                    <li key={save.id} className="flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-slate-100">{save.name}</span>
                        <span className="text-xs text-slate-400">
                          Wave {save.wave} · Score {save.score}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onLoad(save)}
                        className="shrink-0 rounded-md bg-cyan-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 cursor-pointer"
                      >
                        Load
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="text-xs text-slate-300/90 tracking-wide">
        WASD Move · Click / J Staff Combo · 1–4 Magic · Space Dash · Q / R / F Items · I Gear · K
        Skills · Esc Pause
      </div>
    </div>
  );
}

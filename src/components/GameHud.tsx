import { useState } from 'react';
import { Backpack, GitBranch, Pause, Volume2, VolumeX } from 'lucide-react';
import { CONSUMABLE_DEFS, PLAYER_PORTRAIT_URL, RARITY_COLORS, SPELL_DEFS } from '../data/gameData';
import type { ConsumableType, HudSnapshot, PlayerProgressState, SpellId } from '../types/game';

interface GameHudProps {
  hud: HudSnapshot;
  progress: PlayerProgressState;
  musicEnabled: boolean;
  volume: number;
  onToggleMusic: () => void;
  onVolumeChange: (volume: number) => void;
  onPause: () => void;
  onOpenInventory: () => void;
  onOpenSkills: () => void;
  onCastSpell: (id: SpellId) => void;
  onUseConsumable: (type: ConsumableType) => void;
}

export function GameHud({
  hud,
  progress,
  musicEnabled,
  volume,
  onToggleMusic,
  onVolumeChange,
  onPause,
  onOpenInventory,
  onOpenSkills,
  onCastSpell,
  onUseConsumable,
}: GameHudProps) {
  const [portraitErr, setPortraitErr] = useState(false);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const manaPct = Math.max(0, Math.min(100, (hud.mana / Math.max(1, hud.maxMana)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const activeHackBuffs = [
    { id: 'life_leech', label: 'Life Steal', remaining: hud.hackBuffs.life_leech },
    { id: 'rapid_regen', label: 'Rapid Regen', remaining: hud.hackBuffs.rapid_regen },
    { id: 'chain_lightning', label: 'Chain Lightning', remaining: hud.hackBuffs.chain_lightning },
    { id: 'overclock', label: 'Overclock', remaining: hud.hackBuffs.overclock },
  ].filter((buff) => buff.remaining > 0);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Floating 3D->2D Damage & Heal Numbers */}
      {hud.floatingTexts.map((ft) => {
        const opacity = Math.max(0, 1 - ft.age / 0.85);
        const colorCls =
          ft.kind === 'crit'
            ? 'text-amber-300 text-lg font-bold'
            : ft.kind === 'magic'
              ? 'text-cyan-300 text-base font-semibold'
              : ft.kind === 'burn'
                ? 'text-rose-400 text-sm font-semibold'
                : ft.kind === 'heal'
                  ? 'text-emerald-300 text-sm font-semibold'
                  : ft.kind === 'player_hit'
                    ? 'text-rose-500 text-base font-bold'
                    : 'text-slate-100 text-sm font-semibold';
        return (
          <div
            key={ft.id}
            style={{
              transform: `translate3d(${ft.x}px, ${ft.y}px, 0) translate(-50%, -50%)`,
              opacity,
            }}
            className={`absolute top-0 left-0 font-mono-num drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${colorCls}`}
          >
            {ft.text}
          </div>
        );
      })}

      {/* TOP BAR CLUSTER */}
      <div className="flex items-start justify-between p-4 gap-4">
        {/* Top-Left: Player Medallion & Vitals */}
        <div className="flex items-center gap-3 bg-[#090e1a]/90 border border-slate-700/70 rounded-xl p-2.5 pr-4 shadow-lg">
          <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-cyan-400/60 bg-slate-900 shrink-0">
            {!portraitErr ? (
              <img
                src={PLAYER_PORTRAIT_URL}
                alt="Player portrait"
                referrerPolicy="no-referrer"
                onError={() => setPortraitErr(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-cyan-300 font-display">
                LV{hud.level}
              </div>
            )}
          </div>

          <div className="w-48">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-display font-semibold text-amber-100">
                Lv {hud.level} · Silicon Princess
              </span>
              <span className="font-mono-num text-amber-300">{hud.shards} Shards</span>
            </div>

            {/* HP Bar */}
            <div className="relative h-2.5 bg-slate-800 rounded-sm overflow-hidden mb-1">
              <div
                className="h-full bg-emerald-500 transition-[width] duration-100"
                style={{ width: `${hpPct}%` }}
              />
              {hud.shield > 0 && (
                <div
                  className="absolute inset-y-0 right-0 bg-amber-300/75"
                  style={{ width: `${Math.min(100, (hud.shield / hud.maxHp) * 100)}%` }}
                />
              )}
              <span className="sr-only">Health</span>
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-300 mb-1.5">
              <span>
                HP {hud.hp}/{hud.maxHp}
                {hud.shield > 0 ? ` (+${hud.shield})` : ''}
              </span>
              <span className="text-cyan-300">
                MP {hud.mana}/{hud.maxMana}
              </span>
            </div>

            {/* Mana Bar */}
            <div className="h-1.5 bg-slate-800 rounded-sm overflow-hidden mb-1">
              <div
                className="h-full bg-cyan-400 transition-[width] duration-100"
                style={{ width: `${manaPct}%` }}
              />
            </div>

            {/* XP Hairline */}
            <div className="h-1 bg-slate-800/80 rounded-sm overflow-hidden">
              <div className="h-full bg-amber-400" style={{ width: `${xpPct}%` }} />
            </div>
          </div>
        </div>

        {/* Top-Center: Sector Wave & Active Boss Bar */}
        <div className="flex flex-col items-center gap-2">
          <div className="bg-[#090e1a]/90 border border-slate-700/70 rounded-lg px-4 py-1.5 text-xs text-slate-200 flex items-center gap-3">
            <span className="font-display font-semibold text-amber-300">
              Wave {hud.wave}/{hud.maxWaves}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-mono-num">Hostiles {hud.waveEnemiesRemaining}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-mono-num text-cyan-300">Score {hud.score}</span>
          </div>

          {hud.activeBoss && (
            <div className="w-80 bg-[#090e1a]/92 border border-rose-500/60 rounded-lg px-3 py-2">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-display font-semibold text-rose-300">
                  {hud.activeBoss.name}
                </span>
                <span className="font-mono-num text-slate-300">
                  {hud.activeBoss.hp}/{hud.activeBoss.maxHp}
                </span>
              </div>
              <div className="h-2 bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-[width] duration-100"
                  style={{
                    width: `${(hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.recentNotice && (
            <div
              className={`bg-[#090e1a]/92 border rounded-lg px-3.5 py-1.5 text-xs font-medium ${
                hud.recentNotice.rarity
                  ? `${RARITY_COLORS[hud.recentNotice.rarity].border} ${RARITY_COLORS[hud.recentNotice.rarity].text}`
                  : 'border-cyan-400/50 text-cyan-200'
              }`}
            >
              {hud.recentNotice.text}
            </div>
          )}
        </div>

        {/* Top-Right: Mini-Radar & Utility Controls */}
        <div className="flex items-start gap-2.5">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={onToggleMusic}
              title={musicEnabled ? 'Turn music off' : 'Turn music on'}
              className="w-9 h-9 rounded-lg bg-[#090e1a]/90 border border-slate-700/80 hover:border-cyan-400/70 flex items-center justify-center text-slate-200 cursor-pointer"
            >
              {musicEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <label className="flex h-9 items-center gap-1 rounded-lg border border-slate-700/80 bg-[#090e1a]/90 px-2">
              <Volume2 className="h-3.5 w-3.5 text-slate-300" />
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={(event) => onVolumeChange(Number(event.target.value))}
                aria-label="Game volume"
                className="w-20 accent-cyan-400"
              />
            </label>
            <button
              type="button"
              onClick={onPause}
              title="Pause (Esc)"
              className="w-9 h-9 rounded-lg bg-[#090e1a]/90 border border-slate-700/80 hover:border-cyan-400/70 flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Compact Circular Sector Radar */}
          <div className="relative w-24 h-24 rounded-full bg-[#090e1a]/90 border border-cyan-500/40 overflow-hidden shrink-0">
            <div className="absolute inset-3 rounded-full border border-slate-700/50" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-slate-700/40" />
            <div className="absolute inset-x-0 top-1/2 h-px bg-slate-700/40" />
            {/* Blips */}
            {hud.radarBlips.map((b, idx) => {
              const bx = 50 + b.x * 44;
              const by = 50 + b.z * 44;
              const cls =
                b.kind === 'boss'
                  ? 'w-2.5 h-2.5 bg-rose-500'
                  : b.kind === 'enemy'
                    ? 'w-1.5 h-1.5 bg-rose-400'
                    : b.kind === 'tower'
                      ? 'w-2.5 h-2.5 bg-fuchsia-400'
                      : b.kind === 'chest'
                        ? 'w-2 h-2 bg-amber-400'
                        : b.kind === 'loot'
                          ? 'w-1.5 h-1.5 bg-emerald-400'
                          : 'w-2 h-2 bg-cyan-300';
              return (
                <span
                  key={idx}
                  style={{ left: `${bx}%`, top: `${by}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${cls}`}
                />
              );
            })}
            {/* Player Marker */}
            <span
              style={{
                left: `${50 + hud.playerNormX * 44}%`,
                top: `${50 + hud.playerNormZ * 44}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white border border-cyan-400"
            />
          </div>
        </div>
      </div>

      {activeHackBuffs.length > 0 && (
        <div className="fixed top-[4.5rem] left-1/2 -translate-x-1/2 flex flex-wrap justify-center gap-2">
          {activeHackBuffs.map((buff) => (
            <span
              key={buff.id}
              className="rounded-full border border-fuchsia-400/50 bg-[#090e1a]/90 px-3 py-1 text-[11px] font-medium text-fuchsia-200"
            >
              {buff.label} · {buff.remaining.toFixed(0)}s
            </span>
          ))}
        </div>
      )}

      {/* Nearby Chest / Shrine Interaction Prompt */}
      {hud.nearbyPrompt && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 bg-[#090e1a]/92 border border-amber-400/70 rounded-lg px-4 py-1.5 text-xs font-medium text-amber-200">
          {hud.nearbyPrompt}
        </div>
      )}

      {/* BOTTOM ACTION BAR (Unified, Compact, Pointer-Events-Auto on Controls) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 pointer-events-auto">
        {/* Magic Spells Cluster */}
        <div className="flex items-center gap-1.5 bg-[#090e1a]/92 border border-slate-700/80 rounded-xl p-1.5">
          {SPELL_DEFS.map((sp) => {
            const rem = hud.spellCooldowns[sp.id];
            const tot = Math.max(0.1, hud.spellTotals[sp.id]);
            const pct = rem > 0 ? Math.min(100, (rem / tot) * 100) : 0;
            const hasMana = hud.mana >= Math.round(sp.manaCost * hud.stats.manaCostMultiplier);

            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => onCastSpell(sp.id)}
                title={`${sp.name} (${sp.keyHint}) · ${sp.description}`}
                className={`relative w-14 h-14 rounded-lg border flex flex-col items-center justify-center transition-colors cursor-pointer overflow-hidden ${
                  hasMana && rem <= 0
                    ? 'border-slate-600/80 bg-slate-900/90 hover:border-cyan-400'
                    : 'border-slate-800 bg-slate-950/90 opacity-65'
                }`}
              >
                {rem > 0 && (
                  <div
                    className="absolute inset-x-0 bottom-0 bg-slate-950/85"
                    style={{ height: `${pct}%` }}
                  />
                )}
                <span className="relative text-[10px] font-mono-num text-slate-400">
                  {sp.keyHint}
                </span>
                <span
                  className="relative text-[11px] font-display font-semibold truncate max-w-[50px]"
                  style={{ color: sp.accentHex }}
                >
                  {sp.name.split(' ')[0]}
                </span>
                <span className="relative text-[10px] font-mono-num text-cyan-300">
                  {rem > 0 ? `${rem.toFixed(1)}s` : `${sp.manaCost}m`}
                </span>
              </button>
            );
          })}

          {/* Dash Indicator */}
          <div className="w-12 h-14 rounded-lg border border-slate-700/70 bg-slate-900/80 flex flex-col items-center justify-center">
            <span className="text-[10px] font-mono-num text-slate-400">Space</span>
            <span className="text-[11px] font-display font-semibold text-slate-200">Dash</span>
            <span className="text-[10px] font-mono-num text-cyan-300">
              {hud.dashCooldownRemaining > 0 ? `${hud.dashCooldownRemaining.toFixed(1)}s` : 'Ready'}
            </span>
          </div>
        </div>

        {/* Quick Consumables */}
        <div className="flex items-center gap-1.5 bg-[#090e1a]/92 border border-slate-700/80 rounded-xl p-1.5">
          {(['health_vial', 'mana_cell', 'overdrive_core'] as ConsumableType[]).map((type) => {
            const def = CONSUMABLE_DEFS[type];
            const count = progress.consumables[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => onUseConsumable(type)}
                disabled={count <= 0}
                title={`${def.name} (${def.keyHint}) · ${def.description}`}
                className="w-12 h-14 rounded-lg border border-slate-700/80 bg-slate-900/90 hover:border-amber-400/70 disabled:opacity-40 flex flex-col items-center justify-center cursor-pointer"
              >
                <span className="text-[10px] font-mono-num text-slate-400">{def.keyHint}</span>
                <span className="text-[11px] font-semibold" style={{ color: def.color }}>
                  {def.name.split(' ')[0]}
                </span>
                <span className="text-[11px] font-mono-num text-slate-200">x{count}</span>
              </button>
            );
          })}
        </div>

        {/* Inventory & Skill Tree Modal Toggles */}
        <div className="flex items-center gap-1.5 bg-[#090e1a]/92 border border-slate-700/80 rounded-xl p-1.5">
          <button
            type="button"
            onClick={onOpenInventory}
            className="h-14 px-3.5 rounded-lg border border-slate-700/80 bg-slate-900/90 hover:border-amber-400 text-slate-100 flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Backpack className="w-4 h-4 text-amber-300" />
            <span className="text-xs font-display font-semibold">Gear (I)</span>
          </button>

          <button
            type="button"
            onClick={onOpenSkills}
            className="relative h-14 px-3.5 rounded-lg border border-slate-700/80 bg-slate-900/90 hover:border-cyan-400 text-slate-100 flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <GitBranch className="w-4 h-4 text-cyan-300" />
            <span className="text-xs font-display font-semibold">
              Skills (K){hud.skillPoints > 0 ? ` · ${hud.skillPoints}` : ''}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

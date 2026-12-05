import { RotateCcw, X } from 'lucide-react';
import { SKILL_TREE_NODES } from '../data/gameData';
import type { PlayerProgressState, SkillBranch, SkillNodeDef } from '../types/game';

interface SkillTreeModalProps {
  progress: PlayerProgressState;
  onClose: () => void;
  onAllocate: (nodeId: string) => void;
  onRespec: () => void;
}

const BRANCH_META: Record<
  SkillBranch,
  { title: string; subtitle: string; accentBorder: string; accentText: string; barColor: string }
> = {
  blade: {
    title: 'Solar Blade',
    subtitle: 'Staff combos, reflex dash & crescent waves',
    accentBorder: 'border-amber-400/60',
    accentText: 'text-amber-300',
    barColor: 'bg-amber-400',
  },
  arcana: {
    title: 'Silicon Arcana',
    subtitle: 'Mana capacity, chaining bolts & singularity nova',
    accentBorder: 'border-cyan-400/60',
    accentText: 'text-cyan-300',
    barColor: 'bg-cyan-400',
  },
  sovereign: {
    title: 'Desert Sovereign',
    subtitle: 'Resilience, oasis regen & protective halo shields',
    accentBorder: 'border-emerald-400/60',
    accentText: 'text-emerald-300',
    barColor: 'bg-emerald-400',
  },
};

export function SkillTreeModal({ progress, onClose, onAllocate, onRespec }: SkillTreeModalProps) {
  const branches: SkillBranch[] = ['blade', 'arcana', 'sovereign'];

  const isUnlocked = (node: SkillNodeDef) => {
    if (!node.requires) return true;
    return (progress.skills[node.requires] || 0) > 0;
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#04070f]/85">
      <div className="w-full max-w-5xl max-h-[88vh] bg-[#0b1120] border border-slate-700/80 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-xl font-bold text-amber-50">
              Halo Neural Matrix
            </h2>
            <span className="text-xs font-mono-num text-cyan-300">
              Available Skill Points: {progress.skillPoints}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRespec}
              className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Skills
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg border border-slate-700 hover:border-slate-500 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3 Specialization Branches */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 overflow-y-auto custom-scroll">
          {branches.map((branch) => {
            const meta = BRANCH_META[branch];
            const nodes = SKILL_TREE_NODES.filter((n) => n.branch === branch).sort(
              (a, b) => a.tier - b.tier,
            );

            return (
              <div
                key={branch}
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 flex flex-col"
              >
                <div className="mb-4 pb-3 border-b border-slate-800">
                  <h3 className={`font-display text-base font-bold ${meta.accentText}`}>
                    {meta.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">{meta.subtitle}</p>
                </div>

                <div className="flex flex-col items-stretch">
                  {nodes.map((node, idx) => {
                    const rank = progress.skills[node.id] || 0;
                    const reqMet = isUnlocked(node);
                    const maxed = rank >= node.maxRank;
                    const canBuy = reqMet && !maxed && progress.skillPoints > 0;

                    return (
                      <div key={node.id} className="flex flex-col items-center">
                        {idx > 0 && (
                          <svg width="20" height="22" viewBox="0 0 20 22" aria-hidden="true">
                            <line
                              x1="10"
                              y1="0"
                              x2="10"
                              y2="22"
                              stroke={reqMet ? '#22d3ee' : '#334155'}
                              strokeWidth="2"
                            />
                          </svg>
                        )}
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onAllocate(node.id)}
                          className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                            rank > 0
                              ? `bg-slate-800/90 ${meta.accentBorder}`
                              : reqMet
                              ? 'bg-slate-900/90 border-slate-700 hover:border-cyan-400 cursor-pointer'
                              : 'bg-slate-950/80 border-slate-800/80 opacity-50'
                          } ${canBuy ? 'cursor-pointer' : ''}`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-display text-sm font-bold text-slate-100">
                              {node.name}
                            </span>
                            <span className="font-mono-num text-xs text-cyan-300">
                              {rank}/{node.maxRank}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed mb-2">
                            {node.description}
                          </p>
                          <div className={`text-[11px] font-medium ${meta.accentText}`}>
                            {node.perRankSummary}
                          </div>

                          {/* Rank Progress Pips */}
                          <div className="flex items-center gap-1 mt-2.5">
                            {Array.from({ length: node.maxRank }).map((_, pipIdx) => (
                              <span
                                key={pipIdx}
                                className={`h-1.5 flex-1 rounded-sm ${
                                  pipIdx < rank ? meta.barColor : 'bg-slate-800'
                                }`}
                              />
                            ))}
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

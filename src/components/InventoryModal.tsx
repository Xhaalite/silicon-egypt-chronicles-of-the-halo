import { useState } from 'react';
import { Hammer, Trash2, X } from 'lucide-react';
import {
  PLAYER_PORTRAIT_URL,
  RARITY_COLORS,
  getEffectiveItemStats,
  getSalvageValue,
  getUpgradeCost,
} from '../data/gameData';
import type { ComputedStats, GearItem, ItemSlot, PlayerProgressState } from '../types/game';

interface InventoryModalProps {
  progress: PlayerProgressState;
  stats: ComputedStats;
  onClose: () => void;
  onEquip: (itemId: string) => void;
  onUpgrade: (itemId: string) => void;
  onSalvage: (itemId: string) => void;
}

const SLOT_LABELS: Record<ItemSlot, string> = {
  staff: 'Weapon',
  cloak: 'Cyber-Cloak',
  halo: 'Halo Matrix',
  ring: 'Circuit Ring',
};

function getItemCategory(item: GearItem): string {
  if (item.slot !== 'staff') return SLOT_LABELS[item.slot];
  const weapon = item.weaponType ?? 'staff';
  if (weapon === 'hex_hacker') return 'Hex Hacker';
  return weapon === 'gun' ? 'Gun' : weapon === 'sword' ? 'Sword' : 'Staff';
}

export function InventoryModal({
  progress,
  stats,
  onClose,
  onEquip,
  onUpgrade,
  onSalvage,
}: InventoryModalProps) {
  const [selectedId, setSelectedId] = useState<string>(progress.equipped.staff.id);
  const [portraitErr, setPortraitErr] = useState(false);

  const equippedList = (['staff', 'cloak', 'halo', 'ring'] as ItemSlot[]).map((s) => ({
    slot: s,
    item: progress.equipped[s],
  }));

  const selectedEquipped = equippedList.find((e) => e.item.id === selectedId)?.item;
  const selectedBag = progress.bag.find((b) => b.id === selectedId);
  const selectedItem: GearItem = selectedEquipped || selectedBag || progress.equipped.staff;
  const isEquipped = Boolean(selectedEquipped);

  const effStats = getEffectiveItemStats(selectedItem);
  const upgradeCost = getUpgradeCost(selectedItem);
  const salvageVal = getSalvageValue(selectedItem);
  const canUpgrade = selectedItem.level < 5 && progress.shards >= upgradeCost;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#04070f]/85">
      <div className="w-full max-w-5xl max-h-[88vh] bg-[#0b1120] border border-slate-700/80 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-xl font-bold text-amber-50">Arsenal & Relic Forge</h2>
            <span className="text-xs font-mono-num text-amber-300">
              Silicon Shards: {progress.shards}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-slate-700 hover:border-slate-500 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Column Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-6 overflow-y-auto custom-scroll">
          {/* Col 1: Character Sheet & Equipped Slots */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            <div className="flex items-center gap-4 p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="w-16 h-20 rounded-lg overflow-hidden border border-cyan-400/50 shrink-0 bg-slate-950">
                {!portraitErr ? (
                  <img
                    src={PLAYER_PORTRAIT_URL}
                    alt="Princess of Silicon Egypt"
                    referrerPolicy="no-referrer"
                    onError={() => setPortraitErr(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-cyan-300 font-display">
                    LV{progress.level}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs flex-1 font-mono-num">
                <div className="text-slate-400">
                  ATK <span className="text-slate-100">{stats.attack}</span>
                </div>
                <div className="text-slate-400">
                  MAG <span className="text-cyan-300">{stats.spellPower}</span>
                </div>
                <div className="text-slate-400">
                  HP <span className="text-emerald-300">{stats.maxHp}</span>
                </div>
                <div className="text-slate-400">
                  MP <span className="text-sky-300">{stats.maxMana}</span>
                </div>
                <div className="text-slate-400">
                  ARM <span className="text-slate-100">{stats.armor}</span>
                </div>
                <div className="text-slate-400">
                  CRIT <span className="text-amber-300">{Math.round(stats.critChance * 100)}%</span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-medium text-slate-400 mb-2">Equipped Gear</h3>
              <div className="flex flex-col gap-2">
                {equippedList.map(({ slot, item }) => {
                  const rar = RARITY_COLORS[item.rarity];
                  const active = selectedItem.id === item.id;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-800/90 border-cyan-400'
                          : `bg-slate-900/75 ${rar.border} hover:bg-slate-800/60`
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-0.5">
                        <span>{SLOT_LABELS[slot]}</span>
                        <span className="font-mono-num text-amber-300">
                          {item.level > 0 ? `+${item.level}` : rar.label}
                        </span>
                      </div>
                      <div className={`text-sm font-semibold truncate ${rar.text}`}>
                        {item.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Col 2: Loot Bag */}
          <div className="lg:col-span-4 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-medium text-slate-400">
                Storage Vault ({progress.bag.length} items)
              </h3>
            </div>
            {progress.bag.length === 0 ? (
              <div className="flex-1 rounded-xl border border-slate-800 bg-slate-900/50 p-6 flex items-center justify-center text-center text-xs text-slate-400">
                Defeat enemies or open Ancient Data-Chests in the desert to collect new relics.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 max-h-[380px] overflow-y-auto custom-scroll pr-1">
                {progress.bag.map((item) => {
                  const rar = RARITY_COLORS[item.rarity];
                  const active = selectedItem.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-800/95 border-cyan-400'
                          : `bg-slate-900/70 ${rar.border} hover:bg-slate-800/60`
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-0.5">
                        <span>
                          {getItemCategory(item)} · {rar.label}
                        </span>
                        {item.level > 0 && (
                          <span className="font-mono-num text-amber-300">+{item.level}</span>
                        )}
                      </div>
                      <div className={`text-sm font-semibold truncate ${rar.text}`}>
                        {item.name}
                      </div>
                      {item.effect && (
                        <div className="text-[11px] text-cyan-300/90 mt-0.5 truncate">
                          Passive: {item.effect.label}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Col 3: Item Inspector & Forge */}
          <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-slate-900/75 p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>
                  {getItemCategory(selectedItem)} · {RARITY_COLORS[selectedItem.rarity].label}
                </span>
                <span>{isEquipped ? 'Equipped' : 'In Vault'}</span>
              </div>
              <h3
                className={`font-display text-lg font-bold mb-1 ${
                  RARITY_COLORS[selectedItem.rarity].text
                }`}
              >
                {selectedItem.name}
                {selectedItem.level > 0 ? ` +${selectedItem.level}` : ''}
              </h3>
              <p className="text-xs text-slate-400 mb-4 leading-relaxed">{selectedItem.flavor}</p>

              {/* Stat Lines */}
              <div className="border-t border-slate-800 pt-3 mb-4 flex flex-col gap-1.5 text-xs font-mono-num">
                {effStats.attack && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Weapon Attack</span>
                    <span className="text-slate-100">+{effStats.attack}</span>
                  </div>
                )}
                {effStats.spellPower && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Spell Power</span>
                    <span className="text-cyan-300">+{effStats.spellPower}</span>
                  </div>
                )}
                {effStats.maxHp && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Max Health</span>
                    <span className="text-emerald-300">+{effStats.maxHp}</span>
                  </div>
                )}
                {effStats.maxMana && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Max Mana</span>
                    <span className="text-sky-300">+{effStats.maxMana}</span>
                  </div>
                )}
                {effStats.armor && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Armor</span>
                    <span className="text-slate-100">+{effStats.armor}</span>
                  </div>
                )}
                {effStats.critChance && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Crit Chance</span>
                    <span className="text-amber-300">
                      +{Math.round(effStats.critChance * 100)}%
                    </span>
                  </div>
                )}
                {effStats.moveSpeed && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Move Speed</span>
                    <span className="text-slate-100">+{Math.round(effStats.moveSpeed * 100)}%</span>
                  </div>
                )}
                {effStats.cooldownHaste && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Cooldown Haste</span>
                    <span className="text-cyan-300">
                      +{Math.round(effStats.cooldownHaste * 100)}%
                    </span>
                  </div>
                )}
              </div>

              {selectedItem.effect && (
                <div className="p-3 rounded-lg bg-slate-950/80 border border-cyan-500/30 mb-4">
                  <div className="text-xs font-semibold text-cyan-300 mb-0.5">
                    {selectedItem.effect.label}
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed">
                    {selectedItem.effect.description}
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2 pt-3 border-t border-slate-800">
              {!isEquipped && (
                <button
                  type="button"
                  onClick={() => onEquip(selectedItem.id)}
                  className="w-full py-2.5 px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
                >
                  Equip Relic
                </button>
              )}

              <button
                type="button"
                disabled={!canUpgrade}
                onClick={() => onUpgrade(selectedItem.id)}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-400/90 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Hammer className="w-4 h-4" />
                {selectedItem.level >= 5
                  ? 'Max Forge Level (+5)'
                  : `Forge Upgrade · ${upgradeCost} Shards`}
              </button>

              {!isEquipped && (
                <button
                  type="button"
                  onClick={() => onSalvage(selectedItem.id)}
                  className="w-full py-2 px-4 rounded-lg border border-rose-500/50 hover:bg-rose-500/15 text-rose-300 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Salvage for +{salvageVal} Shards
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

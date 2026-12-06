export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover' | 'victory';

export type ItemSlot = 'staff' | 'cloak' | 'halo' | 'ring';

export type WeaponType = 'staff' | 'sword' | 'gun' | 'hex_hacker';

export type HackEffectId = 'life_leech' | 'rapid_regen' | 'chain_lightning' | 'overclock';

export type ItemRarity = 'common' | 'rare' | 'epic' | 'mythic';

export type ItemEffectId =
  | 'chain_arc'
  | 'binary_burn'
  | 'life_siphon'
  | 'frost_stasis'
  | 'thorn_protocol'
  | 'mana_surge'
  | 'crit_echo';

export interface ItemStats {
  attack?: number;
  spellPower?: number;
  maxHp?: number;
  maxMana?: number;
  armor?: number;
  critChance?: number; // 0..1
  moveSpeed?: number; // multiplier bonus e.g. 0.08
  cooldownHaste?: number; // 0..0.4
}

export interface GearItem {
  id: string;
  name: string;
  slot: ItemSlot;
  weaponType?: WeaponType;
  rarity: ItemRarity;
  level: number; // Upgrade level 0..5
  stats: ItemStats;
  effect?: {
    id: ItemEffectId;
    label: string;
    description: string;
  };
  flavor: string;
}

export type ConsumableType = 'health_vial' | 'mana_cell' | 'overdrive_core';

export interface ConsumablesBag {
  health_vial: number;
  mana_cell: number;
  overdrive_core: number;
}

export type SkillBranch = 'blade' | 'arcana' | 'sovereign';

export interface SkillNodeDef {
  id: string;
  branch: SkillBranch;
  tier: 1 | 2 | 3 | 4;
  name: string;
  maxRank: number;
  requires?: string;
  description: string;
  perRankSummary: string;
}

export type SkillRanks = Record<string, number>;

export type SpellId = 'solar_bolt' | 'binary_nova' | 'crimson_firewall' | 'halo_sanctuary';

export interface SpellDef {
  id: SpellId;
  keyHint: string;
  name: string;
  manaCost: number;
  cooldown: number;
  description: string;
  accentHex: string;
}

export type EnemyKind = 'scarab' | 'stalker' | 'wraith' | 'warden';

export interface FloatingDamageText {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: 'normal' | 'crit' | 'magic' | 'burn' | 'heal' | 'player_hit';
  age: number;
}

export interface RadarBlip {
  x: number; // normalized -1..1 relative to world
  z: number;
  kind: 'enemy' | 'boss' | 'chest' | 'shrine' | 'loot' | 'tower';
}

export interface ComputedStats {
  maxHp: number;
  maxMana: number;
  attack: number;
  spellPower: number;
  armor: number;
  critChance: number;
  attackSpeed: number;
  moveSpeed: number;
  cooldownMultiplier: number;
  manaCostMultiplier: number;
  dashCooldown: number;
  hpRegen: number;
  manaRegen: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  shield: number;
  level: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  shards: number;
  score: number;
  kills: number;
  wave: number;
  maxWaves: number;
  waveEnemiesRemaining: number;
  comboStep: number;
  overdriveRemaining: number;
  sanctuaryRemaining: number;
  hackBuffs: Record<HackEffectId, number>;
  dashCooldownRemaining: number;
  dashCooldownTotal: number;
  spellCooldowns: Record<SpellId, number>;
  spellTotals: Record<SpellId, number>;
  activeBoss: {
    name: string;
    hp: number;
    maxHp: number;
  } | null;
  nearbyPrompt: string | null;
  playerNormX: number;
  playerNormZ: number;
  playerYaw: number;
  radarBlips: RadarBlip[];
  floatingTexts: FloatingDamageText[];
  recentNotice: { id: number; text: string; rarity?: ItemRarity } | null;
  stats: ComputedStats;
}

export interface PlayerProgressState {
  equipped: Record<ItemSlot, GearItem>;
  bag: GearItem[];
  consumables: ConsumablesBag;
  skills: SkillRanks;
  shards: number;
  skillPoints: number;
  level: number;
  xp: number;
  xpToNext: number;
}

export interface GameSaveData {
  id: string;
  name: string;
  savedAt: string;
  progress: PlayerProgressState;
  hp: number;
  mana: number;
  shield: number;
  playerPosition: { x: number; z: number };
  wave: number;
  score: number;
  kills: number;
}

export interface HighScoreEntry {
  id: string;
  name: string;
  score: number;
  wave: number;
  kills: number;
  achievedAt: string;
}

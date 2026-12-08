import { SKILL_TREE_NODES } from './gameData';
import type {
  GameSaveData,
  GearItem,
  HighScoreEntry,
  ItemEffectId,
  ItemRarity,
  ItemSlot,
  PlayerProgressState,
  WeaponType,
} from '../types/game';

const itemSlots: ItemSlot[] = ['staff', 'cloak', 'halo', 'ring'];
const rarities: ItemRarity[] = ['common', 'rare', 'epic', 'mythic'];
const weaponTypes: WeaponType[] = ['staff', 'sword', 'gun', 'hex_hacker'];
const itemEffects: ItemEffectId[] = [
  'chain_arc',
  'binary_burn',
  'life_siphon',
  'frost_stasis',
  'thorn_protocol',
  'mana_surge',
  'crit_echo',
];
const skillRanks = new Map(SKILL_TREE_NODES.map((node) => [node.id, node.maxRank]));
const maxSavedWave = 10_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && typeof value === 'number' && value >= 0;
}

function isGearItem(value: unknown, expectedSlot?: ItemSlot): value is GearItem {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string')
    return false;
  if (!itemSlots.includes(value.slot as ItemSlot) || (expectedSlot && value.slot !== expectedSlot))
    return false;
  if (!rarities.includes(value.rarity as ItemRarity)) return false;
  if (!Number.isInteger(value.level) || (value.level as number) < 0 || (value.level as number) > 5)
    return false;
  if (value.weaponType !== undefined && !weaponTypes.includes(value.weaponType as WeaponType))
    return false;
  if (typeof value.flavor !== 'string' || !isRecord(value.stats)) return false;

  const statValues = Object.values(value.stats);
  if (!statValues.every((stat) => isFiniteNumber(stat) && stat >= 0)) return false;
  if (
    value.stats.critChance !== undefined &&
    (!isFiniteNumber(value.stats.critChance) || value.stats.critChance > 1)
  )
    return false;

  if (value.effect !== undefined) {
    if (
      !isRecord(value.effect) ||
      !itemEffects.includes(value.effect.id as ItemEffectId) ||
      typeof value.effect.label !== 'string' ||
      typeof value.effect.description !== 'string'
    )
      return false;
  }
  return true;
}

function isPlayerProgress(value: unknown): value is PlayerProgressState {
  if (!isRecord(value)) return false;
  const equipped = value.equipped;
  const bag = value.bag;
  const consumables = value.consumables;
  const skills = value.skills;
  if (!isRecord(equipped) || !Array.isArray(bag)) return false;
  if (!itemSlots.every((slot) => isGearItem(equipped[slot], slot))) return false;
  if (!bag.every((item) => isGearItem(item))) return false;
  if (!isRecord(consumables) || !isRecord(skills)) return false;

  const consumableTypes = ['health_vial', 'mana_cell', 'overdrive_core'];
  if (!consumableTypes.every((type) => isNonNegativeInteger(consumables[type]))) return false;
  if (
    !Object.entries(skills).every(
      ([id, rank]) => isNonNegativeInteger(rank) && rank <= (skillRanks.get(id) ?? 0),
    )
  )
    return false;

  return (
    isNonNegativeInteger(value.shards) &&
    isNonNegativeInteger(value.skillPoints) &&
    Number.isSafeInteger(value.level) &&
    typeof value.level === 'number' &&
    value.level >= 1 &&
    isFiniteNumber(value.xp) &&
    value.xp >= 0 &&
    isFiniteNumber(value.xpToNext) &&
    value.xpToNext > 0
  );
}

export function isGameSave(value: unknown): value is GameSaveData {
  if (!isRecord(value) || typeof value.id !== 'string' || value.id.length === 0) return false;
  if (
    typeof value.name !== 'string' ||
    value.name.trim().length === 0 ||
    value.name.length > 32 ||
    typeof value.savedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.savedAt))
  )
    return false;
  if (
    !isFiniteNumber(value.hp) ||
    value.hp < 0 ||
    !isFiniteNumber(value.mana) ||
    value.mana < 0 ||
    !isFiniteNumber(value.shield) ||
    value.shield < 0 ||
    !isRecord(value.playerPosition) ||
    !isFiniteNumber(value.playerPosition.x) ||
    !isFiniteNumber(value.playerPosition.z)
  )
    return false;
  if (
    !Number.isSafeInteger(value.wave) ||
    typeof value.wave !== 'number' ||
    value.wave < 1 ||
    value.wave > maxSavedWave ||
    !isNonNegativeInteger(value.score) ||
    !isNonNegativeInteger(value.kills)
  )
    return false;

  return isPlayerProgress(value.progress);
}

export function isHighScore(value: unknown): value is HighScoreEntry {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    typeof value.achievedAt === 'string' &&
    Number.isFinite(Date.parse(value.achievedAt)) &&
    isNonNegativeInteger(value.score) &&
    Number.isSafeInteger(value.wave) &&
    typeof value.wave === 'number' &&
    value.wave >= 1 &&
    value.wave <= maxSavedWave &&
    isNonNegativeInteger(value.kills)
  );
}

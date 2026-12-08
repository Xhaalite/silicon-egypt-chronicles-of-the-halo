import type {
  ConsumableType,
  GearItem,
  ItemEffectId,
  ItemRarity,
  ItemSlot,
  WeaponType,
  PlayerProgressState,
  SkillNodeDef,
  SpellDef,
  SpellId,
} from '../types/game';

export const PLAYER_PORTRAIT_URL = '/assets/aistudio/princessofsiliconegypt_9ab06250.jpeg';

export const RARITY_COLORS: Record<
  ItemRarity,
  { label: string; border: string; text: string; hex: number }
> = {
  common: {
    label: 'Standard',
    border: 'border-slate-500/50',
    text: 'text-slate-200',
    hex: 0x94a3b8,
  },
  rare: { label: 'Arc-Forged', border: 'border-cyan-400/70', text: 'text-cyan-300', hex: 0x22d3ee },
  epic: {
    label: 'Solar-Core',
    border: 'border-amber-400/80',
    text: 'text-amber-300',
    hex: 0xf59e0b,
  },
  mythic: {
    label: 'Pharaoh-Grade',
    border: 'border-rose-400/90',
    text: 'text-rose-300',
    hex: 0xf43f5e,
  },
};

export const SPELL_DEFS: SpellDef[] = [
  {
    id: 'solar_bolt',
    keyHint: '1 / RMB',
    name: 'Solar Circuit Bolt',
    manaCost: 14,
    cooldown: 0.65,
    description: 'Fires a high-velocity crystalline arc bolt toward your cursor.',
    accentHex: '#22d3ee',
  },
  {
    id: 'binary_nova',
    keyHint: '2',
    name: 'Binary Nova',
    manaCost: 28,
    cooldown: 5.5,
    description: 'Detonates an expanding halo ring that damages and knocks back enemies.',
    accentHex: '#38bdf8',
  },
  {
    id: 'crimson_firewall',
    keyHint: '3',
    name: 'Crimson Firewall',
    manaCost: 34,
    cooldown: 7.5,
    description: 'Summons surging binary fire pillars that scorch foes in an area.',
    accentHex: '#f43f5e',
  },
  {
    id: 'halo_sanctuary',
    keyHint: '4',
    name: 'Halo Sanctuary',
    manaCost: 30,
    cooldown: 12.0,
    description: 'Channels your digital halo to restore HP and grant a protective barrier.',
    accentHex: '#fbbf24',
  },
];

export const SPELL_MAP: Record<SpellId, SpellDef> = {
  solar_bolt: SPELL_DEFS[0],
  binary_nova: SPELL_DEFS[1],
  crimson_firewall: SPELL_DEFS[2],
  halo_sanctuary: SPELL_DEFS[3],
};

export const CONSUMABLE_DEFS: Record<
  ConsumableType,
  { name: string; keyHint: string; description: string; color: string }
> = {
  health_vial: {
    name: 'Nectar Vial',
    keyHint: 'Q',
    description: 'Restores 45% of Max HP immediately.',
    color: '#10b981',
  },
  mana_cell: {
    name: 'Silicon Cell',
    keyHint: 'R',
    description: 'Restores 55% of Max Mana immediately.',
    color: '#22d3ee',
  },
  overdrive_core: {
    name: 'Sun-Core Overdrive',
    keyHint: 'F',
    description: 'Boosts Attack, Spell Power & Speed by 35% for 10s.',
    color: '#f59e0b',
  },
};

export const SKILL_TREE_NODES: SkillNodeDef[] = [
  // Solar Blade Branch
  {
    id: 'kinetic_edge',
    branch: 'blade',
    tier: 1,
    name: 'Kinetic Edge',
    maxRank: 3,
    description: 'Amplifies crystalline staff strike output with micro-kinetic capacitors.',
    perRankSummary: '+18% Staff Attack Damage per rank',
  },
  {
    id: 'arcane_tempo',
    branch: 'blade',
    tier: 2,
    name: 'Arcane Tempo',
    maxRank: 3,
    requires: 'kinetic_edge',
    description: 'Accelerates swing recovery and combo lunging momentum.',
    perRankSummary: '+12% Attack Speed & +5% Crit Chance per rank',
  },
  {
    id: 'phase_reflex',
    branch: 'blade',
    tier: 3,
    name: 'Phase Reflex',
    maxRank: 2,
    requires: 'arcane_tempo',
    description: 'Shortens Cyber-Blink cooldown and leaves a kinetic burst on dash.',
    perRankSummary: '-18% Dash Cooldown & Dash Shockwave per rank',
  },
  {
    id: 'sovereign_cleave',
    branch: 'blade',
    tier: 4,
    name: 'Sovereign Cleave',
    maxRank: 1,
    requires: 'phase_reflex',
    description: 'Your 3rd combo slam projects a piercing golden-cyan crescent wave forward.',
    perRankSummary: 'Unlocks Piercing Crescent Wave on 3rd hit',
  },

  // Silicon Arcana Branch
  {
    id: 'overclocked_core',
    branch: 'arcana',
    tier: 1,
    name: 'Overclocked Core',
    maxRank: 3,
    description: 'Expands halo capacitance and amplifies all magical spell damage.',
    perRankSummary: '+18% Spell Power & +25 Max Mana per rank',
  },
  {
    id: 'binary_resonance',
    branch: 'arcana',
    tier: 2,
    name: 'Binary Resonance',
    maxRank: 3,
    requires: 'overclocked_core',
    description: 'Compresses spell matrix latency and stabilizes mana expenditure.',
    perRankSummary: '-10% Spell Cooldowns & -8% Mana Cost per rank',
  },
  {
    id: 'chain_protocol',
    branch: 'arcana',
    tier: 3,
    name: 'Chain Protocol',
    maxRank: 2,
    requires: 'binary_resonance',
    description: 'Solar Circuit Bolt arcs electrical discharges onto nearby hostiles.',
    perRankSummary: 'Solar Bolt chains to +1/+2 nearby targets',
  },
  {
    id: 'supernova_singularity',
    branch: 'arcana',
    tier: 4,
    name: 'Singularity Nova',
    maxRank: 1,
    requires: 'chain_protocol',
    description: 'Binary Nova pulls enemies inward and increases burst radius by 40%.',
    perRankSummary: 'Unlocks Gravity Pull & +40% Nova Radius',
  },

  // Desert Sovereign Branch
  {
    id: 'basalt_plating',
    branch: 'sovereign',
    tier: 1,
    name: 'Basalt Plating',
    maxRank: 3,
    description: 'Reinforces cyber-greaves and robes against physical and plasma trauma.',
    perRankSummary: '+45 Max HP & +6 Armor per rank',
  },
  {
    id: 'oasis_conduit',
    branch: 'sovereign',
    tier: 2,
    name: 'Oasis Conduit',
    maxRank: 3,
    requires: 'basalt_plating',
    description: 'Harvests ambient desert grid energy to steadily regenerate vitals.',
    perRankSummary: '+2.0 HP/s & +3.0 Mana/s Regen per rank',
  },
  {
    id: 'golden_halo',
    branch: 'sovereign',
    tier: 3,
    name: 'Aegis Halo',
    maxRank: 2,
    requires: 'oasis_conduit',
    description: 'Every 5th landed strike generates a protective energy barrier.',
    perRankSummary: 'Grants 25/50 Energy Shield on 5th hit',
  },
  {
    id: 'ascendant_avatar',
    branch: 'sovereign',
    tier: 4,
    name: 'Ascendant Avatar',
    maxRank: 1,
    requires: 'golden_halo',
    description: 'Grants +12% Move Speed and +20% All Damage while above 65% HP.',
    perRankSummary: '+12% Move Speed & +20% High-HP Power',
  },
];

const EFFECTS_POOL: Record<ItemEffectId, { label: string; description: string }> = {
  chain_arc: {
    label: 'Arc-Conduit',
    description: '32% chance on hit to arc cyan lightning to 2 nearby enemies.',
  },
  binary_burn: {
    label: 'Crimson Script',
    description: 'Hits inflict Binary Burn dealing damage over 3 seconds.',
  },
  life_siphon: {
    label: 'Solar Siphon',
    description: 'Restores 7% of melee strike damage as Health.',
  },
  frost_stasis: {
    label: 'Cryo-Glyph',
    description: 'Hits chill enemies, reducing their movement speed by 35% for 2.5s.',
  },
  thorn_protocol: {
    label: 'Feedback Matrix',
    description: 'Reflects 35% of incoming melee damage back to attackers.',
  },
  mana_surge: {
    label: 'Zero-Cost Protocol',
    description: '22% chance for any spell cast to refund its full Mana cost.',
  },
  crit_echo: {
    label: 'Halo Resonance',
    description: 'Critical strikes trigger a secondary radiant shockwave.',
  },
};

const SLOT_BASE_NAMES: Record<ItemSlot, string[]> = {
  staff: ['Trident Halberd', 'Obelisk Glaive', 'Silicon Scepter', 'Helios Pike', 'Rift Lance'],
  cloak: ['Nomad Shroud', 'Dune Mantle', 'Circuit Vestments', 'Basalt Cloak', 'Mirage Drape'],
  halo: ['Crown Ring', 'Nile Corona', 'Photon Diadem', 'Quantum Halo', 'Aegis Circlet'],
  ring: ['Scarab Band', 'Circuit Signet', 'Ankh Loop', 'Pulse Seal', 'Binary Coil'],
};

const WEAPON_BASE_NAMES: Record<WeaponType, string[]> = {
  staff: ['Trident Halberd', 'Obelisk Glaive', 'Silicon Scepter', 'Helios Pike', 'Rift Lance'],
  sword: ['Sunsteel Saber', 'Pharaoh Edge', 'Nileglass Katana', 'Rift-Cleaver', 'Ankhblade'],
  gun: [
    'Nile Pulse Repeater',
    'Scarab Handcannon',
    'Suncoil Blaster',
    'Riftline Carbine',
    'Apex Railcaster',
  ],
  hex_hacker: ['Hex Hacker Laptop', 'Blacksite Cipher Deck', 'Pharaoh Rootkit Terminal'],
};

const PREFIXES: Record<ItemRarity, string[]> = {
  common: ['Weathered', 'Basalt', 'Nomad', 'Copper'],
  rare: ['Conductive', 'Azure', 'Tempered', 'Gilded'],
  epic: ['Solar-Forged', 'Overclocked', 'Sovereign', 'Radiant'],
  mythic: ['Pharaoh', 'Transcendent', 'Apex', 'Eternal'],
};

let nextItemUid = 100;

export function createStarterGear(): Record<ItemSlot, GearItem> {
  return {
    staff: {
      id: 'starter_staff',
      name: 'Initiated Trident Staff',
      slot: 'staff',
      weaponType: 'staff',
      rarity: 'rare',
      level: 0,
      stats: { attack: 26, spellPower: 14, critChance: 0.08 },
      effect: {
        id: 'chain_arc',
        label: EFFECTS_POOL.chain_arc.label,
        description: EFFECTS_POOL.chain_arc.description,
      },
      flavor: 'Three-pronged alloy staff housing a resonant silicon quartz spire.',
    },
    cloak: {
      id: 'starter_cloak',
      name: 'Desert Wanderer Robes',
      slot: 'cloak',
      rarity: 'common',
      level: 0,
      stats: { maxHp: 35, armor: 6, moveSpeed: 0.03 },
      flavor: 'Tattered sand-weave robes wired with defensive micro-capacitors.',
    },
    halo: {
      id: 'starter_halo',
      name: 'Nile Luminance Halo',
      slot: 'halo',
      rarity: 'rare',
      level: 0,
      stats: { maxMana: 30, spellPower: 12, cooldownHaste: 0.06 },
      flavor: 'Hovering photolithographic ring projecting ancient protective glyphs.',
    },
    ring: {
      id: 'starter_ring',
      name: 'Copper Circuit Signet',
      slot: 'ring',
      rarity: 'common',
      level: 0,
      stats: { attack: 6, critChance: 0.05 },
      flavor: 'Etched trace ring humming softly near silicon obelisks.',
    },
  };
}

export function createInitialProgress(): PlayerProgressState {
  return {
    equipped: createStarterGear(),
    bag: [
      {
        id: 'gift_cloak_rare',
        name: 'Gilded Circuit Vestments',
        slot: 'cloak',
        rarity: 'rare',
        level: 0,
        stats: { maxHp: 60, armor: 10, moveSpeed: 0.05 },
        effect: {
          id: 'thorn_protocol',
          label: EFFECTS_POOL.thorn_protocol.label,
          description: EFFECTS_POOL.thorn_protocol.description,
        },
        flavor: 'Woven copper filaments dissipate kinetic blows into static feedback.',
      },
      {
        id: 'starter_sunsteel_sword',
        name: 'Sunsteel Saber',
        slot: 'staff',
        weaponType: 'sword',
        rarity: 'rare',
        level: 0,
        stats: { attack: 34, critChance: 0.1 },
        flavor: 'A balanced silicon-steel blade that rewards quick, close-range combos.',
      },
      {
        id: 'starter_nile_gun',
        name: 'Nile Pulse Repeater',
        slot: 'staff',
        weaponType: 'gun',
        rarity: 'rare',
        level: 0,
        stats: { attack: 25, critChance: 0.12 },
        flavor: 'A compact pulse weapon that fires accurate bolts across the battlefield.',
      },
      {
        id: 'starter_hex_hacker',
        name: 'Hex Hacker Laptop',
        slot: 'staff',
        weaponType: 'hex_hacker',
        rarity: 'epic',
        level: 0,
        stats: { attack: 14, spellPower: 28, cooldownHaste: 0.04 },
        flavor:
          'A black ops laptop loaded with spectral intrusion tools for enemy and tower systems.',
      },
    ],
    consumables: {
      health_vial: 3,
      mana_cell: 3,
      overdrive_core: 2,
    },
    skills: {},
    shards: 45,
    skillPoints: 1,
    level: 1,
    xp: 0,
    xpToNext: 100,
  };
}

export function generateLootItem(wave: number, forcedRarity?: ItemRarity): GearItem {
  const roll = Math.random();
  let rarity: ItemRarity = forcedRarity ?? 'common';
  if (!forcedRarity) {
    const waveBonus = Math.min(0.25, wave * 0.03);
    if (roll < 0.06 + waveBonus * 0.35) rarity = 'mythic';
    else if (roll < 0.22 + waveBonus * 0.6) rarity = 'epic';
    else if (roll < 0.56 + waveBonus) rarity = 'rare';
    else rarity = 'common';
  }

  const slots: ItemSlot[] = ['staff', 'cloak', 'halo', 'ring'];
  const slot = slots[Math.floor(Math.random() * slots.length)];
  const weaponType: WeaponType | undefined =
    slot === 'staff'
      ? (['staff', 'sword', 'gun', 'hex_hacker'] as WeaponType[])[Math.floor(Math.random() * 4)]
      : undefined;

  const mult =
    (rarity === 'mythic' ? 2.15 : rarity === 'epic' ? 1.65 : rarity === 'rare' ? 1.3 : 1.0) *
    (1 + Math.max(0, wave - 1) * 0.14);

  const stats: GearItem['stats'] = {};
  if (slot === 'staff') {
    if (weaponType === 'sword') {
      stats.attack = Math.round((25 + Math.random() * 10) * mult);
      stats.critChance = Number(
        Math.min(0.3, (0.06 + Math.random() * 0.08) * (mult * 0.7)).toFixed(2),
      );
    } else if (weaponType === 'gun') {
      stats.attack = Math.round((18 + Math.random() * 8) * mult);
      stats.critChance = Number(
        Math.min(0.32, (0.08 + Math.random() * 0.1) * (mult * 0.7)).toFixed(2),
      );
    } else if (weaponType === 'hex_hacker') {
      stats.attack = Math.round((12 + Math.random() * 6) * mult);
      stats.spellPower = Math.round((20 + Math.random() * 10) * mult);
      stats.cooldownHaste = Number(Math.min(0.24, 0.04 + mult * 0.035).toFixed(2));
    } else {
      stats.attack = Math.round((20 + Math.random() * 8) * mult);
      stats.spellPower = Math.round((10 + Math.random() * 6) * mult);
      stats.critChance = Number(
        Math.min(0.28, (0.04 + Math.random() * 0.06) * (mult * 0.7)).toFixed(2),
      );
    }
  } else if (slot === 'cloak') {
    stats.maxHp = Math.round((40 + Math.random() * 18) * mult);
    stats.armor = Math.round((6 + Math.random() * 4) * mult);
    if (rarity !== 'common') {
      stats.moveSpeed = Number(Math.min(0.18, 0.03 + mult * 0.025).toFixed(2));
    }
  } else if (slot === 'halo') {
    stats.maxMana = Math.round((25 + Math.random() * 12) * mult);
    stats.spellPower = Math.round((12 + Math.random() * 7) * mult);
    stats.cooldownHaste = Number(Math.min(0.24, 0.04 + mult * 0.035).toFixed(2));
  } else {
    stats.attack = Math.round((8 + Math.random() * 5) * mult);
    stats.critChance = Number(Math.min(0.22, 0.04 + mult * 0.03).toFixed(2));
    if (rarity === 'epic' || rarity === 'mythic') {
      stats.maxHp = Math.round(25 * mult);
    }
  }

  let effect: GearItem['effect'] | undefined;
  if (rarity !== 'common') {
    const slotEffects: Record<ItemSlot, ItemEffectId[]> = {
      staff: ['chain_arc', 'binary_burn', 'life_siphon', 'frost_stasis', 'crit_echo'],
      cloak: ['thorn_protocol', 'frost_stasis', 'life_siphon'],
      halo: ['mana_surge', 'binary_burn', 'crit_echo'],
      ring: ['crit_echo', 'chain_arc', 'mana_surge', 'life_siphon'],
    };
    const pool = slotEffects[slot];
    const effId = pool[Math.floor(Math.random() * pool.length)];
    effect = {
      id: effId,
      label: EFFECTS_POOL[effId].label,
      description: EFFECTS_POOL[effId].description,
    };
  }

  const prefixList = PREFIXES[rarity];
  const baseList =
    slot === 'staff' ? WEAPON_BASE_NAMES[weaponType ?? 'staff'] : SLOT_BASE_NAMES[slot];
  const name = `${prefixList[Math.floor(Math.random() * prefixList.length)]} ${
    baseList[Math.floor(Math.random() * baseList.length)]
  }`;

  nextItemUid += 1;
  return {
    id: `item_${Date.now()}_${nextItemUid}`,
    name,
    slot,
    weaponType,
    rarity,
    level: 0,
    stats,
    effect,
    flavor: `Recovered from Sector ${wave} Silicon Ruin caches.`,
  };
}

export function getUpgradeCost(item: GearItem): number {
  const rarityBase =
    item.rarity === 'mythic' ? 35 : item.rarity === 'epic' ? 25 : item.rarity === 'rare' ? 18 : 12;
  return Math.round(rarityBase * (item.level + 1));
}

export function getSalvageValue(item: GearItem): number {
  const rarityBase =
    item.rarity === 'mythic' ? 30 : item.rarity === 'epic' ? 20 : item.rarity === 'rare' ? 12 : 6;
  return rarityBase + item.level * 10;
}

export function getEffectiveItemStats(item: GearItem): GearItem['stats'] {
  const scale = 1 + item.level * 0.16;
  return {
    attack: item.stats.attack ? Math.round(item.stats.attack * scale) : undefined,
    spellPower: item.stats.spellPower ? Math.round(item.stats.spellPower * scale) : undefined,
    maxHp: item.stats.maxHp ? Math.round(item.stats.maxHp * scale) : undefined,
    maxMana: item.stats.maxMana ? Math.round(item.stats.maxMana * scale) : undefined,
    armor: item.stats.armor ? Math.round(item.stats.armor * scale) : undefined,
    critChance: item.stats.critChance
      ? Number(Math.min(0.45, item.stats.critChance * (1 + item.level * 0.08)).toFixed(2))
      : undefined,
    moveSpeed: item.stats.moveSpeed,
    cooldownHaste: item.stats.cooldownHaste,
  };
}

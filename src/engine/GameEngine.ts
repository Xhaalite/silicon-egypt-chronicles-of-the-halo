import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CONSUMABLE_DEFS,
  SKILL_TREE_NODES,
  SPELL_MAP,
  createInitialProgress,
  generateLootItem,
  getEffectiveItemStats,
  getSalvageValue,
  getUpgradeCost,
} from '../data/gameData';
import type {
  ComputedStats,
  ConsumableType,
  EnemyKind,
  FloatingDamageText,
  GamePhase,
  GameSaveData,
  GearItem,
  HackEffectId,
  HudSnapshot,
  ItemEffectId,
  ItemRarity,
  ItemSlot,
  PlayerProgressState,
  RadarBlip,
  SpellId,
  WeaponType,
} from '../types/game';
import { soundSynth } from './audio';
import {
  EnemyRig,
  PlayerRig,
  WorldProps,
  buildEnemyModel,
  buildPlayerModel,
  buildWorldEnvironment,
  groundHeightAt,
  regenerateArenaLayout,
} from './models';
import { WorldTextures, createWorldTextures } from './textures';
import { WorldChunks } from './WorldChunks';

interface EnemyInstance {
  id: number;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  rig: EnemyRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  radius: number;
  attackRange: number;
  state: 'chase' | 'windup' | 'recover';
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  burnTimer: number;
  burnDps: number;
  chillTimer: number;
  squash: number;
}

interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fromPlayer: boolean;
  damage: number;
  radius: number;
  life: number;
  chainsLeft: number;
  piercing: boolean;
  hitIds: Set<number>;
  damageType?: 'normal' | 'magic';
}

interface FirewallZone {
  group: THREE.Group;
  pos: THREE.Vector3;
  radius: number;
  life: number;
  tickTimer: number;
  dps: number;
}

interface SlashVfx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface WorldLootDrop {
  id: number;
  group: THREE.Group;
  pos: THREE.Vector3;
  kind: 'gear' | 'shard' | 'consumable';
  gear?: GearItem;
  shards?: number;
  consumable?: ConsumableType;
  rarity: ItemRarity;
  age: number;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch (error) {
    console.warn('Unable to determine whether WebGL is software-rendered.', error);
    return true;
  }
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

const HACK_EFFECT_LABELS: Record<HackEffectId, string> = {
  life_leech: 'Life Steal',
  rapid_regen: 'Rapid Regen',
  chain_lightning: 'Chain Lightning',
  overclock: 'Overclock',
};

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onProgressUpdate: (progress: PlayerProgressState) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private textures: WorldTextures;
  private world: WorldProps;
  private worldChunks: WorldChunks;
  private playerRig: PlayerRig;
  private aimReticle: THREE.Mesh;
  private sanctuaryDome: THREE.Mesh;

  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private elapsed = 0;
  private hudSyncTimer = 0;

  // Game & Player State
  private phase: GamePhase = 'title';
  private progress: PlayerProgressState = createInitialProgress();
  private stats!: ComputedStats;
  private hp = 180;
  private mana = 120;
  private shield = 0;
  private hitCounterForAegis = 0;

  private playerPos = new THREE.Vector3(0, 0, 2);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private cameraYaw = 0;
  private cameraDistance = 14.5;
  private cameraPitch = 0.62;
  private camLookTarget = new THREE.Vector3(0, 1.2, 2);
  private camShake = 0;
  private hitstopTimer = 0;

  // Combat & Action Timers
  private attackTimer = 0;
  private attackDuration = 0.34;
  private comboStep = 0; // 0, 1, 2, 3
  private comboWindowTimer = 0;
  private bufferedAttack = false;
  private swingHitIds = new Set<number>();
  private swingHitChecked = false;

  private dashTimer = 0;
  private dashCooldownTimer = 0;
  private dashBufferTimer = 0;
  private dashDir = new THREE.Vector3(0, 0, -1);
  private invulnTimer = 0;

  private overdriveTimer = 0;
  private sanctuaryTimer = 0;
  private sanctuaryTickTimer = 0;
  private hackBuffs: Record<HackEffectId, number> = {
    life_leech: 0,
    rapid_regen: 0,
    chain_lightning: 0,
    overclock: 0,
  };

  private spellCooldowns: Record<SpellId, number> = {
    solar_bolt: 0,
    binary_nova: 0,
    crimson_firewall: 0,
    halo_sanctuary: 0,
  };

  // Wave & Entities
  private wave = 1;
  private readonly maxWaves = 5;
  private waveTransitionTimer = 0;
  private enemiesToSpawn: EnemyKind[] = [];
  private spawnTimer = 0;
  private score = 0;
  private kills = 0;
  private nextEntityId = 1;

  private enemies: EnemyInstance[] = [];
  private projectiles: Projectile[] = [];
  private firewalls: FirewallZone[] = [];
  private slashVfxs: SlashVfx[] = [];
  private particles: Particle[] = [];
  private lootDrops: WorldLootDrop[] = [];
  private floatingTexts: FloatingDamageText[] = [];
  private nextTextId = 1;
  private recentNotice: { id: number; text: string; rarity?: ItemRarity } | null = null;
  private noticeTimer = 0;

  // Input State
  private keysHeld = new Set<string>();
  private pointerScreen = new THREE.Vector2(0, 0);
  private pointerWorld = new THREE.Vector3(0, 0, -4);
  private hasPointerMoved = false;
  private isRightDragging = false;
  private lastDragX = 0;

  // Shared Geometries & Materials for VFX
  private particleGeo = new THREE.OctahedronGeometry(0.14, 0);
  private boltGeo = new THREE.OctahedronGeometry(0.24, 0);
  private enemyOrbGeo = new THREE.SphereGeometry(0.26, 8, 8);

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onProgressUpdate: (progress: PlayerProgressState) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onProgressUpdate = onProgressUpdate;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060913);
    this.scene.fog = new THREE.FogExp2(0x060913, 0.0082);

    const aspect =
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.2, 260);

    // Studio Environment Reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 3-Point Studio + World Lighting
    const hemi = new THREE.HemisphereLight(0x38bdf8, 0x6b4423, 0.95);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xffdfba, 1.85);
    this.keyLight.position.set(16, 28, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 70;
    const d = 26;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rimLight = new THREE.DirectionalLight(0xf43f5e, 0.72);
    rimLight.position.set(-24, 14, -28);
    this.scene.add(rimLight);

    // Procedural Textures & World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createWorldTextures(maxAniso);
    this.world = buildWorldEnvironment(this.scene, this.textures);
    this.worldChunks = new WorldChunks(this.scene, this.textures);
    this.worldChunks.update(this.playerPos.x, this.playerPos.z);

    // Player Rig
    this.playerRig = buildPlayerModel(this.textures);
    this.scene.add(this.playerRig.root);
    this.updatePlayerWeaponModel();

    // Ground Aim Reticle
    this.aimReticle = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.58, 24),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.aimReticle.rotation.x = -Math.PI / 2;
    this.aimReticle.visible = false;
    this.scene.add(this.aimReticle);

    // Halo Sanctuary Aura Dome
    this.sanctuaryDome = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.55, 36),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.sanctuaryDome.rotation.x = -Math.PI / 2;
    this.sanctuaryDome.visible = false;
    this.scene.add(this.sanctuaryDome);

    // Pre-allocate Particle Pool (80 particles)
    for (let i = 0; i < 80; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        active: false,
      });
    }

    this.recomputeStats(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.pushHudSnapshot();
    this.onProgressUpdate(this.cloneProgress());

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  // ==================== PUBLIC API FOR REACT ====================

  public startGame() {
    this.resetRun();
    this.phase = 'playing';
    soundSynth.playMusic();
    this.startWave(1);
    this.pushHudSnapshot();
  }

  public saveGame(name: string): GameSaveData {
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      savedAt: new Date().toISOString(),
      progress: this.cloneProgress(),
      hp: this.hp,
      mana: this.mana,
      shield: this.shield,
      playerPosition: { x: this.playerPos.x, z: this.playerPos.z },
      wave: this.wave,
      score: this.score,
      kills: this.kills,
    };
  }

  public loadGame(save: GameSaveData) {
    this.resetRun();
    this.progress = {
      ...save.progress,
      equipped: { ...save.progress.equipped },
      bag: [...save.progress.bag],
      consumables: { ...save.progress.consumables },
      skills: { ...save.progress.skills },
    };
    this.updatePlayerWeaponModel();
    this.recomputeStats(true);
    this.hp = Math.max(1, Math.min(this.stats.maxHp, save.hp));
    this.mana = Math.max(0, Math.min(this.stats.maxMana, save.mana));
    this.shield = Math.max(0, save.shield);
    this.playerPos.set(save.playerPosition.x, 0, save.playerPosition.z);
    this.worldChunks.update(this.playerPos.x, this.playerPos.z);
    this.score = save.score;
    this.kills = save.kills;
    this.phase = 'playing';
    soundSynth.playMusic();
    this.startWave(Math.max(1, save.wave));
    this.onProgressUpdate(this.cloneProgress());
    this.pushHudSnapshot();
  }

  public returnToTitle() {
    this.phase = 'title';
    this.keysHeld.clear();
    this.isRightDragging = false;
    this.worldChunks.update(0, 2);
    soundSynth.stopMusic();
    this.pushHudSnapshot();
  }

  public pauseGame() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      soundSynth.pauseMusic();
      this.keysHeld.clear();
      this.pushHudSnapshot();
    }
  }

  public resumeGame() {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      soundSynth.playMusic();
      this.lastTimestamp = performance.now();
      this.pushHudSnapshot();
    }
  }

  public restartGame() {
    this.resetRun();
    this.phase = 'playing';
    soundSynth.playMusic();
    this.startWave(1);
    this.pushHudSnapshot();
  }

  public continueEndless() {
    if (this.phase === 'victory') {
      this.phase = 'playing';
      soundSynth.playMusic();
      this.startWave(this.wave + 1);
      this.pushHudSnapshot();
    }
  }

  public toggleMusic(): boolean {
    const next = !soundSynth.isMusicEnabled();
    soundSynth.setMusicEnabled(next);
    return next;
  }

  public setMusicEnabled(enabled: boolean) {
    soundSynth.setMusicEnabled(enabled);
  }

  public startTitleMusic() {
    if (this.phase === 'title' && soundSynth.isMusicEnabled()) {
      soundSynth.playMusic();
    }
  }

  public setVolume(volume: number) {
    soundSynth.setVolume(volume);
  }

  public equipItem(itemId: string) {
    const idx = this.progress.bag.findIndex((it) => it.id === itemId);
    if (idx === -1) return;
    const incoming = this.progress.bag[idx];
    const previous = this.progress.equipped[incoming.slot];
    this.progress.equipped[incoming.slot] = incoming;
    this.progress.bag.splice(idx, 1, previous);
    if (incoming.slot === 'staff') this.updatePlayerWeaponModel();
    this.recomputeStats(false);
    soundSynth.playLoot();
    this.notify(`Equipped ${incoming.name}`, incoming.rarity);
    this.onProgressUpdate(this.cloneProgress());
    this.pushHudSnapshot();
  }

  public upgradeItem(itemId: string): boolean {
    let target: GearItem | undefined;
    for (const slot of ['staff', 'cloak', 'halo', 'ring'] as ItemSlot[]) {
      if (this.progress.equipped[slot].id === itemId) {
        target = this.progress.equipped[slot];
        break;
      }
    }
    if (!target) {
      target = this.progress.bag.find((b) => b.id === itemId);
    }
    if (!target || target.level >= 5) return false;
    const cost = getUpgradeCost(target);
    if (this.progress.shards < cost) return false;

    this.progress.shards -= cost;
    target.level += 1;
    this.recomputeStats(false);
    soundSynth.playLevelUp();
    this.notify(`Forged ${target.name} +${target.level}`, target.rarity);
    this.onProgressUpdate(this.cloneProgress());
    this.pushHudSnapshot();
    return true;
  }

  public salvageItem(itemId: string): boolean {
    const idx = this.progress.bag.findIndex((b) => b.id === itemId);
    if (idx === -1) return false;
    const item = this.progress.bag[idx];
    const val = getSalvageValue(item);
    this.progress.bag.splice(idx, 1);
    this.progress.shards += val;
    soundSynth.playLoot();
    this.notify(`Salvaged for +${val} Silicon Shards`);
    this.onProgressUpdate(this.cloneProgress());
    this.pushHudSnapshot();
    return true;
  }

  public allocateSkill(nodeId: string): boolean {
    if (this.progress.skillPoints <= 0) return false;
    const def = SKILL_TREE_NODES.find((n) => n.id === nodeId);
    if (!def) return false;
    if (def.requires && (this.progress.skills[def.requires] || 0) <= 0) return false;
    const cur = this.progress.skills[nodeId] || 0;
    if (cur >= def.maxRank) return false;

    this.progress.skills[nodeId] = cur + 1;
    this.progress.skillPoints -= 1;
    this.recomputeStats(false);
    soundSynth.playLevelUp();
    this.notify(`Unlocked ${def.name} (Rank ${cur + 1}/${def.maxRank})`);
    this.onProgressUpdate(this.cloneProgress());
    this.pushHudSnapshot();
    return true;
  }

  public respecSkills() {
    let spent = 0;
    for (const key of Object.keys(this.progress.skills)) {
      spent += this.progress.skills[key] || 0;
    }
    if (spent === 0) return;
    this.progress.skills = {};
    this.progress.skillPoints += spent;
    this.recomputeStats(false);
    soundSynth.playLoot();
    this.notify(`Refunded ${spent} Skill Points`);
    this.onProgressUpdate(this.cloneProgress());
    this.pushHudSnapshot();
  }

  public useConsumable(type: ConsumableType) {
    if (this.phase !== 'playing') return;
    if (this.progress.consumables[type] <= 0) return;

    this.progress.consumables[type] -= 1;
    if (type === 'health_vial') {
      const heal = Math.round(this.stats.maxHp * 0.45);
      this.hp = Math.min(this.stats.maxHp, this.hp + heal);
      this.spawnFloatingText(this.playerPos, `+${heal} HP`, 'heal');
      this.spawnBurst(this.playerPos, 0x10b981, 14);
      soundSynth.playSpell('halo_sanctuary');
    } else if (type === 'mana_cell') {
      const restore = Math.round(this.stats.maxMana * 0.55);
      this.mana = Math.min(this.stats.maxMana, this.mana + restore);
      this.spawnFloatingText(this.playerPos, `+${restore} MP`, 'magic');
      this.spawnBurst(this.playerPos, 0x22d3ee, 14);
      soundSynth.playSpell('solar_bolt');
    } else {
      this.overdriveTimer = 10.0;
      this.recomputeStats(false);
      this.spawnFloatingText(this.playerPos, 'OVERDRIVE!', 'crit');
      this.spawnBurst(this.playerPos, 0xf59e0b, 18);
      soundSynth.playLevelUp();
    }
    this.onProgressUpdate(this.cloneProgress());
    this.pushHudSnapshot();
  }

  public castSpell(spellId: SpellId) {
    if (this.phase !== 'playing') return;
    if (this.spellCooldowns[spellId] > 0) return;

    const def = SPELL_MAP[spellId];
    const cost = Math.round(def.manaCost * this.stats.manaCostMultiplier);
    if (this.mana < cost) {
      this.notify('Insufficient Mana');
      return;
    }

    const freeMana = this.hasGearEffect('mana_surge') && Math.random() < 0.22;
    if (!freeMana) {
      this.mana -= cost;
    } else {
      this.spawnFloatingText(this.playerPos, 'FREE CAST', 'magic');
    }

    this.spellCooldowns[spellId] = def.cooldown * this.stats.cooldownMultiplier;
    soundSynth.playSpell(spellId);

    const aimDir = this.getAimDirection();
    this.playerYaw = Math.atan2(aimDir.x, aimDir.z);

    if (spellId === 'solar_bolt') {
      const chains = this.getSkillRank('chain_protocol');
      const spawnOrigin = _vec3A.copy(this.playerPos).addScaledVector(aimDir, 0.9);
      spawnOrigin.y += 1.35;

      const mat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
      const mesh = new THREE.Mesh(this.boltGeo, mat);
      mesh.scale.set(0.8, 0.8, 2.2);
      mesh.position.copy(spawnOrigin);
      mesh.lookAt(spawnOrigin.clone().add(aimDir));
      this.scene.add(mesh);

      this.projectiles.push({
        mesh,
        pos: spawnOrigin.clone(),
        vel: aimDir.clone().multiplyScalar(28),
        fromPlayer: true,
        damage: Math.round(this.stats.spellPower * 1.65),
        radius: 0.75,
        life: 1.5,
        chainsLeft: chains,
        piercing: false,
        hitIds: new Set(),
      });
      this.spawnBurst(spawnOrigin, 0x22d3ee, 8);
    } else if (spellId === 'binary_nova') {
      const hasSingularity = this.getSkillRank('supernova_singularity') > 0;
      const novaRadius = hasSingularity ? 9.5 : 6.8;
      this.createRingVfx(this.playerPos, 0x38bdf8, 0.6, novaRadius, 0.42);
      this.camShake = Math.max(this.camShake, 0.35);

      for (const e of this.enemies) {
        const dist = e.pos.distanceTo(this.playerPos);
        if (dist <= novaRadius) {
          const dir = _vec3B.subVectors(e.pos, this.playerPos);
          dir.y = 0;
          if (dir.lengthSq() > 0.001) dir.normalize();
          if (hasSingularity) {
            e.vel.addScaledVector(dir, -18);
          } else {
            e.vel.addScaledVector(dir, 14);
          }
          this.damageEnemy(e, this.stats.spellPower * 1.9, 'magic', true);
        }
      }
      this.spawnBurst(this.playerPos, 0x38bdf8, 22);
    } else if (spellId === 'crimson_firewall') {
      const targetPos = this.getClampedSpellPoint(14);
      const group = new THREE.Group();
      group.position.copy(targetPos);

      const pillarMat = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 3.2, 8), pillarMat);
        pillar.position.set(Math.cos(ang) * 2.4, 1.5, Math.sin(ang) * 2.4);
        group.add(pillar);
      }
      const floorRing = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 3.6, 28),
        new THREE.MeshBasicMaterial({
          color: 0xfb7185,
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.y = 0.08;
      group.add(floorRing);
      this.scene.add(group);

      this.firewalls.push({
        group,
        pos: targetPos.clone(),
        radius: 4.0,
        life: 4.2,
        tickTimer: 0,
        dps: Math.round(this.stats.spellPower * 0.95),
      });
    } else if (spellId === 'halo_sanctuary') {
      this.sanctuaryTimer = 4.0;
      this.sanctuaryTickTimer = 0;
      const instantHeal = Math.round(this.stats.maxHp * 0.18 + this.stats.spellPower * 0.7);
      this.hp = Math.min(this.stats.maxHp, this.hp + instantHeal);
      this.shield = Math.min(
        Math.round(this.stats.maxHp * 0.5),
        this.shield + Math.round(this.stats.spellPower * 1.1),
      );
      this.spawnFloatingText(this.playerPos, `+${instantHeal} HP`, 'heal');
      this.createRingVfx(this.playerPos, 0xfbbf24, 0.5, 4.2, 0.45);
    }

    this.pushHudSnapshot();
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    soundSynth.stopMusic();
    this.worldChunks.dispose();
    Object.values(this.textures).forEach((texture) => texture.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  // ==================== INTERNAL GAME FLOW ====================

  private resetRun() {
    regenerateArenaLayout(this.scene, this.world);

    // Clear active entities
    for (const e of this.enemies) this.scene.remove(e.rig.root);
    this.enemies = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const f of this.firewalls) this.scene.remove(f.group);
    this.firewalls = [];
    for (const s of this.slashVfxs) this.scene.remove(s.mesh);
    this.slashVfxs = [];
    for (const l of this.lootDrops) this.scene.remove(l.group);
    this.lootDrops = [];

    // Reset chests
    for (const ch of this.world.chests) {
      ch.opened = false;
      ch.lid.rotation.x = 0;
      ch.lid.position.y = 0.72;
      ch.beacon.visible = true;
    }

    this.progress = createInitialProgress();
    this.updatePlayerWeaponModel();
    this.recomputeStats(true);
    this.playerPos.set(0, 0, 2);
    this.worldChunks.update(this.playerPos.x, this.playerPos.z);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0;
    this.cameraYaw = 0;
    this.keysHeld.clear();
    this.isRightDragging = false;
    this.attackTimer = 0;
    this.comboStep = 0;
    this.comboWindowTimer = 0;
    this.bufferedAttack = false;
    this.swingHitIds.clear();
    this.swingHitChecked = false;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.dashBufferTimer = 0;
    this.dashDir.set(0, 0, -1);
    this.invulnTimer = 0;
    this.hitCounterForAegis = 0;
    this.hitstopTimer = 0;
    this.camShake = 0;
    this.shield = 0;
    this.overdriveTimer = 0;
    this.sanctuaryTimer = 0;
    this.sanctuaryTickTimer = 0;
    this.sanctuaryDome.visible = false;
    this.hackBuffs = { life_leech: 0, rapid_regen: 0, chain_lightning: 0, overclock: 0 };
    for (const tower of this.world.hackTowers) {
      tower.cooldownRemaining = 0;
      tower.activeRemaining = 0;
      this.updateHackTowerVisual(tower);
    }
    this.score = 0;
    this.kills = 0;
    this.wave = 1;
    this.waveTransitionTimer = 0;
    this.spawnTimer = 0;
    this.enemiesToSpawn = [];
    this.floatingTexts = [];
    this.recentNotice = null;
    this.noticeTimer = 0;
    for (const particle of this.particles) {
      particle.active = false;
      particle.life = 0;
      particle.mesh.visible = false;
    }
    this.spellCooldowns = { solar_bolt: 0, binary_nova: 0, crimson_firewall: 0, halo_sanctuary: 0 };
    this.onProgressUpdate(this.cloneProgress());
  }

  private startWave(waveNum: number) {
    this.wave = waveNum;
    this.enemiesToSpawn = [];
    const baseCount = 8 + waveNum * 3;
    for (let i = 0; i < baseCount; i++) {
      const roll = Math.random();
      if (waveNum >= 2 && roll > 0.62) this.enemiesToSpawn.push('wraith');
      else if (roll > 0.34) this.enemiesToSpawn.push('stalker');
      else this.enemiesToSpawn.push('scarab');
    }
    if (waveNum === 3 || waveNum >= 5) {
      this.enemiesToSpawn.push('warden');
    }
    this.spawnTimer = 0.4;
    this.notify(
      waveNum === 5
        ? 'Wave 5 · Apex Anubis Mech-Warden Approaches'
        : `Sector Wave ${waveNum} Engaged`,
      waveNum >= 5 ? 'mythic' : 'rare',
    );
  }

  private spawnEnemy(kind: EnemyKind) {
    let sx = 0;
    let sz = 0;
    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 22 + Math.random() * 18;
      sx = this.playerPos.x + Math.cos(angle) * dist;
      sz = this.playerPos.z + Math.sin(angle) * dist;
      if (
        this.world.obstacles.every(
          (obstacle) => Math.hypot(sx - obstacle.x, sz - obstacle.z) > obstacle.radius + 1.2,
        )
      ) {
        break;
      }
    }
    const sy = groundHeightAt(sx, sz);

    const rig = buildEnemyModel(kind, this.textures);
    rig.root.position.set(sx, sy, sz);
    this.scene.add(rig.root);

    const waveScale = 1.35 + (this.wave - 1) * 0.35;
    const enemyLevelBonus = Math.floor((this.progress.level - 1) / 3);
    const presets: Record<
      EnemyKind,
      {
        name: string;
        hp: number;
        dmg: number;
        spd: number;
        rad: number;
        rng: number;
        boss: boolean;
      }
    > = {
      scarab: {
        name: 'Corrupted Scarab',
        hp: 58,
        dmg: 11,
        spd: 6.4,
        rad: 0.85,
        rng: 2.0,
        boss: false,
      },
      stalker: {
        name: 'Silicon Stalker',
        hp: 105,
        dmg: 17,
        spd: 4.7,
        rad: 0.9,
        rng: 2.35,
        boss: false,
      },
      wraith: {
        name: 'Obelisk Wraith',
        hp: 88,
        dmg: 15,
        spd: 3.6,
        rad: 0.9,
        rng: 11.5,
        boss: false,
      },
      warden: {
        name: this.wave >= 5 ? 'Apex Anubis Mech-Warden' : 'Anubis Rift Sentinel',
        hp: 460,
        dmg: 28,
        spd: 3.9,
        rad: 1.55,
        rng: 4.1,
        boss: true,
      },
    };
    const p = presets[kind];
    const maxHp = Math.round(p.hp * waveScale * (1 + enemyLevelBonus * 0.25));

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      name: p.name,
      isBoss: p.boss,
      rig,
      pos: new THREE.Vector3(sx, sy, sz),
      vel: new THREE.Vector3(),
      yaw: 0,
      hp: maxHp,
      maxHp,
      damage: Math.round(p.dmg * (1 + (this.wave - 1) * 0.16) * (1 + enemyLevelBonus * 0.12)),
      speed: p.spd * (1 + enemyLevelBonus * 0.03),
      radius: p.rad,
      attackRange: p.rng,
      state: 'chase',
      stateTimer: 0,
      attackCooldown: 0.5,
      hitFlash: 0,
      burnTimer: 0,
      burnDps: 0,
      chillTimer: 0,
      squash: 1,
    });
  }

  private getSkillRank(id: string): number {
    return this.progress.skills[id] || 0;
  }

  private hasGearEffect(effId: ItemEffectId): boolean {
    for (const slot of ['staff', 'cloak', 'halo', 'ring'] as ItemSlot[]) {
      if (this.progress.equipped[slot].effect?.id === effId) return true;
    }
    return false;
  }

  private recomputeStats(fillVitals: boolean) {
    let attack = 22 + (this.progress.level - 1) * 4;
    let spellPower = 24 + (this.progress.level - 1) * 5;
    let maxHp = 160 + (this.progress.level - 1) * 20;
    let maxMana = 100 + (this.progress.level - 1) * 10;
    let armor = 4;
    let critChance = 0.08;
    let moveBonus = 0;
    let haste = 0;

    for (const slot of ['staff', 'cloak', 'halo', 'ring'] as ItemSlot[]) {
      const st = getEffectiveItemStats(this.progress.equipped[slot]);
      attack += st.attack || 0;
      spellPower += st.spellPower || 0;
      maxHp += st.maxHp || 0;
      maxMana += st.maxMana || 0;
      armor += st.armor || 0;
      critChance += st.critChance || 0;
      moveBonus += st.moveSpeed || 0;
      haste += st.cooldownHaste || 0;
    }

    // Skill modifiers
    const kinetic = this.getSkillRank('kinetic_edge');
    const tempo = this.getSkillRank('arcane_tempo');
    const reflex = this.getSkillRank('phase_reflex');
    const overclock = this.getSkillRank('overclocked_core');
    const resonance = this.getSkillRank('binary_resonance');
    const plating = this.getSkillRank('basalt_plating');
    const conduit = this.getSkillRank('oasis_conduit');
    const ascendant = this.getSkillRank('ascendant_avatar');

    attack = Math.round(attack * (1 + kinetic * 0.18));
    const attackSpeed = 1 + tempo * 0.12;
    critChance += tempo * 0.05;

    maxMana += overclock * 25;
    spellPower = Math.round(spellPower * (1 + overclock * 0.18));
    const cdMult = Math.max(0.5, 1 - haste - resonance * 0.1);
    const manaMult = Math.max(0.65, 1 - resonance * 0.08);

    maxHp += plating * 45;
    armor += plating * 6;
    const hpRegen = conduit * 2.0;
    const manaRegen = 4.5 + conduit * 3.0;
    const dashCooldown = Math.max(0.55, 1.35 * (1 - reflex * 0.18));

    if (ascendant > 0 && this.hp >= maxHp * 0.65) {
      moveBonus += 0.12;
      attack = Math.round(attack * 1.2);
      spellPower = Math.round(spellPower * 1.2);
    }

    if (this.overdriveTimer > 0) {
      attack = Math.round(attack * 1.35);
      spellPower = Math.round(spellPower * 1.35);
      moveBonus += 0.25;
    }

    this.stats = {
      maxHp,
      maxMana,
      attack,
      spellPower,
      armor,
      critChance: Math.min(0.75, critChance),
      attackSpeed,
      moveSpeed: 9.6 * (1 + moveBonus),
      cooldownMultiplier: cdMult,
      manaCostMultiplier: manaMult,
      dashCooldown,
      hpRegen,
      manaRegen,
    };

    if (fillVitals) {
      this.hp = maxHp;
      this.mana = maxMana;
    } else {
      this.hp = Math.min(this.hp, maxHp);
      this.mana = Math.min(this.mana, maxMana);
    }
  }

  // ==================== TICK & SIMULATION ====================

  private tick() {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    // Animate Crimson Rift Binary Walls, Oasis, Pyramid Crystal, Sky Rings & Motes
    this.textures.crimsonBinary.offset.y = (this.elapsed * 0.22) % 1;
    for (const r of this.world.oasisRings) {
      r.rotation.z = this.elapsed * 1.2;
      r.position.y = 2.6 + Math.sin(this.elapsed * 2.2) * 0.22;
    }
    this.world.pyramidCrystal.rotation.y = this.elapsed * 0.9;
    this.world.pyramidCrystal.position.y = 8.4 + Math.sin(this.elapsed * 1.8) * 0.35;
    for (let i = 0; i < this.world.skyRings.length; i++) {
      this.world.skyRings[i].rotation.z = this.elapsed * (i === 0 ? 0.18 : -0.14);
    }
    this.world.motes.rotation.y = this.elapsed * 0.03;

    if (this.phase === 'title') {
      // Atmospheric Title Screen Camera framing the Princess front-on so her face & bright blue eyes shine
      const swayAng = Math.sin(this.elapsed * 0.32) * 0.68;
      this.playerRig.root.position.set(0, groundHeightAt(0, 2), 2);
      this.playerRig.root.rotation.y = Math.sin(this.elapsed * 0.45) * 0.15;
      this.animatePlayerIdle(dt);

      this.camera.position.set(
        Math.sin(swayAng) * 4.7,
        2.15 + Math.sin(this.elapsed * 0.5) * 0.18,
        2 + Math.cos(swayAng) * 4.7,
      );
      this.camera.lookAt(-0.45, 1.48, 2);
      this.renderer.render(this.scene, this.camera);
      this.scheduleNextFrame();
      return;
    }

    if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updatePlaying(dt);
      }
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.065) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }

    this.scheduleNextFrame();
  }

  private updatePlaying(dt: number) {
    // Cooldowns & Regen
    for (const key of Object.keys(this.spellCooldowns) as SpellId[]) {
      if (this.spellCooldowns[key] > 0) {
        this.spellCooldowns[key] = Math.max(0, this.spellCooldowns[key] - dt);
      }
    }
    if (this.dashCooldownTimer > 0)
      this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.comboWindowTimer > 0) {
      this.comboWindowTimer -= dt;
      if (this.comboWindowTimer <= 0 && this.attackTimer <= 0) this.comboStep = 0;
    }

    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
      if (this.overdriveTimer === 0) this.recomputeStats(false);
    }
    for (const effect of Object.keys(this.hackBuffs) as HackEffectId[]) {
      this.hackBuffs[effect] = Math.max(0, this.hackBuffs[effect] - dt);
    }
    for (const tower of this.world.hackTowers) {
      const activeBefore = tower.activeRemaining > 0;
      const availableBefore = tower.cooldownRemaining <= 0;
      tower.cooldownRemaining = Math.max(0, tower.cooldownRemaining - dt);
      tower.activeRemaining = Math.max(0, tower.activeRemaining - dt);
      if (
        activeBefore !== tower.activeRemaining > 0 ||
        availableBefore !== tower.cooldownRemaining <= 0
      ) {
        this.updateHackTowerVisual(tower);
      }
    }

    if (this.sanctuaryTimer > 0) {
      this.sanctuaryTimer = Math.max(0, this.sanctuaryTimer - dt);
      this.sanctuaryDome.visible = true;
      this.sanctuaryDome.position.set(this.playerPos.x, this.playerPos.y + 0.14, this.playerPos.z);
      this.sanctuaryDome.rotation.z += dt * 1.8;
      this.sanctuaryTickTimer += dt;
      if (this.sanctuaryTickTimer >= 0.65) {
        this.sanctuaryTickTimer = 0;
        const tickHeal = Math.round(this.stats.maxHp * 0.06 + this.stats.spellPower * 0.25);
        this.hp = Math.min(this.stats.maxHp, this.hp + tickHeal);
        this.spawnFloatingText(this.playerPos, `+${tickHeal}`, 'heal');
      }
    } else {
      this.sanctuaryDome.visible = false;
    }

    // Cyber Oasis Shrine proximity regeneration
    const nearShrine = this.playerPos.distanceTo(this.world.shrinePosition) < 4.5;
    const hackerRegenMult = this.hackBuffs.rapid_regen > 0 ? 3.0 : 1.0;
    const regenMult = (nearShrine ? 3.2 : 1.0) * hackerRegenMult;
    this.hp = Math.min(
      this.stats.maxHp,
      this.hp + (this.stats.hpRegen + (nearShrine ? 8 : 0)) * hackerRegenMult * dt,
    );
    this.mana = Math.min(this.stats.maxMana, this.mana + this.stats.manaRegen * regenMult * dt);

    // Buffered Dash check
    if (this.dashBufferTimer > 0) {
      this.dashBufferTimer -= dt;
      if (this.dashCooldownTimer <= 0 && this.dashTimer <= 0) {
        this.triggerDash();
      }
    }

    // Camera Orbit keys Q/E? No, Q=Health, R=Mana, F=Overdrive, Z/C=Rotate Camera
    if (this.keysHeld.has('KeyZ')) this.cameraYaw += dt * 2.1;
    if (this.keysHeld.has('KeyC')) this.cameraYaw -= dt * 2.1;

    // Movement Input
    let moveX = 0;
    let moveZ = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;

    const hasMoveInput = moveX !== 0 || moveZ !== 0;
    const camForwardX = -Math.sin(this.cameraYaw);
    const camForwardZ = -Math.cos(this.cameraYaw);
    const camRightX = Math.cos(this.cameraYaw);
    const camRightZ = -Math.sin(this.cameraYaw);

    let desiredX = camForwardX * -moveZ + camRightX * moveX;
    let desiredZ = camForwardZ * -moveZ + camRightZ * moveX;
    const len = Math.hypot(desiredX, desiredZ);
    if (len > 0.001) {
      desiredX /= len;
      desiredZ /= len;
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.playerVel.set(this.dashDir.x * 26, 0, this.dashDir.z * 26);
    } else {
      const speedLimit = this.attackTimer > 0 ? this.stats.moveSpeed * 0.45 : this.stats.moveSpeed;
      const targetVx = desiredX * speedLimit;
      const targetVz = desiredZ * speedLimit;
      const accel = hasMoveInput ? 18 : 14;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, accel, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, accel, dt);
    }

    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;

    // Resolve World Obstacle Collisions (Pyramid, Pillars, Spires)
    for (const obs of this.world.obstacles) {
      const dx = this.playerPos.x - obs.x;
      const dz = this.playerPos.z - obs.z;
      const d = Math.hypot(dx, dz);
      const minD = obs.radius + 0.55;
      if (d < minD && d > 0.001) {
        const push = (minD - d) / d;
        this.playerPos.x += dx * push;
        this.playerPos.z += dz * push;
      }
    }

    // Clamp to Natural Oasis/Obelisk Perimeter
    this.worldChunks.update(this.playerPos.x, this.playerPos.z);
    this.playerPos.y = groundHeightAt(this.playerPos.x, this.playerPos.z);
    this.playerRig.root.position.copy(this.playerPos);

    // Smooth Facing Rotation
    if (this.attackTimer <= 0 && hasMoveInput && this.dashTimer <= 0) {
      const targetYaw = Math.atan2(desiredX, desiredZ);
      this.playerYaw += shortestAngleDiff(this.playerYaw, targetYaw) * Math.min(1, dt * 16);
    }
    this.playerRig.root.rotation.y = this.playerYaw;

    // Update Aim Reticle
    if (this.hasPointerMoved) {
      this.updatePointerGroundPos();
      this.aimReticle.visible = true;
      this.aimReticle.position.set(
        this.pointerWorld.x,
        groundHeightAt(this.pointerWorld.x, this.pointerWorld.z) + 0.08,
        this.pointerWorld.z,
      );
      this.aimReticle.rotation.z = this.elapsed * 1.4;
    }

    // Update Attack State
    this.updatePlayerCombat(dt);
    this.animatePlayerPose(dt, Math.hypot(this.playerVel.x, this.playerVel.z));

    // Wave Spawner
    if (this.enemiesToSpawn.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.enemies.length < 14) {
        const nextKind = this.enemiesToSpawn.shift()!;
        this.spawnEnemy(nextKind);
        this.spawnTimer = 0.75;
      }
    } else if (this.enemies.length === 0) {
      this.waveTransitionTimer += dt;
      if (this.waveTransitionTimer >= 1.8) {
        this.waveTransitionTimer = 0;
        if (this.wave === this.maxWaves) {
          this.phase = 'victory';
          soundSynth.playLevelUp();
          this.pushHudSnapshot();
          return;
        } else {
          this.startWave(this.wave + 1);
        }
      }
    }

    // Update Enemies, Projectiles, Firewalls, VFX, Loot
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateFirewalls(dt);
    this.updateVfxAndParticles(dt);
    this.updateLootDrops(dt);

    // Floating Damage Text Ages
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].age += dt;
      this.floatingTexts[i].y -= dt * 34;
      if (this.floatingTexts[i].age >= 0.85) {
        this.floatingTexts.splice(i, 1);
      }
    }

    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) this.recentNotice = null;
    }

    // Update key light shadow target to follow player
    this.keyLight.position.set(this.playerPos.x + 16, this.playerPos.y + 28, this.playerPos.z + 18);
    this.keyLight.target.position.copy(this.playerPos);
  }

  private updatePlayerCombat(dt: number) {
    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      const progress = 1 - this.attackTimer / this.attackDuration;

      // Active hit detection around mid-swing
      if (!this.swingHitChecked && progress >= 0.34) {
        this.swingHitChecked = true;
        this.executeWeaponAttack(this.comboStep);
      }

      if (this.attackTimer <= 0) {
        this.comboWindowTimer = 0.48;
        if (this.bufferedAttack) {
          this.bufferedAttack = false;
          this.startWeaponAttack();
        }
      }
    } else if (this.bufferedAttack) {
      this.bufferedAttack = false;
      this.startWeaponAttack();
    }
  }

  private requestAttack() {
    if (this.phase !== 'playing') return;
    if (this.attackTimer > 0) {
      if (this.attackTimer < this.attackDuration * 0.68) {
        this.bufferedAttack = true;
      }
      return;
    }
    this.startWeaponAttack();
  }

  private getWeaponType(): WeaponType {
    return this.progress.equipped.staff.weaponType ?? 'staff';
  }

  private updatePlayerWeaponModel() {
    if (!this.playerRig) return;
    const weapon = this.getWeaponType();
    this.playerRig.staffGroup.visible = weapon === 'staff';
    this.playerRig.swordGroup.visible = weapon === 'sword';
    this.playerRig.gunGroup.visible = weapon === 'gun';
    this.playerRig.laptopGroup.visible = weapon === 'hex_hacker';
    for (const outfit of this.playerRig.hackerOutfitMaterials) {
      outfit.material.color.setHex(
        weapon === 'hex_hacker' ? outfit.hackerColor : outfit.normalColor,
      );
    }
  }

  private updateHackTowerVisual(tower: WorldProps['hackTowers'][number]) {
    const material = tower.core.material as THREE.MeshStandardMaterial;
    const hacked = tower.activeRemaining > 0;
    const offline = !hacked && tower.cooldownRemaining > 0;
    material.color.setHex(hacked ? 0xf8fafc : offline ? 0x475569 : tower.color);
    material.emissive.setHex(offline ? 0x1e293b : tower.color);
    material.emissiveIntensity = hacked ? 3.2 : offline ? 0.2 : 1.8;
  }

  private startWeaponAttack() {
    const weapon = this.getWeaponType();
    this.comboStep = weapon === 'gun' ? 1 : (this.comboStep % 3) + 1;
    const baseDuration =
      weapon === 'hex_hacker'
        ? 0.48
        : weapon === 'gun'
          ? 0.38
          : weapon === 'sword'
            ? this.comboStep === 3
              ? 0.34
              : 0.24
            : this.comboStep === 3
              ? 0.42
              : 0.31;
    this.attackDuration = baseDuration / this.stats.attackSpeed;
    this.attackTimer = this.attackDuration;
    this.swingHitChecked = false;
    this.swingHitIds.clear();

    const aimDir = this.getAimDirection();
    this.playerYaw = Math.atan2(aimDir.x, aimDir.z);

    if (weapon === 'gun') {
      soundSynth.playShot();
      return;
    }
    if (weapon === 'hex_hacker') {
      soundSynth.playHack();
      return;
    }

    const lunge =
      weapon === 'sword' ? (this.comboStep === 3 ? 7.5 : 4.2) : this.comboStep === 3 ? 9.5 : 5.5;
    this.playerVel.x += aimDir.x * lunge;
    this.playerVel.z += aimDir.z * lunge;

    soundSynth.playSwing(this.comboStep);

    // Create a glowing melee arc for staff and sword attacks.
    const arcLen = this.comboStep === 3 ? Math.PI * 1.45 : Math.PI * 0.95;
    const arcRadius =
      weapon === 'sword' ? (this.comboStep === 3 ? 3.35 : 2.65) : this.comboStep === 3 ? 3.5 : 2.85;
    const slashGeo = new THREE.RingGeometry(
      arcRadius * 0.48,
      arcRadius,
      24,
      1,
      -arcLen / 2,
      arcLen,
    );
    const slashColor =
      weapon === 'sword'
        ? this.comboStep === 3
          ? 0xfbbf24
          : 0xfb7185
        : this.comboStep === 3
          ? 0xfbbf24
          : 0x38bdf8;
    const slashMat = new THREE.MeshBasicMaterial({
      color: slashColor,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const slash = new THREE.Mesh(slashGeo, slashMat);
    slash.position.set(this.playerPos.x, this.playerPos.y + 1.15, this.playerPos.z);
    slash.rotation.order = 'YXZ';
    slash.rotation.y = this.playerYaw + Math.PI / 2;
    slash.rotation.x = -Math.PI / 2;
    if (this.comboStep === 2) slash.rotation.z = 0.25;
    else if (this.comboStep === 1) slash.rotation.z = -0.22;

    this.scene.add(slash);
    this.slashVfxs.push({
      mesh: slash,
      life: 0.22,
      maxLife: 0.22,
      startScale: 0.82,
      endScale: 1.16,
    });
  }

  private executeWeaponAttack(step: number) {
    if (this.getWeaponType() === 'hex_hacker') {
      this.executeEnemyHack();
      return;
    }
    if (this.getWeaponType() === 'gun') {
      const aimDir = this.getAimDirection();
      this.playerYaw = Math.atan2(aimDir.x, aimDir.z);
      const origin = this.playerPos.clone().addScaledVector(aimDir, 0.9);
      origin.y += 1.25;
      const mesh = new THREE.Mesh(this.boltGeo, new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
      mesh.scale.set(0.55, 0.55, 1.8);
      mesh.position.copy(origin);
      mesh.lookAt(origin.clone().add(aimDir));
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        pos: origin,
        vel: aimDir.clone().multiplyScalar(38),
        fromPlayer: true,
        damage: Math.round(this.stats.attack * 0.9),
        radius: 0.35,
        life: 1.5,
        chainsLeft: 0,
        piercing: false,
        hitIds: new Set(),
        damageType: 'normal',
      });
      this.spawnBurst(origin, 0xfbbf24, 5);
      return;
    }
    this.executeStaffHit(step);
  }

  private executeEnemyHack() {
    const aimDir = this.getAimDirection();
    this.playerYaw = Math.atan2(aimDir.x, aimDir.z);
    let target: EnemyInstance | null = null;
    let bestDistance = 18;

    for (const enemy of this.enemies) {
      const dx = enemy.pos.x - this.playerPos.x;
      const dz = enemy.pos.z - this.playerPos.z;
      const distance = Math.hypot(dx, dz);
      if (distance > bestDistance || distance < 0.1) continue;
      const alignment = (dx * aimDir.x + dz * aimDir.z) / distance;
      if (alignment < 0.35) continue;
      target = enemy;
      bestDistance = distance;
    }

    if (!target) {
      this.notify('No enemy in Hex Hacker range');
      return;
    }

    target.state = 'recover';
    target.stateTimer = 2.8;
    target.attackCooldown = Math.max(target.attackCooldown, 2.8);
    target.chillTimer = Math.max(target.chillTimer, 2.8);
    (target.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
    this.spawnFloatingText(target.pos, 'HACKED', 'magic');
    this.spawnBurst(target.pos, 0x22d3ee, 12);
    this.damageEnemy(target, this.stats.spellPower * 1.1 + this.stats.attack * 0.35, 'magic', true);
  }

  private executeStaffHit(step: number) {
    const weapon = this.getWeaponType();
    const reach = weapon === 'sword' ? (step === 3 ? 4.0 : 3.15) : step === 3 ? 4.2 : 3.35;
    const mult =
      weapon === 'sword'
        ? step === 1
          ? 1.05
          : step === 2
            ? 1.25
            : 1.6
        : step === 1
          ? 1.0
          : step === 2
            ? 1.2
            : 1.68;
    const forwardX = Math.sin(this.playerYaw);
    const forwardZ = Math.cos(this.playerYaw);

    let landedAny = false;
    for (const enemy of this.enemies) {
      if (this.swingHitIds.has(enemy.id)) continue;
      const dx = enemy.pos.x - this.playerPos.x;
      const dz = enemy.pos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + enemy.radius) continue;

      if (step !== 3 && dist > 0.35) {
        const dot = (dx / dist) * forwardX + (dz / dist) * forwardZ;
        if (dot < -0.15) continue;
      }

      this.swingHitIds.add(enemy.id);
      landedAny = true;

      const knockForce = step === 3 ? 13 : 6.5;
      if (dist > 0.01) {
        enemy.vel.x += (dx / dist) * knockForce;
        enemy.vel.z += (dz / dist) * knockForce;
      }

      const dmgDealt = this.damageEnemy(enemy, this.stats.attack * mult, 'normal', true);

      // Life Siphon effect
      if (this.hasGearEffect('life_siphon') && dmgDealt > 0) {
        const heal = Math.max(1, Math.round(dmgDealt * 0.07));
        this.hp = Math.min(this.stats.maxHp, this.hp + heal);
      }

      // Aegis Halo skill: every 5th hit grants shield
      const aegisRank = this.getSkillRank('golden_halo');
      if (aegisRank > 0) {
        this.hitCounterForAegis += 1;
        if (this.hitCounterForAegis >= 5) {
          this.hitCounterForAegis = 0;
          this.shield = Math.min(Math.round(this.stats.maxHp * 0.45), this.shield + aegisRank * 25);
          this.spawnFloatingText(this.playerPos, `+${aegisRank * 25} SHIELD`, 'magic');
        }
      }
    }

    if (landedAny && step === 3) {
      this.hitstopTimer = 0.048;
      this.camShake = Math.max(this.camShake, 0.28);
    }

    // Sovereign Cleave Tier 4 Blade Skill: launch piercing crescent wave on 3rd hit
    if (step === 3 && this.getSkillRank('sovereign_cleave') > 0) {
      const dir = new THREE.Vector3(forwardX, 0, forwardZ);
      const origin = this.playerPos.clone().addScaledVector(dir, 1.0);
      origin.y += 1.1;
      const waveMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.12, 8, 20, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      );
      waveMesh.position.copy(origin);
      waveMesh.rotation.x = Math.PI / 2;
      waveMesh.rotation.z = -this.playerYaw;
      this.scene.add(waveMesh);
      this.projectiles.push({
        mesh: waveMesh,
        pos: origin,
        vel: dir.multiplyScalar(22),
        fromPlayer: true,
        damage: Math.round(this.stats.attack * 1.35),
        radius: 1.4,
        life: 0.9,
        chainsLeft: 0,
        piercing: true,
        hitIds: new Set(),
      });
    }
  }

  private triggerDash() {
    this.dashCooldownTimer = this.stats.dashCooldown;
    this.dashTimer = 0.19;
    this.invulnTimer = 0.3;
    this.dashBufferTimer = 0;

    // Dash in movement direction, or facing direction
    let moveX = 0;
    let moveZ = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) moveZ -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) moveZ += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) moveX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) moveX += 1;

    if (moveX !== 0 || moveZ !== 0) {
      const camForwardX = -Math.sin(this.cameraYaw);
      const camForwardZ = -Math.cos(this.cameraYaw);
      const camRightX = Math.cos(this.cameraYaw);
      const camRightZ = -Math.sin(this.cameraYaw);
      this.dashDir
        .set(camForwardX * -moveZ + camRightX * moveX, 0, camForwardZ * -moveZ + camRightZ * moveX)
        .normalize();
    } else {
      this.dashDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw)).normalize();
    }

    this.playerYaw = Math.atan2(this.dashDir.x, this.dashDir.z);
    soundSynth.playDash();
    this.spawnBurst(this.playerPos, 0x22d3ee, 16);
    this.createRingVfx(this.playerPos, 0x22d3ee, 0.3, 2.3, 0.25);

    const reflexRank = this.getSkillRank('phase_reflex');
    if (reflexRank > 0) {
      for (const e of this.enemies) {
        if (e.pos.distanceTo(this.playerPos) <= 4.2) {
          this.damageEnemy(e, this.stats.attack * (0.65 * reflexRank), 'magic', false);
        }
      }
    }
  }

  private damageEnemy(
    enemy: EnemyInstance,
    rawAmount: number,
    dmgType: 'normal' | 'magic' | 'burn',
    allowEffects: boolean,
  ): number {
    const isCrit = dmgType !== 'burn' && Math.random() < this.stats.critChance;
    const overclockMult = this.hackBuffs.overclock > 0 ? 1.3 : 1.0;
    const finalDmg = Math.max(1, Math.round(rawAmount * overclockMult * (isCrit ? 1.75 : 1.0)));

    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.12;
    enemy.squash = 0.78;
    soundSynth.playHit(isCrit);

    const label = isCrit ? `${finalDmg}!` : `${finalDmg}`;
    const textKind =
      dmgType === 'burn' ? 'burn' : isCrit ? 'crit' : dmgType === 'magic' ? 'magic' : 'normal';
    this.spawnFloatingText(enemy.pos, label, textKind);
    this.spawnBurst(
      enemy.pos,
      isCrit ? 0xfbbf24 : dmgType === 'burn' ? 0xf43f5e : 0x38bdf8,
      isCrit ? 12 : 6,
    );

    if (isCrit) {
      this.camShake = Math.max(this.camShake, 0.14);
      if (allowEffects && this.hasGearEffect('crit_echo')) {
        this.createRingVfx(enemy.pos, 0xfbbf24, 0.4, 3.6, 0.28);
        for (const other of this.enemies) {
          if (other.id !== enemy.id && other.pos.distanceTo(enemy.pos) <= 3.6) {
            other.hp -= Math.round(finalDmg * 0.45);
            other.hitFlash = 0.1;
          }
        }
      }
    }

    if (allowEffects) {
      if (this.hasGearEffect('binary_burn')) {
        enemy.burnTimer = 3.0;
        enemy.burnDps = Math.round(this.stats.spellPower * 0.42);
      }
      if (this.hasGearEffect('frost_stasis')) {
        enemy.chillTimer = 2.5;
      }
      if (this.hasGearEffect('chain_arc') && Math.random() < 0.32) {
        let chained = 0;
        for (const other of this.enemies) {
          if (other.id !== enemy.id && other.pos.distanceTo(enemy.pos) <= 6.5 && chained < 2) {
            chained++;
            this.damageEnemy(other, finalDmg * 0.45, 'magic', false);
          }
        }
      }
      if (this.hackBuffs.life_leech > 0) {
        const heal = Math.max(1, Math.round(finalDmg * 0.18));
        this.hp = Math.min(this.stats.maxHp, this.hp + heal);
        this.spawnFloatingText(this.playerPos, `+${heal}`, 'heal');
      }
      if (this.hackBuffs.chain_lightning > 0) {
        const nearby = this.enemies
          .filter((other) => other.id !== enemy.id && other.pos.distanceTo(enemy.pos) <= 8)
          .sort((a, b) => a.pos.distanceTo(enemy.pos) - b.pos.distanceTo(enemy.pos))
          .slice(0, 3);
        for (const other of nearby) {
          this.spawnBurst(other.pos, 0xa78bfa, 5);
          this.damageEnemy(other, finalDmg * 0.38, 'magic', false);
        }
      }
    }

    if (enemy.hp <= 0) {
      this.handleEnemyKilled(enemy);
    }
    return finalDmg;
  }

  private handleEnemyKilled(enemy: EnemyInstance) {
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    this.scene.remove(enemy.rig.root);

    this.kills += 1;
    const xpGain = enemy.isBoss ? 140 : enemy.kind === 'wraith' ? 42 : 28;
    this.score += xpGain * 5;
    this.gainXp(xpGain);

    this.hitstopTimer = enemy.isBoss ? 0.065 : 0.032;
    this.camShake = Math.max(this.camShake, enemy.isBoss ? 0.5 : 0.18);
    this.spawnBurst(enemy.pos, 0xf43f5e, enemy.isBoss ? 32 : 16);

    // Drop Silicon Shards
    this.spawnShardDrop(enemy.pos, enemy.isBoss ? 35 : 6 + Math.floor(Math.random() * 7));

    // Drop Gear or Consumable
    if (enemy.isBoss || Math.random() < 0.34) {
      const forced: ItemRarity | undefined = enemy.isBoss
        ? this.wave >= 5
          ? 'mythic'
          : 'epic'
        : undefined;
      this.spawnGearDrop(enemy.pos, generateLootItem(this.wave, forced));
    } else if (Math.random() < 0.25) {
      const types: ConsumableType[] = ['health_vial', 'mana_cell', 'overdrive_core'];
      const pick = types[Math.floor(Math.random() * types.length)];
      this.spawnConsumableDrop(enemy.pos, pick);
    }
  }

  private gainXp(amount: number) {
    this.progress.xp += amount;
    while (this.progress.xp >= this.progress.xpToNext) {
      this.progress.xp -= this.progress.xpToNext;
      this.progress.level += 1;
      this.progress.skillPoints += 1;
      this.progress.xpToNext = Math.round(this.progress.xpToNext * 1.32);
      this.recomputeStats(true);
      soundSynth.playLevelUp();
      this.createRingVfx(this.playerPos, 0xfbbf24, 0.4, 5.2, 0.5);
      this.spawnFloatingText(this.playerPos, `LEVEL ${this.progress.level}!`, 'crit');
      this.notify(`Reached Level ${this.progress.level} (+1 Skill Point)`, 'epic');
    }
    this.onProgressUpdate(this.cloneProgress());
  }

  // ==================== ENEMIES, PROJECTILES & LOOT ====================

  private updateEnemies(dt: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      // Burn & Chill status effects
      if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - dt);
      if (e.burnTimer > 0) {
        const prev = Math.floor(e.burnTimer * 2);
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        const curr = Math.floor(e.burnTimer * 2);
        if (curr !== prev) {
          this.damageEnemy(e, e.burnDps * 0.5, 'burn', false);
          if (e.hp <= 0) continue;
        }
      }

      // Hit flash & squash recovery
      if (e.hitFlash > 0) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        const flashOn = e.hitFlash > 0;
        for (const m of e.rig.hitMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat.emissive) {
            mat.emissiveIntensity = flashOn ? 4.0 : 1.0;
          }
        }
      }
      e.squash = THREE.MathUtils.damp(e.squash, 1, 14, dt);
      e.rig.body.scale.set(1 + (1 - e.squash) * 0.35, e.squash, 1 + (1 - e.squash) * 0.35);

      const toPlayer = _vec3A.subVectors(this.playerPos, e.pos);
      toPlayer.y = 0;
      const dist = toPlayer.length();
      const dirX = dist > 0.01 ? toPlayer.x / dist : 0;
      const dirZ = dist > 0.01 ? toPlayer.z / dist : 1;

      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      const teleMat = e.rig.telegraphRing.material as THREE.MeshBasicMaterial;

      if (e.state === 'chase') {
        teleMat.opacity = 0;
        const desiredYaw = Math.atan2(dirX, dirZ);
        e.yaw += shortestAngleDiff(e.yaw, desiredYaw) * Math.min(1, dt * 8);

        const spdMult = e.chillTimer > 0 ? 0.65 : 1.0;
        if (dist > e.attackRange * 0.85) {
          e.vel.x = THREE.MathUtils.damp(e.vel.x, dirX * e.speed * spdMult, 8, dt);
          e.vel.z = THREE.MathUtils.damp(e.vel.z, dirZ * e.speed * spdMult, 8, dt);
        } else {
          e.vel.x = THREE.MathUtils.damp(e.vel.x, 0, 10, dt);
          e.vel.z = THREE.MathUtils.damp(e.vel.z, 0, 10, dt);
        }

        if (dist <= e.attackRange && e.attackCooldown <= 0) {
          e.state = 'windup';
          e.stateTimer = e.isBoss ? 0.72 : e.kind === 'wraith' ? 0.65 : 0.48;
        }
      } else if (e.state === 'windup') {
        e.vel.multiplyScalar(Math.max(0, 1 - dt * 10));
        e.stateTimer -= dt;
        const maxWind = e.isBoss ? 0.72 : e.kind === 'wraith' ? 0.65 : 0.48;
        const prog = 1 - e.stateTimer / maxWind;
        teleMat.opacity = 0.25 + prog * 0.65;
        e.rig.telegraphRing.scale.setScalar(0.75 + prog * 0.35);

        // Windup raise pose
        e.rig.weaponPivot.rotation.x = -0.9 * prog;

        if (e.stateTimer <= 0) {
          teleMat.opacity = 0;
          e.rig.weaponPivot.rotation.x = 0.75;
          this.performEnemyAttack(e, dirX, dirZ, dist);
          e.state = 'recover';
          e.stateTimer = 0.35;
          e.attackCooldown = e.isBoss ? 1.55 : 1.15;
        }
      } else {
        e.vel.multiplyScalar(Math.max(0, 1 - dt * 8));
        e.stateTimer -= dt;
        e.rig.weaponPivot.rotation.x = THREE.MathUtils.damp(
          e.rig.weaponPivot.rotation.x,
          0,
          10,
          dt,
        );
        if (e.stateTimer <= 0) {
          e.state = 'chase';
        }
      }

      // Soft separation between enemies
      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j) continue;
        const other = this.enemies[j];
        const sx = e.pos.x - other.pos.x;
        const sz = e.pos.z - other.pos.z;
        const sDist = Math.hypot(sx, sz);
        const minSep = e.radius + other.radius;
        if (sDist > 0.001 && sDist < minSep) {
          const push = ((minSep - sDist) / minSep) * 14 * dt;
          e.vel.x += (sx / sDist) * push;
          e.vel.z += (sz / sDist) * push;
        }
      }

      e.pos.x += e.vel.x * dt;
      e.pos.z += e.vel.z * dt;
      for (const obs of this.world.obstacles) {
        const odx = e.pos.x - obs.x;
        const odz = e.pos.z - obs.z;
        const od = Math.hypot(odx, odz);
        const minD = obs.radius + e.radius;
        if (od < minD && od > 0.001) {
          const push = (minD - od) / od;
          e.pos.x += odx * push;
          e.pos.z += odz * push;
        }
      }
      e.pos.y = groundHeightAt(e.pos.x, e.pos.z);

      e.rig.root.position.copy(e.pos);
      e.rig.root.rotation.y = e.yaw;
      if (e.kind === 'wraith') {
        e.rig.weaponPivot.rotation.y = this.elapsed * 2.4;
      }
    }
  }

  private performEnemyAttack(e: EnemyInstance, dirX: number, dirZ: number, dist: number) {
    if (e.kind === 'wraith') {
      // Fires aimed crimson bolt
      const origin = e.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
      const mesh = new THREE.Mesh(
        this.enemyOrbGeo,
        new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
      );
      mesh.position.copy(origin);
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        pos: origin,
        vel: new THREE.Vector3(dirX, 0, dirZ).multiplyScalar(14.5),
        fromPlayer: false,
        damage: e.damage,
        radius: 0.55,
        life: 2.2,
        chainsLeft: 0,
        piercing: false,
        hitIds: new Set(),
      });
    } else if (e.isBoss) {
      // Ground slam AoE + triple crimson orb fan
      this.createRingVfx(e.pos, 0xf43f5e, 0.8, 4.6, 0.35);
      if (dist <= 4.6) {
        this.damagePlayer(e.damage, e);
      }
      const baseAng = Math.atan2(dirX, dirZ);
      for (const offset of [-0.35, 0, 0.35]) {
        const ang = baseAng + offset;
        const origin = e.pos.clone().add(new THREE.Vector3(0, 1.6, 0));
        const mesh = new THREE.Mesh(
          this.enemyOrbGeo,
          new THREE.MeshBasicMaterial({ color: 0xfb7185 }),
        );
        mesh.position.copy(origin);
        this.scene.add(mesh);
        this.projectiles.push({
          mesh,
          pos: origin,
          vel: new THREE.Vector3(Math.sin(ang) * 13.5, 0, Math.cos(ang) * 13.5),
          fromPlayer: false,
          damage: Math.round(e.damage * 0.72),
          radius: 0.65,
          life: 2.4,
          chainsLeft: 0,
          piercing: false,
          hitIds: new Set(),
        });
      }
    } else {
      // Melee lunge & strike
      e.vel.x += dirX * 9;
      e.vel.z += dirZ * 9;
      if (dist <= e.attackRange + 0.65) {
        this.damagePlayer(e.damage, e);
      }
    }
  }

  private damagePlayer(rawDmg: number, attacker?: EnemyInstance) {
    if (this.invulnTimer > 0 || this.phase !== 'playing') return;

    const mitigation = 100 / (100 + this.stats.armor * 2.2);
    let dmg = Math.max(2, Math.round(rawDmg * mitigation));

    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, dmg);
      this.shield -= absorbed;
      dmg -= absorbed;
    }

    if (dmg > 0) {
      this.hp = Math.max(0, this.hp - dmg);
      this.invulnTimer = 0.25;
      this.camShake = Math.max(this.camShake, 0.26);
      soundSynth.playPlayerHit();
      this.spawnFloatingText(this.playerPos, `-${dmg}`, 'player_hit');
    }

    if (attacker && this.hasGearEffect('thorn_protocol')) {
      this.damageEnemy(attacker, rawDmg * 0.35, 'magic', false);
    }

    if (this.hp <= 0) {
      this.phase = 'gameover';
      this.keysHeld.clear();
      this.pushHudSnapshot();
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      let remove = p.life <= 0;

      if (!remove && !p.piercing) {
        for (const obs of this.world.obstacles) {
          if (Math.hypot(p.pos.x - obs.x, p.pos.z - obs.z) <= obs.radius + p.radius * 0.4) {
            this.spawnBurst(p.pos, p.fromPlayer ? 0x22d3ee : 0xf43f5e, 6);
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        if (p.fromPlayer) {
          for (const e of this.enemies) {
            if (p.hitIds.has(e.id)) continue;
            const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
            if (d <= p.radius + e.radius) {
              p.hitIds.add(e.id);
              this.damageEnemy(e, p.damage, p.damageType ?? 'magic', true);

              if (p.chainsLeft > 0) {
                p.chainsLeft -= 1;
                let nearest: EnemyInstance | null = null;
                let bestD = 9.5;
                for (const cand of this.enemies) {
                  if (p.hitIds.has(cand.id)) continue;
                  const cd = cand.pos.distanceTo(p.pos);
                  if (cd < bestD) {
                    bestD = cd;
                    nearest = cand;
                  }
                }
                if (nearest) {
                  const dir = _vec3B.subVectors(nearest.pos, p.pos).setY(0).normalize();
                  p.vel.copy(dir.multiplyScalar(26));
                } else {
                  remove = true;
                }
              } else if (!p.piercing) {
                remove = true;
              }
              if (remove) break;
            }
          }
        } else {
          const d = Math.hypot(this.playerPos.x - p.pos.x, this.playerPos.z - p.pos.z);
          if (d <= p.radius + 0.65) {
            this.damagePlayer(p.damage);
            remove = true;
          }
        }
      }

      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateFirewalls(dt: number) {
    for (let i = this.firewalls.length - 1; i >= 0; i--) {
      const f = this.firewalls[i];
      f.life -= dt;
      f.group.rotation.y += dt * 1.4;
      f.tickTimer += dt;
      if (f.tickTimer >= 0.45) {
        f.tickTimer = 0;
        for (const e of this.enemies) {
          if (Math.hypot(e.pos.x - f.pos.x, e.pos.z - f.pos.z) <= f.radius) {
            this.damageEnemy(e, f.dps * 0.45, 'burn', false);
          }
        }
      }
      if (f.life <= 0) {
        this.scene.remove(f.group);
        this.firewalls.splice(i, 1);
      }
    }
  }

  private updateVfxAndParticles(dt: number) {
    for (let i = this.slashVfxs.length - 1; i >= 0; i--) {
      const s = this.slashVfxs[i];
      s.life -= dt;
      const t = 1 - Math.max(0, s.life) / s.maxLife;
      const sc = THREE.MathUtils.lerp(s.startScale, s.endScale, t);
      s.mesh.scale.setScalar(sc);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.slashVfxs.splice(i, 1);
      }
    }

    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        pt.mesh.visible = false;
        continue;
      }
      pt.vel.y -= 12 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      const t = pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(t);
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = t;
    }
  }

  private updateLootDrops(dt: number) {
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const l = this.lootDrops[i];
      l.age += dt;
      l.group.rotation.y += dt * 1.8;
      const dist = Math.hypot(l.pos.x - this.playerPos.x, l.pos.z - this.playerPos.z);

      if (dist < 5.5) {
        const pull = _vec3A.subVectors(this.playerPos, l.pos).setY(0).normalize();
        l.pos.addScaledVector(pull, dt * 11.5);
        l.pos.y = groundHeightAt(l.pos.x, l.pos.z);
        l.group.position.copy(l.pos);
      }

      if (dist < 1.35) {
        this.collectLootDrop(l);
        this.scene.remove(l.group);
        this.lootDrops.splice(i, 1);
      }
    }
  }

  private collectLootDrop(l: WorldLootDrop) {
    soundSynth.playLoot();
    if (l.kind === 'shard' && l.shards) {
      this.progress.shards += l.shards;
      this.spawnFloatingText(this.playerPos, `+${l.shards} SHARDS`, 'crit');
    } else if (l.kind === 'consumable' && l.consumable) {
      this.progress.consumables[l.consumable] += 1;
      const def = CONSUMABLE_DEFS[l.consumable];
      this.notify(`Collected ${def.name}`, 'rare');
    } else if (l.kind === 'gear' && l.gear) {
      this.progress.bag.unshift(l.gear);
      this.notify(`Looted ${l.gear.name}`, l.gear.rarity);
    }
    this.onProgressUpdate(this.cloneProgress());
  }

  private tryInteractNearby() {
    if (this.phase !== 'playing') return;
    for (const ch of this.world.chests) {
      if (!ch.opened && ch.position.distanceTo(this.playerPos) < 3.6) {
        ch.opened = true;
        ch.lid.rotation.x = -0.85;
        ch.lid.position.y = 0.92;
        ch.beacon.visible = false;
        soundSynth.playLevelUp();
        this.spawnBurst(ch.position, 0xfbbf24, 24);
        this.spawnGearDrop(
          ch.position,
          generateLootItem(this.wave + 1, Math.random() > 0.5 ? 'epic' : 'rare'),
        );
        this.spawnShardDrop(ch.position, 22);
        this.notify('Opened Ancient Data-Chest!', 'epic');
        return;
      }
    }
    for (const tower of this.world.hackTowers) {
      if (tower.position.distanceTo(this.playerPos) >= 5.2) continue;
      if (tower.cooldownRemaining > 0) {
        this.notify(`${tower.name} recharging · ${Math.ceil(tower.cooldownRemaining)}s`);
        return;
      }

      const duration = 18;
      tower.cooldownRemaining = 42;
      tower.activeRemaining = duration;
      this.hackBuffs[tower.effect] = duration;
      this.updateHackTowerVisual(tower);
      soundSynth.playHack();
      this.createRingVfx(tower.position, tower.color, 0.5, 6.0, 0.55);
      this.spawnBurst(tower.position, tower.color, 22);
      this.notify(`${tower.name} breached · ${HACK_EFFECT_LABELS[tower.effect]} active`, 'epic');
      this.pushHudSnapshot();
      return;
    }
  }

  private spawnGearDrop(pos: THREE.Vector3, gear: GearItem) {
    const colorMap: Record<ItemRarity, number> = {
      common: 0x94a3b8,
      rare: 0x22d3ee,
      epic: 0xf59e0b,
      mythic: 0xf43f5e,
    };
    const hex = colorMap[gear.rarity];
    const group = new THREE.Group();
    const gy = groundHeightAt(pos.x, pos.z);
    group.position.set(pos.x, gy, pos.z);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: hex }),
    );
    gem.position.y = 0.65;
    group.add(gem);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.24, 3.2, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    beam.position.y = 1.65;
    group.add(beam);

    this.scene.add(group);
    this.lootDrops.push({
      id: this.nextEntityId++,
      group,
      pos: new THREE.Vector3(pos.x, gy, pos.z),
      kind: 'gear',
      gear,
      rarity: gear.rarity,
      age: 0,
    });
  }

  private spawnShardDrop(pos: THREE.Vector3, shards: number) {
    const group = new THREE.Group();
    const gy = groundHeightAt(pos.x, pos.z);
    group.position.set(
      pos.x + (Math.random() - 0.5) * 1.4,
      gy,
      pos.z + (Math.random() - 0.5) * 1.4,
    );
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    );
    mesh.position.y = 0.5;
    group.add(mesh);
    this.scene.add(group);
    this.lootDrops.push({
      id: this.nextEntityId++,
      group,
      pos: group.position.clone(),
      kind: 'shard',
      shards,
      rarity: 'common',
      age: 0,
    });
  }

  private spawnConsumableDrop(pos: THREE.Vector3, type: ConsumableType) {
    const hex = type === 'health_vial' ? 0x10b981 : type === 'mana_cell' ? 0x22d3ee : 0xf59e0b;
    const group = new THREE.Group();
    const gy = groundHeightAt(pos.x, pos.z);
    group.position.set(
      pos.x + (Math.random() - 0.5) * 1.2,
      gy,
      pos.z + (Math.random() - 0.5) * 1.2,
    );
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.42, 8),
      new THREE.MeshBasicMaterial({ color: hex }),
    );
    mesh.position.y = 0.55;
    group.add(mesh);
    this.scene.add(group);
    this.lootDrops.push({
      id: this.nextEntityId++,
      group,
      pos: group.position.clone(),
      kind: 'consumable',
      consumable: type,
      rarity: 'rare',
      age: 0,
    });
  }

  // ==================== ANIMATION & CAMERA ====================

  private animatePlayerIdle(dt: number) {
    this.playerRig.haloGroup.rotation.y += dt * 1.4;
    this.playerRig.haloGroup.position.y = 0.48 + Math.sin(this.elapsed * 2.5) * 0.035;
    this.playerRig.bodyPivot.position.y = Math.sin(this.elapsed * 2.2) * 0.025;
    this.playerRig.cloakBack.rotation.x = 0.16 + Math.sin(this.elapsed * 2.1) * 0.06;
    this.playerRig.hairTail.rotation.x = Math.sin(this.elapsed * 2.6) * 0.08;
    if (this.getWeaponType() === 'hex_hacker') {
      this.animateLaptopHoldPose();
    } else {
      this.playerRig.rightArmPivot.rotation.set(-0.22, 0, -0.14);
      this.playerRig.leftArmPivot.rotation.set(0.08, 0, 0.14);
    }
  }

  private animateLaptopHoldPose() {
    this.playerRig.rightArmPivot.rotation.set(-1.0, 0, -0.12);
    this.playerRig.leftArmPivot.rotation.set(-0.75, 0, 0.38);
  }

  private animatePlayerPose(dt: number, speed: number) {
    this.playerRig.haloGroup.rotation.y += dt * 1.8;
    this.playerRig.haloGroup.position.y = 0.48 + Math.sin(this.elapsed * 3.0) * 0.035;

    const moveNorm = Math.min(1, speed / 9.5);
    const strideFreq = this.elapsed * 11.5;

    if (moveNorm > 0.08) {
      this.playerRig.leftLegPivot.rotation.x = Math.sin(strideFreq) * 0.65 * moveNorm;
      this.playerRig.rightLegPivot.rotation.x = -Math.sin(strideFreq) * 0.65 * moveNorm;
      this.playerRig.bodyPivot.rotation.x = 0.14 * moveNorm;
      this.playerRig.bodyPivot.position.y = Math.abs(Math.sin(strideFreq)) * 0.06 * moveNorm;
      this.playerRig.cloakBack.rotation.x =
        0.25 + 0.55 * moveNorm + Math.sin(this.elapsed * 7) * 0.08;
      this.playerRig.hairTail.rotation.x = 0.35 * moveNorm + Math.sin(this.elapsed * 8) * 0.1;
    } else {
      this.playerRig.leftLegPivot.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftLegPivot.rotation.x,
        0,
        12,
        dt,
      );
      this.playerRig.rightLegPivot.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightLegPivot.rotation.x,
        0,
        12,
        dt,
      );
      this.playerRig.bodyPivot.rotation.x = THREE.MathUtils.damp(
        this.playerRig.bodyPivot.rotation.x,
        0,
        12,
        dt,
      );
      this.playerRig.bodyPivot.position.y = Math.sin(this.elapsed * 2.2) * 0.025;
      this.playerRig.cloakBack.rotation.x = 0.16 + Math.sin(this.elapsed * 2.1) * 0.05;
      this.playerRig.hairTail.rotation.x = Math.sin(this.elapsed * 2.4) * 0.06;
    }

    // Staff / Arm Animation
    if (this.attackTimer > 0) {
      const p = 1 - this.attackTimer / this.attackDuration;
      const weapon = this.getWeaponType();
      if (weapon === 'hex_hacker') {
        this.animateLaptopHoldPose();
      } else if (weapon === 'gun') {
        this.playerRig.rightArmPivot.rotation.set(-0.18, 0, -0.5);
        this.playerRig.leftArmPivot.rotation.set(-0.18, 0, 0.35);
      } else if (this.comboStep === 1) {
        this.playerRig.rightArmPivot.rotation.set(-0.65, THREE.MathUtils.lerp(-1.2, 1.35, p), -0.8);
      } else if (this.comboStep === 2) {
        this.playerRig.rightArmPivot.rotation.set(-0.7, THREE.MathUtils.lerp(1.35, -1.25, p), -0.6);
      } else {
        this.playerRig.rightArmPivot.rotation.set(THREE.MathUtils.lerp(-2.2, 0.85, p), 0, -0.15);
      }
      if (weapon !== 'hex_hacker') {
        this.playerRig.leftArmPivot.rotation.set(-0.4, 0, 0.4);
      }
    } else {
      if (this.getWeaponType() === 'hex_hacker') {
        this.animateLaptopHoldPose();
      } else {
        const armSwing = Math.sin(strideFreq) * 0.45 * moveNorm;
        this.playerRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(
          this.playerRig.leftArmPivot.rotation.x,
          armSwing,
          12,
          dt,
        );
        this.playerRig.leftArmPivot.rotation.z = 0.16;
        this.playerRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
          this.playerRig.rightArmPivot.rotation.x,
          -0.26 - armSwing * 0.5,
          12,
          dt,
        );
        this.playerRig.rightArmPivot.rotation.y = THREE.MathUtils.damp(
          this.playerRig.rightArmPivot.rotation.y,
          0,
          12,
          dt,
        );
        this.playerRig.rightArmPivot.rotation.z = -0.16;
      }
    }
  }

  private updateCamera(dt: number) {
    this.camLookTarget.x = THREE.MathUtils.damp(this.camLookTarget.x, this.playerPos.x, 10, dt);
    this.camLookTarget.y = THREE.MathUtils.damp(
      this.camLookTarget.y,
      this.playerPos.y + 1.35,
      10,
      dt,
    );
    this.camLookTarget.z = THREE.MathUtils.damp(this.camLookTarget.z, this.playerPos.z, 10, dt);

    const horizDist = Math.cos(this.cameraPitch) * this.cameraDistance;
    const vertDist = Math.sin(this.cameraPitch) * this.cameraDistance;

    let shakeX = 0;
    let shakeY = 0;
    if (this.camShake > 0.005) {
      this.camShake = Math.max(0, this.camShake - dt * 1.9);
      shakeX = (Math.random() - 0.5) * this.camShake * 1.2;
      shakeY = (Math.random() - 0.5) * this.camShake * 1.2;
    }

    const desiredX = this.camLookTarget.x + Math.sin(this.cameraYaw) * horizDist + shakeX;
    const desiredY = this.camLookTarget.y + vertDist + shakeY;
    const desiredZ = this.camLookTarget.z + Math.cos(this.cameraYaw) * horizDist;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredX, 12, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredY, 12, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredZ, 12, dt);
    this.camera.lookAt(this.camLookTarget);
  }

  // ==================== HELPERS ====================

  private getAimDirection(): THREE.Vector3 {
    if (this.hasPointerMoved) {
      this.updatePointerGroundPos();
      _vec3C.subVectors(this.pointerWorld, this.playerPos);
      _vec3C.y = 0;
      if (_vec3C.lengthSq() > 0.04) {
        return _vec3C.normalize().clone();
      }
    }
    // Auto-target nearest enemy in range if playing keyboard-only
    let nearest: EnemyInstance | null = null;
    let bestD = 15;
    for (const e of this.enemies) {
      const d = e.pos.distanceTo(this.playerPos);
      if (d < bestD) {
        bestD = d;
        nearest = e;
      }
    }
    if (nearest) {
      return _vec3C.subVectors(nearest.pos, this.playerPos).setY(0).normalize().clone();
    }
    return new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw)).normalize();
  }

  private getClampedSpellPoint(maxRange: number): THREE.Vector3 {
    if (this.hasPointerMoved) {
      this.updatePointerGroundPos();
      const diff = _vec3C.subVectors(this.pointerWorld, this.playerPos).setY(0);
      if (diff.length() > maxRange) {
        diff.normalize().multiplyScalar(maxRange);
      }
      const res = this.playerPos.clone().add(diff);
      res.y = groundHeightAt(res.x, res.z);
      return res;
    }
    const dir = this.getAimDirection();
    const res = this.playerPos.clone().addScaledVector(dir, 5.5);
    res.y = groundHeightAt(res.x, res.z);
    return res;
  }

  private updatePointerGroundPos() {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((this.pointerScreen.x - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((this.pointerScreen.y - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    _groundPlane.constant = -this.playerPos.y;
    _raycaster.ray.intersectPlane(_groundPlane, this.pointerWorld);
  }

  private createRingVfx(
    pos: THREE.Vector3,
    hex: number,
    startR: number,
    endR: number,
    duration: number,
  ) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.0, 32),
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.14, pos.z);
    this.scene.add(ring);
    this.slashVfxs.push({
      mesh: ring,
      life: duration,
      maxLife: duration,
      startScale: startR,
      endScale: endR,
    });
  }

  private spawnBurst(pos: THREE.Vector3, hex: number, count: number) {
    let spawned = 0;
    for (const pt of this.particles) {
      if (pt.active) continue;
      pt.active = true;
      pt.life = 0.28 + Math.random() * 0.24;
      pt.maxLife = pt.life;
      pt.mesh.visible = true;
      pt.mesh.position.set(pos.x, pos.y + 0.9, pos.z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.5;
      pt.vel.set(Math.cos(ang) * spd, 2.5 + Math.random() * 4.5, Math.sin(ang) * spd);
      (pt.mesh.material as THREE.MeshBasicMaterial).color.setHex(hex);
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnFloatingText(
    worldPos: THREE.Vector3,
    text: string,
    kind: FloatingDamageText['kind'],
  ) {
    const v = _vec3B.set(worldPos.x, worldPos.y + 1.9, worldPos.z).project(this.camera);
    if (v.z > 1) return;
    const x = ((v.x + 1) / 2) * (this.container.clientWidth || window.innerWidth);
    const y = (-(v.y - 1) / 2) * (this.container.clientHeight || window.innerHeight);
    this.floatingTexts.push({
      id: this.nextTextId++,
      x: x + (Math.random() - 0.5) * 26,
      y,
      text,
      kind,
      age: 0,
    });
    if (this.floatingTexts.length > 20) this.floatingTexts.shift();
  }

  private notify(text: string, rarity?: ItemRarity) {
    this.recentNotice = { id: Date.now() + Math.random(), text, rarity };
    this.noticeTimer = 2.8;
  }

  private cloneProgress(): PlayerProgressState {
    return {
      ...this.progress,
      equipped: { ...this.progress.equipped },
      bag: [...this.progress.bag],
      consumables: { ...this.progress.consumables },
      skills: { ...this.progress.skills },
    };
  }

  private pushHudSnapshot() {
    let boss: HudSnapshot['activeBoss'] = null;
    for (const e of this.enemies) {
      if (e.isBoss) {
        boss = { name: e.name, hp: Math.max(0, e.hp), maxHp: e.maxHp };
        break;
      }
    }

    let nearbyPrompt: string | null = null;
    for (const ch of this.world.chests) {
      if (!ch.opened && ch.position.distanceTo(this.playerPos) < 3.6) {
        nearbyPrompt = 'Press E to Open Ancient Data-Chest';
        break;
      }
    }
    if (!nearbyPrompt) {
      for (const tower of this.world.hackTowers) {
        if (tower.position.distanceTo(this.playerPos) < 5.2) {
          nearbyPrompt =
            tower.cooldownRemaining > 0
              ? `${tower.name} recharging · ${Math.ceil(tower.cooldownRemaining)}s`
              : `Press E to Hack ${tower.name} · ${HACK_EFFECT_LABELS[tower.effect]}`;
          break;
        }
      }
    }
    if (!nearbyPrompt && this.playerPos.distanceTo(this.world.shrinePosition) < 4.5) {
      nearbyPrompt = 'Cyber Oasis Sanctuary · Rapid HP & Mana Regen';
    }

    const radarBlips: RadarBlip[] = [];
    const radarOffset = (coordinate: number, playerCoordinate: number) =>
      THREE.MathUtils.clamp((coordinate - playerCoordinate) / 28, -1, 1);
    for (const e of this.enemies) {
      radarBlips.push({
        x: radarOffset(e.pos.x, this.playerPos.x),
        z: radarOffset(e.pos.z, this.playerPos.z),
        kind: e.isBoss ? 'boss' : 'enemy',
      });
    }
    for (const ch of this.world.chests) {
      if (!ch.opened) {
        radarBlips.push({
          x: radarOffset(ch.position.x, this.playerPos.x),
          z: radarOffset(ch.position.z, this.playerPos.z),
          kind: 'chest',
        });
      }
    }
    radarBlips.push({
      x: radarOffset(this.world.shrinePosition.x, this.playerPos.x),
      z: radarOffset(this.world.shrinePosition.z, this.playerPos.z),
      kind: 'shrine',
    });
    for (const tower of this.world.hackTowers) {
      radarBlips.push({
        x: radarOffset(tower.position.x, this.playerPos.x),
        z: radarOffset(tower.position.z, this.playerPos.z),
        kind: 'tower',
      });
    }
    for (const l of this.lootDrops) {
      if (l.kind === 'gear') {
        radarBlips.push({
          x: radarOffset(l.pos.x, this.playerPos.x),
          z: radarOffset(l.pos.z, this.playerPos.z),
          kind: 'loot',
        });
      }
    }

    this.onHudUpdate({
      phase: this.phase,
      hp: Math.round(this.hp),
      maxHp: this.stats.maxHp,
      mana: Math.round(this.mana),
      maxMana: this.stats.maxMana,
      shield: Math.round(this.shield),
      level: this.progress.level,
      xp: this.progress.xp,
      xpToNext: this.progress.xpToNext,
      skillPoints: this.progress.skillPoints,
      shards: this.progress.shards,
      score: this.score,
      kills: this.kills,
      wave: this.wave,
      maxWaves: this.maxWaves,
      waveEnemiesRemaining: this.enemies.length + this.enemiesToSpawn.length,
      comboStep: this.comboStep,
      overdriveRemaining: this.overdriveTimer,
      sanctuaryRemaining: this.sanctuaryTimer,
      hackBuffs: { ...this.hackBuffs },
      dashCooldownRemaining: this.dashCooldownTimer,
      dashCooldownTotal: this.stats.dashCooldown,
      spellCooldowns: { ...this.spellCooldowns },
      spellTotals: {
        solar_bolt: SPELL_MAP.solar_bolt.cooldown * this.stats.cooldownMultiplier,
        binary_nova: SPELL_MAP.binary_nova.cooldown * this.stats.cooldownMultiplier,
        crimson_firewall: SPELL_MAP.crimson_firewall.cooldown * this.stats.cooldownMultiplier,
        halo_sanctuary: SPELL_MAP.halo_sanctuary.cooldown * this.stats.cooldownMultiplier,
      },
      activeBoss: boss,
      nearbyPrompt,
      playerNormX: 0,
      playerNormZ: 0,
      playerYaw: this.playerYaw,
      radarBlips,
      floatingTexts: [...this.floatingTexts],
      recentNotice: this.recentNotice,
      stats: this.stats,
    });
  }

  // ==================== INPUT & EVENT BINDINGS ====================

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    this.keysHeld.add(e.code);

    if (this.phase === 'playing') {
      if (e.code === 'Space' || e.code === 'ShiftLeft') {
        e.preventDefault();
        this.dashBufferTimer = 0.14;
        if (this.dashCooldownTimer <= 0 && this.dashTimer <= 0) this.triggerDash();
      } else if (e.code === 'KeyJ') {
        this.requestAttack();
      } else if (e.code === 'Digit1') {
        this.castSpell('solar_bolt');
      } else if (e.code === 'Digit2') {
        this.castSpell('binary_nova');
      } else if (e.code === 'Digit3') {
        this.castSpell('crimson_firewall');
      } else if (e.code === 'Digit4') {
        this.castSpell('halo_sanctuary');
      } else if (e.code === 'KeyQ') {
        this.useConsumable('health_vial');
      } else if (e.code === 'KeyR') {
        this.useConsumable('mana_cell');
      } else if (e.code === 'KeyF') {
        this.useConsumable('overdrive_core');
      } else if (e.code === 'KeyE') {
        this.tryInteractNearby();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private handleBlur = () => {
    this.keysHeld.clear();
    this.isRightDragging = false;
  };

  private handlePointerMove = (e: PointerEvent) => {
    this.pointerScreen.set(e.clientX, e.clientY);
    this.hasPointerMoved = true;
    if (this.isRightDragging) {
      const dx = e.clientX - this.lastDragX;
      this.lastDragX = e.clientX;
      this.cameraYaw -= dx * 0.008;
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;

    this.pointerScreen.set(e.clientX, e.clientY);
    this.hasPointerMoved = true;

    if (e.button === 0) {
      this.requestAttack();
    } else if (e.button === 2) {
      this.isRightDragging = true;
      this.lastDragX = e.clientX;
      this.castSpell('solar_bolt');
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (e.button === 2) {
      this.isRightDragging = false;
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    this.cameraDistance = THREE.MathUtils.clamp(this.cameraDistance + e.deltaY * 0.01, 4.2, 22);
  };

  private handleContextMenu = (e: MouseEvent) => {
    if (e.target === this.renderer.domElement) {
      e.preventDefault();
    }
  };

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private handleContextRestored = () => {
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  };

  private bindEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointerup', this.handlePointerUp);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('wheel', this.handleWheel, { passive: true });
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private unbindEvents() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointerup', this.handlePointerUp);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('wheel', this.handleWheel);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
  }
}

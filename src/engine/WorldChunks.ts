import * as THREE from 'three';
import { groundHeightAt } from './models';

const CHUNK_SIZE = 64;
const CHUNK_RADIUS = 2;
const TERRAIN_SEGMENTS = 24;

interface LoadedChunk {
  key: string;
  group: THREE.Group;
  terrainGeometry: THREE.BufferGeometry;
}

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export class WorldChunks {
  private readonly chunks = new Map<string, LoadedChunk>();
  private readonly terrainMaterial: THREE.MeshStandardMaterial;
  private readonly rockGeometry = new THREE.DodecahedronGeometry(1.3, 0);
  private readonly crystalGeometry = new THREE.ConeGeometry(0.65, 2.4, 5);
  private readonly rockMaterial = new THREE.MeshStandardMaterial({
    color: 0x40352d,
    roughness: 0.92,
    metalness: 0.12,
  });
  private readonly crystalMaterial = new THREE.MeshStandardMaterial({
    color: 0x3c4656,
    emissive: 0x0e7490,
    emissiveIntensity: 0.55,
    roughness: 0.34,
    metalness: 0.48,
  });
  private centerX: number | null = null;
  private centerZ: number | null = null;
  private disposed = false;

  constructor(
    private readonly scene: THREE.Scene,
    textures: {
      desertColor: THREE.Texture;
      desertEmissive: THREE.Texture;
    },
  ) {
    textures.desertColor.repeat.set(4.25, 4.25);
    textures.desertEmissive.repeat.set(4.25, 4.25);
    this.terrainMaterial = new THREE.MeshStandardMaterial({
      map: textures.desertColor,
      emissiveMap: textures.desertEmissive,
      emissive: new THREE.Color(0xffb347),
      emissiveIntensity: 0.72,
      roughness: 0.85,
      metalness: 0.15,
    });
  }

  public update(worldX: number, worldZ: number) {
    if (this.disposed) return;
    const nextCenterX = Math.floor(worldX / CHUNK_SIZE);
    const nextCenterZ = Math.floor(worldZ / CHUNK_SIZE);
    if (nextCenterX === this.centerX && nextCenterZ === this.centerZ) return;
    this.centerX = nextCenterX;
    this.centerZ = nextCenterZ;

    const wanted = new Set<string>();
    for (let z = nextCenterZ - CHUNK_RADIUS; z <= nextCenterZ + CHUNK_RADIUS; z++) {
      for (let x = nextCenterX - CHUNK_RADIUS; x <= nextCenterX + CHUNK_RADIUS; x++) {
        const key = `${x},${z}`;
        wanted.add(key);
        if (!this.chunks.has(key)) this.loadChunk(x, z, key);
      }
    }

    for (const [key, chunk] of this.chunks) {
      if (wanted.has(key)) continue;
      this.scene.remove(chunk.group);
      chunk.group.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose();
      });
      chunk.terrainGeometry.dispose();
      this.chunks.delete(key);
    }
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const chunk of this.chunks.values()) {
      this.scene.remove(chunk.group);
      chunk.group.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose();
      });
      chunk.terrainGeometry.dispose();
    }
    this.chunks.clear();
    this.terrainMaterial.dispose();
    this.rockGeometry.dispose();
    this.crystalGeometry.dispose();
    this.rockMaterial.dispose();
    this.crystalMaterial.dispose();
  }

  private loadChunk(chunkX: number, chunkZ: number, key: string) {
    const originX = chunkX * CHUNK_SIZE;
    const originZ = chunkZ * CHUNK_SIZE;
    const group = new THREE.Group();
    group.position.set(originX, 0, originZ);

    const terrainGeometry = new THREE.PlaneGeometry(
      CHUNK_SIZE,
      CHUNK_SIZE,
      TERRAIN_SEGMENTS,
      TERRAIN_SEGMENTS,
    );
    terrainGeometry.rotateX(-Math.PI / 2);
    const positions = terrainGeometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const worldX = originX + positions.getX(i);
      const worldZ = originZ + positions.getZ(i);
      positions.setY(i, groundHeightAt(worldX, worldZ));
    }
    positions.needsUpdate = true;
    terrainGeometry.computeVertexNormals();

    const terrain = new THREE.Mesh(terrainGeometry, this.terrainMaterial);
    terrain.receiveShadow = true;
    group.add(terrain);

    if (Math.hypot(originX + CHUNK_SIZE / 2, originZ + CHUNK_SIZE / 2) > 76) {
      this.addProceduralProps(group, chunkX, chunkZ);
    }

    this.scene.add(group);
    this.chunks.set(key, { key, group, terrainGeometry });
  }

  private addProceduralProps(group: THREE.Group, chunkX: number, chunkZ: number) {
    const seed = Math.imul(chunkX, 73856093) ^ Math.imul(chunkZ, 19349663) ^ 0x51f15e;
    const random = createRandom(seed);
    const rockCount = 7 + Math.floor(random() * 7);
    const crystalCount = 2 + Math.floor(random() * 4);
    const rocks = new THREE.InstancedMesh(this.rockGeometry, this.rockMaterial, rockCount);
    const crystals = new THREE.InstancedMesh(
      this.crystalGeometry,
      this.crystalMaterial,
      crystalCount,
    );
    const dummy = new THREE.Object3D();

    for (let i = 0; i < rockCount; i++) {
      const x = (random() - 0.5) * CHUNK_SIZE;
      const z = (random() - 0.5) * CHUNK_SIZE;
      const scale = 0.45 + random() * 0.9;
      dummy.position.set(
        x,
        groundHeightAt(chunkX * CHUNK_SIZE + x, chunkZ * CHUNK_SIZE + z) + scale * 0.48,
        z,
      );
      dummy.rotation.set(random() * 0.6, random() * Math.PI * 2, random() * 0.4);
      dummy.scale.set(scale * 1.15, scale * 0.75, scale);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }

    for (let i = 0; i < crystalCount; i++) {
      const x = (random() - 0.5) * CHUNK_SIZE;
      const z = (random() - 0.5) * CHUNK_SIZE;
      const scale = 0.5 + random() * 0.65;
      dummy.position.set(
        x,
        groundHeightAt(chunkX * CHUNK_SIZE + x, chunkZ * CHUNK_SIZE + z) + scale,
        z,
      );
      dummy.rotation.set(0, random() * Math.PI * 2, (random() - 0.5) * 0.18);
      dummy.scale.set(scale * 0.8, scale, scale * 0.8);
      dummy.updateMatrix();
      crystals.setMatrixAt(i, dummy.matrix);
    }

    rocks.instanceMatrix.needsUpdate = true;
    crystals.instanceMatrix.needsUpdate = true;
    rocks.castShadow = false;
    crystals.castShadow = false;
    group.add(rocks, crystals);
  }
}

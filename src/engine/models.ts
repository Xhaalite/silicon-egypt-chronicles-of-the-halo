import * as THREE from 'three';
import type { EnemyKind, HackEffectId } from '../types/game';
import type { WorldTextures } from './textures';

export const WORLD_PLAYABLE_RADIUS = 56;

export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  // Central Circuit Nexus
  if (dist < 16) return 0;
  // East: Cyber Oasis & Lotus Pool around (28, -18)
  if (Math.hypot(x - 28, z + 18) < 11.5) return 0;
  // West: Crimson Binary Rift Canyon around (-30, -16)
  if (Math.hypot(x + 30, z + 16) < 11.5) return 0;
  // North: Fallen Tech-Pyramid Plaza around (0, -34)
  if (Math.hypot(x, z + 34) < 13) return 0.35 * THREE.MathUtils.smoothstep(13 - Math.hypot(x, z + 34), 0, 5);
  // South: Sunken Temple Colonnade around (0, 31)
  if (Math.hypot(x, z - 31) < 12) return 0;

  // Radial Golden Causeways stay nearly level
  if (Math.abs(x) < 3.6 && Math.abs(z) < 36) return 0.04;
  if (Math.abs(z) < 3.6 && Math.abs(x) < 36) return 0.04;

  const blend = THREE.MathUtils.smoothstep(dist, 16, 46);
  const dune =
    Math.sin(x * 0.085) * Math.cos(z * 0.075) * 1.25 +
    Math.sin((x + z) * 0.045) * 0.9;
  const outerRim = Math.max(0, dist - WORLD_PLAYABLE_RADIUS) * 0.28;
  return blend * dune + outerRim;
}

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  haloGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  cloakBack: THREE.Mesh;
  skirtGroup: THREE.Group;
  hairTail: THREE.Group;
  staffTipLight: THREE.PointLight;
  staffCrystal: THREE.Mesh;
  staffSlashOrigin: THREE.Object3D;
  staffGroup: THREE.Group;
  swordGroup: THREE.Group;
  gunGroup: THREE.Group;
  laptopGroup: THREE.Group;
  hackerOutfitMaterials: Array<{
    material: THREE.MeshStandardMaterial;
    normalColor: number;
    hackerColor: number;
  }>;
}

function buildSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.195, 36, 28);
  // Rotate so u=0.5 (phi=PI) aligns directly with +Z (front of face)
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Taper lower half into natural human jawline & chin
    if (y < -0.02) {
      const chinFactor = THREE.MathUtils.clamp((-y - 0.02) / 0.175, 0, 1);
      x *= 1 - chinFactor * 0.36;
      if (z > 0) {
        z *= 1 - chinFactor * 0.14;
      }
      y *= 1.07;
    } else {
      // Slightly oval cranium height
      y *= 1.05;
    }

    // Subtle cheekbone fullness & nose bridge protrusion on front (+Z)
    if (z > 0.06) {
      // Slight flattening across front face plane so eyes/cheeks read naturally
      const frontFlat = THREE.MathUtils.smoothstep(z, 0.08, 0.195);
      z -= frontFlat * 0.012;

      // Sculpted nose bridge & tip at (x ~ 0, y ~ -0.045..0.02)
      const noseX = Math.exp(-Math.pow(x / 0.022, 2));
      const noseY = Math.exp(-Math.pow((y + 0.025) / 0.036, 2));
      z += noseX * noseY * 0.032;

      // Slight brow ridge
      const browY = Math.exp(-Math.pow((y - 0.055) / 0.022, 2));
      const browX = THREE.MathUtils.smoothstep(0.13 - Math.abs(x), 0, 0.08);
      z += browX * browY * 0.01;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

export function buildPlayerModel(textures: WorldTextures): PlayerRig {
  const root = new THREE.Group();

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Palette matching attached character artwork
  const matRobe = new THREE.MeshStandardMaterial({ color: 0x8b7762, roughness: 0.84, metalness: 0.05 });
  const matRobeDark = new THREE.MeshStandardMaterial({ color: 0x5c4d3e, roughness: 0.88, metalness: 0.06 });
  const matLeather = new THREE.MeshStandardMaterial({ color: 0x2d241e, roughness: 0.65, metalness: 0.18 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.28, metalness: 0.85 });
  const matSkin = new THREE.MeshStandardMaterial({ color: 0xefc0a0, roughness: 0.52, metalness: 0.03 });
  const matHair = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x9a3412,
    emissiveIntensity: 0.2,
    roughness: 0.4,
    metalness: 0.1,
  });
  const matCyanGlow = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.2,
    roughness: 0.15,
    metalness: 0.2,
  });
  const matWireGreen = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.9,
    roughness: 0.35,
  });
  const hackerOutfitMaterials = [
    { material: matRobe, normalColor: 0x8b7762, hackerColor: 0x10121a },
    { material: matRobeDark, normalColor: 0x5c4d3e, hackerColor: 0x080a10 },
    { material: matLeather, normalColor: 0x2d241e, hackerColor: 0x171923 },
  ];

  // Legs + Cyber Greaves/Sandals
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.16, 0.86, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.28, 6, 10), matRobeDark);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.38, 10), matMetal);
    shin.position.y = -0.54;
    shin.castShadow = true;
    hip.add(shin);

    const shinGlow = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.09), matCyanGlow);
    shinGlow.position.set(side * 0.03, -0.54, 0.05);
    hip.add(shinGlow);

    const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.26), matLeather);
    sandal.position.set(0, -0.8, 0.04);
    sandal.castShadow = true;
    hip.add(sandal);

    return hip;
  };

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // Tattered Layered Desert Skirt
  const skirtGroup = new THREE.Group();
  skirtGroup.position.set(0, 0.9, 0);
  bodyPivot.add(skirtGroup);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const panel = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.72, 4, 1, true),
      i % 2 === 0 ? matRobe : matRobeDark,
    );
    panel.material.side = THREE.DoubleSide;
    panel.position.set(Math.sin(angle) * 0.16, -0.32, Math.cos(angle) * 0.14);
    panel.rotation.y = angle;
    panel.rotation.x = Math.cos(angle) * 0.12;
    panel.rotation.z = -Math.sin(angle) * 0.12;
    panel.castShadow = true;
    skirtGroup.add(panel);
  }

  // Torso Tunic + Neck + Belts + Hip Cyber-Deck Pouch
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.62, 12), matRobe);
  torso.position.y = 1.2;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.18, 12), matSkin);
  neck.position.y = 1.56;
  bodyPivot.add(neck);

  const scarfCowl = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.075, 8, 16), matRobeDark);
  scarfCowl.rotation.x = Math.PI / 2;
  scarfCowl.position.y = 1.49;
  scarfCowl.castShadow = true;
  bodyPivot.add(scarfCowl);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.265, 0.11, 12), matLeather);
  belt.position.y = 0.96;
  bodyPivot.add(belt);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.04), matMetal);
  beltBuckle.position.set(0, 0.96, 0.26);
  bodyPivot.add(beltBuckle);

  // Cyber-Deck Pouch on Left Hip + Glowing Screen + Cables
  const hipDeck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.11), matMetal);
  hipDeck.position.set(-0.29, 0.93, 0.06);
  hipDeck.rotation.z = 0.18;
  bodyPivot.add(hipDeck);

  const hipScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.11), matCyanGlow);
  hipScreen.position.set(-0.362, 0.93, 0.06);
  hipScreen.rotation.y = -Math.PI / 2;
  bodyPivot.add(hipScreen);

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.28, 0.9, 0.08),
    new THREE.Vector3(-0.18, 0.78, 0.22),
    new THREE.Vector3(0.08, 0.96, 0.25),
  ]);
  const cableMesh = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 12, 0.014, 6, false), matWireGreen);
  bodyPivot.add(cableMesh);

  // Flowing Asymmetrical Desert Cloak
  const cloakShape = new THREE.Shape();
  cloakShape.moveTo(-0.34, 0);
  cloakShape.lineTo(0.34, 0);
  cloakShape.lineTo(0.52, -1.15);
  cloakShape.lineTo(0.18, -0.96);
  cloakShape.lineTo(0, -1.24);
  cloakShape.lineTo(-0.24, -0.98);
  cloakShape.lineTo(-0.52, -1.16);
  cloakShape.closePath();

  const cloakGeo = new THREE.ShapeGeometry(cloakShape);
  const matCloak = new THREE.MeshStandardMaterial({
    color: 0x6b5a49,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  hackerOutfitMaterials.push({
    material: matCloak,
    normalColor: 0x6b5a49,
    hackerColor: 0x0b0d14,
  });
  const cloakBack = new THREE.Mesh(cloakGeo, matCloak);
  cloakBack.position.set(0, 1.48, -0.18);
  cloakBack.rotation.x = 0.16;
  cloakBack.castShadow = true;
  bodyPivot.add(cloakBack);

  // Sculpted Realistic Face + Bright Glowing Electric-Blue Eyes + Curved Hair Framing
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.72, 0);
  bodyPivot.add(headPivot);

  const faceGeo = buildSculptedHeadGeometry();
  const faceMat = new THREE.MeshStandardMaterial({
    map: textures.faceColor,
    emissiveMap: textures.faceEmissive,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 1.5,
    roughness: 0.48,
    metalness: 0.02,
  });
  const head = new THREE.Mesh(faceGeo, faceMat);
  head.castShadow = true;
  headPivot.add(head);

  // Subtle sculpted ears on sides
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), matSkin);
    ear.scale.set(0.45, 1.15, 0.7);
    ear.position.set(side * 0.182, -0.015, -0.01);
    headPivot.add(ear);
  }

  // Fiery Orange Hair Crown (sits behind forehead so face & bright blue eyes stay completely unobstructed)
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 16), matHair);
  hairCap.position.set(0, 0.055, -0.045);
  hairCap.scale.set(1.04, 0.98, 1.08);
  headPivot.add(hairCap);

  // Swept Side-Parted Curved Bangs framing forehead (leaving eyes open and visible!)
  const bangCurves = [
    [new THREE.Vector3(0.0, 0.18, 0.14), new THREE.Vector3(-0.08, 0.14, 0.19), new THREE.Vector3(-0.16, 0.04, 0.15)],
    [new THREE.Vector3(0.02, 0.18, 0.14), new THREE.Vector3(0.09, 0.14, 0.19), new THREE.Vector3(0.16, 0.04, 0.15)],
    [new THREE.Vector3(-0.03, 0.19, 0.12), new THREE.Vector3(-0.04, 0.12, 0.195), new THREE.Vector3(-0.09, 0.075, 0.19)],
    [new THREE.Vector3(0.03, 0.19, 0.12), new THREE.Vector3(0.05, 0.12, 0.195), new THREE.Vector3(0.1, 0.075, 0.19)],
  ];
  for (const pts of bangCurves) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const lock = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.032, 7, false), matHair);
    headPivot.add(lock);
  }

  // Side Cheek-Framing Locks
  for (const side of [-1, 1]) {
    const sideCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 0.11, 0.1),
      new THREE.Vector3(side * 0.195, -0.02, 0.09),
      new THREE.Vector3(side * 0.175, -0.19, 0.06),
    ]);
    const sideLock = new THREE.Mesh(new THREE.TubeGeometry(sideCurve, 10, 0.034, 7, false), matHair);
    headPivot.add(sideLock);
  }

  // Flowing Dynamic Back Hair Mane
  const hairTail = new THREE.Group();
  hairTail.position.set(0, 0.06, -0.14);
  headPivot.add(hairTail);
  for (let h = -2; h <= 2; h++) {
    const maneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(h * 0.055, 0.06, -0.02),
      new THREE.Vector3(h * 0.095, -0.14, -0.14 - (2 - Math.abs(h)) * 0.03),
      new THREE.Vector3(h * 0.13, -0.4, -0.22 - (2 - Math.abs(h)) * 0.04),
    ]);
    const maneMesh = new THREE.Mesh(new THREE.TubeGeometry(maneCurve, 12, 0.048 - Math.abs(h) * 0.006, 8, false), matHair);
    maneMesh.castShadow = true;
    hairTail.add(maneMesh);
  }

  // Digital Luminous Halo above Head
  const haloGroup = new THREE.Group();
  haloGroup.position.set(0, 0.48, 0);
  headPivot.add(haloGroup);

  const haloTorus = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.022, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
  );
  haloTorus.rotation.x = Math.PI / 2;
  haloGroup.add(haloTorus);

  const haloDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({
      map: textures.haloRing,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  haloDisc.rotation.x = Math.PI / 2;
  haloGroup.add(haloDisc);

  for (let n = 0; n < 4; n++) {
    const ang = (n / 4) * Math.PI * 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), matCyanGlow);
    gem.position.set(Math.cos(ang) * 0.36, 0, Math.sin(ang) * 0.36);
    haloGroup.add(gem);
  }

  // Left Arm (Defensive / Spell Channel Arm)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.29, 1.44, 0);
  bodyPivot.add(leftArmPivot);

  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 6, 8), matRobe);
  lUpper.position.y = -0.15;
  lUpper.castShadow = true;
  leftArmPivot.add(lUpper);

  const lBracer = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.056, 0.24, 10), matMetal);
  lBracer.position.y = -0.39;
  leftArmPivot.add(lBracer);

  const lCoil = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 6, 12), matWireGreen);
  lCoil.rotation.x = Math.PI / 2;
  lCoil.position.y = -0.36;
  leftArmPivot.add(lCoil);

  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), matSkin);
  lHand.position.y = -0.54;
  leftArmPivot.add(lHand);

  // Right Arm + Cyber-Bracer + Signature 3-Pronged Cyber-Trident Staff
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.29, 1.44, 0);
  bodyPivot.add(rightArmPivot);

  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 6, 8), matRobe);
  rUpper.position.y = -0.15;
  rUpper.castShadow = true;
  rightArmPivot.add(rUpper);

  const rBracer = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.25, 10), matMetal);
  rBracer.position.y = -0.39;
  rightArmPivot.add(rBracer);

  const rBracerGlow = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.06), matCyanGlow);
  rBracerGlow.position.set(0.058, -0.39, 0.02);
  rightArmPivot.add(rBracerGlow);

  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), matSkin);
  rHand.position.y = -0.54;
  rightArmPivot.add(rHand);

  // Cyber-Trident Staff Group attached to Right Hand
  const staffGroup = new THREE.Group();
  staffGroup.position.set(0.02, -0.54, 0.06);
  staffGroup.rotation.x = Math.PI * 0.42;
  rightArmPivot.add(staffGroup);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 2.35, 10), matMetal);
  shaft.position.y = 0.45;
  shaft.castShadow = true;
  staffGroup.add(shaft);

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 0.16, 8), matMetal);
  pommel.position.y = -0.74;
  staffGroup.add(pommel);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.11), matMetal);
  collar.position.y = 1.58;
  staffGroup.add(collar);

  const redLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.075, 0.125),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
  );
  redLed.position.y = 1.58;
  staffGroup.add(redLed);

  for (const side of [-1, 1]) {
    const prongLower = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.3, 0.06), matMetal);
    prongLower.position.set(side * 0.14, 1.74, 0);
    prongLower.rotation.z = side * -0.45;
    staffGroup.add(prongLower);

    const prongUpper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.055), matMetal);
    prongUpper.position.set(side * 0.18, 1.98, 0);
    prongUpper.rotation.z = side * 0.22;
    staffGroup.add(prongUpper);
  }

  const staffCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.12, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.8,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
    }),
  );
  staffCrystal.scale.set(0.75, 2.1, 0.55);
  staffCrystal.position.y = 1.9;
  staffGroup.add(staffCrystal);

  const staffSlashOrigin = new THREE.Object3D();
  staffSlashOrigin.position.y = 1.9;
  staffGroup.add(staffSlashOrigin);

  const staffTipLight = new THREE.PointLight(0x38bdf8, 1.8, 7, 2);
  staffTipLight.position.set(0, 1.95, 0);
  staffGroup.add(staffTipLight);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0.02, -0.54, 0.06);
  swordGroup.visible = false;
  rightArmPivot.add(swordGroup);
  const swordBladeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.35,
    metalness: 0.88,
    roughness: 0.2,
  });
  const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.105, 1.12, 0.045), swordBladeMat);
  swordBlade.position.y = 0.65;
  swordBlade.castShadow = true;
  swordGroup.add(swordBlade);
  const swordTip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 4), swordBladeMat);
  swordTip.position.y = 1.33;
  swordGroup.add(swordTip);
  const swordGuard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.075, 0.11), matMetal);
  swordGuard.position.y = 0.06;
  swordGroup.add(swordGuard);
  const swordGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.31, 8), matLeather);
  swordGrip.position.y = -0.12;
  swordGroup.add(swordGrip);
  const swordGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), matCyanGlow);
  swordGem.position.y = 0.07;
  swordGroup.add(swordGem);

  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.02, -0.54, 0.06);
  gunGroup.visible = false;
  rightArmPivot.add(gunGroup);
  const gunBodyMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.82,
    roughness: 0.32,
  });
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.46), gunBodyMat);
  gunBody.position.set(0, 0.02, 0.2);
  gunBody.castShadow = true;
  gunGroup.add(gunBody);
  const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.42, 8), matMetal);
  gunBarrel.rotation.x = Math.PI / 2;
  gunBarrel.position.set(0, 0.06, 0.56);
  gunGroup.add(gunBarrel);
  const gunGrip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.13), matMetal);
  gunGrip.position.set(0, -0.17, 0.08);
  gunGrip.rotation.x = -0.22;
  gunGroup.add(gunGrip);
  const gunCore = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.12), matCyanGlow);
  gunCore.position.set(0, 0.14, 0.22);
  gunGroup.add(gunCore);

  const laptopGroup = new THREE.Group();
  laptopGroup.position.set(0, 1.1, 0.42);
  laptopGroup.rotation.x = -0.08;
  laptopGroup.visible = false;
  bodyPivot.add(laptopGroup);
  const laptopBodyMat = new THREE.MeshStandardMaterial({
    color: 0x080a10,
    metalness: 0.82,
    roughness: 0.3,
  });
  const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.055, 0.46), laptopBodyMat);
  laptopBase.position.set(0, 0, 0.12);
  laptopGroup.add(laptopBase);
  const laptopScreenBack = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.5, 0.045), laptopBodyMat);
  laptopScreenBack.position.set(0, 0.27, -0.14);
  laptopGroup.add(laptopScreenBack);
  const laptopScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.4),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
  );
  laptopScreen.position.set(0, 0.28, -0.112);
  laptopGroup.add(laptopScreen);
  const laptopKeyboard = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.24),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.72 }),
  );
  laptopKeyboard.rotation.x = -Math.PI / 2;
  laptopKeyboard.position.set(0, 0.03, 0.13);
  laptopGroup.add(laptopKeyboard);

  return {
    root,
    bodyPivot,
    headPivot,
    haloGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    cloakBack,
    skirtGroup,
    hairTail,
    staffTipLight,
    staffCrystal,
    staffSlashOrigin,
    staffGroup,
    swordGroup,
    gunGroup,
    laptopGroup,
    hackerOutfitMaterials,
  };
}

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  weaponPivot: THREE.Group;
  telegraphRing: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
}

export function buildEnemyModel(kind: EnemyKind, textures: WorldTextures): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const weaponPivot = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];

  const shadowScale = kind === 'warden' ? 3.2 : kind === 'wraith' ? 1.8 : 1.45;
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowScale, shadowScale),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const teleRadius = kind === 'warden' ? 4.4 : kind === 'wraith' ? 1.4 : 2.1;
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(teleRadius * 0.72, teleRadius, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.05;
  root.add(telegraphRing);

  const reg = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    hitMeshes.push(mesh);
    return mesh;
  };

  if (kind === 'scarab') {
    const carapaceMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.85 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });

    const shell = reg(new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), carapaceMat));
    shell.scale.set(1.0, 0.55, 1.35);
    shell.position.y = 0.45;
    body.add(shell);

    const core = reg(new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), eyeMat));
    core.position.set(0, 0.56, 0.46);
    body.add(core);

    for (const side of [-1, 1]) {
      const mand = reg(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 6), carapaceMat));
      mand.position.set(side * 0.26, 0.38, 0.78);
      mand.rotation.x = Math.PI / 2;
      mand.rotation.z = side * 0.35;
      body.add(mand);

      for (let l = -1; l <= 1; l += 2) {
        const leg = reg(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.08), carapaceMat));
        leg.position.set(side * 0.55, 0.28, l * 0.28);
        leg.rotation.z = side * -0.45;
        body.add(leg);
      }
    }
    body.add(weaponPivot);
  } else if (kind === 'stalker') {
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
    const shroudMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.85, metalness: 0.08 });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 2.0,
    });

    const legs = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.85, 8), shroudMat));
    legs.position.y = 0.44;
    body.add(legs);

    const chest = reg(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.34), armorMat));
    chest.position.y = 1.15;
    body.add(chest);

    const core = reg(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.38), crimsonMat));
    core.position.y = 1.16;
    body.add(core);

    const skull = reg(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), armorMat));
    skull.position.y = 1.66;
    body.add(skull);

    const visor = reg(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.36), crimsonMat));
    visor.position.set(0, 1.68, 0.02);
    body.add(visor);

    weaponPivot.position.set(0.4, 1.32, 0);
    body.add(weaponPivot);

    const blade = reg(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.18), crimsonMat));
    blade.position.set(0, 0.25, 0.42);
    blade.rotation.x = Math.PI * 0.36;
    weaponPivot.add(blade);
  } else if (kind === 'wraith') {
    const obMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.25, metalness: 0.88 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.92 });
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xf43f5e,
      emissiveIntensity: 2.4,
    });

    const spire = reg(new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 4), obMat));
    spire.position.y = 1.25;
    spire.rotation.y = Math.PI / 4;
    body.add(spire);

    const crown = reg(new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), goldMat));
    crown.position.y = 2.15;
    body.add(crown);

    const ring1 = reg(new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.035, 8, 24), orbMat));
    ring1.position.y = 1.45;
    ring1.rotation.x = Math.PI / 3;
    weaponPivot.add(ring1);

    const ring2 = reg(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 24), goldMat));
    ring2.position.y = 1.45;
    ring2.rotation.y = Math.PI / 3;
    weaponPivot.add(ring2);

    body.add(weaponPivot);
  } else {
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.9 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.92 });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 2.6,
    });

    const skirt = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.82, 1.35, 8), obsidianMat));
    skirt.position.y = 0.7;
    body.add(skirt);

    const torso = reg(new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.72), obsidianMat));
    torso.position.y = 1.85;
    body.add(torso);

    const chestReactor = reg(new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat));
    chestReactor.position.set(0, 1.88, 0.36);
    body.add(chestReactor);

    for (const side of [-1, 1]) {
      const pylon = reg(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 4), goldMat));
      pylon.position.set(side * 0.86, 2.38, 0);
      pylon.rotation.z = side * -0.25;
      body.add(pylon);
    }

    const jackalHead = reg(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.56, 0.75), obsidianMat));
    jackalHead.position.set(0, 2.75, 0.12);
    body.add(jackalHead);

    for (const side of [-1, 1]) {
      const ear = reg(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.68, 4), goldMat));
      ear.position.set(side * 0.22, 3.25, -0.05);
      body.add(ear);

      const eye = reg(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.1), coreMat));
      eye.position.set(side * 0.16, 2.78, 0.48);
      body.add(eye);
    }

    weaponPivot.position.set(0.92, 1.95, 0.1);
    body.add(weaponPivot);
    const pole = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), goldMat));
    pole.position.set(0, 0.2, 0.5);
    pole.rotation.x = Math.PI * 0.32;
    weaponPivot.add(pole);

    const axeBlade = reg(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.58), coreMat));
    axeBlade.position.set(0, 1.05, 1.48);
    axeBlade.rotation.x = Math.PI * 0.32;
    weaponPivot.add(axeBlade);
  }

  return { root, body, weaponPivot, telegraphRing, hitMeshes };
}

export interface WorldObstacle {
  x: number;
  z: number;
  radius: number;
}

export interface WorldHackTower {
  id: string;
  name: string;
  effect: HackEffectId;
  position: THREE.Vector3;
  root: THREE.Group;
  core: THREE.Mesh;
  color: number;
  cooldownRemaining: number;
  activeRemaining: number;
}

export interface WorldProps {
  crimsonWalls: THREE.Mesh[];
  oasisRings: THREE.Mesh[];
  skyRings: THREE.Mesh[];
  pyramidCrystal: THREE.Mesh;
  motes: THREE.Points;
  obstacles: WorldObstacle[];
  randomObstacles: WorldObstacle[];
  randomLayout: THREE.Group;
  chests: Array<{
    id: string;
    group: THREE.Group;
    lid: THREE.Mesh;
    beacon: THREE.Mesh;
    position: THREE.Vector3;
    opened: boolean;
  }>;
  shrinePosition: THREE.Vector3;
  shrineRing: THREE.Mesh;
  hackTowers: WorldHackTower[];
}

export function buildWorldEnvironment(scene: THREE.Scene, textures: WorldTextures): WorldProps {
  const obstacles: WorldObstacle[] = [];

  // 1. Expansive Circuit-Desert Terrain
  const terrainGeo = new THREE.PlaneGeometry(240, 240, 108, 108);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.desertColor,
    emissiveMap: textures.desertEmissive,
    emissive: new THREE.Color(0xffb347),
    emissiveIntensity: 0.72,
    roughness: 0.85,
    metalness: 0.15,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Central Circuit Nexus + 4 Radial Causeways
  const nexusGroup = new THREE.Group();
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x151b2b,
    roughness: 0.38,
    metalness: 0.75,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.templeStone,
    roughness: 0.72,
    metalness: 0.22,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.24,
    metalness: 0.9,
  });
  const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

  const nexusBase = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 8.6, 0.24, 8), darkMetalMat);
  nexusBase.position.y = 0.04;
  nexusBase.receiveShadow = true;
  nexusGroup.add(nexusBase);

  const nexusRing = new THREE.Mesh(
    new THREE.RingGeometry(5.8, 6.25, 32),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide }),
  );
  nexusRing.rotation.x = -Math.PI / 2;
  nexusRing.position.y = 0.17;
  nexusGroup.add(nexusRing);

  // 4 Cardinal Causeway Stone & Circuit Walkways
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 18), stoneMat);
    walkway.position.set(Math.sin(ang) * 16, 0.05, Math.cos(ang) * 16);
    walkway.rotation.y = ang;
    walkway.receiveShadow = true;
    nexusGroup.add(walkway);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 17.5), cyanGlowMat);
    rail.position.set(Math.sin(ang) * 16 + Math.cos(ang) * 1.55, 0.13, Math.cos(ang) * 16 - Math.sin(ang) * 1.55);
    rail.rotation.y = ang;
    nexusGroup.add(rail);
  }
  scene.add(nexusGroup);

  // 3. NORTH LANDMARK: Stepped Tech-Pyramid & Twin Guardian Statues at (0, 0, -37)
  const pyrCenter = new THREE.Vector3(0, groundHeightAt(0, -37), -37);
  const pyrGroup = new THREE.Group();
  pyrGroup.position.copy(pyrCenter);

  const tiers = [
    { w: 12.5, h: 1.4, y: 0.7 },
    { w: 9.2, h: 1.5, y: 2.15 },
    { w: 6.0, h: 1.6, y: 3.7 },
    { w: 3.2, h: 2.2, y: 5.5 },
  ];
  for (const t of tiers) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), stoneMat);
    step.position.y = t.y;
    step.castShadow = true;
    step.receiveShadow = true;
    pyrGroup.add(step);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.18, 0.12, t.w + 0.18), goldMat);
    trim.position.y = t.y + t.h * 0.45;
    pyrGroup.add(trim);
  }
  obstacles.push({ x: 0, z: -37, radius: 6.4 });

  const pyramidCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.15, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.9,
      roughness: 0.1,
      clearcoat: 1.0,
    }),
  );
  pyramidCrystal.position.y = 8.4;
  pyrGroup.add(pyramidCrystal);

  // Twin Guardian Pylons flanking North Pyramid approach
  for (const side of [-1, 1]) {
    const gx = side * 8.5;
    const gz = -26;
    const gy = groundHeightAt(gx, gz);
    const guard = new THREE.Group();
    guard.position.set(gx, gy, gz);

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 2.0), stoneMat);
    base.position.y = 0.45;
    base.castShadow = true;
    guard.add(base);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 3.2, 6), darkMetalMat);
    body.position.y = 2.4;
    body.castShadow = true;
    guard.add(body);

    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.1, 4), goldMat);
    crown.position.y = 4.4;
    crown.rotation.y = Math.PI / 4;
    guard.add(crown);

    scene.add(guard);
    obstacles.push({ x: gx, z: gz, radius: 1.15 });
  }
  scene.add(pyrGroup);

  // 4. EAST LANDMARK: Cyber Oasis & Lotus Energy Pool at (28, 0, -18)
  const shrinePosition = new THREE.Vector3(28, 0, -18);
  const oasisGroup = new THREE.Group();
  oasisGroup.position.copy(shrinePosition);

  const oasisPool = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.6, 0.12, 24),
    new THREE.MeshPhysicalMaterial({
      color: 0x0891b2,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 1.0,
    }),
  );
  oasisPool.position.y = 0.05;
  oasisGroup.add(oasisPool);

  const oasisPad = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.8, 0.24, 16),
    darkMetalMat,
  );
  oasisPad.position.y = 0.12;
  oasisPad.receiveShadow = true;
  oasisGroup.add(oasisPad);

  const shrineRing = new THREE.Mesh(
    new THREE.RingGeometry(3.4, 3.85, 32),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide }),
  );
  shrineRing.rotation.x = -Math.PI / 2;
  shrineRing.position.y = 0.25;
  oasisGroup.add(shrineRing);

  const hackTowers: WorldHackTower[] = [];
  const hackTowerDefs: Array<{
    id: string;
    name: string;
    effect: HackEffectId;
    x: number;
    z: number;
    color: number;
  }> = [
    { id: 'soul-tap', name: 'Soul Tap Tower', effect: 'life_leech', x: 16, z: -16, color: 0xf472b6 },
    { id: 'biofeedback', name: 'Biofeedback Tower', effect: 'rapid_regen', x: 16, z: 16, color: 0x34d399 },
    { id: 'arc-node', name: 'Arc Node Tower', effect: 'chain_lightning', x: -16, z: 16, color: 0xa78bfa },
    { id: 'overclock', name: 'Overclock Tower', effect: 'overclock', x: -16, z: -16, color: 0xfbbf24 },
  ];
  hackTowerDefs.forEach((definition) => {
    const position = new THREE.Vector3(
      definition.x,
      groundHeightAt(definition.x, definition.z),
      definition.z,
    );
    const root = new THREE.Group();
    root.position.copy(position);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.55, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.32 }),
    );
    base.position.y = 0.2;
    base.castShadow = true;
    root.add(base);
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 2.5, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.3 }),
    );
    shaft.position.y = 1.55;
    shaft.castShadow = true;
    root.add(shaft);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color: definition.color,
        emissive: definition.color,
        emissiveIntensity: 1.8,
        metalness: 0.25,
        roughness: 0.18,
      }),
    );
    core.position.y = 2.8;
    root.add(core);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.9, 0.055, 8, 24),
      new THREE.MeshBasicMaterial({ color: definition.color }),
    );
    ring.position.y = 2.8;
    root.add(ring);
    scene.add(root);
    obstacles.push({ x: definition.x, z: definition.z, radius: 1.5 });
    hackTowers.push({
      ...definition,
      position,
      root,
      core,
      cooldownRemaining: 0,
      activeRemaining: 0,
    });
  });

  const oasisRings: THREE.Mesh[] = [];
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.5,
    roughness: 0.1,
    clearcoat: 1.0,
  });
  for (let c = 0; c < 6; c++) {
    const cAng = (c / 6) * Math.PI * 2;
    const rad = c === 0 ? 0 : 2.1;
    const h = c === 0 ? 3.1 : 1.7;
    const crys = new THREE.Mesh(new THREE.OctahedronGeometry(c === 0 ? 0.58 : 0.35, 0), crystalMat);
    crys.scale.set(0.8, h, 0.8);
    crys.position.set(Math.cos(cAng) * rad, h * 0.72, Math.sin(cAng) * rad);
    oasisGroup.add(crys);
  }

  // Curved crystalline arch over the oasis
  const oasisArch = new THREE.Mesh(
    new THREE.TorusGeometry(6.6, 0.32, 8, 28, Math.PI),
    darkMetalMat,
  );
  oasisArch.position.y = 0.2;
  oasisArch.rotation.y = Math.PI * 0.25;
  oasisGroup.add(oasisArch);

  const floatRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.6, 0.055, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
  );
  floatRing.rotation.x = Math.PI / 2;
  floatRing.position.y = 2.6;
  oasisGroup.add(floatRing);
  oasisRings.push(floatRing);
  scene.add(oasisGroup);

  // 5. WEST LANDMARK: Corrupted Crimson Data-Canyon at (-30, 0, -16)
  const riftGroup = new THREE.Group();
  riftGroup.position.set(-30, 0, -16);

  const fissureRing = new THREE.Mesh(
    new THREE.RingGeometry(2.5, 7.2, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  fissureRing.rotation.x = -Math.PI / 2;
  fissureRing.position.y = 0.06;
  riftGroup.add(fissureRing);

  const crimsonShardMat = new THREE.MeshStandardMaterial({
    color: 0x1f0c14,
    emissive: 0xe11d48,
    emissiveIntensity: 1.4,
    roughness: 0.22,
    metalness: 0.8,
  });
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.3;
    const dist = 6.2;
    const sx = Math.cos(ang) * dist;
    const sz = Math.sin(ang) * dist;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.2 + (i % 3) * 1.4, 5), crimsonShardMat);
    spire.position.set(sx, 2.0, sz);
    spire.rotation.z = Math.cos(ang) * 0.22;
    spire.rotation.x = -Math.sin(ang) * 0.22;
    spire.castShadow = true;
    riftGroup.add(spire);
    obstacles.push({ x: -30 + sx, z: -16 + sz, radius: 1.0 });
  }
  scene.add(riftGroup);

  // 6. SOUTH LANDMARK: Sunken Temple Colonnade & Holographic Outpost Banners at (0, 0, 31)
  const templeGroup = new THREE.Group();
  templeGroup.position.set(0, 0, 31);

  const templeFloor = new THREE.Mesh(new THREE.BoxGeometry(18, 0.2, 12), stoneMat);
  templeFloor.position.y = 0.06;
  templeFloor.receiveShadow = true;
  templeGroup.add(templeFloor);

  const bannerMat = new THREE.MeshBasicMaterial({
    map: textures.bannerHolo,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // 6 Fluted Ruined Temple Columns (with collision & banners)
  const colPositions: Array<[number, number, number]> = [
    [-6.5, -3.5, 5.2],
    [6.5, -3.5, 5.2],
    [-6.5, 3.5, 3.4], // broken half-column
    [6.5, 3.5, 5.2],
  ];
  for (const [cx, cz, ch] of colPositions) {
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.5), stoneMat);
    colBase.position.set(cx, 0.4, cz);
    colBase.castShadow = true;
    templeGroup.add(colBase);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, ch, 12), stoneMat);
    shaft.position.set(cx, 0.6 + ch * 0.5, cz);
    shaft.castShadow = true;
    templeGroup.add(shaft);

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 6, 16), cyanGlowMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(cx, 0.6 + ch * 0.72, cz);
    templeGroup.add(band);

    if (ch > 4.5) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.8), bannerMat);
      banner.position.set(cx, 3.3, cz + (cz < 0 ? 0.8 : -0.8));
      templeGroup.add(banner);
    }

    obstacles.push({ x: cx, z: 31 + cz, radius: 0.95 });
  }

  // Arch lintel spanning the back two intact columns
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.95, 1.4), stoneMat);
  lintel.position.set(0, 6.2, -3.5);
  lintel.castShadow = true;
  templeGroup.add(lintel);

  // Toppled fallen column lying diagonally
  const fallenCol = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 4.4, 10), stoneMat);
  fallenCol.position.set(-4.2, 0.6, 4.8);
  fallenCol.rotation.z = Math.PI / 2;
  fallenCol.rotation.y = 0.45;
  fallenCol.castShadow = true;
  templeGroup.add(fallenCol);

  scene.add(templeGroup);

  // 7. Towering Perimeter Cyber-Obelisks
  const obeliskMat = new THREE.MeshStandardMaterial({
    map: textures.obeliskGlyph,
    emissiveMap: textures.obeliskGlyph,
    emissive: new THREE.Color(0x22d3ee),
    emissiveIntensity: 0.55,
    roughness: 0.32,
    metalness: 0.7,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.18,
    metalness: 0.9,
  });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.55, metalness: 0.65 });

  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + 0.18;
    const radius = 50 + (i % 2) * 8;
    const ox = Math.cos(angle) * radius;
    const oz = Math.sin(angle) * radius;
    const oy = groundHeightAt(ox, oz);

    const obGroup = new THREE.Group();
    obGroup.position.set(ox, oy, oz);
    obGroup.lookAt(0, oy, 0);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 3.4), plinthMat);
    plinth.position.y = 0.65;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    obGroup.add(plinth);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.5, 13.5, 4), obeliskMat);
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 8.0;
    shaft.castShadow = true;
    obGroup.add(shaft);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.2, 4), capMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 15.8;
    obGroup.add(cap);

    scene.add(obGroup);
  }

  // 8. Floating Cyber Sky-Rings high above the central nexus
  const skyRings: THREE.Mesh[] = [];
  for (let r = 0; r < 2; r++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(14 + r * 6, 0.08, 8, 64),
      new THREE.MeshBasicMaterial({
        color: r === 0 ? 0x22d3ee : 0xfbbf24,
        transparent: true,
        opacity: 0.35,
      }),
    );
    ring.position.set(0, 19 + r * 4, 0);
    ring.rotation.x = Math.PI / 2 + (r === 0 ? 0.12 : -0.1);
    scene.add(ring);
    skyRings.push(ring);
  }

  // 9. Crimson Binary Rift Walls flanking the horizon
  const crimsonWalls: THREE.Mesh[] = [];
  const wallMat = new THREE.MeshBasicMaterial({
    map: textures.crimsonBinary,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  for (const arcAngle of [Math.PI * 0.15, Math.PI * 1.15]) {
    const wallGeo = new THREE.CylinderGeometry(64, 62, 22, 32, 1, true, arcAngle, Math.PI * 0.68);
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.y = 10.5;
    scene.add(wall);
    crimsonWalls.push(wall);
  }

  // 10. Distant Neon Megalopolis Skyline Towers beyond dunes
  const towerMat = new THREE.MeshStandardMaterial({
    map: textures.skyline,
    emissiveMap: textures.skyline,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.75,
    roughness: 0.4,
    metalness: 0.6,
  });
  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2;
    const dist = 86 + (i % 3) * 14;
    const h = 18 + ((i * 17) % 34);
    const w = 5 + ((i * 7) % 6);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), towerMat);
    tower.position.set(Math.cos(angle) * dist, h * 0.5 - 2, Math.sin(angle) * dist);
    tower.lookAt(0, tower.position.y, 0);
    scene.add(tower);
  }

  // 11. Instanced Basalt Rock Outcrops around outer dunes
  const rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x282321, roughness: 0.88, metalness: 0.15 });
  const rockCount = 28;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const ang = (i / rockCount) * Math.PI * 2 + 0.25;
    const r = 39 + (i % 3) * 6.5;
    const rx = Math.cos(ang) * r;
    const rz = Math.sin(ang) * r;
    dummy.position.set(rx, groundHeightAt(rx, rz) + 0.45, rz);
    dummy.rotation.set(i * 0.4, i * 0.9, 0);
    const s = 0.8 + (i % 5) * 0.25;
    dummy.scale.set(s * 1.2, s * 0.75, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.computeBoundingSphere();
  rocks.receiveShadow = true;
  rocks.castShadow = true;
  scene.add(rocks);

  // 12. Ancient Data-Chests placed at each distinct landmark
  const chestLocations: Array<[number, number]> = [
    [-28, -16], // West Crimson Rift
    [22, 22],   // Southeast Ruins
    [0, -24],   // North Tech-Pyramid Courtyard
    [0, 32],    // South Temple Altar
  ];
  const chests: WorldProps['chests'] = [];
  const chestBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.82 });
  const chestGoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.92 });

  chestLocations.forEach(([cx, cz], idx) => {
    const cy = groundHeightAt(cx, cz);
    const group = new THREE.Group();
    group.position.set(cx, cy, cz);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.85), chestBodyMat);
    base.position.y = 0.3;
    base.castShadow = true;
    group.add(base);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.9), chestGoldMat);
    trim.position.y = 0.56;
    group.add(trim);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.25, 0.88), chestGoldMat);
    lid.position.y = 0.72;
    lid.castShadow = true;
    group.add(lid);

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.42, 4.5, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    beacon.position.y = 2.3;
    group.add(beacon);

    scene.add(group);
    chests.push({
      id: `chest_${idx}`,
      group,
      lid,
      beacon,
      position: new THREE.Vector3(cx, cy, cz),
      opened: false,
    });
  });

  // 13. Ambient Drifting Golden/Cyan Energy Motes across the arena
  const moteCount = 160;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 90;
    motePos[i * 3 + 1] = 0.6 + Math.random() * 6.5;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      color: 0x67e8f9,
      size: 0.26,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(motes);

  // 14. Starry Night Sky Dome Stars
  const starGeo = new THREE.BufferGeometry();
  const starCount = 700;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 135;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 12;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.85, sizeAttenuation: true }),
  );
  scene.add(stars);

  const world: WorldProps = {
    crimsonWalls,
    oasisRings,
    skyRings,
    pyramidCrystal,
    motes,
    obstacles,
    randomObstacles: [],
    randomLayout: new THREE.Group(),
    chests,
    shrinePosition,
    shrineRing,
    hackTowers,
  };
  regenerateArenaLayout(scene, world);
  return world;
}

export function regenerateArenaLayout(scene: THREE.Scene, world: WorldProps): void {
  if (world.randomLayout.parent) {
    scene.remove(world.randomLayout);
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    world.randomLayout.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        geometries.add(object.geometry);
        const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
        meshMaterials.forEach((material) => materials.add(material));
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
  }
  world.obstacles = world.obstacles.filter((obstacle) => !world.randomObstacles.includes(obstacle));
  world.randomObstacles = [];
  world.randomLayout = new THREE.Group();

  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const crystalGeometry = new THREE.ConeGeometry(0.72, 2.4, 5);
  const rockMaterial = new THREE.MeshStandardMaterial({ color: 0x282321, roughness: 0.88, metalness: 0.15 });
  const crystalMaterial = new THREE.MeshStandardMaterial({
    color: 0x8b5e3c,
    emissive: 0x78350f,
    emissiveIntensity: 0.25,
    roughness: 0.48,
    metalness: 0.3,
  });
  const safeZones = [
    { x: 0, z: 0, radius: 17 },
    { x: 0, z: -37, radius: 12 },
    { x: 28, z: -18, radius: 12 },
    { x: -30, z: -16, radius: 12 },
    { x: 0, z: 31, radius: 13 },
    ...world.chests.map(({ position }) => ({ x: position.x, z: position.z, radius: 5 })),
  ];

  for (let i = 0; i < 18; i++) {
    let position: { x: number; z: number; radius: number } | null = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 19 + Math.random() * 23;
      const candidate = {
        x: Math.cos(angle) * distance,
        z: Math.sin(angle) * distance,
        radius: 1.0 + Math.random() * 0.65,
      };
      const overlapsSafeZone = safeZones.some(
        (zone) => Math.hypot(candidate.x - zone.x, candidate.z - zone.z) < candidate.radius + zone.radius,
      );
      const overlapsObstacle = world.obstacles.some(
        (obstacle) =>
          Math.hypot(candidate.x - obstacle.x, candidate.z - obstacle.z) <
          candidate.radius + obstacle.radius + 1.5,
      );
      const overlapsLayout = world.randomObstacles.some(
        (obstacle) =>
          Math.hypot(candidate.x - obstacle.x, candidate.z - obstacle.z) <
          candidate.radius + obstacle.radius + 1.5,
      );
      if (!overlapsSafeZone && !overlapsObstacle && !overlapsLayout) {
        position = candidate;
        break;
      }
    }
    if (!position) continue;

    const groundY = groundHeightAt(position.x, position.z);
    const feature = new THREE.Group();
    feature.position.set(position.x, groundY, position.z);
    feature.rotation.y = Math.random() * Math.PI * 2;

    const rock = new THREE.Mesh(rockGeometry, rockMaterial);
    rock.position.y = position.radius * 0.42;
    rock.scale.set(position.radius * 1.2, position.radius * 0.85, position.radius);
    rock.castShadow = true;
    rock.receiveShadow = true;
    feature.add(rock);

    if (Math.random() < 0.45) {
      const crystal = new THREE.Mesh(crystalGeometry, crystalMaterial);
      crystal.position.set(position.radius * 0.35, position.radius * 1.25, 0);
      crystal.rotation.z = (Math.random() - 0.5) * 0.35;
      crystal.castShadow = true;
      feature.add(crystal);
    }

    world.randomLayout.add(feature);
    world.randomObstacles.push(position);
    world.obstacles.push(position);
  }

  scene.add(world.randomLayout);
}

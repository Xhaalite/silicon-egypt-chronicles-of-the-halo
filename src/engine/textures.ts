import * as THREE from 'three';

export interface WorldTextures {
  desertColor: THREE.CanvasTexture;
  desertEmissive: THREE.CanvasTexture;
  obeliskGlyph: THREE.CanvasTexture;
  crimsonBinary: THREE.CanvasTexture;
  haloRing: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyline: THREE.CanvasTexture;
  faceColor: THREE.CanvasTexture;
  faceEmissive: THREE.CanvasTexture;
  templeStone: THREE.CanvasTexture;
  bannerHolo: THREE.CanvasTexture;
}

export function createWorldTextures(maxAnisotropy: number): WorldTextures {
  // 1. Circuit-Etched Desert Sand (Color + Emissive)
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 512;
  sandCanvas.height = 512;
  const sCtx = sandCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = 512;
  emCanvas.height = 512;
  const eCtx = emCanvas.getContext('2d')!;

  sCtx.fillStyle = '#241c18';
  sCtx.fillRect(0, 0, 512, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 28 + Math.floor(Math.random() * 30);
    sCtx.fillStyle = `rgba(${shade + 24}, ${shade + 10}, ${shade - 4}, 0.25)`;
    sCtx.fillRect(x, y, 2, 1.5);
  }

  const drawTrace = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width: number,
  ) => {
    sCtx.strokeStyle = color;
    sCtx.lineWidth = width;
    sCtx.beginPath();
    sCtx.moveTo(x1, y1);
    sCtx.lineTo(x2, y2);
    sCtx.stroke();

    eCtx.strokeStyle = color;
    eCtx.lineWidth = width;
    eCtx.beginPath();
    eCtx.moveTo(x1, y1);
    eCtx.lineTo(x2, y2);
    eCtx.stroke();
  };

  const drawNode = (x: number, y: number, r: number, color: string) => {
    sCtx.fillStyle = color;
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();

    eCtx.fillStyle = color;
    eCtx.beginPath();
    eCtx.arc(x, y, r, 0, Math.PI * 2);
    eCtx.fill();
  };

  for (let i = 0; i < 16; i++) {
    const step = i * 32;
    drawTrace(step, 0, step, 512, 'rgba(245, 178, 72, 0.22)', 1.5);
    drawTrace(0, step, 512, step, 'rgba(245, 178, 72, 0.18)', 1.5);
  }

  const tracePaths = [
    [64, 0, 64, 160, 128, 224, 128, 512],
    [192, 0, 192, 96, 256, 160, 256, 384, 320, 448, 320, 512],
    [384, 0, 384, 224, 448, 288, 448, 512],
    [0, 128, 160, 128, 224, 192, 512, 192],
    [0, 352, 224, 352, 288, 416, 512, 416],
  ];
  for (const pts of tracePaths) {
    for (let j = 0; j < pts.length - 2; j += 2) {
      drawTrace(pts[j], pts[j + 1], pts[j + 2], pts[j + 3], '#f6b347', 2.5);
      drawNode(pts[j], pts[j + 1], 4, '#ffd685');
    }
  }

  const desertColor = new THREE.CanvasTexture(sandCanvas);
  desertColor.colorSpace = THREE.SRGBColorSpace;
  desertColor.wrapS = THREE.RepeatWrapping;
  desertColor.wrapT = THREE.RepeatWrapping;
  desertColor.repeat.set(16, 16);
  desertColor.anisotropy = maxAnisotropy;

  const desertEmissive = new THREE.CanvasTexture(emCanvas);
  desertEmissive.colorSpace = THREE.SRGBColorSpace;
  desertEmissive.wrapS = THREE.RepeatWrapping;
  desertEmissive.wrapT = THREE.RepeatWrapping;
  desertEmissive.repeat.set(16, 16);
  desertEmissive.anisotropy = maxAnisotropy;

  // 2. Obelisk Glyph Texture
  const obCanvas = document.createElement('canvas');
  obCanvas.width = 256;
  obCanvas.height = 512;
  const oCtx = obCanvas.getContext('2d')!;
  oCtx.fillStyle = '#111827';
  oCtx.fillRect(0, 0, 256, 512);
  oCtx.strokeStyle = '#22d3ee';
  oCtx.lineWidth = 3;
  oCtx.strokeRect(18, 18, 220, 476);

  for (let y = 44; y < 470; y += 36) {
    oCtx.strokeStyle = y % 72 === 44 ? '#22d3ee' : '#e879f9';
    oCtx.lineWidth = 2.5;
    oCtx.beginPath();
    oCtx.moveTo(48, y);
    oCtx.lineTo(100, y);
    oCtx.lineTo(128, y + 14);
    oCtx.lineTo(156, y);
    oCtx.lineTo(208, y);
    oCtx.stroke();

    oCtx.fillStyle = '#67e8f9';
    oCtx.fillRect(122, y - 8, 12, 12);
  }
  const obeliskGlyph = new THREE.CanvasTexture(obCanvas);
  obeliskGlyph.colorSpace = THREE.SRGBColorSpace;
  obeliskGlyph.anisotropy = maxAnisotropy;

  // 3. Crimson Binary Digital Rain Wall Texture
  const binCanvas = document.createElement('canvas');
  binCanvas.width = 512;
  binCanvas.height = 512;
  const bCtx = binCanvas.getContext('2d')!;
  const grad = bCtx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(244, 63, 94, 0.02)');
  grad.addColorStop(0.35, 'rgba(225, 29, 72, 0.52)');
  grad.addColorStop(0.85, 'rgba(244, 63, 94, 0.78)');
  grad.addColorStop(1, 'rgba(251, 146, 60, 0.92)');
  bCtx.fillStyle = grad;
  bCtx.fillRect(0, 0, 512, 512);

  bCtx.font = 'bold 16px monospace';
  for (let col = 8; col < 512; col += 22) {
    for (let row = 20; row < 512; row += 24) {
      const bit = Math.random() > 0.5 ? '1' : '0';
      const alpha = 0.28 + Math.random() * 0.7;
      bCtx.fillStyle =
        Math.random() > 0.85 ? `rgba(255, 228, 230, ${alpha})` : `rgba(255, 110, 130, ${alpha})`;
      bCtx.fillText(bit, col, row);
    }
  }
  const crimsonBinary = new THREE.CanvasTexture(binCanvas);
  crimsonBinary.colorSpace = THREE.SRGBColorSpace;
  crimsonBinary.wrapS = THREE.RepeatWrapping;
  crimsonBinary.wrapT = THREE.RepeatWrapping;
  crimsonBinary.repeat.set(6, 1);
  crimsonBinary.anisotropy = maxAnisotropy;

  // 4. Halo Ring Texture
  const hCanvas = document.createElement('canvas');
  hCanvas.width = 256;
  hCanvas.height = 256;
  const hCtx = hCanvas.getContext('2d')!;
  hCtx.clearRect(0, 0, 256, 256);
  const rGrad = hCtx.createRadialGradient(128, 128, 56, 128, 128, 122);
  rGrad.addColorStop(0, 'rgba(255,255,255,0)');
  rGrad.addColorStop(0.45, 'rgba(103, 232, 249, 0.35)');
  rGrad.addColorStop(0.68, 'rgba(255, 255, 255, 0.98)');
  rGrad.addColorStop(0.82, 'rgba(34, 211, 238, 0.55)');
  rGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
  hCtx.fillStyle = rGrad;
  hCtx.beginPath();
  hCtx.arc(128, 128, 124, 0, Math.PI * 2);
  hCtx.fill();

  const haloRing = new THREE.CanvasTexture(hCanvas);
  haloRing.colorSpace = THREE.SRGBColorSpace;
  haloRing.anisotropy = maxAnisotropy;

  // 5. Contact Shadow Radial Texture
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  shGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.28)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shCanvas);

  // 6. Distant Skyline Texture
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 256;
  skyCanvas.height = 512;
  const skCtx = skyCanvas.getContext('2d')!;
  skCtx.fillStyle = '#0a0f1f';
  skCtx.fillRect(0, 0, 256, 512);
  for (let y = 24; y < 490; y += 18) {
    for (let x = 18; x < 238; x += 22) {
      if (Math.random() > 0.42) {
        const pick = Math.random();
        skCtx.fillStyle = pick > 0.65 ? '#22d3ee' : pick > 0.3 ? '#d946ef' : '#f59e0b';
        skCtx.fillRect(x, y, 12, 8);
      }
    }
  }
  const skyline = new THREE.CanvasTexture(skyCanvas);
  skyline.colorSpace = THREE.SRGBColorSpace;
  skyline.anisotropy = maxAnisotropy;

  // 7. Lifelike Stylized Princess Face Texture (Color + Emissive for Bright Blue Eyes)
  // Mapped onto sculpted head with u=0.5, v=0.5 at dead-center front (+Z)
  const fCanvas = document.createElement('canvas');
  fCanvas.width = 512;
  fCanvas.height = 512;
  const fCtx = fCanvas.getContext('2d')!;

  const feCanvas = document.createElement('canvas');
  feCanvas.width = 512;
  feCanvas.height = 512;
  const feCtx = feCanvas.getContext('2d')!;

  // Base warm natural skin tone with subtle face shading
  fCtx.fillStyle = '#efc0a0';
  fCtx.fillRect(0, 0, 512, 512);
  feCtx.fillStyle = '#000000';
  feCtx.fillRect(0, 0, 512, 512);

  // Soft facial contouring (forehead warmth, cheek blush, jaw shadow)
  const faceGlow = fCtx.createRadialGradient(256, 252, 18, 256, 260, 120);
  faceGlow.addColorStop(0, 'rgba(255, 224, 200, 0.55)');
  faceGlow.addColorStop(0.65, 'rgba(239, 192, 160, 0.15)');
  faceGlow.addColorStop(1, 'rgba(186, 122, 92, 0.35)');
  fCtx.fillStyle = faceGlow;
  fCtx.fillRect(120, 130, 272, 260);

  // Soft rosy cheek blush under eyes
  for (const side of [-1, 1]) {
    const cx = 256 + side * 42;
    const cy = 276;
    const blush = fCtx.createRadialGradient(cx, cy, 2, cx, cy, 22);
    blush.addColorStop(0, 'rgba(235, 118, 108, 0.34)');
    blush.addColorStop(1, 'rgba(235, 118, 108, 0)');
    fCtx.fillStyle = blush;
    fCtx.beginPath();
    fCtx.arc(cx, cy, 22, 0, Math.PI * 2);
    fCtx.fill();
  }

  // Expressive Eyes with Bright Electric Blue Irises
  const drawEye = (cx: number, cy: number, side: -1 | 1) => {
    // Upper eyelid shadow
    fCtx.fillStyle = 'rgba(145, 86, 68, 0.38)';
    fCtx.beginPath();
    fCtx.ellipse(cx, cy - 3, 21, 13, side * -0.08, Math.PI, Math.PI * 2);
    fCtx.fill();

    // Crisp white sclera
    fCtx.fillStyle = '#f8fafc';
    fCtx.beginPath();
    fCtx.ellipse(cx, cy, 17, 10.5, side * -0.07, 0, Math.PI * 2);
    fCtx.fill();

    // Bright Blue Iris (outer deep cobalt -> vivid electric blue -> icy sky inner glow)
    const irisGrad = fCtx.createRadialGradient(cx, cy, 1.5, cx, cy, 9.5);
    irisGrad.addColorStop(0, '#bae6fd');
    irisGrad.addColorStop(0.42, '#00b4ff');
    irisGrad.addColorStop(0.78, '#0284c7');
    irisGrad.addColorStop(1, '#0c4a6e');
    fCtx.fillStyle = irisGrad;
    fCtx.beginPath();
    fCtx.arc(cx, cy + 0.5, 9.2, 0, Math.PI * 2);
    fCtx.fill();

    // Emissive bright blue glow on iris
    const eGrad = feCtx.createRadialGradient(cx, cy, 1, cx, cy, 9.5);
    eGrad.addColorStop(0, '#7dd3fc');
    eGrad.addColorStop(0.55, '#0ea5e9');
    eGrad.addColorStop(1, '#000000');
    feCtx.fillStyle = eGrad;
    feCtx.beginPath();
    feCtx.arc(cx, cy + 0.5, 9.2, 0, Math.PI * 2);
    feCtx.fill();

    // Pupil
    fCtx.fillStyle = '#071324';
    fCtx.beginPath();
    fCtx.arc(cx, cy + 0.5, 3.6, 0, Math.PI * 2);
    fCtx.fill();

    // Crisp dual specular catchlights (makes eyes look alive!)
    fCtx.fillStyle = '#ffffff';
    fCtx.beginPath();
    fCtx.arc(cx - 3.2, cy - 3.0, 2.5, 0, Math.PI * 2);
    fCtx.fill();
    fCtx.beginPath();
    fCtx.arc(cx + 3.0, cy + 2.8, 1.3, 0, Math.PI * 2);
    fCtx.fill();

    // Dark expressive upper eyeliner & lashes
    fCtx.strokeStyle = '#1e1412';
    fCtx.lineWidth = 3.2;
    fCtx.lineCap = 'round';
    fCtx.beginPath();
    fCtx.moveTo(cx - 18 * side, cy + 2);
    fCtx.quadraticCurveTo(cx, cy - 13, cx + 19 * side, cy - 1);
    fCtx.stroke();

    // Subtle lower lash line
    fCtx.strokeStyle = 'rgba(42, 24, 20, 0.72)';
    fCtx.lineWidth = 1.6;
    fCtx.beginPath();
    fCtx.moveTo(cx - 14 * side, cy + 5);
    fCtx.quadraticCurveTo(cx, cy + 11, cx + 14 * side, cy + 5);
    fCtx.stroke();

    // Fiery copper-brown fierce eyebrow
    fCtx.strokeStyle = '#7c2d12';
    fCtx.lineWidth = 3.4;
    fCtx.beginPath();
    fCtx.moveTo(cx - 16 * side, cy - 15);
    fCtx.quadraticCurveTo(cx + 2 * side, cy - 22, cx + 17 * side, cy - 17);
    fCtx.stroke();
  };

  drawEye(226, 250, -1);
  drawEye(286, 250, 1);

  // Subtle sculpted nose bridge & nostrils shading
  fCtx.strokeStyle = 'rgba(155, 95, 70, 0.55)';
  fCtx.lineWidth = 2.0;
  fCtx.beginPath();
  fCtx.moveTo(252, 256);
  fCtx.lineTo(250, 278);
  fCtx.quadraticCurveTo(256, 283, 262, 278);
  fCtx.stroke();

  // Natural expressive mouth / lips
  fCtx.fillStyle = '#c87266';
  fCtx.beginPath();
  fCtx.moveTo(241, 300);
  fCtx.quadraticCurveTo(251, 295, 256, 298);
  fCtx.quadraticCurveTo(261, 295, 271, 300);
  fCtx.quadraticCurveTo(256, 307, 241, 300);
  fCtx.fill();

  fCtx.strokeStyle = '#6d302b';
  fCtx.lineWidth = 1.6;
  fCtx.beginPath();
  fCtx.moveTo(241, 300);
  fCtx.quadraticCurveTo(256, 302, 271, 300);
  fCtx.stroke();

  const faceColor = new THREE.CanvasTexture(fCanvas);
  faceColor.colorSpace = THREE.SRGBColorSpace;
  faceColor.anisotropy = maxAnisotropy;

  const faceEmissive = new THREE.CanvasTexture(feCanvas);
  faceEmissive.colorSpace = THREE.SRGBColorSpace;
  faceEmissive.anisotropy = maxAnisotropy;

  // 8. Temple Sandstone & Cyan Circuit Inlay Texture
  const stCanvas = document.createElement('canvas');
  stCanvas.width = 256;
  stCanvas.height = 256;
  const stCtx = stCanvas.getContext('2d')!;
  stCtx.fillStyle = '#3b3129';
  stCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    stCtx.strokeStyle = '#1f1914';
    stCtx.lineWidth = 3;
    stCtx.strokeRect(2, y + 2, 252, 60);
    stCtx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
    stCtx.lineWidth = 1.5;
    stCtx.beginPath();
    stCtx.moveTo(16, y + 32);
    stCtx.lineTo(240, y + 32);
    stCtx.stroke();
  }
  const templeStone = new THREE.CanvasTexture(stCanvas);
  templeStone.colorSpace = THREE.SRGBColorSpace;
  templeStone.wrapS = THREE.RepeatWrapping;
  templeStone.wrapT = THREE.RepeatWrapping;
  templeStone.repeat.set(2, 2);
  templeStone.anisotropy = maxAnisotropy;

  // 9. Holographic Bazaar / Temple Banner Texture
  const bnCanvas = document.createElement('canvas');
  bnCanvas.width = 128;
  bnCanvas.height = 256;
  const bnCtx = bnCanvas.getContext('2d')!;
  const bnGrad = bnCtx.createLinearGradient(0, 0, 0, 256);
  bnGrad.addColorStop(0, 'rgba(34, 211, 238, 0.85)');
  bnGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.55)');
  bnGrad.addColorStop(1, 'rgba(34, 211, 238, 0.08)');
  bnCtx.fillStyle = bnGrad;
  bnCtx.fillRect(0, 0, 128, 256);
  bnCtx.strokeStyle = '#e0f2fe';
  bnCtx.lineWidth = 3;
  bnCtx.strokeRect(12, 12, 104, 180);
  bnCtx.beginPath();
  bnCtx.moveTo(64, 36);
  bnCtx.lineTo(92, 92);
  bnCtx.lineTo(64, 148);
  bnCtx.lineTo(36, 92);
  bnCtx.closePath();
  bnCtx.stroke();
  const bannerHolo = new THREE.CanvasTexture(bnCanvas);
  bannerHolo.colorSpace = THREE.SRGBColorSpace;
  bannerHolo.anisotropy = maxAnisotropy;

  return {
    desertColor,
    desertEmissive,
    obeliskGlyph,
    crimsonBinary,
    haloRing,
    contactShadow,
    skyline,
    faceColor,
    faceEmissive,
    templeStone,
    bannerHolo,
  };
}

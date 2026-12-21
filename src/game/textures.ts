import * as THREE from 'three';

export interface ProceduralTextureSet {
  concreteFloor: THREE.CanvasTexture;
  concreteRoughness: THREE.CanvasTexture;
  cinderblockWall: THREE.CanvasTexture;
  cinderblockBump: THREE.CanvasTexture;
  plywood: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  ceilingTile: THREE.CanvasTexture;
  rubberMat: THREE.CanvasTexture;
  butcherBlock: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  pegboard: THREE.CanvasTexture;
  exitSign: THREE.CanvasTexture;
  stencilWall: THREE.CanvasTexture;
  graffitiGetOut: THREE.CanvasTexture;
  graffitiNoRules: THREE.CanvasTexture;
  graffitiXMarks: THREE.CanvasTexture;
  spraySplat: THREE.CanvasTexture;
  targetBullseye: THREE.CanvasTexture;
  crtStatic: THREE.CanvasTexture;
  crtCracked: THREE.CanvasTexture;
  floorStain: THREE.CanvasTexture;
  dummyFace: THREE.CanvasTexture;
  setAnisotropy: (value: number) => void;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createConcreteTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  ctx.fillStyle = '#5a5f66';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);

  const rand = seededRand(101);
  // Subtle troweled blotches
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 44;
    const shade = 72 + Math.floor(rand() * 38);
    ctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 5}, 0.14)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const rShade = 155 + Math.floor(rand() * 85);
    rctx.fillStyle = `rgba(${rShade}, ${rShade}, ${rShade}, 0.18)`;
    rctx.beginPath();
    rctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    rctx.fill();
  }

  // Fine aggregate speckle & scuff marks
  for (let i = 0; i < 2800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 2.4;
    const dark = rand() > 0.5;
    ctx.fillStyle = dark ? 'rgba(30,32,36,0.22)' : 'rgba(130,136,144,0.18)';
    ctx.fillRect(x, y, w, w);
  }

  // Expansion joint grid lines (2x2 concrete slabs)
  ctx.strokeStyle = 'rgba(28, 30, 34, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(140, 145, 152, 0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2 + 3, 0);
  ctx.lineTo(size / 2 + 3, size);
  ctx.moveTo(0, size / 2 + 3);
  ctx.lineTo(size, size / 2 + 3);
  ctx.stroke();

  // Dark tire/boot scuffs
  ctx.strokeStyle = 'rgba(32, 34, 38, 0.16)';
  for (let i = 0; i < 16; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 18 + rand() * 48;
    const ang = rand() * Math.PI * 2;
    ctx.lineWidth = 2 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  return {
    map: configureTexture(colorCanvas, 4, 4.4, true, anisotropy),
    roughness: configureTexture(roughCanvas, 4, 4.4, false, anisotropy),
  };
}

function createCinderblockTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const width = 512;
  const height = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bctx = bumpCanvas.getContext('2d')!;

  // Mortar bed
  ctx.fillStyle = '#4e535a';
  ctx.fillRect(0, 0, width, height);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, width, height);

  const rand = seededRand(202);
  const rows = 8;
  const cols = 4;
  const blockW = width / cols;
  const blockH = height / rows;
  const mortar = 5;

  for (let r = 0; r < rows; r++) {
    const offsetX = r % 2 === 0 ? 0 : blockW / 2;
    for (let c = -1; c <= cols; c++) {
      const x = c * blockW + offsetX + mortar * 0.5;
      const y = r * blockH + mortar * 0.5;
      const bw = blockW - mortar;
      const bh = blockH - mortar;

      const tone = 118 + Math.floor((rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${tone}, ${tone + 3}, ${tone + 6})`;
      ctx.fillRect(x, y, bw, bh);

      const bTone = 190 + Math.floor((rand() - 0.5) * 35);
      bctx.fillStyle = `rgb(${bTone}, ${bTone}, ${bTone})`;
      bctx.fillRect(x, y, bw, bh);

      // Subtle porous speckles per block
      for (let s = 0; s < 32; s++) {
        const sx = x + rand() * bw;
        const sy = y + rand() * bh;
        const alpha = 0.08 + rand() * 0.1;
        ctx.fillStyle = rand() > 0.4 ? `rgba(55,58,64,${alpha})` : `rgba(175,180,188,${alpha})`;
        ctx.fillRect(sx, sy, 2 + rand() * 3, 2);
      }

      // Highlight top bevel of block
      ctx.fillStyle = 'rgba(210, 214, 220, 0.16)';
      ctx.fillRect(x, y, bw, 3);
      // Shadow bottom edge
      ctx.fillStyle = 'rgba(30, 32, 36, 0.2)';
      ctx.fillRect(x, y + bh - 3, bw, 3);
    }
  }

  return {
    map: configureTexture(colorCanvas, 3, 1.5, true, anisotropy),
    bump: configureTexture(bumpCanvas, 3, 1.5, false, anisotropy),
  };
}

function createPlywoodTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8b6e4e';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(303);
  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.09) * 6 + Math.sin(y * 0.025) * 10;
    const tone = Math.floor(wave + (rand() - 0.5) * 14);
    ctx.fillStyle = `rgb(${139 + tone}, ${110 + tone * 0.8}, ${78 + tone * 0.6})`;
    ctx.fillRect(0, y, size, 2);
  }

  // Board seams
  ctx.strokeStyle = 'rgba(48, 35, 22, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.stroke();

  // Knot marks
  for (let i = 0; i < 4; i++) {
    const kx = 24 + rand() * (size - 48);
    const ky = 24 + rand() * (size - 48);
    ctx.fillStyle = 'rgba(65, 44, 24, 0.35)';
    ctx.beginPath();
    ctx.ellipse(kx, ky, 8 + rand() * 6, 4 + rand() * 3, rand() * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(canvas, 4, 1, true, anisotropy);
}

function createHazardStripeTexture(anisotropy: number): THREE.CanvasTexture {
  const width = 256;
  const height = 64;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d99b1e';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#1b1d21';
  const stripeW = 32;
  for (let x = -height; x < width + height; x += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x + stripeW, height);
    ctx.lineTo(x + stripeW + height, 0);
    ctx.lineTo(x + height, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Slight wear
  const rand = seededRand(404);
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,240,200,0.08)';
    ctx.fillRect(rand() * width, rand() * height, 2 + rand() * 6, 1 + rand() * 3);
  }

  return configureTexture(canvas, 8, 1, true, anisotropy);
}

function createCeilingTileTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(505);
  // Subtle ribbed industrial metal decking
  const ribs = 8;
  const ribW = size / ribs;
  for (let i = 0; i < ribs; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#363b44' : '#262a31';
    ctx.fillRect(i * ribW, 0, ribW * 0.55, size);
    ctx.fillStyle = '#1d2026';
    ctx.fillRect(i * ribW + ribW * 0.55, 0, ribW * 0.45, size);
  }

  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = `rgba(255,255,255,${rand() * 0.03})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return configureTexture(canvas, 6, 6, true, anisotropy);
}

function createRubberMatTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#202328';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(606);
  for (let i = 0; i < 1600; i++) {
    const shade = 26 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 4}, 0.55)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  // Interlocking diamond bumps
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  const step = 32;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      ctx.save();
      ctx.translate(x + step / 2, y + step / 2);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -2, 10, 4);
      ctx.restore();
    }
  }

  return configureTexture(canvas, 3, 2, true, anisotropy);
}

function createButcherBlockTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rand = seededRand(707);
  const strips = 10;
  const stripH = size / strips;
  for (let i = 0; i < strips; i++) {
    const baseR = 132 + Math.floor((rand() - 0.5) * 32);
    const baseG = 92 + Math.floor((rand() - 0.5) * 24);
    const baseB = 56 + Math.floor((rand() - 0.5) * 18);
    ctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
    ctx.fillRect(0, i * stripH, size, stripH);

    // Grain lines
    for (let g = 0; g < 6; g++) {
      ctx.fillStyle = `rgba(55, 34, 16, ${0.08 + rand() * 0.08})`;
      ctx.fillRect(0, i * stripH + rand() * stripH, size, 1.5);
    }

    ctx.fillStyle = 'rgba(35, 22, 12, 0.35)';
    ctx.fillRect(0, i * stripH, size, 1);
  }

  return configureTexture(canvas, 2, 1, true, anisotropy);
}

function createCrateWoodTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const rand = seededRand(808);
  ctx.fillStyle = '#9a7a52';
  ctx.fillRect(0, 0, size, size);

  const planks = 5;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const delta = Math.floor((rand() - 0.5) * 22);
    ctx.fillStyle = `rgb(${154 + delta}, ${122 + delta * 0.8}, ${82 + delta * 0.6})`;
    ctx.fillRect(0, p * plankH + 1, size, plankH - 2);

    ctx.fillStyle = 'rgba(42, 30, 16, 0.55)';
    ctx.fillRect(0, p * plankH, size, 2);
  }

  // Diagonal shipping brace + border frame
  ctx.strokeStyle = '#755a39';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, size - 22, size - 22);
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(20, size - 20);
  ctx.lineTo(size - 20, 20);
  ctx.stroke();

  // Subtle corner nails
  ctx.fillStyle = '#2c2f34';
  const nailPts = [
    [16, 16],
    [size - 16, 16],
    [16, size - 16],
    [size - 16, size - 16],
  ];
  for (const [nx, ny] of nailPts) {
    ctx.beginPath();
    ctx.arc(nx, ny, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(canvas, 1, 1, true, anisotropy);
}

function createPegboardTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d333b';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#121519';
  const spacing = 16;
  for (let y = spacing / 2; y < size; y += spacing) {
    for (let x = spacing / 2; x < size; x += spacing) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return configureTexture(canvas, 3, 1.2, true, anisotropy);
}

function createExitSignTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0d1912';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#1c3b29';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 128, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createStencilWallTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 192);
  ctx.fillStyle = 'rgba(232, 169, 44, 0.88)';
  ctx.font = 'bold 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BAY 01', 256, 74);

  ctx.fillStyle = 'rgba(220, 224, 230, 0.72)';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('EYE PROTECTION REQUIRED', 256, 138);

  // Subtle distressed scratch gaps
  const rand = seededRand(909);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(rand() * 512, rand() * 192, 2 + rand() * 8, 1 + rand() * 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createGraffitiTexture(
  anisotropy: number,
  variant: 'getout' | 'norules' | 'xmarks',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(variant === 'getout' ? 1101 : variant === 'norules' ? 1202 : 1303);

  ctx.clearRect(0, 0, 512, 256);

  if (variant === 'getout') {
    // Crimson dripping panic spray text
    ctx.save();
    ctx.translate(256, 120);
    ctx.rotate(-0.07);
    ctx.fillStyle = 'rgba(176, 30, 26, 0.88)';
    ctx.font = 'bold 92px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GET OUT', 0, 0);
    ctx.restore();

    // Paint drips
    ctx.fillStyle = 'rgba(160, 24, 22, 0.78)';
    for (let i = 0; i < 18; i++) {
      const dx = 65 + rand() * 380;
      const dy = 135 + rand() * 20;
      const len = 18 + rand() * 68;
      const w = 3 + rand() * 5;
      ctx.fillRect(dx, dy, w, len);
      ctx.beginPath();
      ctx.arc(dx + w / 2, dy + len, w * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    // Splatter specks
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(180, 32, 28, ${0.2 + rand() * 0.4})`;
      ctx.beginPath();
      ctx.arc(rand() * 512, rand() * 256, 1.5 + rand() * 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'norules') {
    ctx.save();
    ctx.translate(256, 118);
    ctx.rotate(0.06);
    ctx.strokeStyle = 'rgba(235, 178, 36, 0.92)';
    ctx.lineWidth = 7;
    ctx.font = 'bold 76px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(20, 22, 26, 0.55)';
    ctx.fillText('RUN NOW', 5, 5);
    ctx.fillStyle = 'rgba(240, 190, 42, 0.9)';
    ctx.fillText('RUN NOW', 0, 0);
    ctx.restore();

    // Aggressive slash lines underneath
    ctx.strokeStyle = 'rgba(218, 45, 38, 0.85)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(58, 175);
    ctx.lineTo(448, 152);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(88, 192);
    ctx.lineTo(422, 176);
    ctx.stroke();

    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(240, 190, 42, ${0.18 + rand() * 0.35})`;
      ctx.beginPath();
      ctx.arc(rand() * 512, rand() * 256, 1.5 + rand() * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Tall scratch/X graffiti + smeared cyan/white streaks
    ctx.strokeStyle = 'rgba(38, 198, 218, 0.82)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(75, 42);
    ctx.lineTo(192, 210);
    ctx.moveTo(195, 38);
    ctx.lineTo(68, 214);
    ctx.stroke();

    // Circle around second X
    ctx.strokeStyle = 'rgba(220, 52, 46, 0.82)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(365, 128, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(318, 82);
    ctx.lineTo(412, 174);
    ctx.moveTo(414, 82);
    ctx.lineTo(316, 174);
    ctx.stroke();

    for (let i = 0; i < 110; i++) {
      const cyan = rand() > 0.5;
      ctx.fillStyle = cyan
        ? `rgba(38, 198, 218, ${0.18 + rand() * 0.3})`
        : `rgba(200, 44, 38, ${0.18 + rand() * 0.32})`;
      ctx.beginPath();
      ctx.arc(rand() * 512, rand() * 256, 1.5 + rand() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createSpraySplatTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(1404);

  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 54);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.58)');
  grad.addColorStop(0.85, 'rgba(255,255,255,0.14)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 36; i++) {
    const a = rand() * Math.PI * 2;
    const d = 14 + rand() * 44;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + rand() * 0.55})`;
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1 + rand() * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createTargetBullseyeTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8b392';
  ctx.fillRect(0, 0, size, size);

  const rings: [number, string][] = [
    [118, '#1b1d22'],
    [94, '#e6dcc8'],
    [70, '#c0322b'],
    [46, '#e6dcc8'],
    [24, '#c0322b'],
  ];
  for (const [r, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distress scuffs from prior knife throws
  const rand = seededRand(1505);
  ctx.strokeStyle = 'rgba(20, 18, 16, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const x = 60 + rand() * 136;
    const y = 60 + rand() * 136;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 3);
    ctx.lineTo(x + 6, y + 3);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createCrtTexture(anisotropy: number, cracked: boolean): THREE.CanvasTexture {
  const width = 256;
  const height = 192;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(cracked ? 1607 : 1606);

  ctx.fillStyle = '#18242c';
  ctx.fillRect(0, 0, width, height);

  // Subtle scanline TV static
  for (let y = 0; y < height; y += 3) {
    for (let x = 0; x < width; x += 6) {
      const v = cracked ? 20 + Math.floor(rand() * 55) : 55 + Math.floor(rand() * 130);
      ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 12})`;
      ctx.fillRect(x, y, 6, 2);
    }
  }

  if (cracked) {
    // Spiderweb screen crack
    const cx = 132;
    const cy = 94;
    ctx.fillStyle = 'rgba(5, 8, 10, 0.8)';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(220, 236, 245, 0.9)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + rand() * 0.25;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 140, cy + Math.sin(a) * 120);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createFloorStainTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(1707);

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 112);
  grad.addColorStop(0, 'rgba(30, 18, 16, 0.72)');
  grad.addColorStop(0.55, 'rgba(42, 24, 20, 0.42)');
  grad.addColorStop(1, 'rgba(42, 24, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Drag smears
  ctx.strokeStyle = 'rgba(24, 14, 14, 0.45)';
  for (let i = 0; i < 7; i++) {
    ctx.lineWidth = 4 + rand() * 8;
    ctx.beginPath();
    ctx.moveTo(80 + rand() * 96, 80 + rand() * 96);
    ctx.lineTo(40 + rand() * 176, 40 + rand() * 176);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createDummyFaceTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c4a982';
  ctx.fillRect(0, 0, size, size);

  // Subtle fabric weave
  const rand = seededRand(1808);
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(60,42,24,0.1)' : 'rgba(235,215,180,0.08)';
    ctx.fillRect(rand() * size, rand() * size, 3, 2);
  }

  // Stitched X eyes
  ctx.strokeStyle = '#1b1d20';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const drawX = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r);
    ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  };
  drawX(42, 48, 10);
  drawX(86, 48, 10);

  // Stitched crooked mouth
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(38, 86);
  ctx.quadraticCurveTo(64, 96, 90, 82);
  ctx.stroke();
  for (let x = 44; x <= 84; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, 82);
    ctx.lineTo(x + 2, 95);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createProceduralTextures(initialAnisotropy: number): ProceduralTextureSet {
  const concrete = createConcreteTextures(initialAnisotropy);
  const block = createCinderblockTextures(initialAnisotropy);
  const plywood = createPlywoodTexture(initialAnisotropy);
  const hazardStripe = createHazardStripeTexture(initialAnisotropy);
  const ceilingTile = createCeilingTileTexture(initialAnisotropy);
  const rubberMat = createRubberMatTexture(initialAnisotropy);
  const butcherBlock = createButcherBlockTexture(initialAnisotropy);
  const crateWood = createCrateWoodTexture(initialAnisotropy);
  const pegboard = createPegboardTexture(initialAnisotropy);
  const exitSign = createExitSignTexture(initialAnisotropy);
  const stencilWall = createStencilWallTexture(initialAnisotropy);
  const graffitiGetOut = createGraffitiTexture(initialAnisotropy, 'getout');
  const graffitiNoRules = createGraffitiTexture(initialAnisotropy, 'norules');
  const graffitiXMarks = createGraffitiTexture(initialAnisotropy, 'xmarks');
  const spraySplat = createSpraySplatTexture(initialAnisotropy);
  const targetBullseye = createTargetBullseyeTexture(initialAnisotropy);
  const crtStatic = createCrtTexture(initialAnisotropy, false);
  const crtCracked = createCrtTexture(initialAnisotropy, true);
  const floorStain = createFloorStainTexture(initialAnisotropy);
  const dummyFace = createDummyFaceTexture(initialAnisotropy);

  const all: THREE.CanvasTexture[] = [
    concrete.map,
    concrete.roughness,
    block.map,
    block.bump,
    plywood,
    hazardStripe,
    ceilingTile,
    rubberMat,
    butcherBlock,
    crateWood,
    pegboard,
    exitSign,
    stencilWall,
    graffitiGetOut,
    graffitiNoRules,
    graffitiXMarks,
    spraySplat,
    targetBullseye,
    crtStatic,
    crtCracked,
    floorStain,
    dummyFace,
  ];

  return {
    concreteFloor: concrete.map,
    concreteRoughness: concrete.roughness,
    cinderblockWall: block.map,
    cinderblockBump: block.bump,
    plywood,
    hazardStripe,
    ceilingTile,
    rubberMat,
    butcherBlock,
    crateWood,
    pegboard,
    exitSign,
    stencilWall,
    graffitiGetOut,
    graffitiNoRules,
    graffitiXMarks,
    spraySplat,
    targetBullseye,
    crtStatic,
    crtCracked,
    floorStain,
    dummyFace,
    setAnisotropy(value: number) {
      for (const tex of all) {
        tex.anisotropy = value;
        tex.needsUpdate = true;
      }
    },
    dispose() {
      for (const tex of all) {
        tex.dispose();
      }
    },
  };
}

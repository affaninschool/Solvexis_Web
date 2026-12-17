import * as THREE from 'three';

export interface HeroTextures {
  road: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  brushedMetalBump: THREE.CanvasTexture;
  solar: THREE.CanvasTexture;
  busSign: THREE.CanvasTexture;
  busLivery: THREE.CanvasTexture;
  stationFascia: THREE.CanvasTexture;
  routeMap: THREE.CanvasTexture;
  buildingOffice: THREE.CanvasTexture;
  buildingOfficeEmissive: THREE.CanvasTexture;
  buildingBrick: THREE.CanvasTexture;
  buildingBrickEmissive: THREE.CanvasTexture;
  buildingBlue: THREE.CanvasTexture;
  buildingBlueEmissive: THREE.CanvasTexture;
  buildingRetail: THREE.CanvasTexture;
  roadVoltPad: THREE.CanvasTexture;
  rfidBadge: THREE.CanvasTexture;
  totemScreen: THREE.CanvasTexture;
  rfidReaderScreen: THREE.CanvasTexture;
  awningStriped: THREE.CanvasTexture;
  headlightBeam: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  pidCanvas: HTMLCanvasElement;
  pidCtx: CanvasRenderingContext2D;
  pidTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich weathered asphalt base
  ctx.fillStyle = '#232830';
  ctx.fillRect(0, 0, 1024, 512);

  // Fine mineral aggregate speckle
  for (let i = 0; i < 8500; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 19341.123) % 1;
    const px = Math.abs(x) * 1024;
    const py = Math.abs(y) * 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(8,10,14,0.22)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Realistic tire wear grooves on both lanes
  const drawWear = (y0: number, h: number) => {
    const grad = ctx.createLinearGradient(0, y0, 0, y0 + h);
    grad.addColorStop(0, 'rgba(12,14,18,0)');
    grad.addColorStop(0.5, 'rgba(10,12,16,0.28)');
    grad.addColorStop(1, 'rgba(12,14,18,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, 1024, h);
  };
  drawWear(85, 110);
  drawWear(305, 115);

  // Dedicated Emerald Eco-Cycle / Transit Shoulder Lane along near edge
  ctx.fillStyle = 'rgba(16, 185, 129, 0.20)';
  ctx.fillRect(0, 26, 1024, 34);
  ctx.fillStyle = '#34D399';
  ctx.fillRect(0, 60, 1024, 4);

  // Outer crisp white edge lines
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 14, 1024, 8);
  ctx.fillRect(0, 490, 1024, 8);

  // Center double amber-gold divider
  ctx.fillStyle = '#FBBF24';
  for (let x = 16; x < 1024; x += 128) {
    ctx.fillRect(x, 245, 72, 7);
    ctx.fillRect(x, 260, 72, 7);
  }

  // Subtle dashed lane arrows
  ctx.fillStyle = 'rgba(241, 245, 249, 0.36)';
  for (let x = 140; x < 1024; x += 512) {
    ctx.fillRect(x, 148, 54, 10);
    ctx.beginPath();
    ctx.moveTo(x + 54, 138);
    ctx.lineTo(x + 82, 153);
    ctx.lineTo(x + 54, 168);
    ctx.closePath();
    ctx.fill();

    ctx.fillRect(x + 220, 368, 54, 10);
    ctx.beginPath();
    ctx.moveTo(x + 220, 358);
    ctx.lineTo(x + 192, 373);
    ctx.lineTo(x + 220, 388);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSidewalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#A8B3C2';
  ctx.fillRect(0, 0, 512, 512);

  // Modular architectural concrete paver tiles with crisp seams
  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const tone = ((x / step + y / step) % 2 === 0 ? 186 : 178) + ((x * 7 + y * 13) % 7);
      ctx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 9})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }

  // Subtle surface mineral texture
  for (let i = 0; i < 2500; i++) {
    const px = Math.abs((Math.sin(i * 31.7) * 9123.4) % 1) * 512;
    const py = Math.abs((Math.sin(i * 93.1) * 4821.9) % 1) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(30,41,59,0.06)';
    ctx.fillRect(px, py, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 2.5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSolarPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#091E54');
  grad.addColorStop(0.5, '#123A94');
  grad.addColorStop(1, '#081845');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const cols = 6;
  const rows = 6;
  const cellW = 512 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW;
      const y = r * cellH;
      const pad = 4;

      ctx.fillStyle = (r + c) % 2 === 0 ? '#1342A6' : '#0E3385';
      ctx.fillRect(x + pad, y + pad, cellW - pad * 2, cellH - pad * 2);

      ctx.fillStyle = 'rgba(191, 219, 254, 0.25)';
      for (let fy = 12; fy < cellH - 8; fy += 10) {
        ctx.fillRect(x + pad, y + fy, cellW - pad * 2, 1);
      }

      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(x + cellW * 0.3, y + pad, 2.2, cellH - pad * 2);
      ctx.fillRect(x + cellW * 0.7, y + pad, 2.2, cellH - pad * 2);

      // Monocrystalline PERC corner chamfers (diamond grid signature)
      ctx.fillStyle = '#E2E8F0';
      const cut = 8;
      [
        [x + pad, y + pad],
        [x + cellW - pad - cut, y + pad],
        [x + pad, y + cellH - pad - cut],
        [x + cellW - pad - cut, y + cellH - pad - cut],
      ].forEach(([cx, cy]) => {
        ctx.fillRect(cx, cy, cut, cut);
      });
    }
  }

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 10;
  ctx.strokeRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoadBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const px = Math.abs((Math.sin(i * 19.31) * 43758.5) % 1) * 512;
    const py = Math.abs((Math.sin(i * 91.73) * 19341.2) % 1) * 512;
    const shade = i % 3 === 0 ? 175 : 70;
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(px, py, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSidewalkBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, 512, 512);
  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      ctx.fillStyle = '#CFCFCF';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 2.5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGrassTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4B8E42';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle mown turf striping
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = (x / 64) % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(10,30,10,0.055)';
    ctx.fillRect(x, 0, 64, 512);
  }

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bCtx = b.getContext('2d')!;
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9000; i++) {
    const px = Math.abs((Math.sin(i * 41.7) * 58231.1) % 1) * 512;
    const py = Math.abs((Math.sin(i * 67.3) * 19421.7) % 1) * 512;
    ctx.fillStyle = i % 3 === 0 ? '#65A852' : '#3B7534';
    ctx.fillRect(px, py, 2, 4);
    bCtx.fillStyle = i % 2 === 0 ? '#C8C8C8' : '#404040';
    bCtx.fillRect(px, py, 2, 4);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(22, 22);
  map.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(22, 22);
  bump.anisotropy = maxAnisotropy;
  return { map, bump };
}

export function createBrushedMetalBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const tone = 112 + Math.round(Math.abs(Math.sin(y * 17.3) * 32));
    ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBusDestinationTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070B12';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(18, 18, 114, 92);
  ctx.fillStyle = '#0B0F17';
  ctx.font = 'bold 48px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('24A', 75, 65);

  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SOLVEXIS EXPRESS', 148, 50);

  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('EV HYBRID · RFID ROUTE 24A', 148, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBusLiveryTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Vibrant teal-to-emerald body livery gradient
  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#0F766E');
  grad.addColorStop(0.55, '#0D9488');
  grad.addColorStop(1, '#0284C7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Sweeping dynamic diagonal energy ribbons (amber-gold & bright cyan)
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(0, 175);
  ctx.lineTo(420, 145);
  ctx.lineTo(640, 42);
  ctx.lineTo(1024, 22);
  ctx.lineTo(1024, 62);
  ctx.lineTo(660, 82);
  ctx.lineTo(435, 184);
  ctx.lineTo(0, 212);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.moveTo(0, 214);
  ctx.lineTo(440, 186);
  ctx.lineTo(665, 86);
  ctx.lineTo(1024, 68);
  ctx.lineTo(1024, 96);
  ctx.lineTo(680, 114);
  ctx.lineTo(455, 212);
  ctx.lineTo(0, 236);
  ctx.closePath();
  ctx.fill();

  // Lower charcoal protective skirt trim
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 230, 1024, 26);

  // Bold "24A" Emblem badge
  ctx.fillStyle = '#FBBF24';
  ctx.fillRect(38, 36, 134, 96);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.strokeRect(38, 36, 134, 96);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('24A', 105, 86);

  // Clean Crisp Branding Typography
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SOLVEXIS', 194, 72);

  ctx.fillStyle = '#FEF08A';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('SMART STATION · RFID TRANSIT', 196, 114);

  // Decorative green leaf/eco lightning bars near rear
  ctx.fillStyle = '#34D399';
  ctx.fillRect(790, 146, 180, 32);
  ctx.fillStyle = '#064E3B';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('CLEAN EV FLEET', 804, 164);

  // Realistic vertical coachwork panel seam joints & access hatch lines
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 2;
  [215, 430, 645, 860].forEach((sx) => {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 230);
    ctx.stroke();
  });
  ctx.strokeRect(465, 148, 120, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createStationFasciaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 1024, 128);

  // Gold & emerald architectural accent trim
  ctx.fillStyle = '#10B981';
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 116, 1024, 12);

  // Bay number square
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(22, 22, 120, 84);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BAY 1', 82, 66);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SOLVEXIS SMART STATION', 164, 54);

  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 21px monospace';
  ctx.fillText('SOLAR + STEPVOLT + OFFLINE RFID TELEMETRY', 166, 94);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBuildingTexturePair(
  wallBase: string,
  spandrelColor: string,
  glassDark: string,
  glassLight: string,
  cols: number,
  rows: number,
  seed: number,
  maxAnisotropy: number
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const cColor = document.createElement('canvas');
  cColor.width = 512;
  cColor.height = 512;
  const ctx = cColor.getContext('2d')!;

  const cEmissive = document.createElement('canvas');
  cEmissive.width = 512;
  cEmissive.height = 512;
  const eCtx = cEmissive.getContext('2d')!;

  ctx.fillStyle = wallBase;
  ctx.fillRect(0, 0, 512, 512);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);

  const cellW = 512 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    // Horizontal concrete/aluminum floor slab spandrel band
    ctx.fillStyle = spandrelColor;
    ctx.fillRect(0, r * cellH, 512, 10);

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + 9;
      const wy = r * cellH + 16;
      const ww = cellW - 18;
      const wh = cellH - 24;

      // Deterministic pseudo-random lit vs sky-reflecting office window
      const h = Math.abs(Math.sin((r * 17 + c * 31 + seed) * 12.9898) * 43758.5453) % 1;
      const isLit = h > 0.56;

      // Recessed sill shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      const gGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      if (isLit) {
        gGrad.addColorStop(0, '#475569');
        gGrad.addColorStop(1, '#334155');
        eCtx.fillStyle = h > 0.8 ? '#FDE68A' : '#BAE6FD';
        eCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      } else {
        gGrad.addColorStop(0, glassLight);
        gGrad.addColorStop(1, glassDark);
      }
      ctx.fillStyle = gGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Crisp mullion vertical divider
      ctx.fillStyle = spandrelColor;
      ctx.fillRect(wx + ww * 0.48, wy, 3, wh);

      // Subtle diagonal sky specular reflection highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + ww * 0.42, wy);
      ctx.lineTo(wx, wy + wh * 0.65);
      ctx.closePath();
      ctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(cColor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(cEmissive);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  return { map, emissiveMap };
}

export function createRetailStorefrontTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 512, 192);

  // Three warm illuminated commercial bays
  for (let i = 0; i < 3; i++) {
    const bx = 18 + i * 164;
    const g = ctx.createLinearGradient(bx, 24, bx, 174);
    g.addColorStop(0, i === 1 ? '#E0F2FE' : '#FEF3C7');
    g.addColorStop(1, i === 1 ? '#38BDF8' : '#F59E0B');
    ctx.fillStyle = g;
    ctx.fillRect(bx, 24, 144, 150);

    // Door mullions
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 6;
    ctx.strokeRect(bx, 24, 144, 150);
    ctx.beginPath();
    ctx.moveTo(bx + 72, 24);
    ctx.lineTo(bx + 72, 174);
    ctx.stroke();

    // Sign header band
    ctx.fillStyle = i === 0 ? '#10B981' : i === 1 ? '#0284C7' : '#EA580C';
    ctx.fillRect(bx, 24, 144, 24);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRouteMapTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(14, 14, 484, 228);

  ctx.fillStyle = '#10B981';
  ctx.fillRect(24, 24, 464, 34);
  ctx.fillStyle = '#052E16';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('SOLVEXIS SMART STATION · ROUTE 24A', 36, 47);

  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(54, 128);
  ctx.lineTo(185, 128);
  ctx.lineTo(256, 92);
  ctx.lineTo(355, 92);
  ctx.lineTo(456, 128);
  ctx.stroke();

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(54, 178);
  ctx.lineTo(456, 178);
  ctx.stroke();

  const stops = [
    { x: 54, y: 128, label: 'CITY GATE', active: false },
    { x: 185, y: 128, label: 'JNV CAMPUS', active: false },
    { x: 256, y: 92, label: 'SOLVEXIS', active: true },
    { x: 355, y: 92, label: 'TECH PARK', active: false },
    { x: 456, y: 128, label: 'CENTRAL', active: false },
  ];

  stops.forEach((s) => {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.active ? 10 : 7, 0, Math.PI * 2);
    ctx.fillStyle = s.active ? '#FBBF24' : '#E2E8F0';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = s.active ? '#10B981' : '#0F172A';
    ctx.stroke();

    ctx.fillStyle = s.active ? '#FBBF24' : '#94A3B8';
    ctx.font = s.active ? 'bold 13px monospace' : '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(s.label, s.x, s.y - 16);
  });

  ctx.fillStyle = '#94A3B8';
  ctx.font = '13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('LOCAL WIFI: Solvexis-Station   |   OFFLINE RFID READY', 28, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(8, 12, 18, 0.62)');
  grad.addColorStop(0.55, 'rgba(8, 12, 18, 0.26)');
  grad.addColorStop(1, 'rgba(8, 12, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function drawPidScreen(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  statusTitle: string,
  statusAccent: string,
  etaText: string,
  powerWatts: string
) {
  ctx.fillStyle = '#090D12';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 512, 54);

  ctx.fillStyle = '#34D399';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SOLVEXIS LIVE PID', 22, 34);

  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(powerWatts, 490, 34);

  ctx.fillStyle = '#161E29';
  ctx.fillRect(18, 70, 476, 114);
  ctx.strokeStyle = statusAccent;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 70, 476, 114);

  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(32, 86, 86, 82);
  ctx.fillStyle = '#090D12';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('24A', 75, 138);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(statusTitle, 136, 116);

  ctx.fillStyle = statusAccent;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(etaText, 136, 154);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '15px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ESP8266 SOFT-AP · STEPVOLT + SUNTRACK', 22, 224);

  texture.needsUpdate = true;
}

export function createRoadVoltPadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181C22';
  ctx.fillRect(0, 0, 512, 256);

  // Molded rubber edge bevels
  ctx.fillStyle = '#2B313B';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillRect(0, 238, 512, 18);

  // 4 High-visibility amber-yellow kinetic grip pads with chevron ribs
  for (let i = 0; i < 4; i++) {
    const x = 32 + i * 120;
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(x, 30, 88, 196);

    ctx.fillStyle = '#FDE047';
    for (let ry = 42; ry < 210; ry += 32) {
      ctx.fillRect(x + 8, ry, 72, 12);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRfidBadgeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#071B24';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  const glow = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  glow.addColorStop(0, '#67E8F9');
  glow.addColorStop(0.55, '#06B6D4');
  glow.addColorStop(1, '#0F172A');
  ctx.strokeStyle = glow;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.strokeStyle = '#ECFEFF';
  ctx.lineCap = 'round';
  [18, 30, 42].forEach((r, idx) => {
    ctx.lineWidth = 5 - idx * 0.6;
    ctx.beginPath();
    ctx.arc(64, 64, r, -Math.PI * 0.35, Math.PI * 0.35);
    ctx.stroke();
  });

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(52, 64, 6, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTotemScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0B121B';
  ctx.fillRect(0, 0, 256, 512);

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(14, 18, 228, 56);
  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('BAY 01 · 24A', 28, 54);

  // Clean horizontal telemetry rows
  for (let i = 0; i < 6; i++) {
    const y = 104 + i * 58;
    ctx.fillStyle = '#13202F';
    ctx.fillRect(18, y, 220, 42);
    ctx.fillStyle = i === 0 ? '#34D399' : '#38BDF8';
    ctx.fillRect(28, y + 12, i % 2 === 0 ? 150 : 112, 8);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(28, y + 26, 84, 5);
  }

  ctx.fillStyle = '#0EA5E9';
  ctx.fillRect(18, 464, 220, 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRfidReaderScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#061518';
  ctx.fillRect(0, 0, 256, 384);

  ctx.strokeStyle = '#10B981';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 232, 360);

  // Wireless wave arc symbol at top
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 5;
  [22, 38, 54].forEach((r) => {
    ctx.beginPath();
    ctx.arc(128, 118, r, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
  });

  // Glowing horizontal status bars
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < 3 ? '#34D399' : '#67E8F9';
    ctx.fillRect(42, 162 + i * 42, 172, 20);
  }

  ctx.fillStyle = '#A7F3D0';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RFID TAP', 128, 344);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createStripedAwningTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const stripes = 8;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#FEF3C7';
    ctx.fillRect(i * sw, 0, sw, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHeadlightBeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(207, 250, 254, 0.85)');
  grad.addColorStop(0.25, 'rgba(103, 232, 249, 0.42)');
  grad.addColorStop(0.58, 'rgba(56, 189, 248, 0.12)');
  grad.addColorStop(0.86, 'rgba(56, 189, 248, 0.02)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAllHeroTextures(maxAnisotropy: number): HeroTextures {
  const road = createRoadTexture(maxAnisotropy);
  const roadBump = createRoadBumpTexture(maxAnisotropy);
  const sidewalk = createSidewalkTexture(maxAnisotropy);
  const sidewalkBump = createSidewalkBumpTexture(maxAnisotropy);
  const grassTex = createGrassTextures(maxAnisotropy);
  const brushedMetalBump = createBrushedMetalBumpTexture(maxAnisotropy);
  const solar = createSolarPanelTexture(maxAnisotropy);
  const busSign = createBusDestinationTexture(maxAnisotropy);
  const busLivery = createBusLiveryTexture(maxAnisotropy);
  const stationFascia = createStationFasciaTexture(maxAnisotropy);
  const routeMap = createRouteMapTexture(maxAnisotropy);
  const roadVoltPad = createRoadVoltPadTexture(maxAnisotropy);
  const rfidBadge = createRfidBadgeTexture(maxAnisotropy);
  const totemScreen = createTotemScreenTexture(maxAnisotropy);
  const rfidReaderScreen = createRfidReaderScreenTexture(maxAnisotropy);
  const awningStriped = createStripedAwningTexture(maxAnisotropy);
  const headlightBeam = createHeadlightBeamTexture();

  const officeTex = createBuildingTexturePair(
    '#ECEEF2',
    '#475569',
    '#2B5884',
    '#93C5FD',
    6,
    6,
    11,
    maxAnisotropy
  );
  const brickTex = createBuildingTexturePair(
    '#D98057',
    '#7C2D12',
    '#1E3A5F',
    '#93C5FD',
    5,
    5,
    47,
    maxAnisotropy
  );
  const blueTex = createBuildingTexturePair(
    '#8AB4D8',
    '#475569',
    '#1E3A5F',
    '#BFDBFE',
    4,
    3,
    29,
    maxAnisotropy
  );
  const buildingRetail = createRetailStorefrontTexture(maxAnisotropy);
  const contactShadow = createContactShadowTexture();

  const pidCanvas = document.createElement('canvas');
  pidCanvas.width = 512;
  pidCanvas.height = 256;
  const pidCtx = pidCanvas.getContext('2d')!;
  const pidTexture = new THREE.CanvasTexture(pidCanvas);
  pidTexture.colorSpace = THREE.SRGBColorSpace;
  pidTexture.anisotropy = maxAnisotropy;

  drawPidScreen(pidCtx, pidTexture, 'BUS 24A EN ROUTE', '#38BDF8', 'SCANNING RFID...', '12.4W NET');

  return {
    road,
    roadBump,
    sidewalk,
    sidewalkBump,
    grass: grassTex.map,
    grassBump: grassTex.bump,
    brushedMetalBump,
    solar,
    busSign,
    busLivery,
    stationFascia,
    routeMap,
    buildingOffice: officeTex.map,
    buildingOfficeEmissive: officeTex.emissiveMap,
    buildingBrick: brickTex.map,
    buildingBrickEmissive: brickTex.emissiveMap,
    buildingBlue: blueTex.map,
    buildingBlueEmissive: blueTex.emissiveMap,
    buildingRetail,
    roadVoltPad,
    rfidBadge,
    totemScreen,
    rfidReaderScreen,
    awningStriped,
    headlightBeam,
    contactShadow,
    pidCanvas,
    pidCtx,
    pidTexture,
    dispose: () => {
      road.dispose();
      roadBump.dispose();
      sidewalk.dispose();
      sidewalkBump.dispose();
      grassTex.map.dispose();
      grassTex.bump.dispose();
      brushedMetalBump.dispose();
      solar.dispose();
      busSign.dispose();
      busLivery.dispose();
      stationFascia.dispose();
      routeMap.dispose();
      officeTex.map.dispose();
      officeTex.emissiveMap.dispose();
      brickTex.map.dispose();
      brickTex.emissiveMap.dispose();
      blueTex.map.dispose();
      blueTex.emissiveMap.dispose();
      buildingRetail.dispose();
      roadVoltPad.dispose();
      rfidBadge.dispose();
      totemScreen.dispose();
      rfidReaderScreen.dispose();
      awningStriped.dispose();
      headlightBeam.dispose();
      contactShadow.dispose();
      pidTexture.dispose();
    },
  };
}

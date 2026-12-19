import * as THREE from 'three';

export interface ProceduralTextureSet {
  trackBed: THREE.CanvasTexture;
  trackBedBump: THREE.CanvasTexture;
  trackBedRough: THREE.CanvasTexture;
  platformConcrete: THREE.CanvasTexture;
  platformBump: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  trainRoof: THREE.CanvasTexture;
  trainRoofBump: THREE.CanvasTexture;
  trainTeal: THREE.CanvasTexture;
  trainCoral: THREE.CanvasTexture;
  trainNavy: THREE.CanvasTexture;
  trainSideBump: THREE.CanvasTexture;
  trainSideRough: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  rampDeck: THREE.CanvasTexture;
  coinFace: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  sunGlow: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  buildingRoughness: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeRng(seedInit: number): () => number {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  options: { repeatX?: number; repeatY?: number; srgb?: boolean; wrap?: boolean } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (options.wrap !== false) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.needsUpdate = true;
  return tex;
}

function createTrackBedMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const size = 1024;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);

  ctx.fillStyle = '#5c554d';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#ececec'; // Rough crushed granite
  rctx.fillRect(0, 0, size, size);

  const rand = makeRng(1337);
  // Dense layered crushed granite stones with real depth & specular grit
  for (let i = 0; i < 20000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 2.2 + rand() * 7.5;
    const h = 2.0 + rand() * 6.5;
    const base = 58 + Math.floor(rand() * 88);
    const warm = Math.floor(rand() * 14);
    ctx.fillStyle = `rgb(${base + warm}, ${base + Math.floor(warm * 0.5)}, ${base - Math.floor(warm * 0.4)})`;
    ctx.fillRect(x, y, w, h);

    const bumpVal = 65 + Math.floor(rand() * 175);
    bctx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
    bctx.fillRect(x, y, w, h);

    if (i % 6 === 0) {
      rctx.fillStyle = `rgb(${195 + Math.floor(rand() * 45)},${195 + Math.floor(rand() * 45)},${195 + Math.floor(rand() * 45)})`;
      rctx.fillRect(x, y, w, h);
    }
  }

  // Creosote timber sleepers with wood grain, splits, and rusty iron tie plates
  const sleeperCount = 10;
  const spacing = size / sleeperCount;
  for (let i = 0; i < sleeperCount; i++) {
    const y = i * spacing + 24;
    // Ambient occlusion shadow under sleeper edges
    ctx.fillStyle = 'rgba(12,10,8,0.52)';
    ctx.fillRect(68, y + 6, size - 136, 54);
    bctx.fillStyle = '#141414';
    bctx.fillRect(68, y + 4, size - 136, 56);

    const g = ctx.createLinearGradient(0, y, 0, y + 46);
    g.addColorStop(0, '#5a4433');
    g.addColorStop(0.28, '#463325');
    g.addColorStop(0.75, '#3b2b1f');
    g.addColorStop(1, '#2b1f16');
    ctx.fillStyle = g;
    ctx.fillRect(72, y, size - 144, 46);

    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(72, y, size - 144, 46);
    rctx.fillStyle = '#d4d4d4';
    rctx.fillRect(72, y, size - 144, 46);

    // Fine wood grain striations
    for (let s = 0; s < 14; s++) {
      const sy = y + 3 + rand() * 40;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,220,180,0.08)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(76, sy, size - 152, 1.8);
      bctx.fillStyle = rand() > 0.5 ? '#b0b0b0' : '#dadada';
      bctx.fillRect(76, sy, size - 152, 1.5);
    }

    // Weathered cast-iron tie plates & rail clips
    for (const px of [186, size - 252]) {
      ctx.fillStyle = '#332924';
      ctx.fillRect(px, y + 2, 66, 42);
      ctx.fillStyle = '#5c3c29'; // Iron oxide rust tint
      ctx.fillRect(px + 6, y + 5, 54, 36);
      // Fastener bolts
      ctx.fillStyle = '#7f8994';
      ctx.fillRect(px + 8, y + 7, 10, 10);
      ctx.fillRect(px + 48, y + 7, 10, 10);
      ctx.fillRect(px + 8, y + 29, 10, 10);
      ctx.fillRect(px + 48, y + 29, 10, 10);

      bctx.fillStyle = '#f2f2f2';
      bctx.fillRect(px, y + 2, 66, 42);
      rctx.fillStyle = '#787878'; // Mild metallic sheen on plates
      rctx.fillRect(px, y + 2, 66, 42);
    }
  }

  // Realistic center lubricant/brake-dust sheen strip
  const oil = ctx.createLinearGradient(size * 0.25, 0, size * 0.75, 0);
  oil.addColorStop(0, 'rgba(18,14,10,0)');
  oil.addColorStop(0.5, 'rgba(18,14,10,0.34)');
  oil.addColorStop(1, 'rgba(18,14,10,0)');
  ctx.fillStyle = oil;
  ctx.fillRect(size * 0.25, 0, size * 0.5, size);

  const oilRough = rctx.createLinearGradient(size * 0.3, 0, size * 0.7, 0);
  oilRough.addColorStop(0, 'rgba(90,90,90,0)');
  oilRough.addColorStop(0.5, 'rgba(90,90,90,0.45)');
  oilRough.addColorStop(1, 'rgba(90,90,90,0)');
  rctx.fillStyle = oilRough;
  rctx.fillRect(size * 0.3, 0, size * 0.4, size);

  return {
    map: finalizeTexture(c, anisotropy, { repeatX: 1, repeatY: 6 }),
    bump: finalizeTexture(bc, anisotropy, { repeatX: 1, repeatY: 6, srgb: false }),
    rough: finalizeTexture(rc, anisotropy, { repeatX: 1, repeatY: 6, srgb: false }),
  };
}

function createPlatformMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#c8c2b7';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#b4b4b4';
  bctx.fillRect(0, 0, 512, 512);

  const rand = makeRng(4201);
  // Subtle aggregate pitting & sunlit wear mottling
  for (let i = 0; i < 9000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 166 + Math.floor(rand() * 56);
    ctx.fillStyle = `rgba(${v}, ${v - 4}, ${v - 11}, 0.28)`;
    const s = 1 + rand() * 3.5;
    ctx.fillRect(x, y, s, s);
    const bv = 135 + Math.floor(rand() * 75);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, s, s);
  }

  // Broad poured weather stains
  for (let i = 0; i < 12; i++) {
    const gx = rand() * 512;
    const gy = rand() * 512;
    const gr = 35 + rand() * 90;
    const stain = ctx.createRadialGradient(gx, gy, 5, gx, gy, gr);
    stain.addColorStop(0, 'rgba(65,60,52,0.14)');
    stain.addColorStop(1, 'rgba(65,60,52,0)');
    ctx.fillStyle = stain;
    ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }

  // Recessed expansion joints
  ctx.strokeStyle = 'rgba(58, 52, 46, 0.58)';
  ctx.lineWidth = 4;
  bctx.strokeStyle = '#303030';
  bctx.lineWidth = 5;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(0, i);
    bctx.lineTo(512, i);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i, 512);
    bctx.stroke();
  }

  return {
    map: finalizeTexture(c, anisotropy, { repeatX: 2, repeatY: 6 }),
    bump: finalizeTexture(bc, anisotropy, { repeatX: 2, repeatY: 6, srgb: false }),
  };
}

function createBrickWallMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(1024, 512);
  const [bc, bctx] = makeCanvas(1024, 512);

  // Weathered mortar bed
  ctx.fillStyle = '#6f655c';
  ctx.fillRect(0, 0, 1024, 512);
  bctx.fillStyle = '#242424';
  bctx.fillRect(0, 0, 1024, 512);

  const brickH = 26;
  const brickW = 68;
  const rand = makeRng(9001);

  for (let row = 0; row < 512 / brickH + 1; row++) {
    const y = row * brickH;
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let col = -1; col < 1024 / brickW + 1; col++) {
      const x = col * brickW + offset;
      const shade = Math.floor((rand() - 0.5) * 42);
      const r = 138 + shade;
      const g = 74 + Math.floor(shade * 0.55);
      const b = 56 + Math.floor(shade * 0.45);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + 3, y + 3, brickW - 6, brickH - 6);

      // Subtle top edge highlight
      ctx.fillStyle = 'rgba(255,220,195,0.12)';
      ctx.fillRect(x + 3, y + 3, brickW - 6, 3);
      // Surface bump variation per brick
      const bv = 165 + Math.floor(rand() * 68);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + 3, y + 3, brickW - 6, brickH - 6);
    }
  }

  // Realistic urban soot & moisture weathering from bottom & top coping
  const topGrime = ctx.createLinearGradient(0, 0, 0, 96);
  topGrime.addColorStop(0, 'rgba(28,24,22,0.58)');
  topGrime.addColorStop(1, 'rgba(28,24,22,0)');
  ctx.fillStyle = topGrime;
  ctx.fillRect(0, 0, 1024, 96);

  const botGrime = ctx.createLinearGradient(0, 390, 0, 512);
  botGrime.addColorStop(0, 'rgba(30,36,28,0)');
  botGrime.addColorStop(1, 'rgba(28,36,26,0.55)');
  ctx.fillStyle = botGrime;
  ctx.fillRect(0, 390, 1024, 122);

  // Subtle sun-faded street mural painted onto the brick (lets mortar show through!)
  ctx.save();
  ctx.globalAlpha = 0.56;
  const mg = ctx.createLinearGradient(120, 180, 920, 400);
  mg.addColorStop(0, '#0f766e');
  mg.addColorStop(0.35, '#d97706');
  mg.addColorStop(0.7, '#dc2626');
  mg.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.moveTo(90, 360);
  ctx.lineTo(240, 195);
  ctx.lineTo(410, 265);
  ctx.lineTo(590, 175);
  ctx.lineTo(790, 240);
  ctx.lineTo(940, 200);
  ctx.lineTo(920, 390);
  ctx.lineTo(110, 395);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,22,28,0.65)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.restore();

  return {
    map: finalizeTexture(c, anisotropy, { repeatX: 2, repeatY: 1 }),
    bump: finalizeTexture(bc, anisotropy, { repeatX: 2, repeatY: 1, srgb: false }),
  };
}

function createTrainSideBumpAndRough(anisotropy: number): {
  bump: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
} {
  const [bc, bctx] = makeCanvas(1024, 512);
  const [rc, rctx] = makeCanvas(1024, 512);

  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 1024, 512);
  rctx.fillStyle = '#606060'; // Satin painted metal body
  rctx.fillRect(0, 0, 1024, 512);

  // Deep recessed door seams
  const doorPositions = [110, 452, 794];
  for (const dx of doorPositions) {
    bctx.fillStyle = '#404040';
    bctx.fillRect(dx - 6, 70, 132, 370);
    bctx.fillStyle = '#b4b4b4';
    bctx.fillRect(dx, 74, 58, 362);
    bctx.fillRect(dx + 62, 74, 58, 362);
    // Glass door windows: ultra-smooth glossy reflection!
    bctx.fillStyle = '#686868';
    bctx.fillRect(dx + 10, 106, 38, 132);
    bctx.fillRect(dx + 72, 106, 38, 132);
    rctx.fillStyle = '#181818';
    rctx.fillRect(dx + 10, 106, 38, 132);
    rctx.fillRect(dx + 72, 106, 38, 132);
  }

  // Passenger windows recessed with glossy glass
  for (const wx of [265, 610]) {
    bctx.fillStyle = '#383838';
    bctx.beginPath();
    bctx.roundRect(wx, 112, 152, 120, 14);
    bctx.fill();
    rctx.fillStyle = '#141414';
    rctx.beginPath();
    rctx.roundRect(wx + 8, 120, 136, 104, 10);
    rctx.fill();
  }

  // Lower corrugated steel flutes
  for (let y = 385; y < 445; y += 10) {
    bctx.fillStyle = '#e0e0e0';
    bctx.fillRect(0, y, 1024, 4);
    bctx.fillStyle = '#505050';
    bctx.fillRect(0, y + 4, 1024, 4);
  }

  // Matte lower undercarriage grime band
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 444, 1024, 68);

  return {
    bump: finalizeTexture(bc, anisotropy, { wrap: false, srgb: false }),
    rough: finalizeTexture(rc, anisotropy, { wrap: false, srgb: false }),
  };
}

function createTrainSideTexture(
  anisotropy: number,
  bodyColor: string,
  darkBody: string,
  stripeColor: string,
  accentColor: string,
  artLabel: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);

  // Dark weathered stainless undercarriage skirt
  ctx.fillStyle = '#252e3a';
  ctx.fillRect(0, 0, 1024, 512);

  // Brushed metallic painted shell gradient
  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 445);
  bodyGrad.addColorStop(0, '#eef3f7');
  bodyGrad.addColorStop(0.08, bodyColor);
  bodyGrad.addColorStop(0.66, bodyColor);
  bodyGrad.addColorStop(0.88, darkBody);
  bodyGrad.addColorStop(1, '#1a2330');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, 1024, 445);

  // Subtle vertical brushed aluminum streaks
  const rand = makeRng(artLabel.charCodeAt(0) * 97);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(rand() * 1024, 0, 2 + rand() * 3, 445);
  }

  // Metallic upper rain gutter & pinstripe
  ctx.fillStyle = '#d7e0e8';
  ctx.fillRect(0, 0, 1024, 30);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(0, 30, 1024, 6);

  // Racing livery band
  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 310, 1024, 42);
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 352, 1024, 16);

  // Corrugation ribs along lower stainless skirt
  for (let y = 385; y < 445; y += 10) {
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(0, y, 1024, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(0, y + 4, 1024, 3);
  }

  // Lower track dust weathering gradient
  const dust = ctx.createLinearGradient(0, 390, 0, 512);
  dust.addColorStop(0, 'rgba(62,48,38,0)');
  dust.addColorStop(1, 'rgba(46,35,28,0.62)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 390, 1024, 122);

  // Sliding brushed-steel metro doors with rubber gasket seams
  const doorPositions = [110, 452, 794];
  for (const dx of doorPositions) {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(dx - 7, 68, 134, 376);
    const dg = ctx.createLinearGradient(dx, 70, dx + 120, 440);
    dg.addColorStop(0, '#eef2f6');
    dg.addColorStop(0.5, '#cbd5e1');
    dg.addColorStop(1, '#94a3b8');
    ctx.fillStyle = dg;
    ctx.fillRect(dx, 74, 58, 362);
    ctx.fillRect(dx + 62, 74, 58, 362);
    // Rubber center gasket
    ctx.fillStyle = '#111827';
    ctx.fillRect(dx + 58, 74, 4, 362);

    // Reflective sky-tinted door glass
    const wg = ctx.createLinearGradient(dx, 104, dx, 240);
    wg.addColorStop(0, '#8dd0f5');
    wg.addColorStop(0.38, '#28527a');
    wg.addColorStop(0.62, '#13273d');
    wg.addColorStop(1, '#091522');
    ctx.fillStyle = '#182230';
    ctx.fillRect(dx + 8, 103, 42, 138);
    ctx.fillRect(dx + 70, 103, 42, 138);
    ctx.fillStyle = wg;
    ctx.fillRect(dx + 10, 106, 38, 132);
    ctx.fillRect(dx + 72, 106, 38, 132);
    // Diagonal sky reflection sheen
    ctx.fillStyle = 'rgba(255,250,235,0.28)';
    ctx.fillRect(dx + 15, 112, 8, 96);
    ctx.fillRect(dx + 77, 112, 8, 96);
  }

  // Panoramic recessed passenger windows with interior silhouettes
  for (const wx of [265, 610]) {
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.roundRect(wx - 2, 110, 156, 124, 15);
    ctx.fill();

    const wg = ctx.createLinearGradient(wx, 116, wx, 228);
    wg.addColorStop(0, '#bce7fc');
    wg.addColorStop(0.32, '#4078a8');
    wg.addColorStop(0.55, '#193554');
    wg.addColorStop(1, '#0d1d30');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.roundRect(wx + 8, 120, 136, 104, 10);
    ctx.fill();

    // Subtle interior warm overhead strip reflection
    ctx.fillStyle = 'rgba(255,244,214,0.22)';
    ctx.fillRect(wx + 18, 134, 116, 10);
    // Slanted specular cloud reflection
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(wx + 24, 120);
    ctx.lineTo(wx + 60, 120);
    ctx.lineTo(wx + 28, 224);
    ctx.lineTo(wx + 10, 224);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp stenciled transit numbering
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '800 46px "Barlow Condensed", sans-serif';
  ctx.fillText(artLabel, 266, 294);
  ctx.fillText(artLabel, 612, 294);

  // Rivet seam lines
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.fillRect(0, 62, 1024, 3);
  for (let rx = 20; rx < 1024; rx += 32) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(rx, 54, 4, 4);
  }

  return finalizeTexture(c, anisotropy, { wrap: false });
}

function createTrainRoofMaps(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 22) {
    ctx.fillStyle = '#bac3cc';
    ctx.fillRect(x, 0, 8, 512);
    ctx.fillStyle = '#79838e';
    ctx.fillRect(x + 8, 0, 6, 512);
    bctx.fillStyle = '#dcdcdc';
    bctx.fillRect(x, 0, 8, 512);
    bctx.fillStyle = '#383838';
    bctx.fillRect(x + 8, 0, 6, 512);
  }

  // Welded transverse seams & soot accumulation
  for (let y = 0; y < 512; y += 128) {
    ctx.fillStyle = 'rgba(30,36,44,0.5)';
    ctx.fillRect(0, y, 512, 6);
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, y, 512, 7);
  }

  // Textured non-slip maintenance walkway
  ctx.fillStyle = '#3f4750';
  ctx.fillRect(190, 0, 132, 512);
  ctx.fillStyle = '#e6ad1e';
  ctx.fillRect(190, 0, 7, 512);
  ctx.fillRect(315, 0, 7, 512);

  return {
    map: finalizeTexture(c, anisotropy, { repeatX: 1, repeatY: 2 }),
    bump: finalizeTexture(bc, anisotropy, { repeatX: 1, repeatY: 2, srgb: false }),
  };
}

function createHazardStripeTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#e9edf2';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#d63329';
  for (let x = -128; x < 640; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x - 16, 128);
    ctx.lineTo(x - 64, 128);
    ctx.closePath();
    ctx.fill();
  }
  // Subtle metallic wear scratches
  const rand = makeRng(77);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = 'rgba(20,24,28,0.08)';
    ctx.fillRect(rand() * 512, rand() * 128, 10 + rand() * 24, 2);
  }
  return finalizeTexture(c, anisotropy, { repeatX: 1, repeatY: 1 });
}

function createRampDeckTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 512);

  // Diamond tread pattern
  for (let y = 0; y < 512; y += 16) {
    for (let x = 32; x < 224; x += 16) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, y, 6, 3);
    }
  }

  // Hazard steel side rails
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 26, 512);
  ctx.fillRect(230, 0, 26, 512);
  ctx.fillStyle = '#18181b';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(0, y, 26, 28);
    ctx.fillRect(230, y, 26, 28);
  }

  // Bold up-chevrons
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 96; y < 512; y += 132) {
    ctx.beginPath();
    ctx.moveTo(64, y + 48);
    ctx.lineTo(128, y - 16);
    ctx.lineTo(192, y + 48);
    ctx.stroke();
  }
  return finalizeTexture(c, anisotropy, { wrap: false });
}

function createCoinFaceTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(110, 102, 8, 128, 128, 126);
  g.addColorStop(0, '#fff7c2');
  g.addColorStop(0.5, '#f5b301');
  g.addColorStop(0.86, '#b87600');
  g.addColorStop(1, '#784800');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#995c00';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fff3ad';
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? 58 : 26;
    const x = 128 + Math.cos(angle) * rad;
    const y = 128 + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  return finalizeTexture(c, anisotropy, { wrap: false });
}

function createContactShadowTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(10, 14, 22, 0.72)');
  g.addColorStop(0.52, 'rgba(10, 14, 22, 0.34)');
  g.addColorStop(1, 'rgba(10, 14, 22, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(c, anisotropy, { wrap: false });
}

function createSunGlowTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  g.addColorStop(0, 'rgba(255, 250, 224, 1)');
  g.addColorStop(0.18, 'rgba(255, 228, 165, 0.75)');
  g.addColorStop(0.5, 'rgba(255, 190, 110, 0.2)');
  g.addColorStop(1, 'rgba(255, 175, 90, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return finalizeTexture(c, anisotropy, { wrap: false });
}

function createSkyDomeTexture(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  // Cinematic golden-hour Rayleigh scattering sky
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#123e73');
  g.addColorStop(0.24, '#2d72b5');
  g.addColorStop(0.46, '#7cb8e8');
  g.addColorStop(0.64, '#d9e6f0');
  g.addColorStop(0.75, '#fae0ba');
  g.addColorStop(0.84, '#f0ba86');
  g.addColorStop(1, '#c7a48a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft sunlit horizon solar bloom
  const sun = ctx.createRadialGradient(360, 322, 8, 360, 322, 230);
  sun.addColorStop(0, 'rgba(255, 252, 232, 0.95)');
  sun.addColorStop(0.2, 'rgba(255, 218, 148, 0.62)');
  sun.addColorStop(0.55, 'rgba(255, 180, 105, 0.22)');
  sun.addColorStop(1, 'rgba(255, 160, 90, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(80, 80, 560, 420);

  // Layered photographic clouds (cool undersides + warm golden rims!)
  const drawCloudBank = (cx: number, cy: number, scale: number) => {
    const blobs = [
      [-65, 8, 28], [-32, -8, 38], [6, -16, 46], [48, -4, 34], [78, 10, 26],
    ];
    // Cool slate-blue underside
    ctx.fillStyle = 'rgba(130, 152, 184, 0.34)';
    for (const [bx, by, br] of blobs) {
      ctx.beginPath();
      ctx.arc(cx + bx * scale, cy + (by + 7) * scale, br * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bright sunlit cream top
    ctx.fillStyle = 'rgba(255, 246, 228, 0.72)';
    for (const [bx, by, br] of blobs) {
      ctx.beginPath();
      ctx.arc(cx + bx * scale, cy + by * scale, br * scale * 0.94, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawCloudBank(170, 195, 1.0);
  drawCloudBank(520, 165, 1.25);
  drawCloudBank(820, 210, 1.05);
  drawCloudBank(330, 245, 0.78);
  drawCloudBank(680, 250, 0.85);

  return finalizeTexture(c, anisotropy, { wrap: false });
}

function createBuildingFacadeTexture(
  anisotropy: number,
  wallHex: string,
  trimHex: string,
  glassTop: string,
  glassBot: string,
  seedInit: number,
  glassTower = false
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 512, 512);

  const rand = makeRng(seedInit);

  if (glassTower) {
    // Sleek modern glass curtain-wall skyscraper with sky reflections!
    const bg = ctx.createLinearGradient(0, 0, 512, 512);
    bg.addColorStop(0, glassTop);
    bg.addColorStop(0.55, glassBot);
    bg.addColorStop(1, '#1d3247');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle per-pane reflection variance
    for (let r = 0; r < 12; r++) {
      for (let col = 0; col < 8; col++) {
        const px = col * 64 + 4;
        const py = r * 42 + 4;
        const warm = rand() > 0.72;
        ctx.fillStyle = warm
          ? 'rgba(255, 224, 162, 0.28)'
          : rand() > 0.5
          ? 'rgba(255, 255, 255, 0.14)'
          : 'rgba(12, 24, 38, 0.25)';
        ctx.fillRect(px, py, 56, 34);
      }
    }
    // Aluminum mullions
    ctx.fillStyle = trimHex;
    for (let x = 0; x <= 512; x += 64) ctx.fillRect(x - 2, 0, 5, 512);
    for (let y = 0; y <= 512; y += 42) ctx.fillRect(0, y - 2, 512, 5);
  } else {
    // Classic urban masonry / sandstone apartment block with recessed windows
    ctx.fillStyle = trimHex;
    for (let y = 0; y < 512; y += 64) {
      ctx.fillRect(0, y, 512, 7);
    }
    for (let row = 0; row < 7; row++) {
      const wy = 18 + row * 64;
      for (let col = 0; col < 6; col++) {
        const wx = 18 + col * 82;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(wx - 4, wy - 3, 52, 44);
        ctx.fillStyle = trimHex;
        ctx.fillRect(wx - 6, wy + 38, 56, 6);

        const sunlit = rand() > 0.36;
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + 36);
        wg.addColorStop(0, sunlit ? glassTop : '#3f5b78');
        wg.addColorStop(1, sunlit ? glassBot : '#1c2b3d');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, 44, 38);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(wx + 21, wy, 2, 38);
        ctx.fillRect(wx, wy + 18, 44, 2);
      }
    }
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 464, 512, 48);
  }

  return finalizeTexture(c, anisotropy, { wrap: false });
}

function createBuildingRoughnessMap(anisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#cfcfcf';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#282828'; // Glossy window panes reflect golden sunlight
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 6; col++) {
      ctx.fillRect(18 + col * 82, 18 + row * 64, 44, 38);
    }
  }
  return finalizeTexture(c, anisotropy, { wrap: false, srgb: false });
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  const track = createTrackBedMaps(anisotropy);
  const plat = createPlatformMaps(anisotropy);
  const brick = createBrickWallMaps(anisotropy);
  const roof = createTrainRoofMaps(anisotropy);
  const sideMaps = createTrainSideBumpAndRough(anisotropy);

  const trainTeal = createTrainSideTexture(anisotropy, '#0e747a', '#0a4d54', '#eab308', '#f97316', 'EXPRESS 07');
  const trainCoral = createTrainSideTexture(anisotropy, '#c4422d', '#82281b', '#fde047', '#0d9488', 'METRO 14');
  const trainNavy = createTrainSideTexture(anisotropy, '#1e3a66', '#122440', '#84cc16', '#f8fafc', 'TRANSIT 03');
  const hazardStripe = createHazardStripeTexture(anisotropy);
  const rampDeck = createRampDeckTexture(anisotropy);
  const coinFace = createCoinFaceTexture(anisotropy);
  const contactShadow = createContactShadowTexture(anisotropy);
  const skyDome = createSkyDomeTexture(anisotropy);
  const sunGlow = createSunGlowTexture(anisotropy);

  const buildingFacades = [
    createBuildingFacadeTexture(anisotropy, '#d9cfc1', '#ab9b87', '#c2e4fa', '#5c8cb5', 11, false),
    createBuildingFacadeTexture(anisotropy, '#b86f54', '#7f4b38', '#ffe4b0', '#7090ad', 29, false),
    createBuildingFacadeTexture(anisotropy, '#5a788a', '#354957', '#9dd6f5', '#2a567a', 47, true),
    createBuildingFacadeTexture(anisotropy, '#d4bc92', '#9b835c', '#bde6fc', '#4e799e', 73, false),
    createBuildingFacadeTexture(anisotropy, '#384f63', '#233240', '#f5d7a8', '#2a4a6b', 99, true),
  ];
  const buildingRoughness = createBuildingRoughnessMap(anisotropy);

  const all: THREE.Texture[] = [
    track.map,
    track.bump,
    track.rough,
    plat.map,
    plat.bump,
    brick.map,
    brick.bump,
    roof.map,
    roof.bump,
    trainTeal,
    trainCoral,
    trainNavy,
    sideMaps.bump,
    sideMaps.rough,
    hazardStripe,
    rampDeck,
    coinFace,
    contactShadow,
    skyDome,
    sunGlow,
    ...buildingFacades,
    buildingRoughness,
  ];

  return {
    trackBed: track.map,
    trackBedBump: track.bump,
    trackBedRough: track.rough,
    platformConcrete: plat.map,
    platformBump: plat.bump,
    brickWall: brick.map,
    brickBump: brick.bump,
    trainRoof: roof.map,
    trainRoofBump: roof.bump,
    trainTeal,
    trainCoral,
    trainNavy,
    trainSideBump: sideMaps.bump,
    trainSideRough: sideMaps.rough,
    hazardStripe,
    rampDeck,
    coinFace,
    contactShadow,
    skyDome,
    sunGlow,
    buildingFacades,
    buildingRoughness,
    dispose: () => {
      for (const tex of all) tex.dispose();
    },
  };
}

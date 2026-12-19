import * as THREE from 'three';

export interface RunnerRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShoeSuper: THREE.Mesh;
  rightShoeSuper: THREE.Mesh;
  backpack: THREE.Group;
  jetpack: THREE.Group;
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  hoverboard: THREE.Group;
  magnetAura: THREE.Mesh;
}

export interface InspectorRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  dog: THREE.Group;
  dogLegs: THREE.Group[];
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeTex(c: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function makeJacketTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Rich athletic tech-fleece dark charcoal/burnt-crimson layered jacket
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#c83e2b');
  bg.addColorStop(0.62, '#a83020');
  bg.addColorStop(1, '#7a2016');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle knitted tech-fleece micro-grain & diagonal weave
  for (let y = 0; y < 512; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 512, 2);
    bctx.fillStyle = y % 8 === 0 ? '#989898' : '#6e6e6e';
    bctx.fillRect(0, y, 512, 2);
  }

  // Dark slate technical shoulder yoke paneling (realistic streetwear cut!)
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, 512, 92);
  ctx.fillStyle = '#374151';
  ctx.fillRect(0, 88, 512, 6);
  // Subtle cream reflective piping seam
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 94, 512, 5);

  // Fabric fold shadows near waist & ribs
  for (const fy of [168, 250, 345, 420]) {
    const fold = ctx.createLinearGradient(0, fy - 12, 0, fy + 16);
    fold.addColorStop(0, 'rgba(0,0,0,0)');
    fold.addColorStop(0.5, 'rgba(0,0,0,0.22)');
    fold.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = fold;
    ctx.fillRect(0, fy - 12, 512, 28);
    bctx.fillStyle = '#505050';
    bctx.fillRect(0, fy, 512, 5);
  }

  // Vertical athletic zipper track + stitched placket
  ctx.fillStyle = '#18181b';
  ctx.fillRect(249, 0, 14, 512);
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.stroke();
  ctx.setLineDash([]);

  // Side zippered pockets
  ctx.fillStyle = '#111827';
  ctx.fillRect(92, 305, 8, 96);
  ctx.fillRect(412, 305, 8, 96);

  // Ribbed hem cuff
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 466, 512, 46);
  for (let x = 0; x < 512; x += 8) {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(x, 466, 3, 46);
    bctx.fillStyle = '#b0b0b0';
    bctx.fillRect(x, 466, 3, 46);
  }

  return { map: makeTex(c, true), bump: makeTex(bc, false) };
}

function makeDenimTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Authentic indigo raw denim with subtle thigh fade
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, '#1e3250');
  g.addColorStop(0.28, '#2d4b75');
  g.addColorStop(0.5, '#3b5f8f');
  g.addColorStop(0.72, '#2d4b75');
  g.addColorStop(1, '#1e3250');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Diagonal denim twill weave lines
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  bctx.strokeStyle = '#a0a0a0';
  bctx.lineWidth = 1.5;
  for (let i = -512; i < 1024; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 512, 512);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i + 512, 512);
    bctx.stroke();
  }

  // Natural knee crease whiskers
  for (const ky of [220, 242, 265, 445, 468]) {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(60, ky, 392, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(60, ky + 4, 392, 5);
  }

  // Double gold contrast stitching seams
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 5]);
  for (const sx of [20, 492]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 512);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Turned-up ankle cuff
  ctx.fillStyle = '#6c85a6';
  ctx.fillRect(0, 476, 512, 36);

  return { map: makeTex(c, true), bump: makeTex(bc, false) };
}

function makeSkinTexture(baseHex: string, blushHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Soft natural subsurface warmth gradient & subtle pores
  const cheekL = ctx.createRadialGradient(78, 145, 4, 78, 145, 42);
  cheekL.addColorStop(0, blushHex);
  cheekL.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cheekL;
  ctx.fillRect(0, 0, 256, 256);

  const cheekR = ctx.createRadialGradient(178, 145, 4, 178, 145, 42);
  cheekR.addColorStop(0, blushHex);
  cheekR.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cheekR;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 256;
    const y = (i * 41) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(60,30,15,0.04)';
    ctx.fillRect(x, y, 2, 2);
  }
  return makeTex(c, true);
}

function makeHairTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#241912';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? '#3a291e' : '#18100b';
    ctx.fillRect(x, 0, 2, 256);
  }
  return makeTex(c, true);
}

function makeUniformTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#1e3554');
  g.addColorStop(1, '#122238');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  // Crisp wool fabric grain
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 512, 2);
  }
  // Pressed front placket & pockets
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(246, 0, 20, 512);
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 3;
  ctx.strokeRect(86, 152, 108, 92);
  ctx.strokeRect(318, 152, 108, 92);
  // Brass buttons
  ctx.fillStyle = '#f5b301';
  for (const by of [88, 178, 268, 358]) {
    ctx.beginPath();
    ctx.arc(256, by, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  return makeTex(c, true);
}

function makeFurTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#7c4d2b';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 53) % 256;
    const y = (i * 29) % 256;
    ctx.fillStyle = i % 3 === 0 ? '#9c663d' : i % 3 === 1 ? '#57331a' : '#2e1b0d';
    ctx.fillRect(x, y, 2, 7);
  }
  return makeTex(c, true);
}

// Sculpted tapered athletic limb using LatheGeometry for realistic human anatomy!
function makeTaperedLimbGeo(
  topR: number,
  midR: number,
  botR: number,
  length: number,
  radialSegs = 14
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.002, 0),
    new THREE.Vector2(topR * 0.92, -length * 0.04),
    new THREE.Vector2(topR, -length * 0.14),
    new THREE.Vector2(midR, -length * 0.48),
    new THREE.Vector2(midR * 0.88, -length * 0.72),
    new THREE.Vector2(botR, -length * 0.92),
    new THREE.Vector2(botR * 0.82, -length * 0.98),
    new THREE.Vector2(0.002, -length),
  ];
  return new THREE.LatheGeometry(pts, radialSegs);
}

export function createRunnerRig(): RunnerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const jacket = makeJacketTextures();
  const denim = makeDenimTextures();
  const skinTex = makeSkinTexture('#d9a47e', 'rgba(196,95,78,0.22)');
  const hairTex = makeHairTexture();

  const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.58, metalness: 0.0 });
  const jacketMat = new THREE.MeshStandardMaterial({
    map: jacket.map,
    bumpMap: jacket.bump,
    bumpScale: 0.025,
    roughness: 0.84,
    metalness: 0.04,
  });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.08 });
  const denimMat = new THREE.MeshStandardMaterial({
    map: denim.map,
    bumpMap: denim.bump,
    bumpScale: 0.03,
    roughness: 0.92,
    metalness: 0.02,
  });
  const shoeUpperMat = new THREE.MeshStandardMaterial({ color: 0x182230, roughness: 0.52, metalness: 0.08 });
  const shoeAccentMat = new THREE.MeshStandardMaterial({ color: 0xe6482e, roughness: 0.46, metalness: 0.05 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.58, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ map: hairTex, roughness: 0.82, metalness: 0.06 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x0f5c5e, roughness: 0.76, metalness: 0.02 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.52, metalness: 0.06 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd1d9e2, roughness: 0.16, metalness: 0.94 });
  const superGlowMat = new THREE.MeshPhysicalMaterial({
    color: 0x76e031,
    emissive: 0x36a314,
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.15,
    clearcoat: 0.85,
  });

  // Torso group pivoted at natural waist (y = 0.88)
  const torso = new THREE.Group();
  torso.position.y = 0.88;
  body.add(torso);

  // Tapered athletic pelvis & belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.205, 0.18, 16), denimMat);
  pelvis.scale.set(1.16, 1.0, 0.72);
  pelvis.position.y = 0.0;
  pelvis.castShadow = true;
  torso.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.048, 16), leatherMat);
  belt.scale.set(1.17, 1.0, 0.74);
  belt.position.y = 0.075;
  torso.add(belt);

  // Sculpted V-taper athletic torso (narrow waist -> broad shoulders!)
  const torsoPts = [
    new THREE.Vector2(0.002, 0.06),
    new THREE.Vector2(0.185, 0.08),
    new THREE.Vector2(0.195, 0.22),
    new THREE.Vector2(0.24, 0.42),
    new THREE.Vector2(0.255, 0.54),
    new THREE.Vector2(0.19, 0.62),
    new THREE.Vector2(0.1, 0.64),
    new THREE.Vector2(0.002, 0.64),
  ];
  const chestGeo = new THREE.LatheGeometry(torsoPts, 20);
  const chest = new THREE.Mesh(chestGeo, jacketMat);
  chest.scale.set(1.16, 1.0, 0.7);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Shoulder pads / deltoid contour caps
  for (const sx of [-0.26, 0.26]) {
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), slateMat);
    delt.scale.set(0.95, 1.05, 0.85);
    delt.position.set(sx, 0.54, 0);
    delt.castShadow = true;
    torso.add(delt);
  }

  // Draped folded hood & structured collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.155, 0.09, 16), slateMat);
  collar.position.set(0, 0.64, 0.01);
  torso.add(collar);

  const hoodFold = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), slateMat);
  hoodFold.scale.set(1.22, 0.48, 0.88);
  hoodFold.position.set(0, 0.62, 0.11);
  torso.add(hoodFold);

  // Matte-black over-ear headphones resting around collar with brushed-aluminum sliders
  const hpBand = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 20, Math.PI * 1.15), slateMat);
  hpBand.rotation.x = Math.PI / 2.25;
  hpBand.rotation.z = -Math.PI * 0.075;
  hpBand.position.set(0, 0.65, -0.02);
  torso.add(hpBand);
  for (const side of [-1, 1] as const) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.048, 14), slateMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(side * 0.145, 0.635, -0.07);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 14), metalMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(side * 0.17, 0.635, -0.07);
    torso.add(cup, ring);
  }

  // Anatomically proportioned realistic head with jawline, ears, nose, layered hair & cap
  const head = new THREE.Group();
  head.position.set(0, 0.68, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.13, 12), skinMat);
  neck.position.y = 0.04;
  head.add(neck);

  const jawPts = [
    new THREE.Vector2(0.002, 0.07),
    new THREE.Vector2(0.068, 0.095),
    new THREE.Vector2(0.118, 0.16),
    new THREE.Vector2(0.132, 0.25),
    new THREE.Vector2(0.128, 0.34),
    new THREE.Vector2(0.096, 0.4),
    new THREE.Vector2(0.002, 0.42),
  ];
  const cranium = new THREE.Mesh(new THREE.LatheGeometry(jawPts, 18), skinMat);
  cranium.scale.set(0.92, 1.0, 1.02);
  cranium.castShadow = true;
  head.add(cranium);

  // Subtle sculpted ears
  for (const sx of [-0.122, 0.122]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    ear.scale.set(0.45, 1.25, 0.85);
    ear.position.set(sx, 0.23, 0.01);
    head.add(ear);
  }

  // Realistic layered dark hair tuft & tapered sides
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.136, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairBack.position.set(0, 0.26, 0.015);
  hairBack.rotation.x = -0.45;
  head.add(hairBack);

  const sideburnGeo = new THREE.BoxGeometry(0.03, 0.09, 0.055);
  for (const sx of [-0.112, 0.112]) {
    const sb = new THREE.Mesh(sideburnGeo, hairMat);
    sb.position.set(sx, 0.235, -0.02);
    head.add(sb);
  }

  // Structured curved-panel backward baseball cap with snapback strap
  const capCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.141, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    capMat
  );
  capCrown.scale.set(0.96, 0.94, 1.04);
  capCrown.position.set(0, 0.285, 0.008);
  capCrown.rotation.x = 0.14;
  capCrown.castShadow = true;
  head.add(capCrown);

  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.18), slateMat);
  capBrim.position.set(0, 0.295, 0.165);
  capBrim.rotation.x = 0.2;
  head.add(capBrim);

  // Subtle realistic facial features (facing -Z)
  const browMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.9 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x261910, roughness: 0.1 });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.058, 6), skinMat);
  nose.rotation.x = -Math.PI / 2.2;
  nose.position.set(0, 0.22, -0.138);
  head.add(nose);
  for (const sx of [-0.048, 0.048]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), eyeWhiteMat);
    eye.position.set(sx, 0.242, -0.122);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), irisMat);
    pupil.position.set(sx, 0.242, -0.133);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.01, 0.012), browMat);
    brow.position.set(sx, 0.268, -0.125);
    head.add(eye, pupil, brow);
  }

  // Structured commuter canvas backpack with brass zippers & twin shoulder straps
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.36, 0.19);
  const packMat = new THREE.MeshStandardMaterial({ color: 0x2b3340, roughness: 0.85, metalness: 0.04 });
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.14), packMat);
  packBody.castShadow = true;
  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.16, 0.155), leatherMat);
  packFlap.position.set(0, 0.14, 0.01);
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.045), slateMat);
  packPocket.position.set(0, -0.09, 0.085);
  const buckleStrap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.018), metalMat);
  buckleStrap.position.set(0, 0.07, 0.095);
  backpack.add(packBody, packFlap, packPocket, buckleStrap);

  // Twin curved backpack shoulder straps hugging chest
  for (const sx of [-0.15, 0.15]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.48, 0.3), packMat);
    strap.position.set(sx, 0.03, -0.16);
    backpack.add(strap);
  }
  torso.add(backpack);

  // Brushed-titanium Twin Jetpack (hidden until active)
  const jetpack = new THREE.Group();
  jetpack.position.set(0, 0.36, 0.24);
  jetpack.visible = false;
  const tankGeo = new THREE.CylinderGeometry(0.095, 0.105, 0.54, 16);
  const leftTank = new THREE.Mesh(tankGeo, metalMat);
  leftTank.position.x = -0.13;
  const rightTank = new THREE.Mesh(tankGeo, metalMat);
  rightTank.position.x = 0.13;
  const noseGeo = new THREE.ConeGeometry(0.095, 0.18, 16);
  const noseMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.22, metalness: 0.4, clearcoat: 0.9 });
  const leftNose = new THREE.Mesh(noseGeo, noseMat);
  leftNose.position.set(-0.13, 0.36, 0);
  const rightNose = leftNose.clone();
  rightNose.position.x = 0.13;
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const flameGeo = new THREE.ConeGeometry(0.09, 0.72, 12);
  flameGeo.rotateX(Math.PI);
  const flameLeft = new THREE.Mesh(flameGeo, flameMat);
  flameLeft.position.set(-0.13, -0.6, 0);
  const flameRight = new THREE.Mesh(flameGeo, flameMat);
  flameRight.position.set(0.13, -0.6, 0);
  jetpack.add(leftTank, rightTank, leftNose, rightNose, flameLeft, flameRight);
  torso.add(jetpack);

  // Realistic tapered arms with cuffs, wristwatch & sculpted hands
  const armGeo = makeTaperedLimbGeo(0.082, 0.068, 0.052, 0.49, 12);
  const makeArm = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.305, 0.55, 0);
    const sleeve = new THREE.Mesh(armGeo, jacketMat);
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.05, 0.05, 12), slateMat);
    cuff.position.y = -0.47;
    if (side === -1) {
      // Minimal steel wristwatch on left wrist
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.024, 12), metalMat);
      watch.position.y = -0.5;
      g.add(watch);
    }
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
    hand.scale.set(0.88, 1.12, 0.72);
    hand.position.y = -0.545;
    g.add(sleeve, cuff, hand);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Anatomically tapered legs + detailed multi-part running sneakers grounded cleanly at y = 0
  const thighGeo = makeTaperedLimbGeo(0.118, 0.094, 0.072, 0.72, 14);
  const makeLeg = (side: -1 | 1): { group: THREE.Group; superShoe: THREE.Mesh } => {
    const g = new THREE.Group();
    g.position.set(side * 0.135, 0.86, 0);

    const pant = new THREE.Mesh(thighGeo, denimMat);
    pant.castShadow = true;
    pant.receiveShadow = true;
    g.add(pant);

    // Multi-part sculpted athletic sneaker
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.78, -0.05);

    const midsole = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.055, 0.34), soleMat);
    midsole.position.y = -0.045;
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.16, 6, 12), shoeUpperMat);
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(1.04, 1.0, 0.86);
    upper.position.set(0, 0.015, 0.01);
    upper.castShadow = true;
    const accentStripe = new THREE.Mesh(new THREE.BoxGeometry(0.172, 0.025, 0.16), shoeAccentMat);
    accentStripe.position.set(0, 0.015, 0.01);
    const laces = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.022, 0.11), soleMat);
    laces.position.set(0, 0.068, -0.04);

    shoeGroup.add(midsole, upper, accentStripe, laces);
    g.add(shoeGroup);

    const superShoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.22, 6, 10), superGlowMat);
    superShoe.rotation.x = Math.PI / 2;
    superShoe.position.set(0, -0.78, -0.05);
    superShoe.visible = false;
    g.add(superShoe);

    return { group: g, superShoe };
  };
  const lLeg = makeLeg(-1);
  const rLeg = makeLeg(1);
  body.add(lLeg.group, rLeg.group);

  // Sleek metallic hoverboard with clearcoat deck
  const hoverboard = new THREE.Group();
  hoverboard.visible = false;
  hoverboard.position.set(0, 0.09, 0);
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.065, 1.5),
    new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.18, metalness: 0.5, clearcoat: 1.0 })
  );
  const deckTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.032, 1.36),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.35, roughness: 0.25 })
  );
  deckTrim.position.y = -0.02;
  const noseCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.31, 0.065, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.22, metalness: 0.35, clearcoat: 0.9 })
  );
  noseCap.position.set(0, 0, -0.73);
  const tailCap = noseCap.clone();
  tailCap.position.z = 0.73;
  const hoverUnderGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.04, 0.86),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  hoverUnderGlow.position.y = -0.06;
  hoverboard.add(deck, deckTrim, noseCap, tailCap, hoverUnderGlow);
  body.add(hoverboard);

  const magnetAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.032, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.7 })
  );
  magnetAura.rotation.x = Math.PI / 2;
  magnetAura.position.y = 1.05;
  magnetAura.visible = false;
  root.add(magnetAura);

  return {
    root,
    body,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg: lLeg.group,
    rightLeg: rLeg.group,
    leftShoeSuper: lLeg.superShoe,
    rightShoeSuper: rLeg.superShoe,
    backpack,
    jetpack,
    flameLeft,
    flameRight,
    hoverboard,
    magnetAura,
  };
}

export function createInspectorRig(): InspectorRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const uniformTex = makeUniformTexture();
  const skinTex = makeSkinTexture('#d49e7c', 'rgba(190,88,72,0.18)');
  const furTex = makeFurTexture();

  const uniformMat = new THREE.MeshStandardMaterial({ map: uniformTex, roughness: 0.82, metalness: 0.06 });
  const trousersMat = new THREE.MeshStandardMaterial({ color: 0x15253d, roughness: 0.88, metalness: 0.02 });
  const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.62 });
  const badgeMat = new THREE.MeshStandardMaterial({ color: 0xf5b301, roughness: 0.18, metalness: 0.92 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.22 });
  const mustacheMat = new THREE.MeshStandardMaterial({ color: 0x36261d, roughness: 0.9 });

  const bellyPts = [
    new THREE.Vector2(0.002, 0.82),
    new THREE.Vector2(0.24, 0.85),
    new THREE.Vector2(0.31, 1.04),
    new THREE.Vector2(0.29, 1.28),
    new THREE.Vector2(0.27, 1.48),
    new THREE.Vector2(0.18, 1.56),
    new THREE.Vector2(0.002, 1.57),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(bellyPts, 18), uniformMat);
  torso.scale.set(1.06, 1.0, 0.82);
  torso.castShadow = true;
  body.add(torso);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.08, 16), bootMat);
  belt.scale.set(1.06, 1.0, 0.82);
  belt.position.y = 0.92;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.045), badgeMat);
  buckle.position.set(0, 0.92, -0.238);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.03), badgeMat);
  badge.position.set(-0.14, 1.34, -0.235);
  body.add(belt, buckle, badge);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.14, 12), skinMat);
  neck.position.y = 1.58;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), skinMat);
  head.scale.set(0.95, 1.06, 1.0);
  head.position.set(0, 1.76, 0);
  head.castShadow = true;
  const stache = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.055), mustacheMat);
  stache.position.set(0, 1.69, -0.155);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.168, 0.09, 18), bootMat);
  hatBand.position.set(0, 1.88, 0);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.172, 0.09, 18), trousersMat);
  hatTop.position.set(0, 1.96, 0.01);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.18), bootMat);
  brim.position.set(0, 1.84, -0.15);
  const hatBadge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.025), badgeMat);
  hatBadge.position.set(0, 1.92, -0.178);
  body.add(neck, head, stache, hatBand, hatTop, brim, hatBadge);

  const insArmGeo = makeTaperedLimbGeo(0.092, 0.078, 0.06, 0.5, 12);
  const makeArm = (side: -1 | 1, baton = false) => {
    const g = new THREE.Group();
    g.position.set(side * 0.34, 1.46, 0);
    const sleeve = new THREE.Mesh(insArmGeo, uniformMat);
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), skinMat);
    hand.position.y = -0.53;
    g.add(sleeve, hand);
    if (baton) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.54, 10), bootMat);
      stick.rotation.x = Math.PI / 2.2;
      stick.position.set(0, -0.54, -0.22);
      g.add(stick);
    }
    return g;
  };
  const leftArm = makeArm(-1, false);
  const rightArm = makeArm(1, true);
  body.add(leftArm, rightArm);

  const insLegGeo = makeTaperedLimbGeo(0.125, 0.1, 0.08, 0.72, 14);
  const makeLeg = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.16, 0.84, 0);
    const leg = new THREE.Mesh(insLegGeo, trousersMat);
    leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.32), bootMat);
    boot.position.set(0, -0.76, -0.04);
    g.add(leg, boot);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Textured German Shepherd Guard Dog with collar & brass tag
  const dog = new THREE.Group();
  dog.position.set(0.88, 0, 0.15);
  const furMat = new THREE.MeshStandardMaterial({ map: furTex, roughness: 0.92 });
  const darkFurMat = new THREE.MeshStandardMaterial({ color: 0x2c1b10, roughness: 0.92 });
  const dogBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.46, 8, 12), furMat);
  dogBody.rotation.x = Math.PI / 2;
  dogBody.position.y = 0.42;
  dogBody.castShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 14), badgeMat);
  collar.position.set(0, 0.54, -0.25);
  collar.rotation.x = Math.PI / 3;
  const dogHead = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), furMat);
  dogHead.scale.set(0.88, 0.86, 1.15);
  dogHead.position.set(0, 0.59, -0.34);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.18, 10), darkFurMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.54, -0.5);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 8), darkFurMat);
  earL.position.set(-0.095, 0.74, -0.28);
  const earR = earL.clone();
  earR.position.x = 0.095;
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.24, 4, 8), darkFurMat);
  tail.position.set(0, 0.55, 0.4);
  tail.rotation.x = -0.7;
  dog.add(dogBody, collar, dogHead, snout, earL, earR, tail);

  const dogLegs: THREE.Group[] = [];
  const legOffsets: [number, number][] = [
    [-0.105, -0.22],
    [0.105, -0.22],
    [-0.105, 0.22],
    [0.105, 0.22],
  ];
  for (const [lx, lz] of legOffsets) {
    const lg = new THREE.Group();
    lg.position.set(lx, 0.3, lz);
    const lm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.21, 6, 8), darkFurMat);
    lm.position.y = -0.14;
    lg.add(lm);
    dog.add(lg);
    dogLegs.push(lg);
  }
  root.add(dog);

  return { root, body, leftArm, rightArm, leftLeg, rightLeg, dog, dogLegs };
}

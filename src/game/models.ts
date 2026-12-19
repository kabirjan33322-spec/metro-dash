import * as THREE from 'three';
import {
  CHUNK_LENGTH,
  LANE_POSITIONS,
  LANE_WIDTH,
  RAMP_LENGTH,
  TRAIN_HEIGHT,
  TRAIN_LENGTH,
  TRAIN_WIDTH,
} from './constants';
import { ProceduralTextureSet } from './textures';
import { PowerUpType } from './types';

export {
  createInspectorRig,
  createRunnerRig,
  type InspectorRig,
  type RunnerRig,
} from './characters';

export function createTrainCar(
  textures: ProceduralTextureSet,
  variant: 0 | 1 | 2,
  options: { hasHeadlights?: boolean; hasRampFront?: boolean } = {}
): THREE.Group {
  const group = new THREE.Group();
  const sideTex = variant === 0 ? textures.trainTeal : variant === 1 ? textures.trainCoral : textures.trainNavy;
  const frontHex = variant === 0 ? 0x0e747a : variant === 1 ? 0xc4422d : 0x1e3a66;

  // Advanced PBR materials with paired bump & roughness maps + clearcoat glass!
  const sideMat = new THREE.MeshPhysicalMaterial({
    map: sideTex,
    bumpMap: textures.trainSideBump,
    bumpScale: 0.045,
    roughnessMap: textures.trainSideRough,
    roughness: 0.55,
    metalness: 0.42,
    clearcoat: 0.48,
    clearcoatRoughness: 0.2,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.trainRoof,
    bumpMap: textures.trainRoofBump,
    bumpScale: 0.06,
    roughness: 0.52,
    metalness: 0.5,
  });
  const frontMat = new THREE.MeshPhysicalMaterial({
    color: frontHex,
    roughness: 0.32,
    metalness: 0.45,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.58, metalness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x102238,
    roughness: 0.06,
    metalness: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x525d6b, roughness: 0.26, metalness: 0.92 });
  const stainlessMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e0, roughness: 0.24, metalness: 0.92 });

  const bodyH = TRAIN_HEIGHT - 0.58;
  const carMaterials = [sideMat, sideMat, roofMat, darkMetal, frontMat, frontMat];
  const carBody = new THREE.Mesh(new THREE.BoxGeometry(TRAIN_WIDTH, bodyH, TRAIN_LENGTH), carMaterials);
  carBody.position.y = 0.44 + bodyH / 2;
  carBody.castShadow = true;
  carBody.receiveShadow = true;
  group.add(carBody);

  // Crowned aerodynamic roof edge
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH * 0.92, 0.16, TRAIN_LENGTH - 0.1),
    roofMat
  );
  roofCap.position.y = TRAIN_HEIGHT - 0.08;
  roofCap.receiveShadow = true;
  group.add(roofCap);

  // Roofline aluminum gutters
  for (const gx of [-TRAIN_WIDTH / 2 + 0.05, TRAIN_WIDTH / 2 - 0.05]) {
    const gutter = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, TRAIN_LENGTH), stainlessMat);
    gutter.position.set(gx, TRAIN_HEIGHT - 0.16, 0);
    group.add(gutter);
  }

  // Detailed HVAC rooftop pods with exhaust fan grilles
  const acBodyMat = new THREE.MeshStandardMaterial({ color: 0x7b8591, roughness: 0.46, metalness: 0.62 });
  for (const az of [-4.4, 4.4]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 2.35), acBodyMat);
    ac.position.set(0, TRAIN_HEIGHT + 0.06, az);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 16), darkMetal);
    fan.position.set(0, TRAIN_HEIGHT + 0.15, az);
    group.add(ac, fan);
  }

  // Front sculpted cab mask (+Z faces player)
  const cabFrame = new THREE.Mesh(new THREE.BoxGeometry(TRAIN_WIDTH + 0.03, 1.55, 0.18), darkMetal);
  cabFrame.position.set(0, 2.28, TRAIN_LENGTH / 2 + 0.04);
  group.add(cabFrame);

  // Reflective clearcoat panoramic windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.94, 0.12), glassMat);
  windshield.position.set(0, 2.32, TRAIN_LENGTH / 2 + 0.11);
  group.add(windshield);

  // Dual windshield wiper blades for crisp realism!
  for (const wx of [-0.52, 0.48]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 0.04), darkMetal);
    wiper.position.set(wx, 2.18, TRAIN_LENGTH / 2 + 0.19);
    wiper.rotation.z = -0.35;
    group.add(wiper);
  }

  // LED dot-matrix destination banner above windshield
  const destBezel = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.28, 0.12), darkMetal);
  destBezel.position.set(0, 2.94, TRAIN_LENGTH / 2 + 0.1);
  const destSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.18, 0.06),
    new THREE.MeshBasicMaterial({ color: options.hasHeadlights ? 0xfcd34d : 0x38bdf8 })
  );
  destSign.position.set(0, 2.94, TRAIN_LENGTH / 2 + 0.16);
  group.add(destBezel, destSign);

  // Heavy cast-steel coupler bumper & rubber anticlimber ribs
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(TRAIN_WIDTH + 0.08, 0.34, 0.32), darkMetal);
  bumper.position.set(0, 0.56, TRAIN_LENGTH / 2 + 0.12);
  const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.48), wheelMat);
  coupler.position.set(0, 0.52, TRAIN_LENGTH / 2 + 0.32);
  group.add(bumper, coupler);

  // Projector headlights (blazing halogen on moving trains, ruby taillights on static rear)
  const lampColor = options.hasHeadlights ? 0xfff8d6 : 0xe6392e;
  const lampMat = options.hasHeadlights
    ? new THREE.MeshBasicMaterial({ color: lampColor })
    : new THREE.MeshStandardMaterial({ color: lampColor, emissive: 0x991b1b, emissiveIntensity: 0.9, roughness: 0.15 });

  for (const lx of [-0.9, 0.9]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 16), stainlessMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(lx, 1.12, TRAIN_LENGTH / 2 + 0.04);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.13, 16), lampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(lx, 1.12, TRAIN_LENGTH / 2 + 0.06);
    group.add(bezel, lamp);
  }

  // Dual volumetric halogen haze cones on oncoming express trains!
  if (options.hasHeadlights) {
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const lx of [-0.9, 0.9]) {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.75, 11.5, 16, 1, true), beamMat);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(lx, 1.05, TRAIN_LENGTH / 2 + 5.75);
      group.add(beam);
    }
  }

  // Rear mirror details
  const backWindow = windshield.clone();
  backWindow.position.z = -TRAIN_LENGTH / 2 - 0.06;
  const backBumper = bumper.clone();
  backBumper.position.z = -TRAIN_LENGTH / 2 - 0.12;
  group.add(backWindow, backBumper);

  // Realistic twin-bogie undercarriage trucks, brake beams, flanged steel wheels
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, TRAIN_LENGTH - 0.6), darkMetal);
  chassis.position.y = 0.32;
  group.add(chassis);

  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.14, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const axleGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.9, 8);
  axleGeo.rotateZ(Math.PI / 2);
  for (const bz of [-4.4, 4.4]) {
    const truckFrame = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.24, 2.8), darkMetal);
    truckFrame.position.set(0, 0.36, bz);
    group.add(truckFrame);
    for (const wz of [bz - 0.9, bz + 0.9]) {
      const axle = new THREE.Mesh(axleGeo, wheelMat);
      axle.position.set(0, 0.34, wz);
      group.add(axle);
      for (const wx of [-0.88, 0.88]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(wx, 0.34, wz);
        group.add(wheel);
      }
    }
  }

  // Heavy welded-steel walk-up ramp car
  if (options.hasRampFront) {
    const rampGroup = new THREE.Group();
    const rampMat = new THREE.MeshStandardMaterial({ map: textures.rampDeck, roughness: 0.65, metalness: 0.25 });
    const railSideMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.32 });

    const slopeLen = Math.hypot(RAMP_LENGTH, TRAIN_HEIGHT);
    const angle = Math.atan2(TRAIN_HEIGHT, RAMP_LENGTH);

    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(RAMP_LENGTH, 0);
    shape.lineTo(0, TRAIN_HEIGHT);
    shape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(shape, { depth: TRAIN_WIDTH, bevelEnabled: false });
    wedgeGeo.rotateY(-Math.PI / 2);
    wedgeGeo.translate(TRAIN_WIDTH / 2, 0, TRAIN_LENGTH / 2);
    const wedge = new THREE.Mesh(wedgeGeo, darkMetal);
    wedge.castShadow = true;
    wedge.receiveShadow = true;
    rampGroup.add(wedge);

    const deck = new THREE.Mesh(new THREE.PlaneGeometry(TRAIN_WIDTH - 0.08, slopeLen), rampMat);
    deck.rotation.x = -Math.PI / 2 + angle;
    deck.position.set(0, TRAIN_HEIGHT / 2 + 0.04, TRAIN_LENGTH / 2 + RAMP_LENGTH / 2);
    deck.receiveShadow = true;
    rampGroup.add(deck);

    for (const sx of [-TRAIN_WIDTH / 2 + 0.07, TRAIN_WIDTH / 2 - 0.07]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, slopeLen), railSideMat);
      curb.rotation.x = angle;
      curb.position.set(sx, TRAIN_HEIGHT / 2 + 0.09, TRAIN_LENGTH / 2 + RAMP_LENGTH / 2);
      rampGroup.add(curb);
    }

    group.add(rampGroup);
  }

  return group;
}

export function createLowBarrier(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.82 });
  const stripeMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.44, metalness: 0.18 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });

  for (const sx of [-1.18, 1.18]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.76), steelMat);
    foot.position.set(sx, 0.06, 0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.24, 10), steelMat);
    post.position.set(sx, 0.68, 0);
    post.castShadow = true;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), beaconMat);
    beacon.position.set(sx, 1.38, 0);
    g.add(foot, post, beacon);
  }

  const board = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.58, 0.14), stripeMat);
  board.position.set(0, 0.88, 0);
  board.castShadow = true;
  board.receiveShadow = true;
  g.add(board);

  const lowerBoard = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.16, 0.1), steelMat);
  lowerBoard.position.set(0, 0.34, 0);
  g.add(lowerBoard);

  return g;
}

export function createHighBarrier(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.82 });
  const stripeMat = new THREE.MeshStandardMaterial({ map: textures.hazardStripe, roughness: 0.44, metalness: 0.16 });
  const signMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4, metalness: 0.25 });

  for (const sx of [-1.24, 1.24]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.82), steelMat);
    foot.position.set(sx, 0.08, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 2.75, 10), steelMat);
    leg.position.set(sx, 1.46, 0);
    leg.castShadow = true;
    g.add(foot, leg);
  }

  const board = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.05, 0.2), stripeMat);
  board.position.set(0, 1.98, 0);
  board.castShadow = true;
  g.add(board);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.18, 0.26), signMat);
  trim.position.set(0, 1.38, 0);
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.16, 0.26), steelMat);
  topTrim.position.set(0, 2.58, 0);
  g.add(trim, topTrim);

  return g;
}

export function createCoinMesh(textures: ProceduralTextureSet): THREE.Mesh {
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf5b301,
    emissive: 0x703d00,
    emissiveIntensity: 0.22,
    roughness: 0.16,
    metalness: 0.96,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: textures.coinFace,
    emissive: 0x5c3400,
    emissiveIntensity: 0.18,
    roughness: 0.18,
    metalness: 0.92,
  });
  const geo = new THREE.CylinderGeometry(0.42, 0.42, 0.11, 22);
  geo.rotateX(Math.PI / 2);
  const coin = new THREE.Mesh(geo, [rimMat, faceMat, faceMat]);
  coin.castShadow = false;
  return coin;
}

export function createPowerUpMesh(type: PowerUpType): THREE.Group {
  const g = new THREE.Group();

  const haloColor =
    type === 'magnet'
      ? 0xef4444
      : type === 'jetpack'
      ? 0xff7b29
      : type === 'sneakers'
      ? 0x84cc16
      : type === 'multiplier'
      ? 0x3b82f6
      : 0x0ea5e9;

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.048, 10, 28),
    new THREE.MeshBasicMaterial({ color: haloColor, transparent: true, opacity: 0.8 })
  );
  g.add(halo);

  if (type === 'magnet') {
    const redMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.24, metalness: 0.4, clearcoat: 0.8 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.94 });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 12, 22, Math.PI), redMat);
    arch.position.y = 0.05;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.32, 12), redMat);
    legL.position.set(-0.32, -0.1, 0);
    const legR = legL.clone();
    legR.position.x = 0.32;
    const tipL = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.14, 12), tipMat);
    tipL.position.set(-0.32, -0.28, 0);
    const tipR = tipL.clone();
    tipR.position.x = 0.32;
    g.add(arch, legL, legR, tipL, tipR);
  } else if (type === 'jetpack') {
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.16, metalness: 0.95 });
    const orangeMat = new THREE.MeshPhysicalMaterial({ color: 0xea580c, roughness: 0.26, metalness: 0.3, clearcoat: 0.85 });
    for (const sx of [-0.18, 0.18]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.58, 14), metalMat);
      tank.position.x = sx;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.2, 14), orangeMat);
      cap.position.set(sx, 0.39, 0);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 8), new THREE.MeshBasicMaterial({ color: 0xfcd34d }));
      flame.rotation.x = Math.PI;
      flame.position.set(sx, -0.4, 0);
      g.add(tank, cap, flame);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.16), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    g.add(bar);
  } else if (type === 'sneakers') {
    const limeMat = new THREE.MeshPhysicalMaterial({ color: 0x65a30d, roughness: 0.32, metalness: 0.16, clearcoat: 0.7 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.72), whiteMat);
    sole.position.y = -0.18;
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.28, 6, 10), limeMat);
    upper.rotation.x = Math.PI / 2;
    upper.position.set(0, -0.02, 0.02);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.36), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6 }));
    wing.position.set(0.18, 0.1, 0.16);
    wing.rotation.x = -0.35;
    g.add(sole, upper, wing);
  } else if (type === 'multiplier') {
    const blueMat = new THREE.MeshPhysicalMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.32,
      roughness: 0.2,
      metalness: 0.5,
      clearcoat: 1.0,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.16, metalness: 0.94 });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), blueMat);
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.14), goldMat);
    bar1.rotation.z = Math.PI / 4;
    const bar2 = bar1.clone();
    bar2.rotation.z = -Math.PI / 4;
    g.add(core, bar1, bar2);
  } else {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.08, 0.96),
      new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.2, metalness: 0.45, clearcoat: 1.0 })
    );
    deck.rotation.x = 0.35;
    deck.rotation.z = 0.22;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.04, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.3 })
    );
    stripe.rotation.copy(deck.rotation);
    g.add(deck, stripe);
  }

  return g;
}

export function createEnvironmentChunk(
  textures: ProceduralTextureSet,
  chunkIndex: number
): THREE.Group {
  const group = new THREE.Group();

  // Wide gravel apron underneath so terrain never shows void edges
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x4f4840, roughness: 0.96 });
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(160, CHUNK_LENGTH), skirtMat);
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.set(0, -0.05, 0);
  skirt.receiveShadow = true;
  group.add(skirt);

  // Realistic bump-mapped crushed granite ballast + gleaming worn steel rails
  const ballastMat = new THREE.MeshStandardMaterial({
    map: textures.trackBed,
    bumpMap: textures.trackBedBump,
    bumpScale: 0.08,
    roughnessMap: textures.trackBedRough,
    roughness: 0.92,
    metalness: 0.04,
  });
  const railCrownMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0e8,
    roughness: 0.16,
    metalness: 0.96,
  });
  const railRustMat = new THREE.MeshStandardMaterial({
    color: 0x5c3c2a,
    roughness: 0.85,
    metalness: 0.35,
  });

  for (const laneX of LANE_POSITIONS) {
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(LANE_WIDTH, CHUNK_LENGTH), ballastMat);
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(laneX, 0.0, 0);
    bed.receiveShadow = true;
    group.add(bed);

    // Two-part steel rails: oxidized rust web + gleaming polished steel running head!
    for (const rx of [-0.74, 0.74]) {
      const railWeb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, CHUNK_LENGTH), railRustMat);
      railWeb.position.set(laneX + rx, 0.05, 0);
      const railHead = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, CHUNK_LENGTH), railCrownMat);
      railHead.position.set(laneX + rx, 0.12, 0);
      railHead.receiveShadow = true;
      group.add(railWeb, railHead);
    }
  }

  // Raised concrete platforms with bump maps, yellow tactile strips, benches & brick viaduct walls
  const platTopMat = new THREE.MeshStandardMaterial({
    map: textures.platformConcrete,
    bumpMap: textures.platformBump,
    bumpScale: 0.035,
    roughness: 0.84,
  });
  const platSideMat = new THREE.MeshStandardMaterial({ color: 0x6f6860, roughness: 0.92 });
  const tactileMat = new THREE.MeshStandardMaterial({ color: 0xe6ad1e, roughness: 0.68 });
  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.brickWall,
    bumpMap: textures.brickBump,
    bumpScale: 0.07,
    roughness: 0.92,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.4, metalness: 0.78 });
  const woodBenchMat = new THREE.MeshStandardMaterial({ color: 0x805334, roughness: 0.8 });

  for (const side of [-1, 1] as const) {
    const plat = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.92, CHUNK_LENGTH), [
      platSideMat,
      platSideMat,
      platTopMat,
      platSideMat,
      platSideMat,
      platSideMat,
    ]);
    plat.position.set(side * 7.8, 0.44, 0);
    plat.receiveShadow = true;
    group.add(plat);

    // Subtle safety warning line along track drop-off
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, CHUNK_LENGTH), tactileMat);
    strip.position.set(side * 5.2, 0.91, 0);
    group.add(strip);

    // Weathered brick viaduct wall with coping cap & brick pilasters
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.8, CHUNK_LENGTH), brickMat);
    wall.position.set(side * 10.9, 3.2, 0);
    wall.receiveShadow = true;
    wall.castShadow = true;
    group.add(wall);

    for (const pz of [-15, 0, 15]) {
      const pilaster = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 5.1, 1.3),
        new THREE.MeshStandardMaterial({ color: 0x8a6d5c, roughness: 0.9 })
      );
      pilaster.position.set(side * 10.75, 3.3, pz);
      group.add(pilaster);
    }

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.28, CHUNK_LENGTH),
      new THREE.MeshStandardMaterial({ color: 0xc2b8aa, roughness: 0.85 })
    );
    cap.position.set(side * 10.9, 5.7, 0);
    group.add(cap);

    // Realistic platform benches & steel trash cans
    const bench = new THREE.Group();
    bench.position.set(side * 8.4, 0.92, 0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 2.8), woodBenchMat);
    seat.position.y = 0.46;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 2.8), woodBenchMat);
    back.position.set(side * 0.3, 0.78, 0);
    const legA = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.12), steelMat);
    legA.position.set(0, 0.23, -1.1);
    const legB = legA.clone();
    legB.position.z = 1.1;
    bench.add(seat, back, legA, legB);
    group.add(bench);

    // Modern transit streetlamps with curved mast arms
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff5cf });
    for (const pz of [-13, 9]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 5.4, 10), steelMat);
      pole.position.set(side * 6.5, 3.6, pz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.12), steelMat);
      arm.position.set(side * 5.9, 6.25, pz);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.22), bulbMat);
      bulb.position.set(side * 5.42, 6.17, pz);
      group.add(pole, arm, bulb);
    }

    // Multi-crown layered realistic boulevard trees behind brick viaduct wall
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.94 });
    const leafDark = new THREE.MeshStandardMaterial({ color: 0x2f6b36, roughness: 0.88 });
    const leafWarm = new THREE.MeshStandardMaterial({
      color: chunkIndex % 2 === 0 ? 0x45853b : 0x54913f,
      roughness: 0.84,
    });
    for (const tz of [-16, 2, 17]) {
      const tree = new THREE.Group();
      tree.position.set(side * 13.0, 0.9, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.44, 5.6, 8), trunkMat);
      trunk.position.y = 2.8;
      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), leafDark);
      c1.position.set(0, 6.2, 0);
      const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 1), leafWarm);
      c2.position.set(side * -0.95, 6.8, 0.7);
      const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 1), leafWarm);
      c3.position.set(side * 0.7, 5.5, -1.0);
      tree.add(trunk, c1, c2, c3);
      group.add(tree);
    }

    // High-rise glass & masonry city skyline behind tracks
    for (let bi = 0; bi < 2; bi++) {
      const texIdx = Math.abs(chunkIndex * 3 + bi + (side > 0 ? 1 : 0)) % textures.buildingFacades.length;
      const isGlass = texIdx === 2 || texIdx === 4;
      const bW = 11 + ((Math.abs(chunkIndex * 7 + bi * 5) % 5) * 1.5);
      const bH = (isGlass ? 22 : 14) + ((Math.abs(chunkIndex * 11 + bi * 13 + (side > 0 ? 3 : 0)) % 14) * 1.7);
      const bD = 18;
      const bz = bi === 0 ? -11 : 11;

      const facadeMat = new THREE.MeshStandardMaterial({
        map: textures.buildingFacades[texIdx],
        roughnessMap: isGlass ? undefined : textures.buildingRoughness,
        roughness: isGlass ? 0.16 : 0.78,
        metalness: isGlass ? 0.72 : 0.08,
      });
      const roofTopMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, bD), [
        facadeMat,
        facadeMat,
        roofTopMat,
        roofTopMat,
        facadeMat,
        facadeMat,
      ]);
      bMesh.position.set(side * (19.5 + bW * 0.4), bH / 2, bz);
      group.add(bMesh);

      // Rooftop mechanical penthouse / antenna for authentic skyline silhouette
      const penthouse = new THREE.Mesh(new THREE.BoxGeometry(bW * 0.42, 2.2, bD * 0.35), roofTopMat);
      penthouse.position.set(side * (19.5 + bW * 0.4), bH + 1.1, bz);
      group.add(penthouse);
      if (isGlass && bi === 0) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 6.5, 6), steelMat);
        spire.position.set(side * (19.5 + bW * 0.4), bH + 5.2, bz);
        group.add(spire);
      }
    }
  }

  // Realistic galvanized truss catenary signal gantry
  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.42, metalness: 0.8 });
  const gantry = new THREE.Group();
  gantry.position.z = -8;
  for (const sx of [-5.85, 5.85]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 8.4, 0.42), gantryMat);
    pillar.position.set(sx, 4.2, 0);
    gantry.add(pillar);
  }
  const lowerChord = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.2, 0.42), gantryMat);
  lowerChord.position.set(0, 7.65, 0);
  const upperChord = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.2, 0.42), gantryMat);
  upperChord.position.set(0, 8.35, 0);
  gantry.add(lowerChord, upperChord);

  // Diagonal steel truss struts across gantry span
  for (let tx = -5.2; tx <= 5.2; tx += 1.3) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.96, 0.12), gantryMat);
    strut.position.set(tx, 8.0, 0);
    strut.rotation.z = Math.abs(Math.round(tx)) % 2 === 0 ? 0.65 : -0.65;
    gantry.add(strut);
  }

  // Hooded multi-aspect railway signal boxes
  for (let i = 0; i < 3; i++) {
    const sigBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.88, 0.34), steelMat);
    sigBox.position.set(LANE_POSITIONS[i], 7.12, 0.26);
    const active = i === Math.abs(chunkIndex) % 3;
    const greenLamp = new THREE.Mesh(
      new THREE.CircleGeometry(0.12, 12),
      new THREE.MeshBasicMaterial({ color: active ? 0x162436 : 0x22c55e })
    );
    greenLamp.position.set(LANE_POSITIONS[i], 7.3, 0.44);
    const amberLamp = new THREE.Mesh(
      new THREE.CircleGeometry(0.12, 12),
      new THREE.MeshBasicMaterial({ color: active ? 0xfbbf24 : 0x162436 })
    );
    amberLamp.position.set(LANE_POSITIONS[i], 6.96, 0.44);
    gantry.add(sigBox, greenLamp, amberLamp);
  }
  group.add(gantry);

  // Overhead contact catenary cables + vertical droppers
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1f2937 });
  for (const laneX of LANE_POSITIONS) {
    const contactWire = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, CHUNK_LENGTH, 4), wireMat);
    contactWire.rotation.x = Math.PI / 2;
    contactWire.position.set(laneX, 7.62, 0);
    const messengerWire = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, CHUNK_LENGTH, 4), wireMat);
    messengerWire.rotation.x = Math.PI / 2;
    messengerWire.position.set(laneX, 8.22, 0);
    group.add(contactWire, messengerWire);
  }

  return group;
}

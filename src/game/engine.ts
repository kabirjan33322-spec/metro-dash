import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  BASE_SPEED,
  CHUNK_LENGTH,
  COYOTE_TIME,
  FAST_FALL_VELOCITY,
  GRAVITY,
  JETPACK_HEIGHT,
  JUMP_BUFFER_TIME,
  JUMP_VELOCITY,
  LANE_POSITIONS,
  LANE_SWITCH_LAMBDA,
  MAX_SPEED,
  PALETTE,
  PLAYER_HALF_WIDTH,
  PLAYER_HEIGHT,
  PLAYER_ROLL_HEIGHT,
  POWERUP_DURATIONS,
  RAMP_LENGTH,
  ROLL_DURATION,
  SPEED_RAMP_PER_SEC,
  STORAGE_KEY,
  SUPER_JUMP_VELOCITY,
  TRAIN_HEIGHT,
  TRAIN_LENGTH,
  TRAIN_WIDTH,
  VISIBLE_CHUNKS_AHEAD,
  VISIBLE_CHUNKS_BEHIND,
} from './constants';
import {
  createCoinMesh,
  createEnvironmentChunk,
  createHighBarrier,
  createInspectorRig,
  createLowBarrier,
  createPowerUpMesh,
  createRunnerRig,
  createTrainCar,
  InspectorRig,
  RunnerRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { ActivePowerUp, GamePhase, HudSnapshot, PersistentStats, PowerUpType } from './types';

interface ObstacleEntity {
  id: number;
  kind: 'train' | 'low_barrier' | 'high_barrier';
  lane: number; // -1, 0, 1
  z: number; // center z (player runs toward -Z)
  length: number;
  width: number;
  height: number;
  hasRampFront: boolean;
  speed: number; // moving toward +Z (oncoming express train)
  hornPlayed: boolean;
  mesh: THREE.Group;
  cleared?: boolean;
}

interface CoinEntity {
  lane: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Mesh;
  collected: boolean;
  magnetized: boolean;
}

interface PowerUpEntity {
  type: PowerUpType;
  lane: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  active: boolean;
}

interface TrackChunk {
  index: number;
  mesh: THREE.Group;
}

const _v3 = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function loadStats(): PersistentStats {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { highScore: 0, totalCoins: 0, bestDistance: 0 };
    const parsed = JSON.parse(raw) as Partial<PersistentStats>;
    return {
      highScore: Number.isFinite(parsed.highScore) ? Math.max(0, Math.floor(parsed.highScore!)) : 0,
      totalCoins: Number.isFinite(parsed.totalCoins) ? Math.max(0, Math.floor(parsed.totalCoins!)) : 0,
      bestDistance: Number.isFinite(parsed.bestDistance) ? Math.max(0, Math.floor(parsed.bestDistance!)) : 0,
    };
  } catch {
    return { highScore: 0, totalCoins: 0, bestDistance: 0 };
  }
}

function saveStats(stats: PersistentStats): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export class MetroDashEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private sound = new SoundEngine();

  private keyLight!: THREE.DirectionalLight;
  private skyDome!: THREE.Mesh;
  private sunSprite!: THREE.Sprite;
  private runner!: RunnerRig;
  private runnerShadow!: THREE.Mesh;
  private inspector!: InspectorRig;

  private chunks: TrackChunk[] = [];
  private obstacles: ObstacleEntity[] = [];
  private coins: CoinEntity[] = [];
  private powerUps: PowerUpEntity[] = [];
  private particles: Particle[] = [];
  private particleGeo: THREE.BoxGeometry;
  private nextObstacleId = 1;
  private nextSpawnZ = -34;
  private highestChunkIndex = 0;

  // Game state
  private phase: GamePhase = 'title';
  private stats: PersistentStats = loadStats();
  private score = 0;
  private distance = 0;
  private runCoins = 0;
  private speed = BASE_SPEED;
  private elapsedRun = 0;
  private worldTime = 0;
  private isNewBest = false;
  private crashReason = '';

  // Player kinematics
  private targetLane = 0; // -1, 0, 1
  private prevLane = 0;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private playerVy = 0;
  private grounded = true;
  private groundY = 0;
  private rollTimer = 0;
  private jumpBufferTimer = 0;
  private coyoteTimer = 0;
  private squashX = 1;
  private squashY = 1;
  private laneBank = 0;
  private stepAccum = 0;

  // Inspector chase / stumble / invulnerability
  private stumbleTimer = 0;
  private inspectorDist = 3.6;
  private invulnTimer = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;

  // Power-ups & Hoverboards
  private hoverboards = 2;
  private hoverboardTimer = 0;
  private activePowerUps: Record<Exclude<PowerUpType, 'hoverboard'>, number> = {
    magnet: 0,
    jetpack: 0,
    sneakers: 0,
    multiplier: 0,
  };
  private lastBoardCoinMilestone = 0;
  private jetpackSpawnTimer = 0;

  // Toast notifications
  private toastId = 0;
  private toast: HudSnapshot['toast'] = null;
  private toastTimer = 0;

  // Loop & lifecycle
  private frameId = 0;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private disposed = false;
  private contextLost = false;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchTracking = false;
  private lastTapTime = 0;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdbe8f2);
    this.scene.fog = new THREE.FogExp2(0xdfcfc2, 0.0068);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.2, 260);
    this.camera.position.set(0, 6.4, 11.2);
    this.camera.lookAt(0, 2.2, -16);

    // Zero-dependency studio environment map for crisp metallic reflections on rails, coins, trains
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer);
    this.particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

    this.setupLightingAndSky();
    this.setupActors();
    this.setupParticlePool();
    this.resetWorldToTitle();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private setupLightingAndSky(): void {
    // Rich azure sky to warm terracotta-concrete ground bounce light
    const hemi = new THREE.HemisphereLight(0xaad5f7, 0x7c6148, 0.96);
    this.scene.add(hemi);

    // Dramatic low-angle golden-hour sunlight casting long realistic shadows across tracks
    this.keyLight = new THREE.DirectionalLight(0xffdfb0, 2.25);
    this.keyLight.position.set(24, 21, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 95;
    const d = 26;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Crisp cool backlight rim highlighting brushed steel trains & runner shoulders
    const rim = new THREE.DirectionalLight(0x88c9f8, 0.72);
    rim.position.set(-18, 14, -30);
    this.scene.add(rim);

    // Sky gradient dome moving with player so horizon never shrinks
    const domeGeo = new THREE.SphereGeometry(215, 32, 20);
    const domeMat = new THREE.MeshBasicMaterial({
      map: this.textures.skyDome,
      side: THREE.BackSide,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(domeGeo, domeMat);
    this.scene.add(this.skyDome);

    // Soft golden sun bloom sprite floating near the low sun azimuth
    const sunMat = new THREE.SpriteMaterial({
      map: this.textures.sunGlow,
      transparent: true,
      depthWrite: false,
      fog: false,
      opacity: 0.78,
    });
    this.sunSprite = new THREE.Sprite(sunMat);
    this.sunSprite.scale.set(68, 68, 1);
    this.scene.add(this.sunSprite);
  }

  private setupActors(): void {
    this.runner = createRunnerRig();
    this.scene.add(this.runner.root);

    // Crisp radial contact shadow beneath runner so jumps always read depth clearly
    const shadowGeo = new THREE.PlaneGeometry(1.45, 1.45);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    this.runnerShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.runnerShadow.rotation.x = -Math.PI / 2;
    this.runnerShadow.position.y = 0.08;
    this.scene.add(this.runnerShadow);

    this.inspector = createInspectorRig();
    this.scene.add(this.inspector.root);
  }

  private setupParticlePool(): void {
    for (let i = 0; i < 96; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffc627 });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        scale: 1,
        active: false,
      });
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    spread = 4.5,
    upBias = 3.2,
    sizeScale = 1
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.mesh.visible = true;
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        p.mesh.position.set(x, y, z);
        p.vx = (Math.random() - 0.5) * spread * 2;
        p.vy = upBias + Math.random() * spread;
        p.vz = (Math.random() - 0.5) * spread * 1.6;
        p.life = 0;
        p.maxLife = 0.28 + Math.random() * 0.28;
        p.scale = (0.7 + Math.random() * 0.7) * sizeScale;
        p.mesh.scale.setScalar(p.scale);
        spawned++;
      }
    }
  }

  private clearDynamicEntities(): void {
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    this.obstacles = [];
    for (const c of this.coins) this.scene.remove(c.mesh);
    this.coins = [];
    for (const p of this.powerUps) this.scene.remove(p.mesh);
    this.powerUps = [];
    for (const ch of this.chunks) this.scene.remove(ch.mesh);
    this.chunks = [];
    for (const pt of this.particles) {
      pt.active = false;
      pt.mesh.visible = false;
    }
  }

  private ensureChunks(): void {
    const playerChunk = Math.floor(-this.playerZ / CHUNK_LENGTH);
    const minChunk = playerChunk - VISIBLE_CHUNKS_BEHIND;
    const maxChunk = playerChunk + VISIBLE_CHUNKS_AHEAD;

    // Remove behind camera
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      if (this.chunks[i].index < minChunk) {
        this.scene.remove(this.chunks[i].mesh);
        this.chunks.splice(i, 1);
      }
    }

    // Add missing ahead
    const existing = new Set(this.chunks.map((c) => c.index));
    for (let idx = minChunk; idx <= maxChunk; idx++) {
      if (!existing.has(idx)) {
        const mesh = createEnvironmentChunk(this.textures, idx);
        mesh.position.z = -idx * CHUNK_LENGTH;
        this.scene.add(mesh);
        this.chunks.push({ index: idx, mesh });
        if (idx > this.highestChunkIndex) this.highestChunkIndex = idx;
      }
    }
  }

  private resetWorldToTitle(): void {
    this.clearDynamicEntities();
    this.phase = 'title';
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.playerVy = 0;
    this.targetLane = 0;
    this.prevLane = 0;
    this.grounded = true;
    this.groundY = 0;
    this.rollTimer = 0;
    this.hoverboardTimer = 0;
    this.activePowerUps = { magnet: 0, jetpack: 0, sneakers: 0, multiplier: 0 };
    this.highestChunkIndex = 0;
    this.ensureChunks();

    // Stage vibrant hero trains flanking the center track for an iconic Title Screen vista!
    this.spawnTrain(-1, -18, 0, false, false);
    this.spawnTrain(1, -24, 1, false, true);
    this.spawnTrain(0, -56, 2, true, false);
    this.spawnTrain(-1, -52, 1, false, false);
    this.spawnTrain(1, -68, 0, false, false);

    // Inviting arc of golden coins right in front of the player
    this.spawnCoinLine(0, -10, -28, 6, 1.15);
    this.updateRunnerVisuals(0.016, false);
    this.emitHud();
  }

  public startGame(): void {
    this.sound.unlock();
    this.clearDynamicEntities();

    this.phase = 'playing';
    this.score = 0;
    this.distance = 0;
    this.runCoins = 0;
    this.speed = BASE_SPEED;
    this.elapsedRun = 0;
    this.isNewBest = false;
    this.crashReason = '';

    this.targetLane = 0;
    this.prevLane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.playerVy = 0;
    this.grounded = true;
    this.groundY = 0;
    this.rollTimer = 0;
    this.jumpBufferTimer = 0;
    this.coyoteTimer = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.laneBank = 0;

    // Classic Subway Surfers opening chase: Inspector right behind you for first 3.5s!
    this.stumbleTimer = 3.5;
    this.inspectorDist = 2.6;
    this.invulnTimer = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;

    this.hoverboards = 2;
    this.hoverboardTimer = 0;
    this.lastBoardCoinMilestone = 0;
    this.activePowerUps = { magnet: 0, jetpack: 0, sneakers: 0, multiplier: 0 };
    this.toast = null;
    this.toastTimer = 0;

    this.highestChunkIndex = 0;
    this.ensureChunks();

    this.nextSpawnZ = -32;
    // Gentle welcoming opening segment with clear coin trail & first jump barrier
    this.spawnCoinLine(0, -12, -26, 5, 1.1);
    this.spawnLowBarrier(0, -32);
    this.spawnCoinArc(0, -32, 3.0);
    this.spawnLowBarrier(-1, -48);
    this.spawnTrain(1, -54, 1, false, true);
    this.spawnCoinLine(1, -38, -46, 3, 1.15);
    this.nextSpawnZ = -74;

    // Pre-populate horizon
    while (this.nextSpawnZ > this.playerZ - 210) {
      this.spawnPatternSegment();
    }

    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.resetWorldToTitle();
  }

  public toggleMute(): boolean {
    const m = this.sound.toggleMute();
    this.emitHud();
    return m;
  }

  public activateHoverboard(): void {
    if (this.phase !== 'playing') return;
    if (this.hoverboardTimer > 0 || this.activePowerUps.jetpack > 0) return;
    if (this.hoverboards <= 0) return;

    this.sound.unlock();
    this.hoverboards -= 1;
    this.hoverboardTimer = POWERUP_DURATIONS.hoverboard;
    this.sound.playBoardActivate();
    this.spawnParticles(this.playerX, this.playerY + 0.2, this.playerZ, 0x38bdf8, 16, 4.5, 2.2);
    this.showToast('Hoverboard active', 'teal');
    this.emitHud();
  }

  public queueMove(dir: -1 | 1): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    const next = THREE.MathUtils.clamp(this.targetLane + dir, -1, 1);
    if (next !== this.targetLane) {
      this.prevLane = this.targetLane;
      this.targetLane = next;
      this.laneBank = -dir * 0.34;
      this.sound.playLaneSwitch();
    }
  }

  public queueJump(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.jumpBufferTimer = JUMP_BUFFER_TIME;
  }

  public queueRoll(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.activePowerUps.jetpack > 0) return;
    if (!this.grounded) {
      // Iconic fast-fall slam right into roll!
      this.playerVy = Math.min(this.playerVy, FAST_FALL_VELOCITY);
    }
    this.rollTimer = ROLL_DURATION;
    this.squashX = 1.25;
    this.squashY = 0.65;
    this.sound.playRoll();
    if (this.grounded) {
      this.spawnParticles(this.playerX, this.playerY + 0.15, this.playerZ + 0.2, 0xd6cfc4, 7, 2.5, 1.4, 0.8);
    }
  }

  private showToast(text: string, tone: 'gold' | 'teal' | 'coral'): void {
    this.toastId += 1;
    this.toast = { id: this.toastId, text, tone };
    this.toastTimer = 1.9;
  }

  private spawnTrain(
    lane: number,
    centerZ: number,
    variant: 0 | 1 | 2,
    moving = false,
    hasRampFront = false
  ): void {
    const mesh = createTrainCar(this.textures, variant, {
      hasHeadlights: moving,
      hasRampFront: hasRampFront && !moving,
    });
    mesh.position.set(LANE_POSITIONS[lane + 1], 0, centerZ);
    this.scene.add(mesh);

    this.obstacles.push({
      id: this.nextObstacleId++,
      kind: 'train',
      lane,
      z: centerZ,
      length: TRAIN_LENGTH,
      width: TRAIN_WIDTH,
      height: TRAIN_HEIGHT,
      hasRampFront: hasRampFront && !moving,
      speed: moving ? 14 + Math.min(10, (this.speed - BASE_SPEED) * 0.45) : 0,
      hornPlayed: false,
      mesh,
    });
  }

  private spawnLowBarrier(lane: number, z: number): void {
    const mesh = createLowBarrier(this.textures);
    mesh.position.set(LANE_POSITIONS[lane + 1], 0, z);
    this.scene.add(mesh);
    this.obstacles.push({
      id: this.nextObstacleId++,
      kind: 'low_barrier',
      lane,
      z,
      length: 0.72,
      width: 2.56,
      height: 1.24,
      hasRampFront: false,
      speed: 0,
      hornPlayed: false,
      mesh,
    });
  }

  private spawnHighBarrier(lane: number, z: number): void {
    const mesh = createHighBarrier(this.textures);
    mesh.position.set(LANE_POSITIONS[lane + 1], 0, z);
    this.scene.add(mesh);
    this.obstacles.push({
      id: this.nextObstacleId++,
      kind: 'high_barrier',
      lane,
      z,
      length: 0.76,
      width: 2.56,
      height: 2.6,
      hasRampFront: false,
      speed: 0,
      hornPlayed: false,
      mesh,
    });
  }

  private spawnCoin(lane: number, y: number, z: number): void {
    const mesh = createCoinMesh(this.textures);
    const x = LANE_POSITIONS[lane + 1];
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.coins.push({ lane, x, y, z, mesh, collected: false, magnetized: false });
  }

  private spawnCoinLine(lane: number, startZ: number, endZ: number, count: number, y: number): void {
    if (count <= 1) {
      this.spawnCoin(lane, y, startZ);
      return;
    }
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      this.spawnCoin(lane, y, THREE.MathUtils.lerp(startZ, endZ, t));
    }
  }

  private spawnCoinArc(lane: number, centerZ: number, peakY: number): void {
    const offsets = [-5.6, -2.8, 0, 2.8, 5.6];
    offsets.forEach((dz, idx) => {
      const h = 1.15 + Math.sin((idx / (offsets.length - 1)) * Math.PI) * (peakY - 1.15);
      this.spawnCoin(lane, h, centerZ + dz);
    });
  }

  private spawnPowerUp(type: PowerUpType, lane: number, y: number, z: number): void {
    const mesh = createPowerUpMesh(type);
    mesh.position.set(LANE_POSITIONS[lane + 1], y, z);
    this.scene.add(mesh);
    this.powerUps.push({ type, lane, y, z, mesh, collected: false });
  }

  private maybeSpawnPowerUp(lane: number, y: number, z: number, chance = 0.24): void {
    if (Math.random() > chance) return;
    const pool: PowerUpType[] = ['magnet', 'sneakers', 'multiplier', 'jetpack', 'hoverboard'];
    const type = pool[Math.floor(Math.random() * pool.length)];
    this.spawnPowerUp(type, lane, y, z);
  }

  private spawnPatternSegment(): void {
    const z0 = this.nextSpawnZ;
    const difficulty = Math.min(1, this.elapsedRun / 80);
    const lanes = [-1, 0, 1];
    const shuffle = <T,>(arr: T[]) => arr.sort(() => Math.random() - 0.5);
    const pick = shuffle([...lanes]);

    const pattern = Math.floor(Math.random() * 6);

    if (pattern === 0) {
      // Train canyon: 2 trains side-by-side, open coin lane in the 3rd
      const openLane = pick[0];
      const trainA = pick[1];
      const trainB = pick[2];
      const vA = (Math.floor(Math.random() * 3) as 0 | 1 | 2);
      const vB = (Math.floor(Math.random() * 3) as 0 | 1 | 2);
      const movingA = Math.random() < 0.28 + difficulty * 0.25;
      this.spawnTrain(trainA, z0 - 8, vA, movingA, false);
      this.spawnTrain(trainB, z0 - 8 - (Math.random() < 0.4 ? 6 : 0), vB, false, true);
      this.spawnCoinLine(openLane, z0 + 2, z0 - 18, 6, 1.15);
      this.maybeSpawnPowerUp(trainB, TRAIN_HEIGHT + 1.25, z0 - 8, 0.4);
      this.nextSpawnZ = z0 - (34 + Math.random() * 6);
    } else if (pattern === 1) {
      // Ramp-to-rooftop highway with chained roof cars & big reward coins
      const roofLane = pick[0];
      const sideLane = pick[1];
      const v = (Math.floor(Math.random() * 3) as 0 | 1 | 2);
      this.spawnTrain(roofLane, z0 - 10, v, false, true);
      this.spawnTrain(roofLane, z0 - 10 - TRAIN_LENGTH - 0.8, ((v + 1) % 3) as 0 | 1 | 2, false, false);
      this.spawnCoinLine(roofLane, z0 - 3, z0 - 32, 8, TRAIN_HEIGHT + 1.15);
      this.maybeSpawnPowerUp(roofLane, TRAIN_HEIGHT + 1.25, z0 - 18, 0.55);

      this.spawnLowBarrier(sideLane, z0 - 6);
      this.spawnCoinArc(sideLane, z0 - 6, 3.1);
      if (Math.random() < 0.55) {
        this.spawnHighBarrier(pick[2], z0 - 20);
        this.spawnCoinLine(pick[2], z0 - 14, z0 - 26, 4, 0.72);
      }
      this.nextSpawnZ = z0 - 48;
    } else if (pattern === 2) {
      // Alternating Jump & Roll barrier slalom (pure Subway Surfers reflex flow!)
      this.spawnLowBarrier(pick[0], z0 - 4);
      this.spawnCoinArc(pick[0], z0 - 4, 3.1);
      this.spawnHighBarrier(pick[1], z0 - 4);
      this.spawnCoinLine(pick[1], z0, z0 - 8, 4, 0.72);
      this.spawnLowBarrier(pick[2], z0 - 18);
      this.spawnHighBarrier(pick[0], z0 - 24);
      this.maybeSpawnPowerUp(pick[2], 2.4, z0 - 18, 0.3);
      this.nextSpawnZ = z0 - 36;
    } else if (pattern === 3) {
      // Triple train staggered yard (fast weaving!)
      this.spawnTrain(pick[0], z0 - 6, 0, false, true);
      this.spawnTrain(pick[1], z0 - 20, 1, Math.random() < 0.35 + difficulty * 0.2, false);
      this.spawnTrain(pick[2], z0 - 32, 2, false, true);
      this.spawnCoinLine(pick[1], z0 + 1, z0 - 9, 4, 1.15);
      this.spawnCoinLine(pick[0], z0 - 18, z0 - 28, 4, 1.15);
      this.nextSpawnZ = z0 - 48;
    } else if (pattern === 4) {
      // High-speed oncoming express train telegraph + flanking barriers
      const expLane = pick[0];
      this.spawnTrain(expLane, z0 - 24, 2, true, false);
      this.spawnCoinLine(pick[1], z0 + 2, z0 - 16, 6, 1.15);
      this.spawnLowBarrier(pick[2], z0 - 10);
      this.spawnHighBarrier(pick[1], z0 - 24);
      this.maybeSpawnPowerUp(pick[1], 1.25, z0 - 6, 0.35);
      this.nextSpawnZ = z0 - 40;
    } else {
      // Open sprint plaza with coin ribbons & generous power-up chance
      this.spawnLowBarrier(pick[0], z0 - 8);
      this.spawnCoinLine(pick[1], z0, z0 - 20, 6, 1.15);
      this.spawnCoinLine(pick[2], z0 - 4, z0 - 18, 5, 1.15);
      this.spawnHighBarrier(pick[2], z0 - 20);
      this.maybeSpawnPowerUp(pick[0], 1.3, z0 - 18, 0.45);
      this.nextSpawnZ = z0 - 32;
    }
  }

  private getGroundHeightAt(x: number, z: number, currentY: number): number {
    let supportY = 0;
    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i];
      if (o.kind !== 'train') continue;
      const ox = LANE_POSITIONS[o.lane + 1];
      if (Math.abs(x - ox) > o.width * 0.5 + 0.18) continue;

      const frontEdge = o.z + o.length / 2;
      const backEdge = o.z - o.length / 2;

      // On top of the flat train roof
      if (z <= frontEdge + 0.35 && z >= backEdge - 0.35 && currentY >= o.height - 0.85) {
        if (o.height > supportY) supportY = o.height;
      }

      // Smooth walk-up ramp in front of ramp cars!
      if (o.hasRampFront) {
        const rampEnd = frontEdge + RAMP_LENGTH;
        if (z <= rampEnd + 0.2 && z >= frontEdge - 0.2) {
          const t = THREE.MathUtils.clamp((rampEnd - z) / RAMP_LENGTH, 0, 1);
          const rampY = t * o.height;
          if (currentY >= rampY - 0.95 && rampY > supportY) {
            supportY = rampY;
          }
        }
      }
    }
    return supportY;
  }

  private triggerImpactShieldOrCrash(reason: string): void {
    if (this.invulnTimer > 0) return;

    // Hoverboard saves you dramatically!
    if (this.hoverboardTimer > 0) {
      this.hoverboardTimer = 0;
      this.invulnTimer = 1.85;
      this.hitstopTimer = 0.055;
      this.shakeTimer = 0.35;
      this.shakeIntensity = 0.42;
      this.sound.playBoardShatter();
      this.spawnParticles(this.playerX, this.playerY + 0.8, this.playerZ, 0x38bdf8, 28, 7.5, 4.2, 1.35);
      this.spawnParticles(this.playerX, this.playerY + 0.8, this.playerZ, 0xffc627, 18, 6.2, 3.8, 1.2);

      // Blast away close obstacles directly ahead so player lands cleanly
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];
        if (Math.abs(o.z - this.playerZ) < 18 && o.z < this.playerZ + 6) {
          this.scene.remove(o.mesh);
          this.obstacles.splice(i, 1);
        }
      }

      this.showToast('Board saved you!', 'teal');
      this.emitHud();
      return;
    }

    // Real crash — game over!
    this.phase = 'gameover';
    this.crashReason = reason;
    this.hitstopTimer = 0.06;
    this.shakeTimer = 0.42;
    this.shakeIntensity = 0.55;
    this.stumbleTimer = 6;
    this.inspectorDist = 1.15;
    this.sound.playCrash();
    this.spawnParticles(this.playerX, this.playerY + 1.1, this.playerZ, 0xff5a3d, 26, 6.8, 4.0, 1.25);
    this.spawnParticles(this.playerX, this.playerY + 1.1, this.playerZ, 0xffc627, 16, 5.4, 3.2, 1.1);

    const finalScore = Math.floor(this.score);
    const finalDist = Math.floor(this.distance);
    if (finalScore > this.stats.highScore) {
      this.stats.highScore = finalScore;
      this.isNewBest = true;
    }
    if (finalDist > this.stats.bestDistance) {
      this.stats.bestDistance = finalDist;
    }
    this.stats.totalCoins += this.runCoins;
    saveStats(this.stats);
    this.emitHud();
  }

  private handleStumble(pushBackLane: number): void {
    if (this.invulnTimer > 0) return;
    if (this.stumbleTimer > 0.2 && this.inspectorDist < 1.95) {
      this.triggerImpactShieldOrCrash('Caught by Inspector!');
      return;
    }

    this.targetLane = pushBackLane;
    this.prevLane = pushBackLane;
    this.stumbleTimer = 5.5;
    this.invulnTimer = 0.55;
    this.shakeTimer = 0.2;
    this.shakeIntensity = 0.22;
    this.sound.playStumble();
    this.spawnParticles(this.playerX, this.playerY + 0.9, this.playerZ, 0xf4b928, 12, 4.2, 2.5);
    this.showToast('Close call!', 'coral');
  }

  private checkCollisions(): void {
    const pLeft = this.playerX - PLAYER_HALF_WIDTH;
    const pRight = this.playerX + PLAYER_HALF_WIDTH;
    const pHeight = this.rollTimer > 0 ? PLAYER_ROLL_HEIGHT : PLAYER_HEIGHT;
    const pBottom = this.playerY;
    const pTop = this.playerY + pHeight;
    const pZ = this.playerZ;
    const jetpackActive = this.activePowerUps.jetpack > 0;

    if (!jetpackActive) {
      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        const ox = LANE_POSITIONS[o.lane + 1];
        const oLeft = ox - o.width * 0.5;
        const oRight = ox + o.width * 0.5;
        const oFront = o.z + o.length * 0.5;
        const oBack = o.z - o.length * 0.5;

        // Horizontal X overlap check
        if (pRight < oLeft + 0.08 || pLeft > oRight - 0.08) continue;
        // Z overlap check
        if (pZ + 0.34 < oBack || pZ - 0.34 > oFront) continue;

        if (o.kind === 'train') {
          // Safely standing on roof or ramping up
          if (pBottom >= o.height - 0.55) continue;

          // Determine side-graze stumble vs head-on crash
          const penetrationZ = Math.min(oFront - (pZ - 0.34), (pZ + 0.34) - oBack);
          const sideHit = penetrationZ > 1.1 && this.prevLane !== o.lane && Math.abs(this.playerX - ox) > o.width * 0.24;
          if (sideHit) {
            this.handleStumble(this.prevLane);
            return;
          }
          this.triggerImpactShieldOrCrash(o.speed > 0 ? 'Hit by Express Train' : 'Crashed into Train');
          return;
        } else if (o.kind === 'low_barrier') {
          if (pBottom < o.height - 0.14) {
            this.triggerImpactShieldOrCrash('Tripped on Barrier');
            return;
          }
        } else if (o.kind === 'high_barrier') {
          // Clearance underneath overhead barrier is 1.24m
          if (pTop > 1.24) {
            this.triggerImpactShieldOrCrash('Hit Overhead Sign');
            return;
          }
        }
      }
    }

    // Coin pickups
    const coinMult = this.activePowerUps.multiplier > 0 ? 2 : 1;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (c.collected) continue;
      const dx = c.x - this.playerX;
      const dy = c.y - (this.playerY + 0.95);
      const dz = c.z - this.playerZ;
      if (dx * dx + dy * dy + dz * dz < 1.38 * 1.38) {
        c.collected = true;
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
        this.runCoins += 1;
        this.score += 10 * coinMult;
        this.sound.playCoin();
        this.spawnParticles(c.x, c.y, c.z, 0xffd166, 6, 3.0, 1.8, 0.72);

        // Award a bonus Hoverboard every 60 coins collected!
        if (this.runCoins - this.lastBoardCoinMilestone >= 60) {
          this.lastBoardCoinMilestone = this.runCoins;
          this.hoverboards += 1;
          this.showToast('+1 Hoverboard', 'teal');
        }
      }
    }

    // Power-up pickups
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      if (pu.collected) continue;
      const px = LANE_POSITIONS[pu.lane + 1];
      const dx = px - this.playerX;
      const dy = pu.y - (this.playerY + 1.0);
      const dz = pu.z - this.playerZ;
      if (dx * dx + dy * dy + dz * dz < 1.75 * 1.75) {
        pu.collected = true;
        this.scene.remove(pu.mesh);
        this.powerUps.splice(i, 1);
        this.sound.playPowerUp();
        this.spawnParticles(px, pu.y, pu.z, 0xffffff, 14, 5.2, 3.0, 1.05);

        if (pu.type === 'hoverboard') {
          this.hoverboards += 1;
          this.showToast('+1 Hoverboard', 'teal');
        } else if (pu.type === 'jetpack') {
          this.activePowerUps.jetpack = POWERUP_DURATIONS.jetpack;
          this.rollTimer = 0;
          this.jetpackSpawnTimer = 0;
          this.showToast('Jetpack Boost!', 'coral');
        } else if (pu.type === 'magnet') {
          this.activePowerUps.magnet = POWERUP_DURATIONS.magnet;
          this.showToast('Coin Magnet', 'coral');
        } else if (pu.type === 'sneakers') {
          this.activePowerUps.sneakers = POWERUP_DURATIONS.sneakers;
          this.showToast('Super Sneakers', 'teal');
        } else if (pu.type === 'multiplier') {
          this.activePowerUps.multiplier = POWERUP_DURATIONS.multiplier;
          this.showToast('2× Score Multiplier', 'gold');
        }
        this.emitHud();
      }
    }
  }

  private updateRunnerVisuals(dt: number, isRunning: boolean): void {
    const r = this.runner;
    r.root.position.set(this.playerX, this.playerY, this.playerZ);

    // Squash & stretch elastic spring back to (1,1)
    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    this.laneBank = THREE.MathUtils.damp(this.laneBank, 0, 10, dt);

    const isRolling = this.rollTimer > 0 && this.activePowerUps.jetpack <= 0;
    const isJetpack = this.activePowerUps.jetpack > 0;
    const isBoard = this.hoverboardTimer > 0 && !isJetpack;

    r.body.scale.set(this.squashX, isRolling ? 0.56 : this.squashY, isRolling ? 1.18 : 1);
    r.body.rotation.z = this.laneBank + (isBoard ? Math.sin(this.worldTime * 5) * 0.05 : 0);

    // Blink briefly during post-shield invulnerability
    r.body.visible = this.invulnTimer > 0 ? Math.floor(this.invulnTimer * 18) % 2 === 0 : true;

    // Power-up gear attachments
    r.backpack.visible = !isJetpack;
    r.jetpack.visible = isJetpack;
    r.hoverboard.visible = isBoard;
    r.magnetAura.visible = this.activePowerUps.magnet > 0;
    if (r.magnetAura.visible) {
      r.magnetAura.rotation.z = this.worldTime * 4.5;
      const pulse = 0.94 + Math.sin(this.worldTime * 9) * 0.08;
      r.magnetAura.scale.setScalar(pulse);
    }

    const superActive = this.activePowerUps.sneakers > 0;
    r.leftShoeSuper.visible = superActive;
    r.rightShoeSuper.visible = superActive;

    if (isJetpack) {
      r.torso.rotation.x = -0.32;
      r.leftLeg.rotation.x = 0.35;
      r.rightLeg.rotation.x = 0.52;
      r.leftArm.rotation.x = 0.28;
      r.rightArm.rotation.x = -0.18;
      const flicker = 0.8 + Math.random() * 0.65;
      r.flameLeft.scale.set(1, flicker, 1);
      r.flameRight.scale.set(1, flicker * (0.9 + Math.random() * 0.25), 1);
      if (Math.random() < 0.7) {
        this.spawnParticles(this.playerX - 0.14, this.playerY + 0.55, this.playerZ + 0.4, 0xffc627, 1, 0.8, -1.5, 0.7);
        this.spawnParticles(this.playerX + 0.14, this.playerY + 0.55, this.playerZ + 0.4, 0xff5a3d, 1, 0.8, -1.5, 0.7);
      }
    } else if (isBoard) {
      r.body.position.y = 0.16 + Math.sin(this.worldTime * 9) * 0.035;
      r.torso.rotation.x = -0.18;
      r.torso.rotation.y = 0.48;
      r.leftLeg.rotation.x = -0.22;
      r.rightLeg.rotation.x = 0.24;
      r.leftArm.rotation.x = 0.15;
      r.leftArm.rotation.z = -0.35;
      r.rightArm.rotation.x = -0.15;
      r.rightArm.rotation.z = 0.35;
    } else if (isRolling) {
      r.body.position.y = 0;
      r.torso.rotation.y = 0;
      r.torso.rotation.x = -0.85;
      r.leftArm.rotation.z = 0;
      r.rightArm.rotation.z = 0;
      r.leftLeg.rotation.x = -1.1;
      r.rightLeg.rotation.x = -1.1;
    } else if (!this.grounded && isRunning) {
      r.body.position.y = 0;
      r.torso.rotation.y = 0;
      r.torso.rotation.x = -0.2;
      r.leftArm.rotation.z = -0.2;
      r.rightArm.rotation.z = 0.2;
      r.leftArm.rotation.x = -0.8;
      r.rightArm.rotation.x = 0.55;
      r.leftLeg.rotation.x = 0.55;
      r.rightLeg.rotation.x = -0.45;
    } else {
      // Energetic sprint cycle (also gently plays during Title screen idle jog!)
      const cycleSpeed = isRunning ? this.speed * 0.62 : 9.2;
      const t = this.worldTime * cycleSpeed;
      const swing = isRunning ? 1.02 : 0.62;
      r.body.position.y = Math.abs(Math.sin(t)) * (isRunning ? 0.12 : 0.06);
      r.torso.rotation.y = 0;
      r.torso.rotation.x = isRunning ? -0.2 : -0.06;
      r.leftArm.rotation.z = 0;
      r.rightArm.rotation.z = 0;
      r.leftLeg.rotation.x = Math.sin(t) * swing;
      r.rightLeg.rotation.x = -Math.sin(t) * swing;
      r.leftArm.rotation.x = -Math.sin(t) * swing * 0.9;
      r.rightArm.rotation.x = Math.sin(t) * swing * 0.9;
    }

    // Update contact shadow right on the ground or train roof beneath the runner
    const shadowY = isJetpack ? this.getGroundHeightAt(this.playerX, this.playerZ, 12) : this.groundY;
    const heightAbove = Math.max(0, this.playerY - shadowY);
    this.runnerShadow.position.set(this.playerX, shadowY + 0.09, this.playerZ);
    const sScale = Math.max(0.4, 1 - heightAbove * 0.11);
    this.runnerShadow.scale.setScalar(sScale);
    (this.runnerShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.15, 0.62 - heightAbove * 0.08);
  }

  private updateInspectorVisuals(dt: number): void {
    const ins = this.inspector;
    const targetDist = this.phase === 'title' ? 3.8 : this.stumbleTimer > 0 ? 2.15 : 8.8;
    if (this.phase !== 'gameover') {
      this.inspectorDist = THREE.MathUtils.damp(this.inspectorDist, targetDist, 3.8, dt);
    }

    const hideInspector = this.inspectorDist > 7.8 && this.phase === 'playing';
    ins.root.visible = !hideInspector;
    if (hideInspector) return;

    const ix = THREE.MathUtils.damp(ins.root.position.x, this.playerX, 7, dt);
    ins.root.position.set(ix, Math.max(0, this.groundY * 0.1), this.playerZ + this.inspectorDist);

    const t = this.worldTime * (this.phase === 'playing' ? 14 : 9);
    ins.body.position.y = Math.abs(Math.sin(t)) * 0.12;
    ins.leftLeg.rotation.x = Math.sin(t) * 0.85;
    ins.rightLeg.rotation.x = -Math.sin(t) * 0.85;
    ins.leftArm.rotation.x = -Math.sin(t) * 0.7;
    ins.rightArm.rotation.x = this.phase === 'gameover' ? -1.4 : Math.sin(t) * 0.7 - 0.35;

    // Guard dog bounding animation
    ins.dog.position.y = Math.abs(Math.sin(t * 1.15)) * 0.16;
    ins.dogLegs[0].rotation.x = Math.sin(t * 1.15) * 0.9;
    ins.dogLegs[1].rotation.x = -Math.sin(t * 1.15) * 0.9;
    ins.dogLegs[2].rotation.x = -Math.sin(t * 1.15) * 0.9;
    ins.dogLegs[3].rotation.x = Math.sin(t * 1.15) * 0.9;
  }

  private stepSimulation(dt: number): void {
    this.worldTime += dt;

    // Keep sky dome, solar glow & sun centered on player so horizon never disappears
    this.skyDome.position.set(0, 0, this.playerZ - 12);
    this.sunSprite.position.set(58, 38, this.playerZ - 165);
    this.keyLight.position.set(this.playerX + 24, 21, this.playerZ + 14);
    this.keyLight.target.position.set(this.playerX, 0, this.playerZ - 10);

    // Update toast expiry
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.emitHud();
      }
    }

    // Update pooled particles even during hitstop/gameover for lively impact feel
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 6 * dt;
      p.mesh.rotation.y += 5 * dt;
      const ratio = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale * ratio);
    }

    // Spin coins & floating power-ups
    for (let i = 0; i < this.coins.length; i++) {
      this.coins[i].mesh.rotation.y = this.worldTime * 3.4 + this.coins[i].z * 0.15;
    }
    for (let i = 0; i < this.powerUps.length; i++) {
      const pu = this.powerUps[i];
      pu.mesh.rotation.y = this.worldTime * 2.4;
      pu.mesh.position.y = pu.y + Math.sin(this.worldTime * 4.2 + pu.z) * 0.22;
    }

    if (this.phase === 'title') {
      // Sweeping golden-hour preview vista with runner jogging smoothly
      this.updateRunnerVisuals(dt, false);
      this.updateInspectorVisuals(dt);
      const panX = Math.sin(this.worldTime * 0.42) * 3.8;
      this.camera.position.set(panX, 5.4 + Math.sin(this.worldTime * 0.55) * 0.35, 9.6);
      this.camera.lookAt(0, 2.2, -18);
      return;
    }

    if (this.phase === 'paused') {
      return;
    }

    if (this.phase === 'gameover') {
      // Slight shake decay + pullback dramatic angle
      let sx = 0;
      let sy = 0;
      if (this.shakeTimer > 0) {
        this.shakeTimer -= dt;
        sx = (Math.random() - 0.5) * this.shakeIntensity;
        sy = (Math.random() - 0.5) * this.shakeIntensity;
      }
      this.updateInspectorVisuals(dt);
      const camTargetX = this.playerX * 0.55 + 2.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camTargetX, 3.5, dt) + sx;
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, Math.max(4.5, this.playerY + 4.4), 3.5, dt) + sy;
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.playerZ + 8.8, 3.5, dt);
      this.camera.lookAt(this.playerX, this.playerY + 1.1, this.playerZ - 2);
      return;
    }

    // Active Playing Loop!
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.elapsedRun += dt;
    this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.elapsedRun * SPEED_RAMP_PER_SEC);
    const moveZ = this.speed * dt;
    this.playerZ -= moveZ;
    this.distance += moveZ;

    // Score ticks faster with speed and active 2× Multiplier!
    const mult = this.activePowerUps.multiplier > 0 ? 2 : 1;
    this.score += moveZ * 0.72 * mult;

    // Power-up countdowns
    if (this.hoverboardTimer > 0) {
      this.hoverboardTimer = Math.max(0, this.hoverboardTimer - dt);
    }
    if (this.activePowerUps.magnet > 0) {
      this.activePowerUps.magnet = Math.max(0, this.activePowerUps.magnet - dt);
    }
    if (this.activePowerUps.sneakers > 0) {
      this.activePowerUps.sneakers = Math.max(0, this.activePowerUps.sneakers - dt);
    }
    if (this.activePowerUps.multiplier > 0) {
      this.activePowerUps.multiplier = Math.max(0, this.activePowerUps.multiplier - dt);
    }
    if (this.activePowerUps.jetpack > 0) {
      this.activePowerUps.jetpack = Math.max(0, this.activePowerUps.jetpack - dt);
      this.jetpackSpawnTimer -= dt;
      if (this.jetpackSpawnTimer <= 0 && this.activePowerUps.jetpack > 1.0) {
        this.jetpackSpawnTimer = 0.24;
        const lane = Math.floor(Math.random() * 3) - 1;
        this.spawnCoin(lane, JETPACK_HEIGHT + 0.9, this.playerZ - 48);
        if (Math.random() < 0.6) {
          this.spawnCoin((lane + 1) % 3 === 2 ? -1 : lane + 1, JETPACK_HEIGHT + 0.9, this.playerZ - 48);
        }
      }
    }

    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    // Horizontal lane switch damping
    const targetX = LANE_POSITIONS[this.targetLane + 1];
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, LANE_SWITCH_LAMBDA, dt);

    // Roll timer
    if (this.rollTimer > 0) {
      this.rollTimer = Math.max(0, this.rollTimer - dt);
    }

    // Vertical physics (or smooth Jetpack flight!)
    if (this.activePowerUps.jetpack > 0) {
      this.playerY = THREE.MathUtils.damp(this.playerY, JETPACK_HEIGHT, 6.5, dt);
      this.playerVy = 0;
      this.grounded = false;
      this.groundY = this.getGroundHeightAt(this.playerX, this.playerZ, this.playerY);
    } else {
      const supportY = this.getGroundHeightAt(this.playerX, this.playerZ, this.playerY);
      this.groundY = supportY;

      if (this.grounded) {
        this.coyoteTimer = COYOTE_TIME;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
        if (this.coyoteTimer > 0) {
          const superJump = this.activePowerUps.sneakers > 0;
          this.playerVy = superJump ? SUPER_JUMP_VELOCITY : JUMP_VELOCITY;
          this.grounded = false;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.rollTimer = 0;
          this.squashX = 0.8;
          this.squashY = 1.24;
          this.sound.playJump(superJump);
          this.spawnParticles(this.playerX, this.playerY + 0.1, this.playerZ, superJump ? 0x84cc16 : 0xd6cfc4, 7, 2.2, 1.5, 0.75);
        }
      }

      this.playerVy -= GRAVITY * dt;
      this.playerY += this.playerVy * dt;

      if (this.playerY <= supportY) {
        if (!this.grounded && this.playerVy < -8) {
          this.squashX = 1.2;
          this.squashY = 0.78;
          this.sound.playLand();
          this.spawnParticles(this.playerX, supportY + 0.1, this.playerZ, 0xd6cfc4, 6, 2.0, 1.2, 0.72);
        }
        this.playerY = supportY;
        this.playerVy = 0;
        this.grounded = true;
      } else if (this.playerY > supportY + 0.08) {
        this.grounded = false;
      }

      // Subtle rhythmic footsteps when sprinting on ground/roof
      if (this.grounded && this.rollTimer <= 0 && this.hoverboardTimer <= 0) {
        this.stepAccum += moveZ;
        if (this.stepAccum > 3.6) {
          this.stepAccum = 0;
          this.sound.playStep();
        }
      }
    }

    // Move oncoming express trains & play subtle warning horn when approaching
    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i];
      if (o.speed > 0) {
        o.z += o.speed * dt;
        o.mesh.position.z = o.z;
        const distAhead = this.playerZ - o.z;
        if (!o.hornPlayed && distAhead > 28 && distAhead < 58) {
          o.hornPlayed = true;
          this.sound.playTrainHorn();
        }
      }
    }

    // Coin Magnet suction!
    const magnetOn = this.activePowerUps.magnet > 0;
    if (magnetOn) {
      for (let i = 0; i < this.coins.length; i++) {
        const c = this.coins[i];
        if (c.collected) continue;
        const dz = c.z - this.playerZ;
        if (dz < 3 && dz > -22) {
          c.magnetized = true;
        }
        if (c.magnetized) {
          c.x = THREE.MathUtils.damp(c.x, this.playerX, 14, dt);
          c.y = THREE.MathUtils.damp(c.y, this.playerY + 1.0, 14, dt);
          c.z = THREE.MathUtils.damp(c.z, this.playerZ, 12, dt);
          c.mesh.position.set(c.x, c.y, c.z);
        }
      }
    }

    // Check obstacle, coin, and power-up collisions
    this.checkCollisions();

    // Recycle environment & spawn new fair patterns ahead
    this.ensureChunks();
    while (this.nextSpawnZ > this.playerZ - 210) {
      this.spawnPatternSegment();
    }

    // Cleanup passed entities behind camera
    const cullZ = this.playerZ + 22;
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (this.obstacles[i].z > cullZ) {
        this.scene.remove(this.obstacles[i].mesh);
        this.obstacles.splice(i, 1);
      }
    }
    for (let i = this.coins.length - 1; i >= 0; i--) {
      if (this.coins[i].z > cullZ) {
        this.scene.remove(this.coins[i].mesh);
        this.coins.splice(i, 1);
      }
    }
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      if (this.powerUps[i].z > cullZ) {
        this.scene.remove(this.powerUps[i].mesh);
        this.powerUps.splice(i, 1);
      }
    }

    this.updateRunnerVisuals(dt, true);
    this.updateInspectorVisuals(dt);

    // Dynamic chase camera with subtle speed FOV widening + screen shake
    const targetFov = 62 + ((this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 10 + (this.activePowerUps.jetpack > 0 ? 5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
      this.camera.updateProjectionMatrix();
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
    }

    const desiredCamX = this.playerX * 0.62;
    const desiredCamY = this.playerY * 0.68 + 5.9;
    const desiredCamZ = this.playerZ + 10.6;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamX, 8, dt) + shakeX;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamY, 7, dt) + shakeY;
    this.camera.position.z = desiredCamZ;

    _v3.set(this.playerX * 0.55, this.playerY * 0.62 + 1.85, this.playerZ - 14);
    this.camera.lookAt(_v3);

    // Throttled HUD updates (~15Hz) so React stays feather-light
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private emitHud(): void {
    const active: ActivePowerUp[] = [];
    (Object.keys(this.activePowerUps) as Exclude<PowerUpType, 'hoverboard'>[]).forEach((type) => {
      if (this.activePowerUps[type] > 0) {
        active.push({
          type,
          remaining: this.activePowerUps[type],
          duration: POWERUP_DURATIONS[type],
        });
      }
    });

    this.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      highScore: Math.max(this.stats.highScore, Math.floor(this.score)),
      coins: this.runCoins,
      totalCoins: this.stats.totalCoins + (this.phase === 'gameover' ? 0 : this.runCoins),
      distance: Math.floor(this.distance),
      speedPct: Math.round(((this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 100),
      multiplier: this.activePowerUps.multiplier > 0 ? 2 : 1,
      hoverboards: this.hoverboards,
      hoverboardActive: this.hoverboardTimer > 0,
      hoverboardRemaining: this.hoverboardTimer,
      hoverboardDuration: POWERUP_DURATIONS.hoverboard,
      activePowerUps: active,
      muted: this.sound.isMuted(),
      isNewBest: this.isNewBest,
      crashReason: this.crashReason,
      toast: this.toast,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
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

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (!this.contextLost) {
      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextFrame();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD')) {
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      this.togglePause();
      return;
    }

    if (this.phase !== 'playing') return;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.queueMove(-1);
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.queueMove(1);
        break;
      case 'ArrowUp':
      case 'KeyW':
        this.queueJump();
        break;
      case 'ArrowDown':
      case 'KeyS':
        this.queueRoll();
        break;
      case 'Space':
      case 'KeyB':
        this.activateHoverboard();
        break;
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if ((e.target as HTMLElement)?.closest('button')) return;

    const now = performance.now();
    if (now - this.lastTapTime < 280) {
      this.activateHoverboard();
      this.lastTapTime = 0;
    } else {
      this.lastTapTime = now;
    }

    this.touchStartX = e.clientX;
    this.touchStartY = e.clientY;
    this.touchTracking = true;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.touchTracking || this.phase !== 'playing') return;
    const dx = e.clientX - this.touchStartX;
    const dy = e.clientY - this.touchStartY;
    const threshold = 28;
    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
      if (Math.abs(dx) > Math.abs(dy)) {
        this.queueMove(dx > 0 ? 1 : -1);
      } else {
        if (dy < 0) this.queueJump();
        else this.queueRoll();
      }
      this.touchTracking = false;
    }
  };

  private onPointerUp = (): void => {
    this.touchTracking = false;
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onBlur = (): void => {
    this.touchTracking = false;
    if (this.phase === 'playing') {
      this.togglePause();
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('blur', this.onBlur);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('blur', this.onBlur);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearDynamicEntities();
    this.particleGeo.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}

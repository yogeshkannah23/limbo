import * as THREE from 'three';
import {
  ForestConfig,
  resolveForestConfig,
} from './forestConfig';
import { FogLayer } from './FogLayer';
import { ForestLayer } from './ForestLayer';
import { MoonAndSky } from './Moon';
import { ParallaxBackground } from './ParallaxBackground';
import { GroundSpan, ProceduralGround } from './ProceduralGround';

interface SpiderLeg {
  hip: THREE.Group;
  knee: THREE.Group;
  phaseOffset: number;
  baseHipRot: number;
  baseKneeRot: number;
}

export class ProceduralForest {
  public readonly root = new THREE.Group();
  private config: ForestConfig;
  private groundSpans?: GroundSpan[];
  private onSpiderStep?: (proximity: number) => void;

  private parallax = new ParallaxBackground();
  private moonAndSky!: MoonAndSky;
  private distantLayer!: ForestLayer;
  private midgroundLayer!: ForestLayer;
  private foregroundLayer!: ForestLayer;
  private groundLayer!: ProceduralGround;
  private fogLayers: FogLayer[] = [];

  private dustPoints!: THREE.Points;
  private dustPositions!: Float32Array;
  private dustSpeeds!: Float32Array;
  private dustGeo!: THREE.BufferGeometry;
  private dustMat!: THREE.PointsMaterial;
  private readonly dustCount = 160;

  // Roaming giant red-eyed spider in the midground
  private spiderGroup = new THREE.Group();
  private spiderLegs: SpiderLeg[] = [];
  private spiderGeos: THREE.BufferGeometry[] = [];
  private spiderMats: THREE.Material[] = [];
  private spiderX = 16;
  private spiderDir = 1;
  private spiderPauseTimer = 0;
  private spiderWalkTime = 0;
  private lastSpiderStepHalf = 0;

  constructor(
    overrides?: Partial<ForestConfig>,
    groundSpans?: GroundSpan[],
    onSpiderStep?: (proximity: number) => void
  ) {
    this.config = resolveForestConfig(overrides);
    this.groundSpans = groundSpans;
    this.onSpiderStep = onSpiderStep;
    this.build();
  }

  public addToScene(scene: THREE.Scene): void {
    if (!this.root.parent) {
      scene.add(this.root);
    }
  }

  public configure(overrides: Partial<ForestConfig>): void {
    const parent = this.root.parent;
    this.dispose();
    this.config = resolveForestConfig({ ...this.config, ...overrides });
    this.build();
    if (parent) parent.add(this.root);
  }

  private build(): void {
    this.parallax.clear();

    // 1. Sky (0.00) & Moon (0.03)
    this.moonAndSky = new MoonAndSky(this.config);
    this.root.add(this.moonAndSky.skyGroup, this.moonAndSky.moonGroup);
    this.parallax.register(
      this.moonAndSky.skyGroup,
      this.config.parallax.sky,
      0.0
    );
    this.parallax.register(
      this.moonAndSky.moonGroup,
      this.config.parallax.moon,
      0.03
    );

    // 2. Distant, Midground, and Foreground procedural tree layers
    this.distantLayer = new ForestLayer('distant', this.config, -34);
    this.midgroundLayer = new ForestLayer('midground', this.config, -16);
    this.foregroundLayer = new ForestLayer('foreground', this.config, 3.2);

    this.root.add(
      this.distantLayer.group,
      this.midgroundLayer.group,
      this.foregroundLayer.group
    );
    this.parallax.register(
      this.distantLayer.group,
      this.config.parallax.distant,
      0.12
    );
    this.parallax.register(
      this.midgroundLayer.group,
      this.config.parallax.midground,
      0.28
    );
    this.parallax.register(
      this.foregroundLayer.group,
      this.config.parallax.foreground,
      0.58
    );

    // 3. Procedural ground silhouette & vegetation (aligned with gameplay ground)
    this.groundLayer = new ProceduralGround(this.config, this.groundSpans);
    this.root.add(this.groundLayer.group);
    this.parallax.register(this.groundLayer.group, 1.0, 1.0);

    // 4. Multiple animated shader fog layers (heavy mist around tree stems & low ground)
    const fogSpan = 56;
    const d = this.config.fogDensity;
    const s = this.config.fogSpeed;

    const distantHaze = new FogLayer({
      width: fogSpan,
      height: 16,
      y: 2.0,
      z: -38,
      speed: 0.015 * s,
      density: 0.36 * d,
      color: 0x64748b,
      noiseScale: 1.8,
      seedOffset: 1.2,
    });
    const distantStemFog = new FogLayer({
      width: fogSpan,
      height: 8.5,
      y: -1.6,
      z: -31,
      speed: 0.024 * s,
      density: 0.62 * d,
      color: 0x475569,
      noiseScale: 2.4,
      seedOffset: 2.8,
    });
    const midFog = new FogLayer({
      width: fogSpan,
      height: 11,
      y: 0.6,
      z: -20,
      speed: 0.032 * s,
      density: 0.34 * d,
      color: 0x475569,
      noiseScale: 2.5,
      seedOffset: 4.7,
    });
    const midStemFog = new FogLayer({
      width: fogSpan,
      height: 7.5,
      y: -1.8,
      z: -13.5,
      speed: 0.044 * s,
      density: 0.68 * d,
      color: 0x64748b,
      noiseScale: 3.1,
      seedOffset: 6.3,
    });
    const lowFog = new FogLayer({
      width: fogSpan,
      height: 6.5,
      y: -1.6,
      z: -5.5,
      speed: 0.058 * s,
      density: 0.56 * d,
      color: 0x94a3b8,
      noiseScale: 3.6,
      seedOffset: 9.1,
    });

    this.fogLayers = [distantHaze, distantStemFog, midFog, midStemFog, lowFog];
    for (const f of this.fogLayers) {
      this.root.add(f.mesh);
      this.parallax.register(f.mesh, 0.0, 0.0);
    }

    // 5. Giant red-eyed spider stalking in the midground
    this.buildGiantSpider();

    // 6. Drifting dust motes
    this.buildDustParticles();
  }

  private buildGiantSpider(): void {
    this.spiderGroup = new THREE.Group();
    this.spiderLegs = [];
    this.spiderGeos = [];
    this.spiderMats = [];

    const bodyMat = new THREE.MeshBasicMaterial({
      color: 0x060709,
      transparent: true,
      opacity: 0.94,
    });
    const eyeCoreMat = new THREE.MeshBasicMaterial({
      color: 0xff2a2a,
    });
    const eyeGlowMat = new THREE.MeshBasicMaterial({
      color: 0xb91c1c,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    this.spiderMats.push(bodyMat, eyeCoreMat, eyeGlowMat);

    const abdomenGeo = new THREE.SphereGeometry(2.0, 16, 12);
    const abdomen = new THREE.Mesh(abdomenGeo, bodyMat);
    abdomen.scale.set(1.25, 0.95, 0.65);
    abdomen.position.set(-1.25, 0.42, 0);

    const headGeo = new THREE.SphereGeometry(1.18, 14, 10);
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.scale.set(1.1, 0.9, 0.7);
    head.position.set(1.1, -0.05, 0.15);

    this.spiderGeos.push(abdomenGeo, headGeo);
    this.spiderGroup.add(abdomen, head);

    const mainEyeGeo = new THREE.SphereGeometry(0.15, 10, 10);
    const mainGlowGeo = new THREE.SphereGeometry(0.34, 10, 10);
    const smallEyeGeo = new THREE.SphereGeometry(0.085, 8, 8);
    this.spiderGeos.push(mainEyeGeo, mainGlowGeo, smallEyeGeo);

    const eyeOffsets = [
      { x: 1.98, y: 0.12, z: 0.52, main: true },
      { x: 1.98, y: 0.12, z: -0.22, main: true },
      { x: 2.1, y: -0.14, z: 0.4, main: false },
      { x: 2.1, y: -0.14, z: -0.1, main: false },
    ];
    for (const e of eyeOffsets) {
      const eye = new THREE.Mesh(e.main ? mainEyeGeo : smallEyeGeo, eyeCoreMat);
      eye.position.set(e.x, e.y, e.z);
      this.spiderGroup.add(eye);
      if (e.main) {
        const glow = new THREE.Mesh(mainGlowGeo, eyeGlowMat);
        glow.position.copy(eye.position);
        this.spiderGroup.add(glow);
      }
    }

    const femurGeo = new THREE.CylinderGeometry(0.1, 0.16, 4.0, 6);
    const tibiaGeo = new THREE.ConeGeometry(0.1, 5.2, 6);
    this.spiderGeos.push(femurGeo, tibiaGeo);

    const legConfigs = [
      { x: 0.85, z: 0.5, hipRot: -0.85, kneeRot: 1.35, phase: 0 },
      { x: 0.0, z: 0.6, hipRot: -0.35, kneeRot: 1.05, phase: Math.PI },
      { x: -0.85, z: 0.5, hipRot: 0.35, kneeRot: 0.85, phase: 0.4 },
      { x: 0.85, z: -0.5, hipRot: -0.75, kneeRot: 1.3, phase: Math.PI },
      { x: 0.0, z: -0.6, hipRot: -0.25, kneeRot: 1.0, phase: 0 },
      { x: -0.85, z: -0.5, hipRot: 0.45, kneeRot: 0.8, phase: Math.PI + 0.4 },
    ];

    for (const cfg of legConfigs) {
      const hip = new THREE.Group();
      hip.position.set(cfg.x, 0.35, cfg.z);
      hip.rotation.z = cfg.hipRot;

      const femur = new THREE.Mesh(femurGeo, bodyMat);
      femur.position.set(0, 2.0, 0);
      hip.add(femur);

      const knee = new THREE.Group();
      knee.position.set(0, 3.9, 0);
      knee.rotation.z = cfg.kneeRot;

      const tibia = new THREE.Mesh(tibiaGeo, bodyMat);
      tibia.position.set(0, -2.6, 0);
      tibia.rotation.z = Math.PI;
      knee.add(tibia);

      hip.add(knee);
      this.spiderGroup.add(hip);

      this.spiderLegs.push({
        hip,
        knee,
        phaseOffset: cfg.phase,
        baseHipRot: cfg.hipRot,
        baseKneeRot: cfg.kneeRot,
      });
    }

    this.spiderGroup.position.set(this.spiderX, 4.9, -12.5);
    this.root.add(this.spiderGroup);
  }

  private buildDustParticles(): void {
    this.dustPositions = new Float32Array(this.dustCount * 3);
    this.dustSpeeds = new Float32Array(this.dustCount * 2);

    for (let i = 0; i < this.dustCount; i++) {
      this.dustPositions[i * 3] = -10 + Math.random() * 95;
      this.dustPositions[i * 3 + 1] = -3 + Math.random() * 14;
      this.dustPositions[i * 3 + 2] = -4 + Math.random() * 6;
      this.dustSpeeds[i * 2] = -0.22 - Math.random() * 0.35;
      this.dustSpeeds[i * 2 + 1] = (Math.random() - 0.5) * 0.18;
    }

    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.dustPositions, 3)
    );
    this.dustMat = new THREE.PointsMaterial({
      color: 0xd1d5db,
      size: 0.075,
      transparent: true,
      opacity: 0.36,
      sizeAttenuation: true,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.root.add(this.dustPoints);
  }

  public update(cameraX: number, cameraY: number, dt: number): void {
    this.parallax.update(cameraX, cameraY);

    for (const f of this.fogLayers) {
      f.update(dt);
    }

    this.updateSpider(cameraX, dt);

    for (let i = 0; i < this.dustCount; i++) {
      const ix = i * 3;
      const iy = ix + 1;
      this.dustPositions[ix] += this.dustSpeeds[i * 2] * dt;
      this.dustPositions[iy] += this.dustSpeeds[i * 2 + 1] * dt;

      if (this.dustPositions[ix] < cameraX - 18) {
        this.dustPositions[ix] = cameraX + 18;
        this.dustPositions[iy] = cameraY - 6 + Math.random() * 12;
      }
    }
    this.dustGeo.attributes.position.needsUpdate = true;
  }

  private updateSpider(cameraX: number, dt: number): void {
    if (this.spiderPauseTimer > 0) {
      this.spiderPauseTimer -= dt;
      this.spiderGroup.position.y =
        4.9 + Math.sin(this.spiderWalkTime * 1.5) * 0.08;
      return;
    }

    const speed = 2.6;
    this.spiderX += this.spiderDir * speed * dt;
    this.spiderWalkTime += dt * 4.2;

    if (this.spiderX >= 62) {
      this.spiderX = 62;
      this.spiderDir = -1;
      this.spiderPauseTimer = 1.6;
    } else if (this.spiderX <= 12) {
      this.spiderX = 12;
      this.spiderDir = 1;
      this.spiderPauseTimer = 1.6;
    }

    const targetRotY = this.spiderDir === 1 ? 0 : Math.PI;
    this.spiderGroup.rotation.y +=
      (targetRotY - this.spiderGroup.rotation.y) * Math.min(1, dt * 6);

    const bob = Math.abs(Math.sin(this.spiderWalkTime)) * 0.28;
    this.spiderGroup.position.x = this.spiderX;
    this.spiderGroup.position.y = 4.9 + bob;

    for (const leg of this.spiderLegs) {
      const p = this.spiderWalkTime + leg.phaseOffset;
      leg.hip.rotation.z = leg.baseHipRot + Math.sin(p) * 0.24;
      leg.knee.rotation.z = leg.baseKneeRot + Math.cos(p) * 0.28;
    }

    const stepHalf = Math.floor(this.spiderWalkTime / Math.PI);
    if (stepHalf !== this.lastSpiderStepHalf) {
      this.lastSpiderStepHalf = stepHalf;
      const dist = Math.abs(this.spiderX - cameraX);
      if (dist < 28) {
        const proximity = Math.max(0, 1 - dist / 28);
        this.onSpiderStep?.(proximity);
      }
    }
  }

  public dispose(): void {
    this.root.clear();
    this.moonAndSky?.dispose();
    this.distantLayer?.dispose();
    this.midgroundLayer?.dispose();
    this.foregroundLayer?.dispose();
    this.groundLayer?.dispose();
    for (const f of this.fogLayers) f.dispose();
    this.fogLayers = [];
    this.dustGeo?.dispose();
    this.dustMat?.dispose();
    for (const g of this.spiderGeos) g.dispose();
    for (const m of this.spiderMats) m.dispose();
    this.parallax.clear();
  }
}

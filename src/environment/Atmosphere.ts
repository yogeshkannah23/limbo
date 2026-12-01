import * as THREE from 'three';

interface ParallaxLayer {
  group: THREE.Group;
  factorX: number;
  factorY: number;
  baseX: number;
  baseY: number;
}

interface SpiderLeg {
  hip: THREE.Group;
  knee: THREE.Group;
  phaseOffset: number;
  side: number;
  baseHipRot: number;
  baseKneeRot: number;
}

export class Atmosphere {
  public readonly root = new THREE.Group();
  private layers: ParallaxLayer[] = [];
  private particles: THREE.Points;
  private particlePositions: Float32Array;
  private particleSpeeds: Float32Array;
  private particleCount = 180;
  private materials: THREE.Material[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private textures: THREE.Texture[] = [];

  // Giant background spider state
  private spiderGroup = new THREE.Group();
  private spiderLegs: SpiderLeg[] = [];
  private spiderX = 14;
  private spiderDir = 1;
  private spiderPauseTimer = 0;
  private spiderWalkTime = 0;
  private lastSpiderStepHalf = 0;
  private onSpiderStep?: (proximity: number) => void;

  constructor(onSpiderStep?: (proximity: number) => void) {
    this.onSpiderStep = onSpiderStep;
    this.buildSkyBackdrop();
    this.buildDistantForestLayer();
    this.buildMidgroundLayer();
    this.buildGiantSpider();
    this.buildLightShafts();
    this.buildForegroundLayer();

    const { points, positions, speeds } = this.buildDustParticles();
    this.particles = points;
    this.particlePositions = positions;
    this.particleSpeeds = speeds;
    this.root.add(this.particles);
  }

  private createMat(
    color: number,
    opacity = 1,
    map?: THREE.Texture
  ): THREE.MeshBasicMaterial {
    const mat = new THREE.MeshBasicMaterial({
      color,
      map: map ?? null,
      transparent: opacity < 1 || Boolean(map),
      opacity,
      depthWrite: !map && opacity === 1,
    });
    this.materials.push(mat);
    return mat;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private seededRandom(seed: number): () => number {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  private createSkyTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Smooth atmospheric vertical + radial mist gradient
    const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
    vGrad.addColorStop(0.0, '#14171c');
    vGrad.addColorStop(0.35, '#2b303a');
    vGrad.addColorStop(0.7, '#4b525e');
    vGrad.addColorStop(1.0, '#1c1f26');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Soft glowing mist pocket
    const rGrad = ctx.createRadialGradient(420, 210, 20, 420, 210, 340);
    rGrad.addColorStop(0, 'rgba(209, 213, 219, 0.34)');
    rGrad.addColorStop(0.5, 'rgba(156, 163, 175, 0.12)');
    rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle organic cloud/fog bands + film grain
    const rand = this.seededRandom(42);
    for (let i = 0; i < 65; i++) {
      const cx = rand() * 1024;
      const cy = 90 + rand() * 340;
      const rx = 80 + rand() * 180;
      const ry = 22 + rand() * 55;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      const alpha = 0.03 + rand() * 0.05;
      g.addColorStop(0, `rgba(229, 231, 235, ${alpha})`);
      g.addColorStop(1, 'rgba(229, 231, 235, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.translate(-cx, -cy);
      ctx.fillStyle = g;
      ctx.fillRect(cx - rx, cy - rx, rx * 2, rx * 2);
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    return tex;
  }

  private createLightShaftTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, 'rgba(229, 231, 235, 0.22)');
    grad.addColorStop(0.65, 'rgba(209, 213, 219, 0.09)');
    grad.addColorStop(1, 'rgba(209, 213, 219, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Soften horizontal edges
    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
    hGrad.addColorStop(0, 'rgba(0,0,0,0)');
    hGrad.addColorStop(0.28, 'rgba(0,0,0,1)');
    hGrad.addColorStop(0.72, 'rgba(0,0,0,1)');
    hGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, 256, 512);

    const tex = new THREE.CanvasTexture(canvas);
    this.textures.push(tex);
    return tex;
  }

  private buildOrganicTree(
    parent: THREE.Group,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    height: number,
    thickness: number,
    seed: number
  ): void {
    const rand = this.seededRandom(seed);
    const tree = new THREE.Group();
    tree.position.set(x, y, z);

    const growBranch = (
      bx: number,
      by: number,
      angle: number,
      len: number,
      rad: number,
      depth: number
    ): void => {
      if (depth <= 0 || len < 0.35) return;

      const endX = bx + Math.sin(angle) * len;
      const endY = by + Math.cos(angle) * len;

      const geo = this.trackGeo(
        new THREE.CylinderGeometry(rad * 0.68, rad, len, 6)
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((bx + endX) * 0.5, (by + endY) * 0.5, 0);
      mesh.rotation.z = -angle;
      tree.add(mesh);

      // Fork into 2 gnarled sub-branches
      const spread = 0.32 + rand() * 0.42;
      growBranch(
        endX,
        endY,
        angle - spread + (rand() - 0.5) * 0.15,
        len * (0.64 + rand() * 0.14),
        rad * 0.65,
        depth - 1
      );
      if (rand() > 0.15) {
        growBranch(
          endX,
          endY,
          angle + spread + (rand() - 0.5) * 0.15,
          len * (0.58 + rand() * 0.16),
          rad * 0.6,
          depth - 1
        );
      }
    };

    const lean = (rand() - 0.5) * 0.14;
    growBranch(0, 0, lean, height * 0.42, thickness, 4);
    parent.add(tree);
  }

  private buildGiantSpider(): void {
    const bodyMat = this.createMat(0x07080b, 0.94);
    const eyeCoreMat = this.createMat(0xff2a2a, 0.98);
    const eyeGlowMat = this.createMat(0xb91c1c, 0.42);
    eyeGlowMat.depthWrite = false;

    // Massive bulbous abdomen + cephalothorax
    const abdomenGeo = this.trackGeo(new THREE.SphereGeometry(2.1, 18, 14));
    const abdomen = new THREE.Mesh(abdomenGeo, bodyMat);
    abdomen.scale.set(1.25, 0.95, 0.7);
    abdomen.position.set(-1.3, 0.45, 0);

    const headGeo = this.trackGeo(new THREE.SphereGeometry(1.25, 16, 12));
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.scale.set(1.1, 0.9, 0.75);
    head.position.set(1.15, -0.05, 0.15);

    this.spiderGroup.add(abdomen, head);

    // Glowing crimson-red spider eyes (2 main + 2 secondary)
    const mainEyeGeo = this.trackGeo(new THREE.SphereGeometry(0.16, 10, 10));
    const mainGlowGeo = this.trackGeo(new THREE.SphereGeometry(0.36, 10, 10));
    const smallEyeGeo = this.trackGeo(new THREE.SphereGeometry(0.09, 8, 8));

    const eyeOffsets = [
      { x: 2.05, y: 0.12, z: 0.55, main: true },
      { x: 2.05, y: 0.12, z: -0.25, main: true },
      { x: 2.18, y: -0.14, z: 0.42, main: false },
      { x: 2.18, y: -0.14, z: -0.12, main: false },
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

    // 6 articulated spindly legs (upper femur + lower sharp tibia)
    const femurGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.17, 4.2, 6));
    const tibiaGeo = this.trackGeo(new THREE.ConeGeometry(0.11, 5.4, 6));

    const legConfigs = [
      { x: 0.9, z: 0.5, side: 1, hipRot: -0.85, kneeRot: 1.35, phase: 0 },
      { x: 0.0, z: 0.6, side: 1, hipRot: -0.35, kneeRot: 1.05, phase: Math.PI },
      { x: -0.9, z: 0.5, side: 1, hipRot: 0.35, kneeRot: 0.85, phase: 0.4 },
      { x: 0.9, z: -0.5, side: -1, hipRot: -0.75, kneeRot: 1.3, phase: Math.PI },
      { x: 0.0, z: -0.6, side: -1, hipRot: -0.25, kneeRot: 1.0, phase: 0 },
      { x: -0.9, z: -0.5, side: -1, hipRot: 0.45, kneeRot: 0.8, phase: Math.PI + 0.4 },
    ];

    for (const cfg of legConfigs) {
      const hip = new THREE.Group();
      hip.position.set(cfg.x, 0.35, cfg.z);
      hip.rotation.z = cfg.hipRot;

      const femur = new THREE.Mesh(femurGeo, bodyMat);
      femur.position.set(0, 2.1, 0);
      hip.add(femur);

      const knee = new THREE.Group();
      knee.position.set(0, 4.1, 0);
      knee.rotation.z = cfg.kneeRot;

      const tibia = new THREE.Mesh(tibiaGeo, bodyMat);
      tibia.position.set(0, -2.7, 0);
      tibia.rotation.z = Math.PI; // point tip downward
      knee.add(tibia);

      hip.add(knee);
      this.spiderGroup.add(hip);

      this.spiderLegs.push({
        hip,
        knee,
        phaseOffset: cfg.phase,
        side: cfg.side,
        baseHipRot: cfg.hipRot,
        baseKneeRot: cfg.kneeRot,
      });
    }

    this.spiderGroup.position.set(this.spiderX, 4.9, -14.5);
    this.root.add(this.spiderGroup);
  }

  private buildSkyBackdrop(): void {
    const skyGroup = new THREE.Group();
    const skyTex = this.createSkyTexture();
    const skyGeo = this.trackGeo(new THREE.PlaneGeometry(160, 46));
    const skyMat = this.createMat(0xffffff, 1, skyTex);
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.position.set(34, 6, -46);
    skyGroup.add(sky);

    this.root.add(skyGroup);
    this.layers.push({
      group: skyGroup,
      factorX: 0.94,
      factorY: 0.94,
      baseX: 0,
      baseY: 0,
    });
  }

  private buildDistantForestLayer(): void {
    const group = new THREE.Group();
    const ridgeMat = this.createMat(0x1e2229, 0.95);
    const treeMat = this.createMat(0x181b21, 0.9);
    const rand = this.seededRandom(101);

    // Rolling organic distant hills (varied shapes, not repeating cones)
    for (let x = -25; x <= 105; x += 11 + rand() * 6) {
      const r = 7 + rand() * 7;
      const hillGeo = this.trackGeo(new THREE.SphereGeometry(r, 18, 12));
      const hill = new THREE.Mesh(hillGeo, ridgeMat);
      hill.scale.set(1.5 + rand() * 0.7, 0.65 + rand() * 0.35, 0.2);
      hill.position.set(x, -4.5 + rand() * 1.8, -32);
      group.add(hill);
    }

    // Irregular distant gnarled trees
    let tx = -18;
    let seed = 200;
    while (tx < 105) {
      this.buildOrganicTree(
        group,
        treeMat,
        tx,
        -3.5,
        -27 - rand() * 3,
        6.5 + rand() * 5.5,
        0.16 + rand() * 0.1,
        seed++
      );
      tx += 4.2 + rand() * 5.5;
    }

    this.root.add(group);
    this.layers.push({
      group,
      factorX: 0.72,
      factorY: 0.85,
      baseX: 0,
      baseY: 0,
    });
  }

  private buildMidgroundLayer(): void {
    const group = new THREE.Group();
    const treeMat = this.createMat(0x101216);
    const rand = this.seededRandom(303);

    // Non-repeating gnarled midground trees with varied spacing
    const treePositions = [
      -6, 1.5, 9.2, 16.4, 29.5, 36.8, 43.2, 51.0, 58.6, 66.2, 74.0, 82.5,
    ];
    treePositions.forEach((x, idx) => {
      this.buildOrganicTree(
        group,
        treeMat,
        x + (rand() - 0.5) * 1.2,
        -3.2,
        -11 - rand() * 4,
        7.5 + rand() * 4.5,
        0.22 + rand() * 0.1,
        400 + idx * 17
      );
    });

    // Layered low-lying mist
    const mistMat = this.createMat(0x4b5563, 0.14);
    const mistGeo = this.trackGeo(new THREE.PlaneGeometry(180, 7.5));
    const mist = new THREE.Mesh(mistGeo, mistMat);
    mist.position.set(35, -1.6, -7.5);
    group.add(mist);

    this.root.add(group);
    this.layers.push({
      group,
      factorX: 0.42,
      factorY: 0.55,
      baseX: 0,
      baseY: 0,
    });
  }

  private buildLightShafts(): void {
    const group = new THREE.Group();
    const shaftTex = this.createLightShaftTexture();
    const shaftMat = this.createMat(0xffffff, 0.5, shaftTex);
    shaftMat.depthWrite = false;

    const shafts = [
      { x: 2.5, w: 5.5, rot: -0.22 },
      { x: 21.0, w: 7.0, rot: -0.18 },
      { x: 42.0, w: 6.2, rot: -0.25 },
      { x: 69.0, w: 7.5, rot: -0.2 },
    ];

    for (const s of shafts) {
      const geo = this.trackGeo(new THREE.PlaneGeometry(s.w, 22));
      const mesh = new THREE.Mesh(geo, shaftMat);
      mesh.position.set(s.x, 6.2, -5.5);
      mesh.rotation.z = s.rot;
      group.add(mesh);
    }

    this.root.add(group);
    this.layers.push({
      group,
      factorX: 0.25,
      factorY: 0.3,
      baseX: 0,
      baseY: 0,
    });
  }

  private buildForegroundLayer(): void {
    const group = new THREE.Group();
    const mat = this.createMat(0x030305);
    const rand = this.seededRandom(707);

    // Varied silhouette branches & reeds framing the foreground edges
    const spots = [-3.5, 13.8, 27.6, 39.2, 52.4, 64.2, 75.8];
    for (const x of spots) {
      const cluster = 3 + Math.floor(rand() * 4);
      for (let i = 0; i < cluster; i++) {
        const h = 1.6 + rand() * 2.4;
        const geo = this.trackGeo(new THREE.ConeGeometry(0.08 + rand() * 0.06, h, 4));
        const reed = new THREE.Mesh(geo, mat);
        reed.position.set(x + (rand() - 0.5) * 1.4, -4.4 + h * 0.5, 3.4);
        reed.rotation.z = (rand() - 0.5) * 0.35;
        group.add(reed);
      }
    }

    this.root.add(group);
    this.layers.push({
      group,
      factorX: -0.18,
      factorY: -0.05,
      baseX: 0,
      baseY: 0,
    });
  }

  private buildDustParticles(): {
    points: THREE.Points;
    positions: Float32Array;
    speeds: Float32Array;
  } {
    const positions = new Float32Array(this.particleCount * 3);
    const speeds = new Float32Array(this.particleCount * 2);

    for (let i = 0; i < this.particleCount; i++) {
      positions[i * 3] = -10 + Math.random() * 95;
      positions[i * 3 + 1] = -4 + Math.random() * 14;
      positions[i * 3 + 2] = -4 + Math.random() * 6;
      speeds[i * 2] = -0.25 - Math.random() * 0.4;
      speeds[i * 2 + 1] = (Math.random() - 0.5) * 0.2;
    }

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0xd1d5db,
      size: 0.08,
      transparent: true,
      opacity: 0.42,
      sizeAttenuation: true,
    });
    this.materials.push(mat);

    const points = new THREE.Points(geo, mat);
    return { points, positions, speeds };
  }

  public update(cameraX: number, cameraY: number, dt: number): void {
    for (const layer of this.layers) {
      layer.group.position.x = layer.baseX + cameraX * layer.factorX;
      layer.group.position.y = layer.baseY + cameraY * layer.factorY;
    }

    this.updateSpider(cameraX, dt);

    for (let i = 0; i < this.particleCount; i++) {
      const ix = i * 3;
      const iy = ix + 1;
      this.particlePositions[ix] += this.particleSpeeds[i * 2] * dt;
      this.particlePositions[iy] += this.particleSpeeds[i * 2 + 1] * dt;

      if (this.particlePositions[ix] < cameraX - 18) {
        this.particlePositions[ix] = cameraX + 18;
        this.particlePositions[iy] = cameraY - 6 + Math.random() * 12;
      }
    }

    this.particles.geometry.attributes.position.needsUpdate = true;
  }

  private updateSpider(cameraX: number, dt: number): void {
    if (this.spiderPauseTimer > 0) {
      this.spiderPauseTimer -= dt;
      // Subtle breathing sway while paused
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

    // Face direction of travel
    const targetRotY = this.spiderDir === 1 ? 0 : Math.PI;
    this.spiderGroup.rotation.y +=
      (targetRotY - this.spiderGroup.rotation.y) * Math.min(1, dt * 6);

    const bob = Math.abs(Math.sin(this.spiderWalkTime)) * 0.28;
    this.spiderGroup.position.x = this.spiderX;
    this.spiderGroup.position.y = 4.9 + bob;

    // Articulate each leg in alternating gait
    for (const leg of this.spiderLegs) {
      const p = this.spiderWalkTime + leg.phaseOffset;
      leg.hip.rotation.z = leg.baseHipRot + Math.sin(p) * 0.24;
      leg.knee.rotation.z = leg.baseKneeRot + Math.cos(p) * 0.28;
    }

    // Trigger screen vibration on heavy spider footsteps when near camera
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
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}

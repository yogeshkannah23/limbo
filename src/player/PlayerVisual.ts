import * as THREE from 'three';
import { PlayerState } from '../core/GameState';

export class PlayerVisual {
  public readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();

  private readonly bodyMat: THREE.MeshStandardMaterial;
  private readonly hairMat: THREE.MeshStandardMaterial;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly eyeGlowMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];

  private animTime = 0;
  private facing = 1;
  private lastStepPhase = 0;
  private onFootstep?: () => void;

  constructor(onFootstep?: () => void) {
    this.onFootstep = onFootstep;

    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0x07080b,
      roughness: 0.78,
      metalness: 0.08,
    });
    this.hairMat = new THREE.MeshStandardMaterial({
      color: 0x050507,
      roughness: 0.85,
      metalness: 0.05,
    });
    this.eyeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    this.eyeGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf3f4f6,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });

    // 1. Torso / Tunic (matches the slim long tunic/shorts silhouette from the reference)
    const upperTorsoGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.14, 0.19, 0.44, 14)
    );
    const upperTorso = new THREE.Mesh(upperTorsoGeo, this.bodyMat);
    upperTorso.position.set(0, 0.06, 0);
    this.bodyGroup.add(upperTorso);

    const tunicHemGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.19, 0.21, 0.24, 14)
    );
    const tunicHem = new THREE.Mesh(tunicHemGeo, this.bodyMat);
    tunicHem.position.set(0, -0.22, 0);
    this.bodyGroup.add(tunicHem);

    // Neck
    const neckGeo = this.trackGeo(new THREE.CylinderGeometry(0.065, 0.08, 0.14, 10));
    const neck = new THREE.Mesh(neckGeo, this.bodyMat);
    neck.position.set(0, 0.31, 0);
    this.bodyGroup.add(neck);

    // 2. Head + Messy Swept Hair Tufts (3D sculpted silhouette matching reference)
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 18, 16));
    const head = new THREE.Mesh(headGeo, this.bodyMat);
    head.scale.set(1.06, 1.0, 0.94);
    this.headGroup.add(head);

    // Back/top hair volume
    const hairBackGeo = this.trackGeo(new THREE.SphereGeometry(0.25, 16, 14));
    const hairBack = new THREE.Mesh(hairBackGeo, this.hairMat);
    hairBack.position.set(-0.06, 0.06, 0);
    hairBack.scale.set(1.08, 0.96, 0.96);
    this.headGroup.add(hairBack);

    // Swept-forward fringe tuft
    const tuft1Geo = this.trackGeo(new THREE.ConeGeometry(0.11, 0.28, 8));
    const tuft1 = new THREE.Mesh(tuft1Geo, this.hairMat);
    tuft1.position.set(0.14, 0.2, 0);
    tuft1.rotation.z = -1.18;
    this.headGroup.add(tuft1);

    const tuft2Geo = this.trackGeo(new THREE.ConeGeometry(0.09, 0.22, 8));
    const tuft2 = new THREE.Mesh(tuft2Geo, this.hairMat);
    tuft2.position.set(0.03, 0.24, 0.04);
    tuft2.rotation.z = -0.85;
    this.headGroup.add(tuft2);

    const tuftBackGeo = this.trackGeo(new THREE.ConeGeometry(0.06, 0.15, 7));
    const tuftBack = new THREE.Mesh(tuftBackGeo, this.hairMat);
    tuftBack.position.set(-0.24, 0.14, 0);
    tuftBack.rotation.z = 0.95;
    this.headGroup.add(tuftBack);

    // Glowing white eyes (facing +X)
    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.036, 10, 10));
    const eyeGlowGeo = this.trackGeo(new THREE.SphereGeometry(0.062, 10, 10));

    const eye1 = new THREE.Mesh(eyeGeo, this.eyeMat);
    eye1.position.set(0.18, 0.01, 0.12);
    const eye1Glow = new THREE.Mesh(eyeGlowGeo, this.eyeGlowMat);
    eye1Glow.position.copy(eye1.position);

    const eye2 = new THREE.Mesh(eyeGeo, this.eyeMat);
    eye2.position.set(0.1, 0.0, 0.18);
    const eye2Glow = new THREE.Mesh(eyeGlowGeo, this.eyeGlowMat);
    eye2Glow.position.copy(eye2.position);

    this.headGroup.add(eye1, eye1Glow, eye2, eye2Glow);
    this.headGroup.position.set(0.02, 0.52, 0);
    this.bodyGroup.add(this.headGroup);

    // 3. Arms
    const armGeo = this.trackGeo(new THREE.CapsuleGeometry(0.052, 0.34, 4, 8));
    const leftArm = new THREE.Mesh(armGeo, this.bodyMat);
    leftArm.position.set(0, -0.19, 0);
    this.leftArmPivot.add(leftArm);
    this.leftArmPivot.position.set(0, 0.22, -0.15);

    const rightArm = new THREE.Mesh(armGeo, this.bodyMat);
    rightArm.position.set(0, -0.19, 0);
    this.rightArmPivot.add(rightArm);
    this.rightArmPivot.position.set(0, 0.22, 0.15);

    this.bodyGroup.add(this.leftArmPivot, this.rightArmPivot);

    // 4. Thin legs & feet (matching the reference proportions)
    const legGeo = this.trackGeo(new THREE.CapsuleGeometry(0.042, 0.34, 4, 8));
    const footGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.055, 0.08));

    const leftLeg = new THREE.Mesh(legGeo, this.bodyMat);
    leftLeg.position.set(0, -0.2, 0);
    const leftFoot = new THREE.Mesh(footGeo, this.bodyMat);
    leftFoot.position.set(0.04, -0.39, 0);
    this.leftLegPivot.add(leftLeg, leftFoot);
    this.leftLegPivot.position.set(-0.04, -0.3, -0.07);

    const rightLeg = new THREE.Mesh(legGeo, this.bodyMat);
    rightLeg.position.set(0, -0.2, 0);
    const rightFoot = new THREE.Mesh(footGeo, this.bodyMat);
    rightFoot.position.set(0.04, -0.39, 0);
    this.rightLegPivot.add(rightLeg, rightFoot);
    this.rightLegPivot.position.set(0.04, -0.3, 0.07);

    this.bodyGroup.add(this.leftLegPivot, this.rightLegPivot);
    this.root.add(this.bodyGroup);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  public setPosition(x: number, y: number): void {
    this.root.position.set(x, y, 0);
  }

  public setFacing(dir: number): void {
    if (dir > 0.1) this.facing = 1;
    else if (dir < -0.1) this.facing = -1;
  }

  public update(dt: number, state: PlayerState, speedRatio: number): void {
    this.animTime += dt;

    // 3D turn toward movement direction
    const targetRotY = this.facing === 1 ? -0.22 : Math.PI + 0.22;
    this.bodyGroup.rotation.y +=
      (targetRotY - this.bodyGroup.rotation.y) * Math.min(1, dt * 16);

    if (state === 'idle') {
      const breathe = Math.sin(this.animTime * 2.4) * 0.018;
      this.bodyGroup.position.y = breathe;
      this.bodyGroup.rotation.z *= 0.85;
      this.headGroup.rotation.z = Math.sin(this.animTime * 1.4) * 0.025;
      this.leftLegPivot.rotation.z *= 0.8;
      this.rightLegPivot.rotation.z *= 0.8;
      this.leftArmPivot.rotation.z *= 0.8;
      this.rightArmPivot.rotation.z *= 0.8;
    } else if (state === 'running') {
      const cycle = this.animTime * (11 + speedRatio * 5);
      const swing = Math.sin(cycle) * 0.72;
      this.leftLegPivot.rotation.z = swing;
      this.rightLegPivot.rotation.z = -swing;
      this.leftArmPivot.rotation.z = -swing * 0.65;
      this.rightArmPivot.rotation.z = swing * 0.65;
      this.bodyGroup.position.y = Math.abs(Math.sin(cycle)) * 0.05;
      this.bodyGroup.rotation.z = -0.12;
      this.headGroup.rotation.z = 0.08;

      const phase = Math.floor(cycle / Math.PI);
      if (phase !== this.lastStepPhase) {
        this.lastStepPhase = phase;
        this.onFootstep?.();
      }
    } else if (state === 'jumping') {
      this.leftLegPivot.rotation.z = 0.38;
      this.rightLegPivot.rotation.z = -0.26;
      this.leftArmPivot.rotation.z = 0.72;
      this.rightArmPivot.rotation.z = 0.45;
      this.bodyGroup.rotation.z = -0.06;
      this.bodyGroup.position.y = 0;
    } else if (state === 'falling') {
      this.leftLegPivot.rotation.z = -0.24;
      this.rightLegPivot.rotation.z = 0.32;
      this.leftArmPivot.rotation.z = 1.05;
      this.rightArmPivot.rotation.z = 0.85;
      this.bodyGroup.rotation.z = 0.06;
      this.bodyGroup.position.y = 0;
    } else if (state === 'dead') {
      this.bodyGroup.rotation.z +=
        (1.38 - this.bodyGroup.rotation.z) * Math.min(1, dt * 10);
      this.bodyGroup.position.y +=
        (-0.38 - this.bodyGroup.position.y) * Math.min(1, dt * 10);
      this.leftArmPivot.rotation.z = 0.6;
      this.rightArmPivot.rotation.z = -0.4;
    } else if (state === 'complete') {
      this.bodyGroup.rotation.z *= 0.85;
      this.bodyGroup.position.y = Math.sin(this.animTime * 2) * 0.015;
      this.leftLegPivot.rotation.z *= 0.85;
      this.rightLegPivot.rotation.z *= 0.85;
      this.leftArmPivot.rotation.z *= 0.85;
      this.rightArmPivot.rotation.z *= 0.85;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.bodyMat.dispose();
    this.hairMat.dispose();
    this.eyeMat.dispose();
    this.eyeGlowMat.dispose();
  }
}

import * as THREE from 'three';
import { PlayerState } from './GameState';

export interface CutsceneFrame {
  playerX: number;
  playerY: number;
  playerState: PlayerState;
  playerFacing: number;
  cameraTargetX: number;
  cameraTargetY: number;
  subtitle: string;
  done: boolean;
}

export class IntroCutscene {
  public readonly root = new THREE.Group();
  private readonly daughterGroup = new THREE.Group();
  private readonly kidnapperGroup = new THREE.Group();
  private readonly kidnapperLeftLeg = new THREE.Group();
  private readonly kidnapperRightLeg = new THREE.Group();
  private readonly kidnapperArm = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private elapsed = 0;
  private stingPlayed = false;
  private readonly duration = 6.2;
  private readonly onSting?: () => void;

  constructor(onSting?: () => void) {
    this.onSting = onSting;
    this.buildDaughter();
    this.buildKidnapper();

    this.daughterGroup.position.set(1.8, 0.56, 0.08);
    this.kidnapperGroup.position.set(6.4, 0.95, -0.05);
    this.kidnapperGroup.rotation.y = Math.PI; // Facing left toward daughter

    this.root.add(this.daughterGroup, this.kidnapperGroup);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private buildDaughter(): void {
    const darkMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x050507 }));
    const rimMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe5e7eb,
        transparent: true,
        opacity: 0.34,
      })
    );
    const ribbonMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf3f4f6 })
    );

    // Subtle rim halo
    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.CapsuleGeometry(0.24, 0.48, 4, 10)),
      rimMat
    );
    rim.position.set(0, 0.02, -0.06);
    rim.scale.set(1.1, 1.05, 0.3);

    // Dress / torso
    const body = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.22, 0.56, 10)),
      darkMat
    );
    body.position.set(0, -0.04, 0);

    // Head
    const head = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.16, 12, 10)),
      darkMat
    );
    head.position.set(0, 0.34, 0);

    // Pale ribbon/bow so she stands out clearly
    const ribbon = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.16, 0.06, 0.08)),
      ribbonMat
    );
    ribbon.position.set(-0.08, 0.47, 0.04);
    ribbon.rotation.z = 0.25;

    // Eyes
    const eyeGeo = this.trackGeo(new THREE.CircleGeometry(0.024, 8));
    const eye1 = new THREE.Mesh(eyeGeo, ribbonMat);
    eye1.position.set(-0.11, 0.35, 0.1);
    const eye2 = new THREE.Mesh(eyeGeo, ribbonMat);
    eye2.position.set(-0.04, 0.35, 0.13);

    this.daughterGroup.add(rim, body, head, ribbon, eye1, eye2);
  }

  private buildKidnapper(): void {
    const darkMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x030305 }));
    const rimMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x9ca3af,
        transparent: true,
        opacity: 0.24,
      })
    );
    const eyeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

    // Tall cloaked figure
    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.CapsuleGeometry(0.42, 1.15, 4, 10)),
      rimMat
    );
    rim.position.set(0, 0.05, -0.08);
    rim.scale.set(1.06, 1.04, 0.3);

    const cloak = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.44, 1.35, 10)),
      darkMat
    );
    cloak.position.set(0, 0.02, 0);

    const head = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.24, 12, 10)),
      darkMat
    );
    head.position.set(0, 0.72, 0);

    // Eerie pale-amber eyes
    const eyeGeo = this.trackGeo(new THREE.CircleGeometry(0.032, 8));
    const eye1 = new THREE.Mesh(eyeGeo, eyeMat);
    eye1.position.set(0.16, 0.74, 0.14);
    const eye2 = new THREE.Mesh(eyeGeo, eyeMat);
    eye2.position.set(0.07, 0.74, 0.18);

    // Reaching arm
    const armMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CapsuleGeometry(0.07, 0.5, 4, 8)),
      darkMat
    );
    armMesh.position.set(0.26, -0.1, 0.08);
    armMesh.rotation.z = 1.1;
    this.kidnapperArm.position.set(0.05, 0.36, 0.08);
    this.kidnapperArm.add(armMesh);

    // Legs
    const legGeo = this.trackGeo(new THREE.CapsuleGeometry(0.08, 0.45, 4, 8));
    const lLeg = new THREE.Mesh(legGeo, darkMat);
    lLeg.position.set(0, -0.26, 0);
    this.kidnapperLeftLeg.position.set(0, -0.45, -0.1);
    this.kidnapperLeftLeg.add(lLeg);

    const rLeg = new THREE.Mesh(legGeo, darkMat);
    rLeg.position.set(0, -0.26, 0);
    this.kidnapperRightLeg.position.set(0, -0.45, 0.1);
    this.kidnapperRightLeg.add(rLeg);

    this.kidnapperGroup.add(
      rim,
      cloak,
      head,
      eye1,
      eye2,
      this.kidnapperArm,
      this.kidnapperLeftLeg,
      this.kidnapperRightLeg
    );
  }

  public update(dt: number): CutsceneFrame {
    this.elapsed += dt;
    const t = this.elapsed;

    // Default player state
    let playerX = 0;
    const playerY = 0.74;
    let playerState: PlayerState = 'idle';
    const playerFacing = 1;
    let cameraTargetX = 2.0;
    let cameraTargetY = 1.2;
    let subtitle = 'A quiet evening at the edge of the woods...';

    if (t < 1.6) {
      // Beat 1: Peaceful moment, kidnapper creeps in from the right
      const p = t / 1.6;
      this.daughterGroup.position.set(
        1.8,
        0.56 + Math.sin(t * 2.5) * 0.02,
        0.08
      );
      const kx = 6.2 - p * 1.9;
      this.kidnapperGroup.position.set(kx, 0.95, -0.05);
      this.kidnapperGroup.rotation.y = Math.PI;
      const walk = Math.sin(t * 7) * 0.35;
      this.kidnapperLeftLeg.rotation.z = walk;
      this.kidnapperRightLeg.rotation.z = -walk;
    } else if (t < 3.1) {
      // Beat 2: Kidnapper lunges and grabs the daughter
      if (!this.stingPlayed) {
        this.stingPlayed = true;
        this.onSting?.();
      }
      subtitle = 'Wait—! Let her go!';
      const p = Math.min(1, (t - 1.6) / 0.85);
      const ease = 1 - Math.pow(1 - p, 3);
      const kx = 4.3 - ease * 1.95; // arrives at 2.35
      this.kidnapperGroup.position.set(kx, 0.95, 0.02);
      this.kidnapperGroup.rotation.y = Math.PI;
      this.kidnapperArm.rotation.z = 0.35;

      if (t < 2.35) {
        this.daughterGroup.position.set(
          1.8,
          0.56 + Math.sin(t * 18) * 0.02,
          0.08
        );
      } else {
        // Lifted into kidnapper's arms
        const lift = Math.min(1, (t - 2.35) / 0.4);
        this.daughterGroup.position.set(
          kx - 0.35 + lift * 0.65,
          0.56 + lift * 0.42,
          0.14
        );
      }
      cameraTargetX = 2.6;
    } else if (t < 5.4) {
      // Beat 3: Kidnapper sprints off to the right with daughter; player lunges forward
      subtitle = 'He took her into the hollow. Chase him down!';
      const p = (t - 3.1) / 2.3;
      const kx = 2.35 + p * 13.8;
      // Jump over the step at x = 7.4
      const jumpArc =
        kx > 5.4 && kx < 9.4
          ? Math.sin(((kx - 5.4) / 4.0) * Math.PI) * 1.9
          : 0;
      const ky = 0.95 + jumpArc;

      this.kidnapperGroup.position.set(kx, ky, 0.02);
      this.kidnapperGroup.rotation.y = 0; // Turn right
      const sprint = Math.sin(t * 16) * 0.7;
      this.kidnapperLeftLeg.rotation.z = sprint;
      this.kidnapperRightLeg.rotation.z = -sprint;
      this.kidnapperArm.rotation.z = 0.25;

      this.daughterGroup.position.set(kx + 0.32, ky + 0.08, 0.14);
      this.daughterGroup.rotation.z = -0.18;

      // Player runs forward briefly
      if (t < 4.1) {
        const rp = (t - 3.1) / 1.0;
        playerX = rp * 1.1;
        playerState = 'running';
      } else {
        playerX = 1.1;
        playerState = 'idle';
      }

      cameraTargetX = Math.min(6.5, 2.6 + p * 4.2);
    } else {
      // Beat 4: Camera settles back onto player, ready to chase
      subtitle = 'Bring her back.';
      playerX = 0.0;
      playerState = 'idle';
      cameraTargetX = 0.0;
      cameraTargetY = 1.2;
      this.kidnapperGroup.visible = false;
      this.daughterGroup.visible = false;
    }

    return {
      playerX,
      playerY,
      playerState,
      playerFacing,
      cameraTargetX,
      cameraTargetY,
      subtitle,
      done: t >= this.duration,
    };
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}

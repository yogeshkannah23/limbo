import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ForestConfig, SeededRandom } from './forestConfig';

export interface GroundSpan {
  minX: number;
  maxX: number;
  topY: number;
}

export class ProceduralGround {
  public readonly group = new THREE.Group();
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshBasicMaterial;

  constructor(config: ForestConfig, spans?: GroundSpan[]) {
    this.material = new THREE.MeshBasicMaterial({
      color: config.colors.groundSilhouette,
      side: THREE.DoubleSide,
    });

    const activeSpans: GroundSpan[] = spans ?? [
      { minX: -5, maxX: 12, topY: 0 },
      { minX: 15, maxX: 27, topY: 0 },
      { minX: 40, maxX: 50, topY: 1.0 },
      { minX: 65, maxX: 76.5, topY: 1.5 },
    ];

    const qualityMult =
      config.quality === 'high' ? 1.0 : config.quality === 'medium' ? 0.7 : 0.45;
    const density = config.groundDetailDensity * qualityMult;

    const rand = new SeededRandom(config.seed + 909);
    const parts: THREE.BufferGeometry[] = [];

    for (const span of activeSpans) {
      const length = span.maxX - span.minX;
      if (length <= 0.5) continue;

      // 1. Subtle uneven terrain mound silhouette slightly behind gameplay ground
      const moundShape = new THREE.Shape();
      moundShape.moveTo(span.minX, span.topY - 2.5);
      const steps = Math.max(4, Math.floor(length * 1.5));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = span.minX + t * length;
        const bump =
          i === 0 || i === steps ? 0 : rand.range(-0.04, 0.14);
        moundShape.lineTo(x, span.topY + bump);
      }
      moundShape.lineTo(span.maxX, span.topY - 2.5);
      moundShape.closePath();
      const moundGeo = new THREE.ShapeGeometry(moundShape);
      moundGeo.translate(0, 0, -0.75);
      parts.push(moundGeo);

      // 2. Curved grass blades & small bushes
      const grassStep = 0.24 / Math.max(0.3, density);
      for (let gx = span.minX + 0.25; gx < span.maxX - 0.25; gx += grassStep) {
        const h = rand.range(0.16, 0.46);
        const lean = rand.range(-0.18, 0.18);
        const w = rand.range(0.022, 0.045);

        const shape = new THREE.Shape();
        shape.moveTo(-w, 0);
        shape.quadraticCurveTo(lean * 0.4, h * 0.55, lean, h);
        shape.quadraticCurveTo(lean * 0.4 + w * 0.4, h * 0.5, w, 0);
        shape.closePath();

        const blade = new THREE.ShapeGeometry(shape, 3);
        const zOff = rand.chance(0.3) ? 0.92 : -0.65;
        blade.translate(gx, span.topY - 0.03, zOff);
        parts.push(blade);
      }

      // 3. Rocks
      const rockCount = Math.max(1, Math.floor((length / 4.2) * density));
      for (let i = 0; i < rockCount; i++) {
        const rx = rand.range(span.minX + 0.8, span.maxX - 0.8);
        const rw = rand.range(0.28, 0.65);
        const rh = rand.range(0.16, 0.36);

        const rock = new THREE.Shape();
        rock.moveTo(-rw * 0.5, 0);
        rock.lineTo(-rw * 0.38, rh * 0.72);
        rock.lineTo(-rw * 0.05, rh);
        rock.lineTo(rw * 0.36, rh * 0.68);
        rock.lineTo(rw * 0.5, 0);
        rock.closePath();

        const rockGeo = new THREE.ShapeGeometry(rock);
        rockGeo.translate(rx, span.topY - 0.04, -0.55);
        parts.push(rockGeo);
      }

      // 4. Tree stumps with roots & fallen branches
      if (length >= 6) {
        const sx = rand.range(span.minX + 1.8, span.maxX - 1.8);
        const sw = rand.range(0.24, 0.38);
        const sh = rand.range(0.45, 0.78);

        const stump = new THREE.Shape();
        stump.moveTo(-sw * 1.4, -0.05);
        stump.quadraticCurveTo(-sw * 0.7, sh * 0.15, -sw * 0.55, sh);
        stump.lineTo(-sw * 0.15, sh * 0.82);
        stump.lineTo(sw * 0.2, sh * 1.05);
        stump.lineTo(sw * 0.55, sh * 0.75);
        stump.quadraticCurveTo(sw * 0.7, sh * 0.15, sw * 1.45, -0.05);
        stump.closePath();

        const stumpGeo = new THREE.ShapeGeometry(stump, 4);
        stumpGeo.translate(sx, span.topY, -0.62);
        parts.push(stumpGeo);

        // Fallen branch nearby
        const bx = sx + rand.range(1.1, 2.4) * (rand.chance(0.5) ? 1 : -1);
        if (bx > span.minX + 1 && bx < span.maxX - 1) {
          const branch = new THREE.Shape();
          branch.moveTo(-0.7, 0.02);
          branch.lineTo(-0.2, 0.12);
          branch.lineTo(0.15, 0.34);
          branch.lineTo(0.24, 0.29);
          branch.lineTo(-0.04, 0.1);
          branch.lineTo(0.75, 0.04);
          branch.lineTo(0.75, -0.02);
          branch.lineTo(-0.7, -0.03);
          branch.closePath();

          const branchGeo = new THREE.ShapeGeometry(branch);
          branchGeo.translate(bx, span.topY, -0.58);
          parts.push(branchGeo);
        }
      }
    }

    this.geometry = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();

    const mesh = new THREE.Mesh(this.geometry, this.material);
    this.group.add(mesh);
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

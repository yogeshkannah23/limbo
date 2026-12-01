import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SeededRandom } from './forestConfig';

export type TreeTier = 'distant' | 'midground' | 'foreground';

export interface TreeSpec {
  tier: TreeTier;
  height: number;
  trunkWidth: number;
  maxDepth: number;
  curveSamples: number;
  seed: number;
}

/**
 * Generates an organic tapered branch/trunk polygon using CatmullRomCurve3 and ShapeGeometry.
 */
function buildTaperedCurveGeometry(
  points: THREE.Vector3[],
  startRadius: number,
  endRadius: number,
  segments: number,
  flareBase = false
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const leftPts: THREE.Vector2[] = [];
  const rightPts: THREE.Vector2[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pos = curve.getPoint(t);
    const tan = curve.getTangent(t);
    // 2D perpendicular in XY plane
    const nx = -tan.y;
    const ny = tan.x;

    let radius = startRadius + (endRadius - startRadius) * Math.pow(t, 0.82);
    if (flareBase && t < 0.2) {
      const flare = Math.pow(1 - t / 0.2, 2) * startRadius * 0.65;
      radius += flare;
    }

    leftPts.push(new THREE.Vector2(pos.x + nx * radius, pos.y + ny * radius));
    rightPts.push(new THREE.Vector2(pos.x - nx * radius, pos.y - ny * radius));
  }

  const shape = new THREE.Shape();
  shape.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length; i++) {
    shape.lineTo(leftPts[i].x, leftPts[i].y);
  }
  for (let i = rightPts.length - 1; i >= 0; i--) {
    shape.lineTo(rightPts[i].x, rightPts[i].y);
  }
  shape.closePath();

  return new THREE.ShapeGeometry(shape, 1);
}

/**
 * Generates a single organic leafless tree silhouette merged into one BufferGeometry.
 */
export function generateProceduralTreeGeometry(
  spec: TreeSpec
): THREE.BufferGeometry {
  const rand = new SeededRandom(spec.seed);
  const parts: THREE.BufferGeometry[] = [];

  // 1. Curved trunk
  const lean = rand.range(-0.16, 0.16);
  const bend1 = rand.range(-0.45, 0.45);
  const bend2 = rand.range(-0.35, 0.35);
  const h = spec.height;

  const trunkPts = [
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3(bend1 * 0.6, h * 0.28, 0),
    new THREE.Vector3(bend2 + lean * h * 0.5, h * 0.62, 0),
    new THREE.Vector3(lean * h + rand.range(-0.3, 0.3), h, 0),
  ];

  parts.push(
    buildTaperedCurveGeometry(
      trunkPts,
      spec.trunkWidth,
      spec.trunkWidth * 0.22,
      spec.curveSamples,
      true
    )
  );

  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);

  // 2. Recursive irregular branches
  const spawnBranch = (
    origin: THREE.Vector3,
    angle: number,
    length: number,
    radius: number,
    depth: number
  ): void => {
    if (depth <= 0 || length < 0.28 || radius < 0.012) return;

    const broken = depth <= 2 && rand.chance(0.18);
    const actualLen = broken ? length * rand.range(0.35, 0.6) : length;

    const midBend = rand.range(-0.32, 0.32);
    const droop = depth <= 2 && rand.chance(0.28) ? rand.range(0.15, 0.4) : 0;

    const mid = new THREE.Vector3(
      origin.x + Math.sin(angle + midBend) * actualLen * 0.52,
      origin.y + Math.cos(angle + midBend) * actualLen * 0.52,
      0
    );
    const end = new THREE.Vector3(
      origin.x + Math.sin(angle) * actualLen,
      origin.y + Math.cos(angle) * actualLen - droop * actualLen * 0.35,
      0
    );

    const segs = Math.max(3, Math.floor(spec.curveSamples * 0.55));
    parts.push(
      buildTaperedCurveGeometry(
        [origin, mid, end],
        radius,
        broken ? radius * 0.55 : radius * 0.28,
        segs,
        false
      )
    );

    if (broken) return;

    const branchCurve = new THREE.CatmullRomCurve3([origin, mid, end]);
    const forkCount = rand.chance(0.45) ? 3 : 2;
    for (let f = 0; f < forkCount; f++) {
      const tPos = rand.range(0.48, 0.96);
      const childOrigin = branchCurve.getPoint(tPos);
      const side = f % 2 === 0 ? 1 : -1;
      const childAngle =
        angle + side * rand.range(0.3, 0.78) + rand.range(-0.15, 0.15);
      spawnBranch(
        childOrigin,
        childAngle,
        actualLen * rand.range(0.55, 0.78),
        radius * rand.range(0.52, 0.68),
        depth - 1
      );
    }
  };

  // Primary limbs along the upper 65% of the trunk
  const primaryCount =
    spec.tier === 'foreground'
      ? rand.int(5, 7)
      : spec.tier === 'midground'
        ? rand.int(4, 6)
        : rand.int(3, 4);

  for (let i = 0; i < primaryCount; i++) {
    const t = rand.range(0.36, 0.96);
    const origin = trunkCurve.getPoint(t);
    const side = i % 2 === 0 ? 1 : -1;
    const angle = side * rand.range(0.42, 1.15) + rand.range(-0.15, 0.15);
    const len = h * rand.range(0.24, 0.44) * (1.15 - t * 0.45);
    const rad = spec.trunkWidth * (1 - t * 0.65) * rand.range(0.45, 0.65);
    spawnBranch(origin, angle, len, rad, spec.maxDepth);
  }

  // Crown fork at top of trunk
  const topOrigin = trunkCurve.getPoint(0.98);
  spawnBranch(
    topOrigin,
    lean + rand.range(-0.4, -0.15),
    h * rand.range(0.22, 0.34),
    spec.trunkWidth * 0.24,
    Math.max(1, spec.maxDepth - 1)
  );
  spawnBranch(
    topOrigin,
    lean + rand.range(0.15, 0.45),
    h * rand.range(0.2, 0.32),
    spec.trunkWidth * 0.22,
    Math.max(1, spec.maxDepth - 1)
  );

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

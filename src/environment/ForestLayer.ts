import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ForestConfig, SeededRandom } from './forestConfig';
import { generateProceduralTreeGeometry, TreeTier } from './ProceduralTree';

export class ForestLayer {
  public readonly group = new THREE.Group();
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshBasicMaterial;

  constructor(tier: TreeTier, config: ForestConfig, zDepth: number) {
    const qualityMult =
      config.quality === 'high' ? 1.0 : config.quality === 'medium' ? 0.78 : 0.55;

    const density =
      tier === 'distant'
        ? config.distantDensity * qualityMult
        : tier === 'midground'
          ? config.midgroundDensity * qualityMult
          : config.foregroundDensity * qualityMult;

    const color =
      tier === 'distant'
        ? config.colors.distantTrees
        : tier === 'midground'
          ? config.colors.midgroundTrees
          : config.colors.foregroundTrees;

    const opacity = tier === 'distant' ? 0.78 : tier === 'midground' ? 0.92 : 1.0;

    this.material = new THREE.MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      side: THREE.DoubleSide,
    });

    const rand = new SeededRandom(
      config.seed + (tier === 'distant' ? 101 : tier === 'midground' ? 303 : 707)
    );

    const spanMin = config.worldMinX - 10;
    const spanMax = config.worldMaxX + 12;

    const baseStep =
      tier === 'distant' ? 2.6 : tier === 'midground' ? 5.2 : 12.5;
    const step = baseStep / Math.max(0.3, density);

    const maxDepthBase =
      tier === 'distant' ? 2 : tier === 'midground' ? 3 : 3;
    const maxDepth = Math.max(
      1,
      Math.round(maxDepthBase * config.branchComplexity)
    );
    const curveSamples =
      config.quality === 'high' ? 8 : config.quality === 'medium' ? 6 : 4;

    const treeGeos: THREE.BufferGeometry[] = [];
    let x = spanMin;
    let idx = 0;

    while (x <= spanMax) {
      const jitterX = rand.range(-step * 0.35, step * 0.35);
      const tx = x + jitterX;

      const height =
        (tier === 'distant'
          ? rand.range(12.5, 18.5)
          : tier === 'midground'
            ? rand.range(13.5, 19.5)
            : rand.range(16.5, 22.5)) * config.treeHeightScale;

      const trunkWidth =
        tier === 'distant'
          ? rand.range(0.09, 0.16)
          : tier === 'midground'
            ? rand.range(0.2, 0.36)
            : rand.range(0.45, 0.82);

      const treeGeo = generateProceduralTreeGeometry({
        tier,
        height,
        trunkWidth,
        maxDepth,
        curveSamples,
        seed: config.seed + idx * 31 + (tier === 'distant' ? 1 : tier === 'midground' ? 2 : 3),
      });

      const baseY =
        tier === 'distant'
          ? config.groundBaseY - 5.2 + rand.range(-0.6, 0.4)
          : tier === 'midground'
            ? config.groundBaseY - 5.6 + rand.range(-0.5, 0.4)
            : config.groundBaseY - 6.2;

      treeGeo.translate(tx, baseY, zDepth + rand.range(-0.6, 0.6));
      treeGeos.push(treeGeo);

      x += step * rand.range(0.75, 1.3);
      idx++;
    }

    this.geometry = mergeGeometries(treeGeos, false);
    for (const g of treeGeos) g.dispose();

    const mesh = new THREE.Mesh(this.geometry, this.material);
    this.group.add(mesh);
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

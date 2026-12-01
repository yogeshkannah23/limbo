import * as THREE from 'three';

export interface ParallaxEntry {
  group: THREE.Object3D;
  factorX: number;
  factorY: number;
  baseX: number;
  baseY: number;
}

/**
 * Updates parallax layers based on camera world position.
 * factor = 0.00 -> locked to camera (sky)
 * factor = 1.00 -> locked to world (gameplay ground)
 */
export class ParallaxBackground {
  private entries: ParallaxEntry[] = [];

  public register(
    group: THREE.Object3D,
    factorX: number,
    factorY = 0.15,
    baseX = 0,
    baseY = 0
  ): void {
    this.entries.push({ group, factorX, factorY, baseX, baseY });
  }

  public update(cameraX: number, cameraY: number): void {
    for (const entry of this.entries) {
      entry.group.position.x = entry.baseX + cameraX * (1 - entry.factorX);
      entry.group.position.y = entry.baseY + cameraY * (1 - entry.factorY);
    }
  }

  public clear(): void {
    this.entries = [];
  }
}

import * as THREE from 'three';

export interface CameraBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export class CameraController {
  public readonly camera: THREE.OrthographicCamera;
  private viewHeight = 13.5;
  private viewWidth = 24;
  private baseX = 3;
  private baseY = 3.2;
  private shakeIntensity = 0;
  private bounds: CameraBounds = {
    minX: -4,
    maxX: 76,
    minY: -4,
    maxY: 12,
  };

  constructor(aspect: number) {
    this.viewWidth = this.viewHeight * aspect;
    this.camera = new THREE.OrthographicCamera(
      -this.viewWidth / 2,
      this.viewWidth / 2,
      this.viewHeight / 2,
      -this.viewHeight / 2,
      0.1,
      120
    );
    this.camera.position.set(3, 3.2, 20);
  }

  public setBounds(bounds: CameraBounds): void {
    this.bounds = bounds;
  }

  public resize(width: number, height: number): void {
    const aspect = Math.max(0.5, width / Math.max(1, height));
    this.viewWidth = this.viewHeight * aspect;
    this.camera.left = -this.viewWidth / 2;
    this.camera.right = this.viewWidth / 2;
    this.camera.top = this.viewHeight / 2;
    this.camera.bottom = -this.viewHeight / 2;
    this.camera.updateProjectionMatrix();
  }

  public addShake(intensity: number): void {
    this.shakeIntensity = Math.min(0.45, Math.max(this.shakeIntensity, intensity));
  }

  public snapTo(targetX: number, targetY: number): void {
    this.shakeIntensity = 0;
    const desired = this.computeClampedTarget(targetX, targetY);
    this.baseX = desired.x;
    this.baseY = desired.y;
    this.camera.position.x = this.baseX;
    this.camera.position.y = this.baseY + 0.85;
    this.camera.lookAt(this.baseX, this.baseY, 0);
  }

  public update(targetX: number, targetY: number, dt: number): void {
    const desired = this.computeClampedTarget(targetX, targetY);
    const smoothX = 1 - Math.exp(-6.5 * dt);
    const smoothY = 1 - Math.exp(-4.5 * dt);

    this.baseX += (desired.x - this.baseX) * smoothX;
    this.baseY += (desired.y - this.baseY) * smoothY;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.002) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-9.5 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.position.x = this.baseX + shakeX;
    this.camera.position.y = this.baseY + 0.85 + shakeY;
    this.camera.lookAt(this.baseX + shakeX, this.baseY + shakeY, 0);
  }

  private computeClampedTarget(
    playerX: number,
    playerY: number
  ): { x: number; y: number } {
    // Keep the player near the left-middle area of the screen
    const leadOffsetX = this.viewWidth * 0.14;
    const offsetY = 1.8;

    const halfW = this.viewWidth / 2;
    const halfH = this.viewHeight / 2;

    const minCamX = this.bounds.minX + halfW;
    const maxCamX = this.bounds.maxX - halfW;
    const minCamY = this.bounds.minY + halfH;
    const maxCamY = this.bounds.maxY - halfH;

    let x = playerX + leadOffsetX;
    let y = playerY + offsetY;

    if (minCamX <= maxCamX) {
      x = Math.max(minCamX, Math.min(maxCamX, x));
    } else {
      x = (this.bounds.minX + this.bounds.maxX) / 2;
    }

    if (minCamY <= maxCamY) {
      y = Math.max(minCamY, Math.min(maxCamY, y));
    } else {
      y = (this.bounds.minY + this.bounds.maxY) / 2;
    }

    return { x, y };
  }
}

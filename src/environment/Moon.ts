import * as THREE from 'three';
import { ForestConfig, SeededRandom } from './forestConfig';

export class MoonAndSky {
  public readonly skyGroup = new THREE.Group();
  public readonly moonGroup = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  constructor(config: ForestConfig) {
    this.buildSky(config);
    this.buildMoon(config);
  }

  private buildSky(config: ForestConfig): void {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, config.colors.skyTop);
    grad.addColorStop(0.55, config.colors.skyMid);
    grad.addColorStop(1.0, config.colors.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle atmospheric brightness around the moon's quadrant
    const halo = ctx.createRadialGradient(640, 165, 20, 640, 165, 420);
    halo.addColorStop(0, 'rgba(226, 232, 240, 0.24)');
    halo.addColorStop(0.45, 'rgba(148, 163, 184, 0.08)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 1024, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);

    const geo = new THREE.PlaneGeometry(52, 24);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      depthWrite: false,
    });
    this.geometries.push(geo);
    this.materials.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 1.5, -48);
    this.skyGroup.add(mesh);
  }

  private buildMoon(config: ForestConfig): void {
    // Procedural moon surface texture with subtle craters/maria
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 512, 512);
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 248, 0, Math.PI * 2);
    ctx.clip();

    const baseGrad = ctx.createRadialGradient(220, 210, 30, 256, 256, 250);
    baseGrad.addColorStop(0, '#f8fafc');
    baseGrad.addColorStop(0.7, config.colors.moon);
    baseGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle surface variation (maria & craters)
    const rand = new SeededRandom(config.seed + 77);
    for (let i = 0; i < 42; i++) {
      const cx = rand.range(70, 442);
      const cy = rand.range(70, 442);
      const r = rand.range(12, 62);
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      const alpha = rand.range(0.03, 0.085);
      g.addColorStop(0, `rgba(71, 85, 105, ${alpha})`);
      g.addColorStop(1, 'rgba(71, 85, 105, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const moonTex = new THREE.CanvasTexture(canvas);
    moonTex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(moonTex);

    // Shader-based soft radial glow behind the moon
    const glowSize = config.moonSize * 3.1;
    const glowGeo = new THREE.PlaneGeometry(glowSize, glowSize);
    const glowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(config.colors.moonGlow) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float d = distance(vUv, vec2(0.5)) * 2.0;
          float glow = pow(max(0.0, 1.0 - d), 2.4) * 0.48;
          gl_FragColor = vec4(uColor, glow);
        }
      `,
    });
    this.geometries.push(glowGeo);
    this.materials.push(glowMat);

    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    glowMesh.position.set(config.moonOffsetX, config.moonOffsetY, -45.5);

    // Moon disc
    const moonGeo = new THREE.CircleGeometry(config.moonSize * 0.5, 48);
    const moonMat = new THREE.MeshBasicMaterial({
      map: moonTex,
      transparent: true,
      depthWrite: false,
    });
    this.geometries.push(moonGeo);
    this.materials.push(moonMat);

    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.set(config.moonOffsetX, config.moonOffsetY, -45.0);

    this.moonGroup.add(glowMesh, moonMesh);
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}

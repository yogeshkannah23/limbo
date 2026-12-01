import * as THREE from 'three';

export interface FogLayerOptions {
  width: number;
  height: number;
  y: number;
  z: number;
  speed: number;
  density: number;
  color: number;
  noiseScale: number;
  seedOffset: number;
}

export class FogLayer {
  public readonly mesh: THREE.Mesh;
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly speed: number;

  constructor(opts: FogLayerOptions) {
    this.speed = opts.speed;
    this.geometry = new THREE.PlaneGeometry(opts.width, opts.height);

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: opts.seedOffset },
        uColor: { value: new THREE.Color(opts.color) },
        uDensity: { value: opts.density },
        uScale: { value: opts.noiseScale },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uDensity;
        uniform float uScale;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 uv = vec2(vUv.x * uScale + uTime, vUv.y * 2.2);
          float n = fbm(uv);
          float verticalFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
          float bottomBoost = mix(1.35, 0.75, vUv.y);
          float alpha = clamp((n - 0.1) * 1.55 * bottomBoost, 0.0, 1.0) * verticalFade * uDensity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.position.set(0, opts.y, opts.z);
  }

  public update(dt: number): void {
    this.material.uniforms.uTime.value += dt * this.speed;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

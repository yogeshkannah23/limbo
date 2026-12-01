export type ForestQuality = 'low' | 'medium' | 'high';

export interface ForestConfig {
  seed: number;
  quality: ForestQuality;
  worldMinX: number;
  worldMaxX: number;
  groundBaseY: number;

  moonSize: number;
  moonOffsetX: number;
  moonOffsetY: number;

  treeHeightScale: number;
  branchComplexity: number;
  distantDensity: number;
  midgroundDensity: number;
  foregroundDensity: number;

  fogDensity: number;
  fogSpeed: number;
  groundDetailDensity: number;

  colors: {
    skyTop: string;
    skyMid: string;
    skyBottom: string;
    moon: string;
    moonGlow: string;
    distantTrees: number;
    midgroundTrees: number;
    foregroundTrees: number;
    groundSilhouette: number;
  };

  parallax: {
    sky: number;
    moon: number;
    distant: number;
    midground: number;
    foreground: number;
    ground: number;
  };
}

export const DEFAULT_FOREST_CONFIG: ForestConfig = {
  seed: 1337,
  quality: 'high',
  worldMinX: -18,
  worldMaxX: 92,
  groundBaseY: -0.05,

  moonSize: 4.8,
  moonOffsetX: 3.4,
  moonOffsetY: 3.1,

  treeHeightScale: 1.0,
  branchComplexity: 1.0,
  distantDensity: 1.0,
  midgroundDensity: 1.0,
  foregroundDensity: 1.0,

  fogDensity: 1.0,
  fogSpeed: 1.0,
  groundDetailDensity: 1.0,

  colors: {
    skyTop: '#16181d',
    skyMid: '#30353f',
    skyBottom: '#1c1f26',
    moon: '#e5e7eb',
    moonGlow: '#cbd5e1',
    distantTrees: 0x3b414c,
    midgroundTrees: 0x181b21,
    foregroundTrees: 0x050608,
    groundSilhouette: 0x050608,
  },

  parallax: {
    sky: 0.0,
    moon: 0.03,
    distant: 0.1,
    midground: 0.28,
    foreground: 0.58,
    ground: 0.96,
  },
};

export function resolveForestConfig(
  overrides?: Partial<ForestConfig>
): ForestConfig {
  return {
    ...DEFAULT_FOREST_CONFIG,
    ...overrides,
    colors: {
      ...DEFAULT_FOREST_CONFIG.colors,
      ...overrides?.colors,
    },
    parallax: {
      ...DEFAULT_FOREST_CONFIG.parallax,
      ...overrides?.parallax,
    },
  };
}

export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    this.state = seed % 2147483647;
    if (this.state <= 0) this.state += 2147483646;
  }

  public next(): number {
    this.state = (this.state * 16807) % 2147483647;
    return (this.state - 1) / 2147483646;
  }

  public range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  public int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 0.9999));
  }

  public chance(probability: number): boolean {
    return this.next() < probability;
  }
}

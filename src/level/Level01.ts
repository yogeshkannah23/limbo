export interface BoxDef {
  x: number;
  y: number;
  width: number;
  height: number;
  kind: 'ground' | 'platform' | 'wall';
}

export interface HazardDef {
  id: string;
  x: number;
  y: number; // bottom Y of spikes
  width: number;
  height: number;
}

export interface CheckpointDef {
  id: string;
  x: number;
  y: number; // ground top Y
}

export interface ExitDef {
  x: number;
  y: number; // ground top Y
}

export interface LevelData {
  name: string;
  spawn: { x: number; y: number };
  deathY: number;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  solids: BoxDef[];
  hazards: HazardDef[];
  checkpoints: CheckpointDef[];
  exit: ExitDef;
}

export const LEVEL_01: LevelData = {
  name: 'I. THE HOLLOW CROSSING',
  spawn: { x: 0, y: 1.2 },
  deathY: -9.5,
  bounds: {
    minX: -5,
    maxX: 77,
    minY: -7,
    maxY: 13,
  },
  solids: [
    // Left boundary wall
    { x: -5.2, y: 4, width: 1.2, height: 22, kind: 'wall' },
    // Right boundary wall
    { x: 77.2, y: 4, width: 1.2, height: 22, kind: 'wall' },

    // 1. Starting ground (-4.5 to 12, topY = 0)
    { x: 3.75, y: -4.0, width: 16.5, height: 8.0, kind: 'ground' },

    // Step / wall obstacle on starting ground (topY = 1.3)
    { x: 7.4, y: 0.65, width: 1.8, height: 1.3, kind: 'wall' },

    // 2. Second ground across Gap 1 (15 to 27, topY = 0)
    { x: 21.0, y: -4.0, width: 12.0, height: 8.0, kind: 'ground' },

    // 3. Raised stepping platforms
    // Platform A (28.8 to 32.4, topY = 1.3)
    { x: 30.6, y: 1.0, width: 3.6, height: 0.6, kind: 'platform' },
    // Platform B (34.4 to 37.8, topY = 2.5)
    { x: 36.1, y: 2.2, width: 3.4, height: 0.6, kind: 'platform' },

    // 4. Checkpoint ground (39.8 to 50.0, topY = 1.0)
    { x: 44.9, y: -3.5, width: 10.2, height: 9.0, kind: 'ground' },

    // 5. Platform D across Gap 2 (53.0 to 57.2, topY = 1.3)
    { x: 55.1, y: 1.0, width: 4.2, height: 0.6, kind: 'platform' },

    // 6. Platform E (59.2 to 62.8, topY = 2.3)
    { x: 61.0, y: 2.0, width: 3.6, height: 0.6, kind: 'platform' },

    // 7. Final ground & Exit area (64.8 to 76.5, topY = 1.5)
    { x: 70.65, y: -3.25, width: 11.7, height: 9.5, kind: 'ground' },
  ],
  hazards: [
    // Spike cluster on Ground 2
    { id: 'spikes-1', x: 20.8, y: 0.0, width: 2.2, height: 0.75 },
    // Spike cluster near end of Checkpoint ground (clearly visible before Gap 2)
    { id: 'spikes-2', x: 47.2, y: 1.0, width: 1.8, height: 0.75 },
  ],
  checkpoints: [{ id: 'cp-1', x: 42.2, y: 1.0 }],
  exit: { x: 72.2, y: 1.5 },
};

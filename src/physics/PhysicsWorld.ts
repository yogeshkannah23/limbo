import RAPIER from '@dimforge/rapier2d';

export type ColliderKind =
  | 'player'
  | 'ground'
  | 'platform'
  | 'wall'
  | 'hazard'
  | 'checkpoint'
  | 'exit';

export interface ColliderTag {
  kind: ColliderKind;
  id?: string;
}

export interface CollisionEventRecord {
  tagA: ColliderTag | undefined;
  tagB: ColliderTag | undefined;
  started: boolean;
}

export class PhysicsWorld {
  public world: RAPIER.World;
  public eventQueue: RAPIER.EventQueue;
  private tags = new Map<number, ColliderTag>();
  public readonly fixedTimeStep = 1 / 60;

  constructor(gravityY = -30) {
    this.world = new RAPIER.World({ x: 0, y: gravityY });
    this.world.timestep = this.fixedTimeStep;
    this.eventQueue = new RAPIER.EventQueue(true);
  }

  public registerTag(collider: RAPIER.Collider, tag: ColliderTag): void {
    this.tags.set(collider.handle, tag);
  }

  public getTag(handle: number): ColliderTag | undefined {
    return this.tags.get(handle);
  }

  public step(): CollisionEventRecord[] {
    this.world.step(this.eventQueue);

    const events: CollisionEventRecord[] = [];
    this.eventQueue.drainCollisionEvents((handle1, handle2, started) => {
      events.push({
        tagA: this.tags.get(handle1),
        tagB: this.tags.get(handle2),
        started,
      });
    });

    return events;
  }

  public dispose(): void {
    this.tags.clear();
    this.eventQueue.free();
    this.world.free();
  }
}

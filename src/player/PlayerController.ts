import RAPIER from '@dimforge/rapier2d';
import { CollisionLayer, makeCollisionGroups } from '../physics/CollisionLayers';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { InputSnapshot } from '../systems/InputManager';
import { PlayerStateMachine } from './PlayerStateMachine';

export interface PlayerConfig {
  maxSpeed: number;
  groundAccel: number;
  groundDecel: number;
  airAccel: number;
  airDecel: number;
  jumpVelocity: number;
  coyoteTime: number;
  jumpBufferTime: number;
  jumpCutMultiplier: number;
}

const DEFAULT_CONFIG: PlayerConfig = {
  maxSpeed: 7.6,
  groundAccel: 62,
  groundDecel: 68,
  airAccel: 38,
  airDecel: 18,
  jumpVelocity: 13.0,
  coyoteTime: 0.11,
  jumpBufferTime: 0.12,
  jumpCutMultiplier: 0.48,
};

export class PlayerController {
  public readonly body: RAPIER.RigidBody;
  public readonly collider: RAPIER.Collider;
  public readonly stateMachine = new PlayerStateMachine();

  private readonly physics: PhysicsWorld;
  private readonly cfg: PlayerConfig;

  private grounded = false;
  private wasGrounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpHeldLatch = false;

  public onJump?: () => void;
  public onLand?: () => void;

  constructor(
    physics: PhysicsWorld,
    spawnX: number,
    spawnY: number,
    config: Partial<PlayerConfig> = {}
  ) {
    this.physics = physics;
    this.cfg = { ...DEFAULT_CONFIG, ...config };

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawnX, spawnY)
      .lockRotations()
      .setCcdEnabled(true)
      .setLinearDamping(0);

    this.body = this.physics.world.createRigidBody(bodyDesc);

    // Capsule: halfHeight = 0.40, radius = 0.32 -> total height = 1.44, width = 0.64
    const colliderDesc = RAPIER.ColliderDesc.capsule(0.4, 0.32)
      .setFriction(0)
      .setRestitution(0)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
      .setCollisionGroups(
        makeCollisionGroups(
          CollisionLayer.PLAYER,
          CollisionLayer.WORLD | CollisionLayer.HAZARD | CollisionLayer.SENSOR
        )
      );

    this.collider = this.physics.world.createCollider(colliderDesc, this.body);
    this.physics.registerTag(this.collider, { kind: 'player' });
  }

  public getPosition(): { x: number; y: number } {
    const t = this.body.translation();
    return { x: t.x, y: t.y };
  }

  public getVelocity(): { x: number; y: number } {
    const v = this.body.linvel();
    return { x: v.x, y: v.y };
  }

  public isGrounded(): boolean {
    return this.grounded;
  }

  public resetTo(x: number, y: number): void {
    this.body.setTranslation({ x, y }, true);
    this.body.setLinvel({ x: 0, y: 0 }, true);
    this.body.wakeUp();
    this.grounded = false;
    this.wasGrounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpHeldLatch = false;
    this.stateMachine.reset();
  }

  private checkGrounded(): boolean {
    const pos = this.body.translation();
    const rayOffsets = [-0.24, 0, 0.24];
    const rayOriginY = pos.y - 0.56;
    const maxToi = 0.28;

    const filterGroups = makeCollisionGroups(
      CollisionLayer.PLAYER,
      CollisionLayer.WORLD
    );

    for (const dx of rayOffsets) {
      const ray = new RAPIER.Ray({ x: pos.x + dx, y: rayOriginY }, { x: 0, y: -1 });
      const hit = this.physics.world.castRay(
        ray,
        maxToi,
        true,
        RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        filterGroups,
        this.collider
      );
      if (hit !== null) {
        return true;
      }
    }
    return false;
  }

  public updateIntent(input: InputSnapshot, dt: number): void {
    if (!this.stateMachine.canMove()) {
      const vel = this.body.linvel();
      this.body.setLinvel({ x: vel.x * 0.85, y: vel.y }, true);
      return;
    }

    // Update ground check before applying jump/move intent
    this.wasGrounded = this.grounded;
    this.grounded = this.checkGrounded();

    if (this.grounded && !this.wasGrounded && this.body.linvel().y <= 0.5) {
      this.onLand?.();
    }

    if (this.grounded) {
      this.coyoteTimer = this.cfg.coyoteTime;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (input.jumpJustPressed) {
      this.jumpBufferTimer = this.cfg.jumpBufferTime;
      this.jumpHeldLatch = true;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    const vel = this.body.linvel();
    let vx = vel.x;
    let vy = vel.y;

    // Horizontal acceleration/deceleration
    const targetVx = input.moveX * this.cfg.maxSpeed;
    const accel = this.grounded
      ? input.moveX !== 0
        ? this.cfg.groundAccel
        : this.cfg.groundDecel
      : input.moveX !== 0
        ? this.cfg.airAccel
        : this.cfg.airDecel;

    const deltaV = targetVx - vx;
    const maxStep = accel * dt;
    if (Math.abs(deltaV) <= maxStep) {
      vx = targetVx;
    } else {
      vx += Math.sign(deltaV) * maxStep;
    }

    // Jump execution (coyote + buffer)
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      vy = this.cfg.jumpVelocity;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.onJump?.();
    }

    // Variable jump height when jump button released early
    if ((input.jumpJustReleased || !input.jumpHeld) && this.jumpHeldLatch) {
      this.jumpHeldLatch = false;
      if (vy > 0) {
        vy *= this.cfg.jumpCutMultiplier;
      }
    }

    // Clamp terminal fall speed
    if (vy < -24) {
      vy = -24;
    }

    this.body.setLinvel({ x: vx, y: vy }, true);
  }

  public syncStateAfterStep(): void {
    this.grounded = this.checkGrounded();
    const vel = this.body.linvel();
    this.stateMachine.updateFromPhysics(this.grounded, vel.x, vel.y);
  }
}

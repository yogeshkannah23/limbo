import { PlayerState } from '../core/GameState';

export class PlayerStateMachine {
  private _state: PlayerState = 'idle';

  public get state(): PlayerState {
    return this._state;
  }

  public canMove(): boolean {
    return this._state !== 'dead' && this._state !== 'complete';
  }

  public triggerDead(): boolean {
    if (this._state === 'dead' || this._state === 'complete') {
      return false;
    }
    this._state = 'dead';
    return true;
  }

  public triggerComplete(): boolean {
    if (this._state === 'dead' || this._state === 'complete') {
      return false;
    }
    this._state = 'complete';
    return true;
  }

  public reset(): void {
    this._state = 'idle';
  }

  public updateFromPhysics(
    grounded: boolean,
    vx: number,
    vy: number
  ): PlayerState {
    if (this._state === 'dead' || this._state === 'complete') {
      return this._state;
    }

    if (!grounded) {
      this._state = vy > 0.25 ? 'jumping' : 'falling';
    } else if (Math.abs(vx) > 0.35) {
      this._state = 'running';
    } else {
      this._state = 'idle';
    }

    return this._state;
  }
}

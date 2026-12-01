export interface InputSnapshot {
  left: boolean;
  right: boolean;
  moveX: number;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  restartJustPressed: boolean;
  pauseJustPressed: boolean;
  enterJustPressed: boolean;
}

export class InputManager {
  private keysDown = new Set<string>();
  private jumpPressedEdge = false;
  private jumpReleasedEdge = false;
  private restartPressedEdge = false;
  private pausePressedEdge = false;
  private enterPressedEdge = false;

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    this.keysDown.add(code);

    if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
      this.jumpPressedEdge = true;
    } else if (code === 'KeyR') {
      this.restartPressedEdge = true;
    } else if (code === 'Escape' || code === 'KeyP') {
      this.pausePressedEdge = true;
    } else if (code === 'Enter') {
      this.enterPressedEdge = true;
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keysDown.delete(code);

    if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
      const stillHoldingJump =
        this.keysDown.has('Space') ||
        this.keysDown.has('KeyW') ||
        this.keysDown.has('ArrowUp');
      if (!stillHoldingJump) {
        this.jumpReleasedEdge = true;
      }
    }
  };

  private readonly handleBlur = (): void => {
    this.keysDown.clear();
  };

  constructor() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  public sample(): InputSnapshot {
    const left = this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft');
    const right = this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight');
    const jumpHeld =
      this.keysDown.has('Space') ||
      this.keysDown.has('KeyW') ||
      this.keysDown.has('ArrowUp');

    const snapshot: InputSnapshot = {
      left,
      right,
      moveX: (right ? 1 : 0) - (left ? 1 : 0),
      jumpHeld,
      jumpJustPressed: this.jumpPressedEdge,
      jumpJustReleased: this.jumpReleasedEdge,
      restartJustPressed: this.restartPressedEdge,
      pauseJustPressed: this.pausePressedEdge,
      enterJustPressed: this.enterPressedEdge,
    };

    this.jumpPressedEdge = false;
    this.jumpReleasedEdge = false;
    this.restartPressedEdge = false;
    this.pausePressedEdge = false;
    this.enterPressedEdge = false;

    return snapshot;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}

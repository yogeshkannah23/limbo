import * as THREE from 'three';
import { ProceduralForest } from '../environment/ProceduralForest';
import { LEVEL_01 } from '../level/Level01';
import { BuiltLevel, buildLevel } from '../level/LevelBuilder';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { PlayerController } from '../player/PlayerController';
import { PlayerVisual } from '../player/PlayerVisual';
import { AudioManager } from '../systems/AudioManager';
import { InputManager } from '../systems/InputManager';
import { UIManager } from '../ui/UIManager';
import { CameraController } from './CameraController';
import { GameStatus } from './GameState';
import { IntroCutscene } from './IntroCutscene';

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly cameraController: CameraController;
  private readonly input: InputManager;
  private readonly audio: AudioManager;
  private readonly ui: UIManager;
  private readonly forest: ProceduralForest;

  private physics!: PhysicsWorld;
  private builtLevel!: BuiltLevel;
  private player!: PlayerController;
  private playerVisual!: PlayerVisual;
  private introCutscene: IntroCutscene | null = null;

  private status: GameStatus = 'start';
  private activeCheckpoint = { x: LEVEL_01.spawn.x, y: LEVEL_01.spawn.y };
  private accumulator = 0;
  private pendingJumpPress = false;
  private pendingJumpRelease = false;
  private lastTime = 0;
  private elapsedTime = 0;
  private rafId = 0;
  private isDisposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    uiRoot: HTMLElement,
    fadeOverlay: HTMLElement
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f2228);
    this.scene.fog = new THREE.FogExp2(0x1b1e24, 0.012);

    // Restrained 2.5D monochrome lighting rig for 3D depth & rim separation
    const ambientLight = new THREE.AmbientLight(0x9ca3af, 0.65);
    const keyLight = new THREE.DirectionalLight(0xe5e7eb, 1.35);
    keyLight.position.set(8, 18, 14);
    const rimLight = new THREE.DirectionalLight(0xf3f4f6, 1.15);
    rimLight.position.set(-10, 12, -16);
    this.scene.add(ambientLight, keyLight, rimLight);

    this.cameraController = new CameraController(
      window.innerWidth / Math.max(1, window.innerHeight)
    );
    this.cameraController.setBounds(LEVEL_01.bounds);

    this.input = new InputManager();
    this.audio = new AudioManager();

    const groundSpans = LEVEL_01.solids
      .filter((s) => s.kind === 'ground')
      .map((s) => ({
        minX: s.x - s.width / 2,
        maxX: s.x + s.width / 2,
        topY: s.y + s.height / 2,
      }));

    this.forest = new ProceduralForest(
      {
        worldMinX: LEVEL_01.bounds.minX - 12,
        worldMaxX: LEVEL_01.bounds.maxX + 12,
      },
      groundSpans,
      (proximity) => {
        if (this.status === 'playing' || this.status === 'cutscene') {
          this.cameraController.addShake(0.05 + proximity * 0.16);
          this.audio.playSpiderStep(proximity);
        }
      }
    );
    this.forest.addToScene(this.scene);

    this.ui = new UIManager(uiRoot, fadeOverlay, {
      onStart: () => this.startGame(),
      onSkipCutscene: () => this.finishCutscene(),
      onResume: () => this.resumeGame(),
      onRestartCheckpoint: () => this.restartFromCheckpoint(),
      onRestartLevel: () => this.restartFullLevel(),
      onReturnToStart: () => this.returnToStart(),
      onTogglePause: () => this.togglePause(),
      onToggleMute: () => {
        this.audio.unlock();
        this.audio.setMuted(!this.audio.isMuted());
        return this.audio.isMuted();
      },
    });

    this.initLevelWorld();
    this.setStatus('start');

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private initLevelWorld(): void {
    this.disposeLevelWorld();

    this.physics = new PhysicsWorld(-30);
    this.builtLevel = buildLevel(LEVEL_01, this.physics);
    this.scene.add(this.builtLevel.root);

    this.activeCheckpoint = { x: LEVEL_01.spawn.x, y: LEVEL_01.spawn.y };
    this.player = new PlayerController(
      this.physics,
      this.activeCheckpoint.x,
      this.activeCheckpoint.y
    );
    this.player.onJump = () => this.audio.playJump();
    this.player.onLand = () => this.audio.playLand();

    this.playerVisual = new PlayerVisual(() => this.audio.playFootstep());
    this.playerVisual.setPosition(
      this.activeCheckpoint.x,
      this.activeCheckpoint.y
    );
    this.scene.add(this.playerVisual.root);

    this.cameraController.snapTo(
      this.activeCheckpoint.x,
      this.activeCheckpoint.y
    );
  }

  private disposeLevelWorld(): void {
    if (this.playerVisual) {
      this.scene.remove(this.playerVisual.root);
      this.playerVisual.dispose();
    }
    if (this.builtLevel) {
      this.scene.remove(this.builtLevel.root);
      this.builtLevel.dispose();
    }
    if (this.physics) {
      this.physics.dispose();
    }
  }

  private setStatus(status: GameStatus): void {
    this.status = status;
    this.ui.setStatus(status);
  }

  private disposeCutscene(): void {
    if (this.introCutscene) {
      this.scene.remove(this.introCutscene.root);
      this.introCutscene.dispose();
      this.introCutscene = null;
    }
  }

  private finishCutscene(): void {
    if (this.status !== 'cutscene') return;
    this.disposeCutscene();
    this.accumulator = 0;
    this.player.resetTo(LEVEL_01.spawn.x, LEVEL_01.spawn.y);
    this.playerVisual.setPosition(LEVEL_01.spawn.x, LEVEL_01.spawn.y);
    this.playerVisual.setFacing(1);
    this.cameraController.snapTo(LEVEL_01.spawn.x, LEVEL_01.spawn.y);
    this.setStatus('playing');
  }

  private startGame(): void {
    this.audio.unlock();
    this.accumulator = 0;
    this.initLevelWorld();
    this.disposeCutscene();
    this.introCutscene = new IntroCutscene(() => this.audio.playCutsceneSting());
    this.scene.add(this.introCutscene.root);
    this.setStatus('cutscene');
  }

  private resumeGame(): void {
    if (this.status === 'paused') {
      this.setStatus('playing');
    }
  }

  private togglePause(): void {
    if (this.status === 'playing') {
      this.setStatus('paused');
    } else if (this.status === 'paused') {
      this.setStatus('playing');
    }
  }

  private restartFromCheckpoint(): void {
    if (this.status === 'dead') return;
    this.audio.unlock();
    this.accumulator = 0;
    this.player.resetTo(this.activeCheckpoint.x, this.activeCheckpoint.y);
    this.playerVisual.setPosition(
      this.activeCheckpoint.x,
      this.activeCheckpoint.y
    );
    this.cameraController.snapTo(
      this.activeCheckpoint.x,
      this.activeCheckpoint.y
    );
    this.setStatus('playing');
  }

  private restartFullLevel(): void {
    this.audio.unlock();
    this.disposeCutscene();
    this.accumulator = 0;
    this.initLevelWorld();
    this.setStatus('playing');
  }

  private returnToStart(): void {
    this.disposeCutscene();
    this.accumulator = 0;
    this.initLevelWorld();
    this.setStatus('start');
  }

  private triggerDeath(): void {
    if (this.status !== 'playing') return;
    if (!this.player.stateMachine.triggerDead()) return;

    this.setStatus('dead');
    this.audio.playDeath();

    this.ui.playDeathFade(() => {
      if (this.isDisposed) return;
      this.accumulator = 0;
      this.player.resetTo(this.activeCheckpoint.x, this.activeCheckpoint.y);
      this.playerVisual.setPosition(
        this.activeCheckpoint.x,
        this.activeCheckpoint.y
      );
      this.cameraController.snapTo(
        this.activeCheckpoint.x,
        this.activeCheckpoint.y
      );
      this.setStatus('playing');
    });
  }

  private triggerComplete(): void {
    if (this.status !== 'playing') return;
    if (!this.player.stateMachine.triggerComplete()) return;

    this.audio.playComplete();
    this.setStatus('complete');
  }

  private activateCheckpoint(id: string): void {
    const cp = this.builtLevel.checkpoints.get(id);
    if (!cp || cp.activated) return;

    cp.activated = true;
    cp.beaconMat.color.setHex(0xfef9c3);
    this.activeCheckpoint = { x: cp.x, y: cp.y };
    this.audio.playCheckpoint();
    this.ui.showToast('Checkpoint Reached');
  }

  private handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.cameraController.resize(w, h);
  };

  private loop = (now: number): void => {
    if (this.isDisposed) return;

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    // Clamp large frame deltas (e.g., after tab switching)
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTime += dt;

    // 1. Read input
    const input = this.input.sample();

    // Handle menu/global shortcuts synchronized with UI
    if (this.status === 'start' && input.enterJustPressed) {
      this.startGame();
    } else if (
      this.status === 'cutscene' &&
      (input.enterJustPressed || input.jumpJustPressed)
    ) {
      this.finishCutscene();
    } else if (this.status === 'complete' && input.enterJustPressed) {
      this.restartFullLevel();
    } else if (
      (this.status === 'playing' || this.status === 'paused') &&
      input.pauseJustPressed
    ) {
      this.togglePause();
    } else if (this.status === 'playing' && input.restartJustPressed) {
      this.restartFromCheckpoint();
    }

    if (this.status === 'cutscene' && this.introCutscene) {
      const frame = this.introCutscene.update(dt);
      this.ui.setCutsceneSubtitle(frame.subtitle);
      this.playerVisual.setPosition(frame.playerX, frame.playerY);
      this.playerVisual.setFacing(frame.playerFacing);
      this.playerVisual.update(
        dt,
        frame.playerState,
        frame.playerState === 'running' ? 0.65 : 0
      );
      this.cameraController.update(frame.cameraTargetX, frame.cameraTargetY, dt);
      this.forest.update(
        this.cameraController.camera.position.x,
        this.cameraController.camera.position.y,
        dt
      );
      this.builtLevel.updateVisuals(this.elapsedTime);
      this.renderer.render(this.scene, this.cameraController.camera);

      if (frame.done) {
        this.finishCutscene();
      }
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    // 2-6. Active gameplay simulation
    if (this.status === 'playing') {
      if (input.jumpJustPressed) {
        this.pendingJumpPress = true;
      }
      if (input.jumpJustReleased) {
        this.pendingJumpRelease = true;
      }

      this.accumulator += dt;
      const fixedDt = this.physics.fixedTimeStep;

      let steps = 0;
      while (this.accumulator >= fixedDt && steps < 4) {
        input.jumpJustPressed = this.pendingJumpPress;
        input.jumpJustReleased = this.pendingJumpRelease;
        this.pendingJumpPress = false;
        this.pendingJumpRelease = false;

        this.player.updateIntent(input, fixedDt);
        const events = this.physics.step();
        this.processCollisionEvents(events);
        this.player.syncStateAfterStep();
        this.accumulator -= fixedDt;
        steps++;
      }

      // Check out-of-bounds death
      const pos = this.player.getPosition();
      if (pos.y < LEVEL_01.deathY) {
        this.triggerDeath();
      }
    }

    // 6. Synchronize Three.js player mesh with physics body
    const pos = this.player.getPosition();
    const vel = this.player.getVelocity();
    this.playerVisual.setPosition(pos.x, pos.y);
    if (this.status === 'playing' && Math.abs(vel.x) > 0.15) {
      this.playerVisual.setFacing(vel.x);
    }

    // 7. Update camera and parallax
    this.cameraController.update(pos.x, pos.y, dt);
    this.forest.update(
      this.cameraController.camera.position.x,
      this.cameraController.camera.position.y,
      dt
    );

    // 8. Update visual effects and animations
    const speedRatio = Math.min(1, Math.abs(vel.x) / 7.6);
    this.playerVisual.update(dt, this.player.stateMachine.state, speedRatio);
    this.builtLevel.updateVisuals(this.elapsedTime);

    // 9. Render scene
    this.renderer.render(this.scene, this.cameraController.camera);

    this.rafId = requestAnimationFrame(this.loop);
  };

  private processCollisionEvents(
    events: ReturnType<PhysicsWorld['step']>
  ): void {
    for (const ev of events) {
      if (!ev.started || !ev.tagA || !ev.tagB) continue;

      const other =
        ev.tagA.kind === 'player'
          ? ev.tagB
          : ev.tagB.kind === 'player'
            ? ev.tagA
            : null;
      if (!other) continue;

      if (other.kind === 'hazard') {
        this.triggerDeath();
      } else if (other.kind === 'checkpoint' && other.id) {
        this.activateCheckpoint(other.id);
      } else if (other.kind === 'exit') {
        this.triggerComplete();
      }
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.input.dispose();
    this.audio.dispose();
    this.forest.dispose();
    this.disposeCutscene();
    this.disposeLevelWorld();
    this.renderer.dispose();
  }
}

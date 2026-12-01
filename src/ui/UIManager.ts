import gsap from 'gsap';
import { GameStatus } from '../core/GameState';

export interface UICallbacks {
  onStart: () => void;
  onSkipCutscene: () => void;
  onResume: () => void;
  onRestartCheckpoint: () => void;
  onRestartLevel: () => void;
  onReturnToStart: () => void;
  onTogglePause: () => void;
  onToggleMute: () => boolean;
}

export class UIManager {
  private readonly root: HTMLElement;
  private readonly fadeOverlay: HTMLElement;
  private readonly callbacks: UICallbacks;

  private startOverlay!: HTMLElement;
  private cutsceneOverlay!: HTMLElement;
  private cutsceneSubtitle!: HTMLElement;
  private pauseOverlay!: HTMLElement;
  private completeOverlay!: HTMLElement;
  private hud!: HTMLElement;
  private toast!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private toastTimeout: number | null = null;

  constructor(
    root: HTMLElement,
    fadeOverlay: HTMLElement,
    callbacks: UICallbacks
  ) {
    this.root = root;
    this.fadeOverlay = fadeOverlay;
    this.callbacks = callbacks;
    this.render();
  }

  private render(): void {
    this.root.innerHTML = `
      <div class="hud hidden" id="hud">
        <div class="hud-top">
          <div class="hud-title">I. THE HOLLOW CROSSING</div>
          <div class="hud-actions">
            <button class="hud-btn" id="btn-mute" type="button">Sound: On</button>
            <button class="hud-btn" id="btn-pause" type="button">Pause (Esc)</button>
          </div>
        </div>
        <div class="hud-toast" id="hud-toast">Checkpoint Reached</div>
      </div>

      <div class="cutscene-overlay hidden" id="screen-cutscene">
        <div class="letterbox-bar">
          <button class="cutscene-skip" id="btn-skip-cutscene" type="button">Skip (Space / Enter)</button>
        </div>
        <div class="letterbox-bar letterbox-bottom">
          <div class="cutscene-subtitle" id="cutscene-subtitle"></div>
        </div>
      </div>

      <div class="menu-overlay" id="screen-start">
        <div class="menu-card">
          <h1 class="game-title">UMBRA</h1>
          <p class="subtitle">Your daughter was taken into the dark. Chase the shadow and bring her back.</p>
          <div class="menu-buttons">
            <button class="menu-btn primary" id="btn-start" type="button">Start Journey (Enter)</button>
          </div>
          <div class="controls-box">
            <div class="controls-title">Controls</div>
            <div class="controls-grid">
              <div class="control-row"><span>Move</span><span class="key-badge">A / D · Arrows</span></div>
              <div class="control-row"><span>Jump</span><span class="key-badge">Space / W / Up</span></div>
              <div class="control-row"><span>Restart</span><span class="key-badge">R</span></div>
              <div class="control-row"><span>Pause</span><span class="key-badge">Esc / P</span></div>
            </div>
          </div>
        </div>
      </div>

      <div class="menu-overlay hidden" id="screen-pause">
        <div class="menu-card">
          <h2 class="menu-heading">Paused</h2>
          <p class="subtitle">The forest waits in silence.</p>
          <div class="menu-buttons">
            <button class="menu-btn primary" id="btn-resume" type="button">Resume</button>
            <button class="menu-btn" id="btn-pause-restart-cp" type="button">Restart from Checkpoint</button>
            <button class="menu-btn" id="btn-pause-restart-lvl" type="button">Restart Level</button>
            <button class="menu-btn" id="btn-pause-home" type="button">Return to Start Screen</button>
          </div>
        </div>
      </div>

      <div class="menu-overlay hidden" id="screen-complete">
        <div class="menu-card">
          <h2 class="menu-heading">Trail Found</h2>
          <p class="subtitle">You crossed the hollow — the shadow's trail leads deeper into the woods.</p>
          <div class="menu-buttons">
            <button class="menu-btn primary" id="btn-complete-restart" type="button">Restart Level (Enter)</button>
            <button class="menu-btn" id="btn-complete-home" type="button">Return to Start Screen</button>
          </div>
        </div>
      </div>
    `;

    this.hud = this.root.querySelector('#hud')!;
    this.toast = this.root.querySelector('#hud-toast')!;
    this.cutsceneOverlay = this.root.querySelector('#screen-cutscene')!;
    this.cutsceneSubtitle = this.root.querySelector('#cutscene-subtitle')!;
    this.startOverlay = this.root.querySelector('#screen-start')!;
    this.pauseOverlay = this.root.querySelector('#screen-pause')!;
    this.completeOverlay = this.root.querySelector('#screen-complete')!;
    this.muteBtn = this.root.querySelector('#btn-mute')!;

    this.root
      .querySelector('#btn-skip-cutscene')!
      .addEventListener('click', () => this.callbacks.onSkipCutscene());

    this.root
      .querySelector('#btn-start')!
      .addEventListener('click', () => this.callbacks.onStart());
    this.root
      .querySelector('#btn-pause')!
      .addEventListener('click', (e) => {
        (e.currentTarget as HTMLButtonElement).blur();
        this.callbacks.onTogglePause();
      });
    this.root
      .querySelector('#btn-resume')!
      .addEventListener('click', () => this.callbacks.onResume());
    this.root
      .querySelector('#btn-pause-restart-cp')!
      .addEventListener('click', () => this.callbacks.onRestartCheckpoint());
    this.root
      .querySelector('#btn-pause-restart-lvl')!
      .addEventListener('click', () => this.callbacks.onRestartLevel());
    this.root
      .querySelector('#btn-pause-home')!
      .addEventListener('click', () => this.callbacks.onReturnToStart());
    this.root
      .querySelector('#btn-complete-restart')!
      .addEventListener('click', () => this.callbacks.onRestartLevel());
    this.root
      .querySelector('#btn-complete-home')!
      .addEventListener('click', () => this.callbacks.onReturnToStart());
    this.muteBtn.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      const muted = this.callbacks.onToggleMute();
      this.muteBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
    });
  }

  public setStatus(status: GameStatus): void {
    this.startOverlay.classList.toggle('hidden', status !== 'start');
    this.cutsceneOverlay.classList.toggle('hidden', status !== 'cutscene');
    this.pauseOverlay.classList.toggle('hidden', status !== 'paused');
    this.completeOverlay.classList.toggle('hidden', status !== 'complete');
    this.hud.classList.toggle(
      'hidden',
      status !== 'playing' && status !== 'dead'
    );
  }

  public setCutsceneSubtitle(text: string): void {
    if (this.cutsceneSubtitle.textContent !== text) {
      this.cutsceneSubtitle.textContent = text;
    }
  }

  public showToast(message: string): void {
    this.toast.textContent = message;
    this.toast.classList.add('visible');
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
    }
    this.toastTimeout = window.setTimeout(() => {
      this.toast.classList.remove('visible');
      this.toastTimeout = null;
    }, 2200);
  }

  public playDeathFade(onBlack: () => void): void {
    gsap.killTweensOf(this.fadeOverlay);
    gsap
      .timeline()
      .to(this.fadeOverlay, { opacity: 1, duration: 0.32, ease: 'power2.in' })
      .call(onBlack)
      .to(this.fadeOverlay, {
        opacity: 0,
        duration: 0.42,
        delay: 0.08,
        ease: 'power2.out',
      });
  }
}

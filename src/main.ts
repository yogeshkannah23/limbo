import './ui/styles.css';
import { Game } from './core/Game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root');
const fadeOverlay = document.getElementById('fade-overlay');

if (!canvas || !uiRoot || !fadeOverlay) {
  throw new Error('Required DOM containers for Umbra are missing.');
}

new Game(canvas, uiRoot, fadeOverlay);

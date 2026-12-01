export type GameStatus =
  | 'start'
  | 'cutscene'
  | 'playing'
  | 'paused'
  | 'dead'
  | 'complete';

export type PlayerState =
  | 'idle'
  | 'running'
  | 'jumping'
  | 'falling'
  | 'dead'
  | 'complete';

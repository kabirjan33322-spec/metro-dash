export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type PowerUpType = 'magnet' | 'jetpack' | 'sneakers' | 'multiplier' | 'hoverboard';

export interface ActivePowerUp {
  type: Exclude<PowerUpType, 'hoverboard'>;
  remaining: number;
  duration: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  highScore: number;
  coins: number;
  totalCoins: number;
  distance: number;
  speedPct: number;
  multiplier: number;
  hoverboards: number;
  hoverboardActive: boolean;
  hoverboardRemaining: number;
  hoverboardDuration: number;
  activePowerUps: ActivePowerUp[];
  muted: boolean;
  isNewBest: boolean;
  crashReason: string;
  toast: { id: number; text: string; tone: 'gold' | 'teal' | 'coral' } | null;
}

export interface PersistentStats {
  highScore: number;
  totalCoins: number;
  bestDistance: number;
}

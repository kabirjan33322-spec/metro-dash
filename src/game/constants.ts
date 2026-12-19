export const LANE_WIDTH = 3.25;
export const LANE_POSITIONS = [-LANE_WIDTH, 0, LANE_WIDTH] as const;

export const BASE_SPEED = 21;
export const MAX_SPEED = 45;
export const SPEED_RAMP_PER_SEC = 0.24;

export const GRAVITY = 56;
export const JUMP_VELOCITY = 17.8;
export const SUPER_JUMP_VELOCITY = 24.4;
export const FAST_FALL_VELOCITY = -34;
export const ROLL_DURATION = 0.72;
export const LANE_SWITCH_LAMBDA = 18;
export const JUMP_BUFFER_TIME = 0.14;
export const COYOTE_TIME = 0.1;

export const PLAYER_HALF_WIDTH = 0.42;
export const PLAYER_HEIGHT = 1.82;
export const PLAYER_ROLL_HEIGHT = 0.86;

export const TRAIN_WIDTH = 2.68;
export const TRAIN_HEIGHT = 3.35;
export const TRAIN_LENGTH = 15.6;
export const RAMP_LENGTH = 7.6;

export const JETPACK_HEIGHT = 6.9;

export const POWERUP_DURATIONS = {
  magnet: 10.5,
  jetpack: 7.5,
  sneakers: 11.0,
  multiplier: 12.0,
  hoverboard: 30.0,
} as const;

export const CHUNK_LENGTH = 44;
export const VISIBLE_CHUNKS_AHEAD = 6;
export const VISIBLE_CHUNKS_BEHIND = 1;

export const STORAGE_KEY = 'metro_dash_save_v1';

export const PALETTE = {
  skyHorizon: 0xdff2ff,
  skyTop: 0x3b8ed6,
  fogColor: 0xcde7f7,
  ballast: 0x6c655c,
  railSteel: 0xbfc7d1,
  sleeper: 0x5c4636,
  platformTop: 0xd4cfc7,
  platformSide: 0x8e877e,
  tactileYellow: 0xf4b928,
  hazardRed: 0xe64538,
  coinGold: 0xffc627,
  hoodieCoral: 0xff5a3d,
  tealTrain: 0x168a8a,
  navyTrain: 0x263f6b,
  amberTrain: 0xee8f29,
} as const;

// Every tuning number and colour for Pocket Pitch in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.
export const VIEW = { width: 1280, height: 720 };

/** The pitch rectangle, leaving a strip at the top for the scoreboard. */
export const PITCH = { x: 40, y: 96, width: 1200, height: 532 };
export const PITCH_CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
/** Height of each goal mouth, and how deep the net is drawn outside the pitch. */
export const GOAL = { mouth: 150, depth: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;
/** A full match lasts two minutes of playing time. */
export const MATCH_SECONDS = 120;
/** How long the GOAL! banner stays up before the conceding team kicks off again. */
export const GOAL_CELEBRATION = 2.6;

export const TEAMS = {
  teal: {
    name: 'TEAL', short: 'TEA', colour: '#14b8a6', dark: '#0f766e', trim: '#f0fdfa',
    attacksRight: true, label: 'Teal Tide',
  },
  coral: {
    name: 'CORAL', short: 'COR', colour: '#fb7185', dark: '#be123c', trim: '#fff1f2',
    attacksRight: false, label: 'Coral Coast',
  },
};

/** Formation spots, as fractions of the pitch from the team's own goal line. */
export const FORMATION = [
  { role: 'GK', num: 1, x: 0.045, y: 0.5 },
  { role: 'DF', num: 2, x: 0.24, y: 0.26 },
  { role: 'DF', num: 3, x: 0.24, y: 0.74 },
  { role: 'MF', num: 4, x: 0.44, y: 0.5 },
  { role: 'FW', num: 9, x: 0.64, y: 0.5 },
];

export const PLAYER = {
  radius: 13,
  speed: 235,
  dribbleSpeed: 0.84,
  gkSpeed: 225,
  controlRadius: 22,
  stealRadius: 20,
  /** Seconds an opponent must stay glued to the carrier to win the ball. */
  stealTime: 0.3,
};

export const BALL = {
  radius: 8,
  /** Rolling friction: velocity is multiplied by exp(-drag * dt) each step. */
  drag: 0.9,
  /** A pass or shot slower than this can be trapped by the nearest player. */
  trapSpeed: 300,
  maxShot: 980,
  minShot: 430,
  passSpeed: 560,
};

export const AI = {
  /** Shoot when this close to the opposing goal (pixels). */
  shootRange: 240,
  /** Dribble toward goal until this close, then look for a pass or a shot. */
  dribbleRange: 380,
  /** How often (per second) a carrier with a marked lane tries a pass. */
  passChance: 0.5,
};

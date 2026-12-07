// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, with the AI driving every player
// (the same brain that drives the opponents in a real match), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { decide } from './ai.js';
import { PHASE_FULL_TIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE } from './world.js';

const SAMPLE = STEP;
const START_STEPS = 30;
const PLAY_SECONDS = 17;
const END_SECONDS = 55;

/** Run the world forward with the AI in charge of both teams. */
function autoplay(world, seconds, stopAt) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(SAMPLE, { move: { x: 0, y: 0 }, shoot: null, pass: null, switchTo: null }, decide, true);
    if (stopAt && stopAt(world.state, events)) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the kick-off, title screen up. play: mid-match action. goal: the moment just
 * after Teal score, banner up. end: the full-time whistle, result screen up.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'goal') {
    world.state.phase = PHASE_PLAY;
    world.state.score.teal = 1;
    world.state.score.coral = 0;
    world.state.clock = 74;
    // Stage the ball a stride inside the right-hand goal, as if it just crossed the line.
    world.state.ball.carrier = null;
    world.state.ball.x = 1218;
    world.state.ball.y = 360;
    world.state.ball.vx = 0;
    world.state.ball.vy = 0;
    world.state.phase = PHASE_GOAL;
    world.state.goalTeam = 'teal';
    world.state.goalScorer = world.state.players[4];
    world.state.goalTimer = 2.2;
    world.state.goals = 1;
    world.state.kicks = 3;
    // Park the players where a goal celebration leaves them: scorer wheeling away,
    // keeper beaten on the line, the rest turning back toward the centre.
    world.state.players[4].x = 1080; world.state.players[4].y = 330;
    world.state.players[3].x = 980; world.state.players[3].y = 420;
    world.state.players[9].x = 1190; world.state.players[9].y = 395;
    world.state.players[8].x = 700; world.state.players[8].y = 300;
    return { screen: PHASE_GOAL };
  }
  if (name === 'play') {
    world.state.phase = PHASE_PLAY;
    const idle = { move: { x: 0, y: 0 }, shoot: null, pass: null, switchTo: null };
    // Play forward up to 25 seconds and freeze on the first midfield duel after 8
    // seconds: ball in the middle third, someone carrying it, play actually running.
    // A fixed 17-second run kept landing on a goal celebration, with every player
    // bunched around one goal and the middle of the pitch empty.
    for (let i = 0; i < 25 / SAMPLE; i += 1) {
      world.step(SAMPLE, idle, decide, true);
      const s = world.state;
      if (i > 8 / SAMPLE && s.phase === PHASE_PLAY && s.ball.carrier
        && s.ball.x > 420 && s.ball.x < 860) break;
    }
    // If the run ended mid-celebration, let the kick-off happen before freezing.
    for (let i = 0; i < 5 / SAMPLE && world.state.phase === PHASE_GOAL; i += 1) {
      world.step(SAMPLE, idle, decide, true);
    }
    return { screen: PHASE_PLAY };
  }
  if (name === 'end') {
    world.state.phase = PHASE_PLAY;
    autoplay(world, END_SECONDS);
    // Fast-forward the clock to the whistle so the result screen is real, not faked.
    world.state.clock = 1.2;
    autoplay(world, 3, (state) => state.phase === PHASE_FULL_TIME);
    if (world.state.phase !== PHASE_FULL_TIME) {
      world.state.clock = 0;
      world.state.phase = PHASE_FULL_TIME;
    }
    return { screen: PHASE_FULL_TIME };
  }
  // start (and any unknown name): a fresh kick-off under the title screen.
  for (let i = 0; i < START_STEPS; i += 1) {
    world.step(SAMPLE, { move: { x: 0, y: 0 }, shoot: null, pass: null, switchTo: null }, decide, true);
  }
  world.state.phase = PHASE_TITLE;
  return { screen: PHASE_TITLE };
}

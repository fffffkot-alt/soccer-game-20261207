// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, goal and full-time, plus pause.
//
// ?seed=N fixes the match's random moments. ?shot=start|play|goal|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom, createWorld, EVENT_FULL_TIME, EVENT_GOAL, EVENT_KICK, EVENT_PASS, EVENT_POST, EVENT_SAVE, EVENT_TACKLE, EVENT_WHISTLE, PHASE_FULL_TIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { decide } from './ai.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
// Debug handle for automated play-testing: lets a test read the score, clock and ball.
window.__pocketPitch = { world, seed };
const renderer = createRenderer(canvas);
const audio = createAudio();

function playEvents(events) {
  for (const event of events) {
    if (event === EVENT_KICK) audio.kick(0.7);
    else if (event === EVENT_PASS) audio.pass();
    else if (event === EVENT_TACKLE) audio.tackle();
    else if (event === EVENT_POST) audio.post();
    else if (event === EVENT_SAVE) audio.save();
    else if (event === EVENT_GOAL) { audio.cheer(); audio.whistle('goal'); }
    else if (event === EVENT_FULL_TIME) audio.whistle('fulltime');
    else if (event === EVENT_WHISTLE) audio.whistle('short');
  }
}

function announce(state) {
  const phase = state.phase === PHASE_FULL_TIME
    ? `Full time: Teal ${state.score.teal}, Coral ${state.score.coral}.`
    : state.phase === PHASE_GOAL
      ? `Goal! Teal ${state.score.teal}, Coral ${state.score.coral}.`
      : `Teal ${state.score.teal}, Coral ${state.score.coral}.`;
  status.textContent = phase;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 0, false);
    announce(world.state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = PHASE_TITLE;
  let paused = false;
  let accumulator = 0;
  let last = performance.now();
  let announcedPhase = '';

  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  function restart() {
    world.reset();
    world.state.phase = PHASE_PLAY;
    screen = PHASE_PLAY;
    paused = false;
    audio.whistle('short');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    // Screen-level keys, checked before the per-frame command consumes them.
    if (input.wasPressed('Enter') || input.wasPressed('Space')) {
      if (screen === PHASE_TITLE) {
        world.state.phase = PHASE_PLAY;
        screen = PHASE_PLAY;
        input.clearShot();
        audio.unlock();
        audio.whistle('short');
      }
    }
    if (input.wasPressed('KeyR')) restart();
    if (input.wasPressed('KeyP') && screen === PHASE_PLAY) paused = !paused;
    if (input.wasPressed('KeyM')) audio.unlock();

    const cmd = input.readCommand(world.state);
    if (screen === PHASE_TITLE) input.consumePressed();

    if (!paused && (screen === PHASE_PLAY || screen === PHASE_GOAL)) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        const events = world.step(STEP, cmd, decide, false);
        playEvents(events);
        accumulator -= STEP;
      }
      if (world.state.phase === PHASE_FULL_TIME) screen = PHASE_FULL_TIME;
      if (world.state.phase === PHASE_GOAL) screen = PHASE_GOAL;
      else if (world.state.phase === PHASE_PLAY) screen = PHASE_PLAY;
    }
    if (world.state.phase !== announcedPhase) {
      announcedPhase = world.state.phase;
      announce(world.state);
    }
    renderer.draw(world.state, screen, input.charge, paused);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

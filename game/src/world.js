// The match itself: players, ball, score, clock and the rules that move them. Rendering,
// input and AI live in their own files; this one only knows the state and how it changes.
// The world advances in fixed STEP slices so a screenshot staged from a seed always lands
// on the same frame.
import {
  AI, BALL, FORMATION, GOAL, GOAL_CELEBRATION, MATCH_SECONDS, PITCH, PITCH_CENTRE,
  PLAYER, STEP, TEAMS,
} from './config.js';

export const EVENT_KICK = 'kick';
export const EVENT_PASS = 'pass';
export const EVENT_GOAL = 'goal';
export const EVENT_SAVE = 'save';
export const EVENT_POST = 'post';
export const EVENT_TACKLE = 'tackle';
export const EVENT_WHISTLE = 'whistle';
export const EVENT_FULL_TIME = 'fulltime';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULL_TIME = 'fulltime';

/** A tiny deterministic RNG (mulberry32) so seeded runs replay exactly. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function spotFor(teamKey, slot, ball) {
  const base = FORMATION[slot];
  const attacksRight = TEAMS[teamKey].attacksRight;
  const fx = attacksRight ? base.x : 1 - base.x;
  // Formation drifts with the ball so the team stays compact around play.
  const drift = ball ? (ball.x - PITCH_CENTRE.x) / PITCH.width * 0.22 : 0;
  return {
    x: PITCH.x + (fx + drift) * PITCH.width,
    y: PITCH.y + base.y * PITCH.height,
  };
}

function makePlayer(teamKey, slot) {
  const spot = spotFor(teamKey, slot, null);
  return {
    team: teamKey, role: FORMATION[slot].role, num: FORMATION[slot].num,
    x: spot.x, y: spot.y, vx: 0, vy: 0,
    fx: TEAMS[teamKey].attacksRight ? 1 : -1, fy: 0,
    home: spot, stealTimer: 0, shootCooldown: 0,
  };
}

export function createWorld(random) {
  const state = {
    random,
    phase: PHASE_TITLE,
    players: [],
    ball: { x: PITCH_CENTRE.x, y: PITCH_CENTRE.y, vx: 0, vy: 0, carrier: null, lastTouch: 'teal' },
    score: { teal: 0, coral: 0 },
    clock: MATCH_SECONDS,
    goalTimer: 0,
    goalScorer: null,
    goalTeam: null,
    controlled: 4, // index into players: teal's forward starts with the ball
    charge: 0,
    message: '',
    messageTimer: 0,
    kicks: 0,
    goals: 0,
    /** Seconds after a kick-off during which the carrier cannot be tackled. */
    grace: 0,
  };
  for (let slot = 0; slot < 5; slot += 1) state.players.push(makePlayer('teal', slot));
  for (let slot = 0; slot < 5; slot += 1) state.players.push(makePlayer('coral', slot));
  reset();
  return {
    state,
    reset,
    kickoff,
    step,
  };

  function reset() {
    state.phase = PHASE_TITLE;
    state.score = { teal: 0, coral: 0 };
    state.clock = MATCH_SECONDS;
    state.goalTimer = 0;
    state.goalScorer = null;
    state.goalTeam = null;
    state.controlled = 4;
    state.charge = 0;
    state.message = '';
    state.messageTimer = 0;
    state.kicks = 0;
    state.goals = 0;
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      const spot = spotFor(p.team, i % 5, null);
      p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0;
      p.fx = TEAMS[p.team].attacksRight ? 1 : -1; p.fy = 0;
      p.home = spot; p.stealTimer = 0; p.shootCooldown = 0;
    }
    state.ball.x = PITCH_CENTRE.x;
    state.ball.y = PITCH_CENTRE.y;
    state.ball.vx = 0; state.ball.vy = 0;
    state.ball.carrier = state.players[4];
    state.ball.lastTouch = 'teal';
    state.grace = 1.2;
  }

  /** After a goal, the conceding team's forward takes the kick-off at the centre spot. */
  function kickoff(concededTeam) {
    const kickerTeam = concededTeam === 'teal' ? 'coral' : 'teal';
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      const spot = spotFor(p.team, i % 5, null);
      p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0;
      p.fx = TEAMS[p.team].attacksRight ? 1 : -1; p.fy = 0;
      p.home = spot; p.stealTimer = 0;
    }
    const kicker = state.players[kickerTeam === 'teal' ? 4 : 9];
    kicker.x = PITCH_CENTRE.x - (TEAMS[kickerTeam].attacksRight ? 26 : -26);
    kicker.y = PITCH_CENTRE.y;
    state.ball.x = PITCH_CENTRE.x;
    state.ball.y = PITCH_CENTRE.y;
    state.ball.vx = 0; state.ball.vy = 0;
    state.ball.carrier = kicker;
    state.ball.lastTouch = kickerTeam;
    state.controlled = kickerTeam === 'teal' ? 4 : state.controlled;
    state.grace = 1.2;
    state.goalTimer = 0;
    state.goalScorer = null;
    state.goalTeam = null;
    state.phase = PHASE_PLAY;
  }

  function goalMouthY() {
    return { top: PITCH_CENTRE.y - GOAL.mouth / 2, bottom: PITCH_CENTRE.y + GOAL.mouth / 2 };
  }

  function opponentGoalX(teamKey) {
    return TEAMS[teamKey].attacksRight ? PITCH.x + PITCH.width : PITCH.x;
  }

  function shoot(player, power) {
    const goalX = opponentGoalX(player.team);
    const mouth = goalMouthY();
    // Aim at the far corner from the keeper's position, with a little spread.
    const gk = state.players.find((p) => p.team !== player.team && p.role === 'GK');
    const farY = gk && gk.y < PITCH_CENTRE.y ? mouth.bottom - 18 : mouth.top + 18;
    const aimY = farY + (state.random() - 0.5) * 44;
    const dx = goalX - player.x;
    const dy = aimY - player.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = BALL.minShot + (BALL.maxShot - BALL.minShot) * power;
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.ball.carrier = null;
    state.ball.lastTouch = player.team;
    player.shootCooldown = 0.6;
    state.kicks += 1;
    return [EVENT_KICK];
  }

  function pass(player, targetX, targetY) {
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = Math.min(BALL.passSpeed + dist * 0.55, 760);
    state.ball.vx = (dx / dist) * speed;
    state.ball.vy = (dy / dist) * speed;
    state.ball.carrier = null;
    state.ball.lastTouch = player.team;
    state.kicks += 1;
    return [EVENT_PASS];
  }

  function scoreGoal(teamKey, scorer) {
    state.score[teamKey] += 1;
    state.goals += 1;
    state.goalTeam = teamKey;
    state.goalScorer = scorer;
    state.goalTimer = GOAL_CELEBRATION;
    state.phase = PHASE_GOAL;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.carrier = null;
    return [EVENT_GOAL, EVENT_WHISTLE];
  }

  /**
   * One fixed step. `human` is the controlled player's command this step
   * ({ move: {x,y}, shoot: 0..1 | null, pass: {x,y} | null, switchTo: index | null }),
   * `aiMove` decides every other player (and the controlled one when `autoplay` is on).
   * Returns the sound/event names that fired this step.
   */
  function step(dt, human, aiMove, autoplay) {
    const events = [];
    if (state.phase === PHASE_TITLE || state.phase === PHASE_FULL_TIME) return events;
    if (state.phase === PHASE_GOAL) {
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) kickoff(state.goalTeam === 'teal' ? 'coral' : 'teal');
      return events;
    }

    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = PHASE_FULL_TIME;
      events.push(EVENT_FULL_TIME, EVENT_WHISTLE);
      return events;
    }
    if (state.messageTimer > 0) {
      state.messageTimer -= dt;
      if (state.messageTimer <= 0) state.message = '';
    }
    if (state.grace > 0) state.grace -= dt;

    // --- decide every player's movement ---
    const ball = state.ball;
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      if (p.shootCooldown > 0) p.shootCooldown -= dt;
      let cmd;
      if (i === state.controlled && !autoplay) cmd = human;
      else cmd = aiMove(p, state);
      if (cmd && cmd.switchTo !== undefined && cmd.switchTo !== null && i === state.controlled) {
        state.controlled = cmd.switchTo;
      }
      let mx = 0; let my = 0;
      if (cmd && cmd.move) { mx = cmd.move.x; my = cmd.move.y; }
      const len = Math.hypot(mx, my);
      if (len > 1) { mx /= len; my /= len; }
      const hasBall = ball.carrier === p;
      const speed = (p.role === 'GK' ? PLAYER.gkSpeed : PLAYER.speed) * (hasBall ? PLAYER.dribbleSpeed : 1);
      p.vx = mx * speed;
      p.vy = my * speed;
      if (len > 0.05) { p.fx = mx / len; p.fy = my / len; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // Keep players on the pitch (goalkeepers may step a little into their box only).
      p.x = Math.max(PITCH.x - 4, Math.min(PITCH.x + PITCH.width + 4, p.x));
      p.y = Math.max(PITCH.y + 4, Math.min(PITCH.y + PITCH.height - 4, p.y));

      // --- actions for the player with the ball ---
      if (hasBall && cmd) {
        if (cmd.shoot !== undefined && cmd.shoot !== null) {
          events.push(...shoot(p, cmd.shoot));
        } else if (cmd.pass) {
          events.push(...pass(p, cmd.pass.x, cmd.pass.y));
        }
      }
    }

    // --- the ball ---
    if (ball.carrier) {
      const c = ball.carrier;
      ball.x = c.x + c.fx * (PLAYER.radius + BALL.radius + 2);
      ball.y = c.y + c.fy * (PLAYER.radius + BALL.radius + 2);
      ball.vx = c.vx;
      ball.vy = c.vy;
      // A defender glued to the carrier wins it back — never during kick-off grace.
      let thief = null;
      if (state.grace <= 0) {
        for (const p of state.players) {
          if (p.team === c.team) continue;
          if (Math.hypot(p.x - c.x, p.y - c.y) < PLAYER.stealRadius + PLAYER.radius) { thief = p; break; }
        }
      }
      if (thief) {
        c.stealTimer += dt;
        if (c.stealTimer >= PLAYER.stealTime) {
          ball.carrier = thief;
          ball.lastTouch = thief.team;
          c.stealTimer = 0;
          events.push(EVENT_TACKLE);
          if (thief.team === 'teal') {
            state.controlled = state.players.indexOf(thief);
          }
        }
      } else {
        c.stealTimer = 0;
      }
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      const drag = Math.exp(-BALL.drag * dt);
      ball.vx *= drag;
      ball.vy *= drag;
      const speed = Math.hypot(ball.vx, ball.vy);
      const mouth = goalMouthY();

      // Goal or post at each end.
      if (ball.x - BALL.radius < PITCH.x) {
        if (ball.y > mouth.top && ball.y < mouth.bottom) {
          return scoreGoal('coral', state.players[9]);
        }
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.72;
        if (speed > 500) events.push(EVENT_POST);
      } else if (ball.x + BALL.radius > PITCH.x + PITCH.width) {
        if (ball.y > mouth.top && ball.y < mouth.bottom) {
          return scoreGoal('teal', state.players[4]);
        }
        ball.x = PITCH.x + PITCH.width - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.72;
        if (speed > 500) events.push(EVENT_POST);
      }
      if (ball.y - BALL.radius < PITCH.y) {
        ball.y = PITCH.y + BALL.radius;
        ball.vy = Math.abs(ball.vy) * 0.72;
      } else if (ball.y + BALL.radius > PITCH.y + PITCH.height) {
        ball.y = PITCH.y + PITCH.height - BALL.radius;
        ball.vy = -Math.abs(ball.vy) * 0.72;
      }

      // Players trap or block the loose ball.
      for (const p of state.players) {
        const dx = ball.x - p.x;
        const dy = ball.y - p.y;
        const dist = Math.hypot(dx, dy);
        const touch = PLAYER.radius + BALL.radius;
        if (dist < touch && dist > 0.001) {
          if (speed < BALL.trapSpeed) {
            ball.carrier = p;
            ball.lastTouch = p.team;
            ball.vx = 0; ball.vy = 0;
            if (p.team === 'teal') state.controlled = state.players.indexOf(p);
            break;
          }
          // A fast ball bounces off the player: a keeper's save, a defender's block.
          const nx = dx / dist; const ny = dy / dist;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= 0.55; ball.vy *= 0.55;
            ball.x = p.x + nx * (touch + 1);
            ball.y = p.y + ny * (touch + 1);
            if (p.role === 'GK') events.push(EVENT_SAVE);
          }
        }
      }
    }

    // Auto-switch: the controlled player is the teal outfielder nearest the ball.
    if (!autoplay) {
      let best = -1; let bestDist = Infinity;
      for (let i = 0; i < 5; i += 1) {
        const p = state.players[i];
        if (p.role === 'GK') continue;
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d < bestDist) { bestDist = d; best = i; }
      }
      if (ball.carrier && ball.carrier.team === 'teal' && ball.carrier.role !== 'GK') {
        state.controlled = state.players.indexOf(ball.carrier);
      } else if (best >= 0 && state.players[state.controlled] !== ball.carrier) {
        // Only switch when the ball is loose or the other side has it.
        if (!ball.carrier || ball.carrier.team !== 'teal') state.controlled = best;
      }
    }
    return events;
  }
}

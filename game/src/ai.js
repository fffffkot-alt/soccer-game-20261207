// How every player who is not under the human's control thinks: chase the ball when it is
// ours to win, hold a shape when it is not, dribble up the pitch with it, and shoot or pass
// when the moment is right. The same brain drives both teams, and it drives the human's
// player too while a screenshot scene is being staged.
import { AI, BALL, FORMATION, GOAL, PITCH, PITCH_CENTRE, PLAYER, TEAMS } from './config.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function toward(x, y, tx, ty) {
  const dx = tx - x; const dy = ty - y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return { x: 0, y: 0 };
  return { x: dx / len, y: dy / len };
}

function goalXFor(teamKey) {
  return TEAMS[teamKey].attacksRight ? PITCH.x + PITCH.width : PITCH.x;
}

function homeSpot(player, state) {
  const slot = state.players.indexOf(player) % 5;
  const base = FORMATION[slot];
  const fx = TEAMS[player.team].attacksRight ? base.x : 1 - base.x;
  const drift = (state.ball.x - PITCH_CENTRE.x) / PITCH.width * 0.2;
  return {
    x: PITCH.x + (fx + drift) * PITCH.width,
    y: PITCH.y + base.y * PITCH.height,
  };
}

/** The nearest teammate to a point, other than `player` itself. */
function nearestMate(player, state, x, y) {
  let best = null; let bestDist = Infinity;
  for (const mate of state.players) {
    if (mate.team !== player.team || mate === player) continue;
    const d = Math.hypot(mate.x - x, mate.y - y);
    if (d < bestDist) { bestDist = d; best = mate; }
  }
  return best;
}

/** Is there a clear lane from `player` to the goal (no defender in the way)? */
function laneIsClear(player, state) {
  const gx = goalXFor(player.team);
  for (const foe of state.players) {
    if (foe.team === player.team) continue;
    const t = (foe.x - player.x) / (gx - player.x || 1);
    if (t > 0.15 && t < 0.95) {
      const yAt = player.y + (PITCH_CENTRE.y - player.y) * t;
      if (Math.abs(foe.y - yAt) < 46) return false;
    }
  }
  return true;
}

/**
 * One decision for `player` this step. Returns a command shaped like the human one:
 * { move: {x, y}, shoot: 0..1 | null, pass: {x, y} | null }.
 */
export function decide(player, state) {
  const ball = state.ball;
  const cmd = { move: { x: 0, y: 0 }, shoot: null, pass: null };
  const goalX = goalXFor(player.team);
  const distToGoal = Math.hypot(goalX - player.x, PITCH_CENTRE.y - player.y);
  const distToBall = Math.hypot(ball.x - player.x, ball.y - player.y);

  // --- goalkeeper with the ball: distribute it upfield, never hold it forever ---
  if (ball.carrier === player && player.role === 'GK') {
    let best = null; let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate === player || mate.role === 'GK') continue;
      const forward = TEAMS[player.team].attacksRight ? mate.x - player.x : player.x - mate.x;
      const score = forward - Math.abs(mate.y - PITCH_CENTRE.y) * 0.5;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    if (best) {
      cmd.pass = { x: best.x, y: best.y };
      return cmd;
    }
    cmd.move = toward(player.x, player.y, goalX, PITCH_CENTRE.y);
    return cmd;
  }

  // --- goalkeeper: guard the mouth, track the ball, rush out when it comes close ---
  if (player.role === 'GK') {
    const ownX = TEAMS[player.team].attacksRight ? PITCH.x : PITCH.x + PITCH.width;
    const guardX = ownX + (TEAMS[player.team].attacksRight ? 16 : -16);
    const ballClose = Math.abs(ball.x - ownX) < 320;
    const targetY = clamp(ball.y, PITCH_CENTRE.y - GOAL.mouth / 2 - 6, PITCH_CENTRE.y + GOAL.mouth / 2 + 6);
    if (ballClose && ball.carrier && ball.carrier.team !== player.team) {
      cmd.move = toward(player.x, player.y, ball.x, ball.y);
    } else {
      cmd.move = toward(player.x, player.y, guardX, targetY);
    }
    return cmd;
  }

  // --- with the ball: drive at the goal, shoot in range, pass when crowded ---
  // The AI shoots only from close in and never at full power, so the keeper gets a
  // real chance to save it; from further out it dribbles or looks for a pass.
  if (ball.carrier === player) {
    const inRange = distToGoal < AI.shootRange;
    if (inRange && player.shootCooldown <= 0 && (laneIsClear(player, state) || distToGoal < 150)) {
      cmd.shoot = 0.4 + state.random() * 0.3;
      return cmd;
    }
    if (distToGoal < AI.dribbleRange && state.random() < AI.passChance / 60) {
      const mate = nearestMate(player, state, goalX, PITCH_CENTRE.y);
      if (mate && Math.hypot(mate.x - player.x, mate.y - player.y) > 90) {
        cmd.pass = { x: mate.x + 30, y: mate.y };
        return cmd;
      }
    }
    // Dribble toward the goal, steering around the nearest defender.
    let tx = goalX; let ty = PITCH_CENTRE.y;
    let nearestFoe = null; let nearestD = Infinity;
    for (const foe of state.players) {
      if (foe.team === player.team) continue;
      const d = Math.hypot(foe.x - player.x, foe.y - player.y);
      if (d < nearestD) { nearestD = d; nearestFoe = foe; }
    }
    if (nearestFoe && nearestD < 90) {
      ty = player.y + (player.y < nearestFoe.y ? -70 : 70);
      ty = clamp(ty, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    }
    cmd.move = toward(player.x, player.y, tx, ty);
    return cmd;
  }

  const ourBall = ball.carrier && ball.carrier.team === player.team;
  const loose = !ball.carrier;

  // --- defending or chasing a loose ball: the nearest outfielder hunts it ---
  // Near our own goal the two nearest press together, so a lone dribbler cannot walk
  // straight through the defence the way one could before this fix.
  if (!ourBall) {
    const mates = state.players
      .filter((mate) => mate.team === player.team && mate.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
    const ownGoalX = TEAMS[player.team].attacksRight ? PITCH.x : PITCH.x + PITCH.width;
    const danger = Math.abs(ball.x - ownGoalX) < 380;
    if (mates[0] === player || (danger && mates[1] === player) || loose) {
      cmd.move = toward(player.x, player.y, ball.x, ball.y);
      return cmd;
    }
    // Everyone else drops goalside of the ball.
    const home = homeSpot(player, state);
    const gx = TEAMS[player.team].attacksRight ? PITCH.x : PITCH.x + PITCH.width;
    const guardX = home.x + (gx - home.x) * 0.25;
    const guardY = home.y * 0.6 + ball.y * 0.4;
    cmd.move = toward(player.x, player.y, guardX, guardY);
    return cmd;
  }

  // --- our team has it: spread out and offer a passing lane up the pitch ---
  const home = homeSpot(player, state);
  const push = (ball.x - PITCH_CENTRE.x) / PITCH.width * 130 * (TEAMS[player.team].attacksRight ? 1 : -1);
  const tx = clamp(home.x + push, PITCH.x + 30, PITCH.x + PITCH.width - 30);
  const ty = clamp(home.y + (player.y < PITCH_CENTRE.y ? -14 : 14), PITCH.y + 30, PITCH.y + PITCH.height - 30);
  if (Math.hypot(tx - player.x, ty - player.y) > 12) {
    cmd.move = toward(player.x, player.y, tx, ty);
  }
  return cmd;
}

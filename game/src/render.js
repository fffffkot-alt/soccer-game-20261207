// Everything the eye sees, painted on one canvas: the pitch, the players, the ball, the
// scoreboard and clock, and the title, goal and full-time screens. Nothing here changes
// the game state; it only reads it.
import { GOAL, MATCH_SECONDS, PITCH, PITCH_CENTRE, TEAMS, VIEW } from './config.js';
import { PHASE_FULL_TIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE } from './world.js';

export const SCREEN_TITLE = PHASE_TITLE;
export const SCREEN_PLAY = PHASE_PLAY;
export const SCREEN_GOAL = PHASE_GOAL;
export const SCREEN_OVER = PHASE_FULL_TIME;

const FONT = (px, weight = 700) => `${weight} ${px}px "Arial", "Helvetica Neue", sans-serif`;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawPitch(ctx) {
  // Surround.
  ctx.fillStyle = '#0b3d1e';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(PITCH.x + (PITCH.width / stripes) * i, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
  }
  // Touchline glow.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.lineWidth = 2;
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTRE.x, PITCH.y);
  ctx.lineTo(PITCH_CENTRE.x, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE.x, PITCH_CENTRE.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(PITCH_CENTRE.x, PITCH_CENTRE.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? PITCH.x : PITCH.x + PITCH.width - 150;
    ctx.strokeRect(bx, PITCH_CENTRE.y - 130, 150, 260);
    const sx = left ? PITCH.x : PITCH.x + PITCH.width - 62;
    ctx.strokeRect(sx, PITCH_CENTRE.y - 72, 62, 144);
    ctx.beginPath();
    ctx.arc(left ? PITCH.x + 104 : PITCH.x + PITCH.width - 104, PITCH_CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = left ? PITCH.x : PITCH.x + PITCH.width;
    const cyTop = PITCH.y; const cyBot = PITCH.y + PITCH.height;
    ctx.beginPath();
    ctx.arc(cx, cyTop, 14, left ? 0 : Math.PI / 2, left ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cyBot, 14, left ? -Math.PI / 2 : Math.PI, left ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
  // Goals: white posts and a netted box outside each touchline.
  const mouthTop = PITCH_CENTRE.y - GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(gx, mouthTop, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      const y = mouthTop + (GOAL.mouth / 4) * i;
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + GOAL.depth, y); ctx.stroke();
    }
    for (let i = 0; i <= 2; i += 1) {
      const x = gx + (GOAL.depth / 2) * i;
      ctx.beginPath(); ctx.moveTo(x, mouthTop); ctx.lineTo(x, mouthTop + GOAL.mouth); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(left ? PITCH.x : PITCH.x + PITCH.width, mouthTop);
    ctx.lineTo(gx, mouthTop);
    ctx.lineTo(gx, mouthTop + GOAL.mouth);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, mouthTop + GOAL.mouth);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, isControlled, isCarrier) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring and marker.
  if (isControlled) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30);
    ctx.lineTo(p.x - 7, p.y - 40);
    ctx.lineTo(p.x + 7, p.y - 40);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt.
  ctx.fillStyle = team.colour;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.fx * 11, p.y + p.fy * 11);
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(11, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Ball carrier gets a small white ring so the ball never gets lost.
  if (isCarrier) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 9, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - 2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3.5, ball.y + 2.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, state) {
  const w = 460; const h = 52;
  const x = (VIEW.width - w) / 2; const y = 14;
  ctx.fillStyle = 'rgba(6,24,16,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Team chips.
  ctx.fillStyle = TEAMS.teal.colour;
  roundRect(ctx, x + 14, y + 11, 92, 30, 8);
  ctx.fill();
  ctx.fillStyle = TEAMS.coral.colour;
  roundRect(ctx, x + w - 106, y + 11, 92, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(16, 800);
  ctx.fillText('TEAL', x + 60, y + 27);
  ctx.fillText('CORAL', x + w - 60, y + 27);
  // Score and clock.
  ctx.font = FONT(26, 800);
  ctx.fillText(`${state.score.teal}  –  ${state.score.coral}`, x + w / 2, y + 24);
  ctx.fillStyle = '#fde047';
  ctx.font = FONT(15, 800);
  ctx.fillText(fmtClock(state.clock), x + w / 2, y + 44);
  // Match minute, small, under the clock side. (Capped at 2': at the whistle the
  // elapsed time is a full 120 seconds, which would otherwise read as minute 3.)
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = FONT(12, 600);
  const elapsed = MATCH_SECONDS - state.clock;
  ctx.fillText(`${Math.min(2, Math.floor(elapsed / 60) + 1)}′`, x + w / 2 + 78, y + 44);
}

function drawHints(ctx, state, charge) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = FONT(14, 600);
  ctx.fillText('WASD / arrows move   ·   SPACE hold to charge, release to shoot   ·   X pass   ·   click to pass or switch player   ·   R restart', VIEW.width / 2, VIEW.height - 16);
  if (charge > 0) {
    const w = 220; const h = 12;
    const x = (VIEW.width - w) / 2; const y = VIEW.height - 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 8);
    ctx.fill();
    ctx.fillStyle = charge < 0.6 ? '#fde047' : '#f97316';
    roundRect(ctx, x, y, w * charge, h, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(12, 800);
    ctx.fillText(charge >= 1 ? 'FULL POWER!' : 'SHOT POWER', VIEW.width / 2, y - 16);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4,20,12,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = FONT(26, 800);
  ctx.fillText('5-A-SIDE  ·  2-MINUTE MATCH', VIEW.width / 2, 148);
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(84, 900);
  ctx.fillText('POCKET PITCH', VIEW.width / 2, 232);
  ctx.fillStyle = '#5eead4';
  ctx.font = FONT(30, 800);
  ctx.fillText('TEAL TIDE  vs  CORAL COAST', VIEW.width / 2, 296);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = FONT(18, 600);
  ctx.fillText('First to the final whistle wins. Score more than Coral in two minutes.', VIEW.width / 2, 344);
  ctx.font = FONT(17, 700);
  ctx.fillText('WASD / arrows — move     SPACE — hold & release to shoot     X — pass', VIEW.width / 2, 396);
  ctx.fillText('Click a spot to pass there  ·  click a teammate to control them  ·  R — restart', VIEW.width / 2, 428);
  ctx.fillStyle = '#fde047';
  ctx.font = FONT(24, 800);
  const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 280);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press SPACE to kick off', VIEW.width / 2, 500);
  ctx.globalAlpha = 1;
}

function drawGoalBanner(ctx, state) {
  const team = TEAMS[state.goalTeam];
  ctx.fillStyle = 'rgba(4,20,12,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = FONT(96, 900);
  ctx.fillText('GOAL!', VIEW.width / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(30, 800);
  ctx.fillText(`${team.label}  #${state.goalScorer ? state.goalScorer.num : 9}  scores`, VIEW.width / 2, 384);
  ctx.fillStyle = team.colour;
  ctx.font = FONT(44, 900);
  ctx.fillText(`${state.score.teal}  –  ${state.score.coral}`, VIEW.width / 2, 448);
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(4,20,12,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const win = state.score.teal > state.score.coral;
  const draw = state.score.teal === state.score.coral;
  ctx.fillStyle = win ? '#fde047' : draw ? '#ffffff' : '#fb7185';
  ctx.font = FONT(64, 900);
  ctx.fillText(draw ? 'DRAW' : win ? 'YOU WIN!' : 'CORAL WIN', VIEW.width / 2, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(20, 700);
  ctx.fillText(draw ? 'Honours even after two minutes.' : win ? 'Teal Tide take the match!' : 'Coral Coast edge it this time.', VIEW.width / 2, 308);
  ctx.font = FONT(56, 900);
  ctx.fillText(`TEAL ${state.score.teal}  –  ${state.score.coral} CORAL`, VIEW.width / 2, 384);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = FONT(17, 600);
  ctx.fillText(`Shots taken: ${state.kicks}   ·   Goals: ${state.goals}`, VIEW.width / 2, 448);
  const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 280);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fde047';
  ctx.font = FONT(24, 800);
  ctx.fillText('Press R to play again', VIEW.width / 2, 520);
  ctx.globalAlpha = 1;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  return {
    draw(state, screen, charge = 0, paused = false) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawPitch(ctx);
      for (const p of state.players) {
        drawPlayer(ctx, p, state.players.indexOf(p) === state.controlled, state.ball.carrier === p);
      }
      drawBall(ctx, state.ball);
      drawScoreboard(ctx, state);
      if (screen === SCREEN_TITLE) {
        drawTitle(ctx, state);
      } else if (screen === SCREEN_GOAL) {
        drawGoalBanner(ctx, state);
      } else if (screen === SCREEN_OVER) {
        drawFullTime(ctx, state);
      } else {
        drawHints(ctx, state, charge);
      }
      if (paused && screen === SCREEN_PLAY) {
        ctx.fillStyle = 'rgba(4,20,12,0.6)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        ctx.fillStyle = '#ffffff';
        ctx.font = FONT(48, 900);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2);
      }
    },
  };
}

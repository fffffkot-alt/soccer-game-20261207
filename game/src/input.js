// Keyboard and mouse, turned into one command a frame. WASD or the arrow keys move the
// highlighted player; Space shoots (hold to charge, release to strike); X or Shift passes
// to the nearest teammate ahead; a mouse click passes toward the clicked spot, or switches
// control when it lands on a teammate. Enter starts the match, R restarts, P pauses.
import { VIEW } from './config.js';

const MOVE_KEYS = {
  KeyW: { x: 0, y: -1 }, ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 }, ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 }, ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 }, ArrowRight: { x: 1, y: 0 },
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const clicks = [];
  let charging = false;
  let chargeStart = 0;

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width * VIEW.width,
      y: (clientY - rect.top) / rect.height * VIEW.height,
    };
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(event.code);
    if (event.code === 'Space' && !charging) {
      charging = true;
      chargeStart = performance.now();
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    if (event.code === 'Space' && charging) {
      charging = false;
      const held = (performance.now() - chargeStart) / 1000;
      pendingShot = Math.max(0.15, Math.min(1, held));
    }
  }

  let pendingShot = null;
  let pendingPassClick = null;

  function onMouseDown(event) {
    pendingPassClick = toLogical(event.clientX, event.clientY);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  function moveVector() {
    let x = 0; let y = 0;
    for (const code of keys) {
      const dir = MOVE_KEYS[code];
      if (dir) { x += dir.x; y += dir.y; }
    }
    return { x, y };
  }

  return {
    /** The charge level while Space is held, 0 when it is not. */
    get charge() {
      if (!charging) return 0;
      return Math.max(0, Math.min(1, (performance.now() - chargeStart) / 1000));
    },
    /** True while Space is held down. */
    get charging() { return charging; },

    /** One command for this frame; edge-triggered actions are consumed here. */
    readCommand(state) {
      const cmd = { move: moveVector(), shoot: null, pass: null, switchTo: null };
      if (pendingShot !== null) {
        cmd.shoot = pendingShot;
        pendingShot = null;
      }
      if (pressed.has('KeyX') || pressed.has('ShiftLeft') || pressed.has('ShiftRight')) {
        const me = state.players[state.controlled];
        const gx = me && me.team === 'teal' ? 1240 : 40;
        let best = null; let bestScore = -Infinity;
        for (const mate of state.players) {
          if (mate.team !== 'teal' || mate === me) continue;
          const dx = mate.x - me.x; const dy = mate.y - me.y;
          const ahead = (gx - me.x) === 0 ? 0 : dx / Math.abs(gx - me.x);
          const score = ahead * 2 - Math.hypot(dx, dy) / 500;
          if (score > bestScore) { bestScore = score; best = mate; }
        }
        if (best) cmd.pass = { x: best.x, y: best.y };
      }
      if (pendingPassClick) {
        const click = pendingPassClick;
        pendingPassClick = null;
        let mate = null; let mateDist = Infinity;
        for (const p of state.players) {
          if (p.team !== 'teal') continue;
          const d = Math.hypot(p.x - click.x, p.y - click.y);
          if (d < mateDist) { mateDist = d; mate = p; }
        }
        if (mate && mateDist < 34) {
          cmd.switchTo = state.players.indexOf(mate);
        } else {
          cmd.pass = { x: click.x, y: click.y };
        }
      }
      pressed.clear();
      return cmd;
    },

    wasPressed(code) {
      return pressed.has(code);
    },
    /** Drop a shot queued by the Space key that started the match. */
    clearShot() {
      pendingShot = null;
      charging = false;
    },
    consumePressed() {
      pressed.clear();
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
    },
  };
}

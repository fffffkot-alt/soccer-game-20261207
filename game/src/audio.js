// Every sound is synthesised with WebAudio: no audio files, no network. The context is
// created lazily on the first user gesture (browsers block sound before one), and every
// call is a no-op until then, so headless screenshot runs stay silent and error-free.
export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let crowdOn = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // A low looped bed of filtered noise: the crowd murmur underneath play.
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.6;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0;
      noise.connect(filter).connect(crowdGain).connect(ctx.destination);
      noise.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ctx) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch { /* sound is decoration; never break the game */ }
  }

  function noiseBurst(dur, vol, freq, when = 0) {
    if (!ctx) return;
    try {
      const t = ctx.currentTime + when;
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t);
    } catch { /* sound is decoration; never break the game */ }
  }

  return {
    /** Call from any user gesture; safe to call more than once. */
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
      if (crowdGain && !crowdOn) {
        crowdOn = true;
        crowdGain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 1.5);
      }
    },
    kick(power = 0.5) {
      if (!ctx) return;
      tone(150 + power * 60, 0.09, 'sine', 0.5, 0, 70);
      noiseBurst(0.06, 0.25, 900);
    },
    pass() {
      if (!ctx) return;
      tone(220, 0.06, 'sine', 0.3, 0, 130);
    },
    tackle() {
      if (!ctx) return;
      noiseBurst(0.08, 0.3, 500);
    },
    post() {
      if (!ctx) return;
      tone(1180, 0.16, 'square', 0.12, 0, 900);
    },
    save() {
      if (!ctx) return;
      noiseBurst(0.12, 0.35, 1400);
      tone(320, 0.1, 'sine', 0.25, 0, 180);
    },
    /** One peep, two peeps or the full-time triple blast. */
    whistle(kind = 'short') {
      if (!ctx) return;
      const peep = (when, dur) => {
        tone(2350, dur, 'square', 0.09, when);
        tone(2480, dur, 'square', 0.06, when);
      };
      if (kind === 'goal') { peep(0, 0.35); peep(0.45, 0.5); }
      else if (kind === 'fulltime') { peep(0, 0.3); peep(0.4, 0.3); peep(0.8, 0.9); }
      else peep(0, 0.25);
    },
    /** The crowd roars, then settles back to its murmur. */
    cheer() {
      if (!ctx || !crowdGain) return;
      try {
        const t = ctx.currentTime;
        crowdGain.gain.cancelScheduledValues(t);
        crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
        crowdGain.gain.linearRampToValueAtTime(0.22, t + 0.15);
        crowdGain.gain.exponentialRampToValueAtTime(0.035, t + 2.4);
      } catch { /* sound is decoration; never break the game */ }
      noiseBurst(1.6, 0.2, 1000);
      tone(523, 0.5, 'triangle', 0.08, 0.05);
      tone(659, 0.5, 'triangle', 0.08, 0.15);
      tone(784, 0.7, 'triangle', 0.1, 0.25);
    },
  };
}

// All sound is synthesized live with WebAudio: a puttering kart engine
// whose pitch follows speed, countdown beeps, pickup chimes, boost whoosh,
// slick splats and a little harbour-bell fanfare at the finish. No files.

let ctx = null, master = null, engineOsc = null, engineGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 620;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(master);
    engineOsc.start();
  } catch { ctx = null; }
}

export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export const isMuted = () => muted;

export function engine(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + Math.abs(speedRatio) * 165, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + Math.abs(speedRatio) * 0.05 : 0, t, 0.1);
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise(dur, vol, freq, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master); src.start(t0);
}

export const sfx = {
  count(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12); },
  pickup() { tone(740, 0.12, 'sine', 0.15); tone(1108, 0.2, 'sine', 0.15, null, 0.09); },
  token() { tone(1318, 0.1, 'triangle', 0.1); },
  boost() { noise(0.55, 0.22, 900); tone(220, 0.5, 'sawtooth', 0.06, 660); },
  shield() { tone(523, 0.3, 'sine', 0.12, 784); },
  splat() { noise(0.3, 0.25, 300); tone(160, 0.3, 'sine', 0.14, 60); },
  bump() { noise(0.12, 0.18, 500); },
  lap() { tone(659, 0.14, 'triangle', 0.14); tone(988, 0.24, 'triangle', 0.14, null, 0.12); },
  fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.16)); },
  click() { tone(660, 0.07, 'triangle', 0.1); },
};

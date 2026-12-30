// Procedural ambient music (WebAudio). No audio files needed.
let ctx, master, reverb, timer, step = 0;
const chords = [[0, 4, 7, 11], [-3, 0, 4, 7], [-5, -1, 2, 5], [-7, -3, 0, 4]];
const scale = [0, 2, 4, 7, 9, 12, 14, 16];

export const music = { playing: false, volume: 0.5 };

function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = music.volume;
  const len = ctx.sampleRate * 2.5;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  reverb = ctx.createConvolver();
  reverb.buffer = buf;
  const wet = ctx.createGain();
  wet.gain.value = 0.45;
  reverb.connect(wet);
  wet.connect(master);
  master.connect(ctx.destination);
}

function note(semi, when, dur, type, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.value = 261.63 * Math.pow(2, semi / 12);
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g);
  g.connect(master);
  g.connect(reverb);
  o.start(when);
  o.stop(when + dur + 0.1);
}

function tick() {
  const now = ctx.currentTime + 0.05;
  const bar = Math.floor(step / 8) % chords.length;
  if (step % 8 === 0) chords[bar].forEach((s) => note(s - 12, now, 3.2, 'sine', 0.09));
  if (Math.random() < 0.6) note(scale[Math.floor(Math.random() * scale.length)] + (Math.random() < 0.2 ? 12 : 0), now, 1.6, 'triangle', 0.07);
  step++;
}

music.toggle = () => {
  if (!ctx) init();
  ctx.resume();
  music.playing = !music.playing;
  clearInterval(timer);
  if (music.playing) timer = setInterval(tick, 450);
};
music.setVolume = (v) => {
  music.volume = v;
  if (master) master.gain.value = v;
};

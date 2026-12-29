// Sound effects made in the browser, so there are no audio files to download.
let audio = null;
let noise = null;

/** Browsers only allow sound after a tap or key press, so call this from one. */
export function unlock() {
  try {
    if (!audio) {
      audio = new AudioContext();
      noise = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (audio.state !== "running") audio.resume().catch(() => {});
  } catch {
    audio = null; // The game is fine without sound.
  }
}

function envelope(start, length, volume) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  gain.connect(audio.destination);
  return gain;
}

function tone(type, from, to, delay, length, volume) {
  const start = audio.currentTime + delay;
  const wave = audio.createOscillator();
  wave.type = type;
  wave.frequency.setValueAtTime(from, start);
  wave.frequency.exponentialRampToValueAtTime(to, start + length);
  wave.connect(envelope(start, length, volume));
  wave.start(start);
  wave.stop(start + length);
}

function hiss(pitch, length, volume) {
  const start = audio.currentTime;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  source.buffer = noise;
  filter.type = "bandpass";
  filter.frequency.value = pitch;
  source.connect(filter).connect(envelope(start, length, volume));
  source.start(start);
  source.stop(start + length);
}

const SOUNDS = {
  hit(power) {
    const volume = Math.min(1, power / 700);
    tone("triangle", 420, 140, 0, 0.09, 0.1 + 0.35 * volume);
    hiss(2400, 0.06, 0.1 + 0.4 * volume);
  },
  wall: (power) => tone("sine", 190, 90, 0, 0.1, 0.05 + 0.3 * Math.min(1, power / 700)),
  kick() {
    tone("sine", 160, 60, 0, 0.12, 0.5);
    hiss(900, 0.05, 0.25);
  },
  save: () => hiss(600, 0.12, 0.5),
  post: () => tone("triangle", 980, 900, 0, 0.5, 0.25),
  crowd: () => hiss(1000, 0.5, 0.35),
  whistle() {
    tone("square", 2100, 2200, 0, 0.12, 0.04);
    tone("square", 2100, 2250, 0.15, 0.22, 0.04);
  },
  scored: () => [233, 294, 349].forEach((f) => tone("sawtooth", f, f * 0.98, 0, 1.1, 0.08)),
  conceded: () => tone("sawtooth", 220, 90, 0, 0.7, 0.1),
  won: () => [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, f, i * 0.14, 0.4, 0.2)),
  lost: () => [392, 330, 262].forEach((f, i) => tone("triangle", f, f, i * 0.18, 0.4, 0.16)),
};

export function play(name, power) {
  if (audio?.state === "running") SOUNDS[name](power);
}

/** 程序音效与 chiptune 小调：方波/三角波，无音频文件 */
let ctx: AudioContext | null = null;
let muted = true;
let musicTimer = 0;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.05, when = 0): void {
  const c = ac();
  if (!c || muted) return;
  const t = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function noise(dur: number, vol = 0.04, when = 0): void {
  const c = ac();
  if (!c || muted) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  const g = c.createGain();
  g.gain.value = vol;
  src.buffer = buf;
  src.connect(g).connect(c.destination);
  src.start(c.currentTime + when);
}

export type Sfx = 'click' | 'year' | 'card' | 'birth' | 'death' | 'wedding' | 'handover' | 'good' | 'bad';
/** 年代乐器：算盘 → 自行车铃 → 电话铃 → 键盘 */
export function sfx(kind: Sfx, year = 1840): void {
  switch (kind) {
    case 'click':
      if (year < 1950) { noise(0.03, 0.05); noise(0.03, 0.04, 0.05); } // 算盘
      else if (year < 1990) { tone(2200, 0.06, 'square', 0.025); tone(2600, 0.08, 'square', 0.02, 0.07); } // 车铃
      else noise(0.015, 0.03); // 键盘
      break;
    case 'year': tone(392, 0.08, 'triangle', 0.06); tone(523, 0.12, 'triangle', 0.06, 0.09); break;
    case 'card': tone(660, 0.05, 'square', 0.03); break;
    case 'birth': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, 'triangle', 0.06, i * 0.1)); break;
    case 'wedding': [784, 784, 880, 784, 1046, 988].forEach((f, i) => tone(f, 0.12, 'square', 0.035, i * 0.13)); break;
    case 'death': [392, 349, 311, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.06, i * 0.32)); break;
    case 'handover': [262, 330, 392, 523].forEach((f, i) => tone(f, 0.25, 'triangle', 0.06, i * 0.22)); break;
    case 'good': tone(880, 0.07, 'square', 0.03); tone(1175, 0.1, 'square', 0.03, 0.08); break;
    case 'bad': tone(220, 0.18, 'square', 0.035); break;
  }
}

/** 年代主题小调：五声音阶，随年代换调式与速度 */
const THEMES: { from: number; scale: number[]; tempo: number; wave: OscillatorType }[] = [
  { from: 1, scale: [196, 220, 262, 294, 330], tempo: 680, wave: 'triangle' },
  { from: 618, scale: [262, 294, 330, 392, 440], tempo: 580, wave: 'triangle' },
  { from: 1840, scale: [294, 330, 392, 440, 494], tempo: 520, wave: 'triangle' },
  { from: 1900, scale: [262, 294, 330, 392, 440], tempo: 460, wave: 'triangle' },
  { from: 1930, scale: [220, 262, 294, 330, 392], tempo: 600, wave: 'triangle' },
  { from: 1950, scale: [392, 440, 523, 587, 659], tempo: 380, wave: 'square' },
  { from: 1979, scale: [330, 392, 440, 494, 587], tempo: 340, wave: 'square' },
  { from: 2010, scale: [440, 523, 587, 659, 784], tempo: 300, wave: 'square' },
];
export function startMusic(getYear: () => number): void {
  stopMusic();
  let step = 0;
  const tick = (): void => {
    const y = getYear();
    const th = [...THEMES].reverse().find((t) => y >= t.from) ?? THEMES[0];
    const n = th.scale[[0, 2, 4, 2, 3, 1, 0, 1][step % 8] ?? 0];
    if (!muted) {
      tone(n, th.tempo / 1100, th.wave, 0.018);
      if (step % 4 === 0) tone(n / 2, th.tempo / 700, 'triangle', 0.02);
    }
    step++;
    musicTimer = window.setTimeout(tick, th.tempo);
  };
  tick();
}
export function stopMusic(): void {
  if (musicTimer) clearTimeout(musicTimer);
  musicTimer = 0;
}
export function setMuted(m: boolean): void {
  muted = m;
  if (!m) ac();
}
export const isMuted = (): boolean => muted;

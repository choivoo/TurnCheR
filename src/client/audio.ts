// WebAudio 합성 효과음/배경음 (외부 음원 없음 — 오리지널)
import { settings } from './settings.ts';
let ctx: AudioContext | null = null;
function ac() { if (!ctx) ctx = new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); return ctx; }
function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.15, slide = 0, delay = 0) {
  if (settings.sfx <= 0) return; const a = ac(); const o = a.createOscillator(); const g = a.createGain(); const t = a.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t + dur);
  g.gain.setValueAtTime(vol * settings.sfx, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
}
export const sfx = {
  move: () => tone(220, 0.05, 'triangle', 0.08),
  ui: () => tone(660, 0.06, 'square', 0.06),
  attack: () => { tone(180, 0.12, 'sawtooth', 0.12, -120); },
  magic: () => { tone(500, 0.25, 'sine', 0.12, 400); tone(750, 0.2, 'triangle', 0.06, 300, 0.05); },
  hit: () => tone(120, 0.1, 'square', 0.12, -60),
  levelup: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'square', 0.1, 0, i * 0.1)),
  item: () => { tone(880, 0.08, 'square', 0.08); tone(1320, 0.1, 'square', 0.08, 0, 0.08); },
  buy: () => { tone(988, 0.07, 'square', 0.08); tone(1319, 0.15, 'square', 0.08, 0, 0.07); },
  fish: () => tone(300, 0.2, 'sine', 0.1, 200),
  turn: () => { tone(784, 0.1, 'triangle', 0.12); tone(1046, 0.15, 'triangle', 0.12, 0, 0.1); },
};
let bgm: number | null = null;
export function startBgm() {
  if (bgm !== null) return; const notes = [262, 330, 392, 330, 294, 349, 440, 349, 262, 330, 392, 523, 494, 392, 330, 294]; let i = 0;
  bgm = window.setInterval(() => { if (settings.music <= 0) return; const a = ac(); const o = a.createOscillator(); const g = a.createGain(); o.type = 'triangle'; o.frequency.value = notes[i++ % notes.length] / 2; g.gain.setValueAtTime(0.05 * settings.music, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.42); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.45); }, 450);
}

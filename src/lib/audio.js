// 첫 터치 이후에만 소리를 켠다. 음소거 상태는 기기에 기억한다.
import { SOUND, VOLUME } from '../config';

let ac, master, music, started = false, on = localStorage.getItem('melio-sound') !== 'off';
const buf = {}, subs = new Set();
const load = (n) => (buf[n] ||= fetch(SOUND[n]).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(() => { delete buf[n]; return null; }));
const ramp = (g, v, t) => { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(v, ac.currentTime, t); };

function boot() {
  if (ac) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); master = ac.createGain(); master.gain.value = on ? 1 : 0; master.connect(ac.destination);
  document.addEventListener('visibilitychange', () => { if (document.hidden) ac.suspend(); else if (on) ac.resume(); });
}
async function loop(n, vol) { const b = await load(n); if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(master); s.start(); ramp(g, vol, 1.6); return g; }

/** 사용자가 처음 누른 순간에 부른다 */
export function wake() { boot(); if (!ac) return; if (on) ac.resume(); if (!started && on) { started = true; music = loop('music', VOLUME.music); loop('fire', VOLUME.fire); ['paper', 'fold', 'sticker', 'peel', 'ribbon', 'wax', 'stamp', 'envelope', 'pen'].forEach(load); } }
let penAt = 0;
export async function sfx(n, vol = 1, rate) {
  if (!on || !ac) return; if (n === 'pen') { const t = Date.now(); if (t - penAt < 170) return; penAt = t; }
  const b = await load(n); if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate || 0.94 + Math.random() * 0.12; g.gain.value = VOLUME.sfx * vol; s.connect(g).connect(master); s.start();
}
export const isOn = () => on;
export function toggle() { on = !on; localStorage.setItem('melio-sound', on ? 'on' : 'off'); boot(); if (ac) { if (on) wake(); ramp(master, on ? 1 : 0, 0.12); } subs.forEach((f) => f(on)); }
export const onSound = (f) => { subs.add(f); return () => subs.delete(f); };

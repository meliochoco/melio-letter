// 첫 터치 이후에만 소리를 켠다. 음소거 상태는 기기에 기억한다.
import { SOUND, VOLUME } from '../config';

let ac, master, quiet, since = 0, on = localStorage.getItem('melio-sound') !== 'off';
const raw = {}, buf = {}, loops = {}, subs = new Set();
// 파일은 미리 받아 두고, 소리로 푸는 일은 첫 터치 뒤에 한다. 실패하면 다음 터치에 다시 시도한다.
const get = (n) => (raw[n] ||= fetch(SOUND[n]).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch((e) => { delete raw[n]; throw e; }));
const load = (n) => (buf[n] ||= get(n).then((b) => new Promise((ok, no) => ac.decodeAudioData(b.slice(0), ok, no))).catch(() => { delete buf[n]; return null; }));
const ramp = (g, v, t) => { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(v, ac.currentTime, t); };
if (on) setTimeout(() => get('music').catch(() => {}), 1500);

/** 소리 없는 1초짜리 오디오 파일 */
function silence() {
  const n = 8000, v = new DataView(new ArrayBuffer(44 + n)), text = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); v.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); text(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  const a = new Audio(URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' }))); a.loop = true; return a;
}
/** 아이폰은 무음 모드일 때 웹 소리를 끈다. 음악 앱처럼 '재생' 소리로 다뤄 달라고 알린다. */
function speaker() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch { /* 지원하지 않는 기기 */ } return; }
  if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
  quiet ||= silence(); if (quiet.paused) quiet.play().catch(() => {}); // 예전 iOS 는 소리 없는 오디오를 함께 틀어야 한다
}
function boot() {
  if (ac) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); master = ac.createGain(); master.gain.value = on ? 1 : 0; master.connect(ac.destination);
  ac.onstatechange = () => { if (ac.state === 'running') since ||= Date.now(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ac.suspend(); quiet?.pause(); } else wake(); });
}
function loop(n, vol) {
  loops[n] ||= load(n).then((b) => { if (!b) { delete loops[n]; return; } const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(master); s.start(); ramp(g, vol, 0.8); });
}

/** 사용자가 누를 때마다 부른다. 전화나 앱 전환으로 멈춘 소리도 다음 터치에 되살아난다. */
export function wake() {
  if (!on) return; speaker(); boot(); if (!ac) return;
  if (ac.state !== 'running') ac.resume().catch(() => {});
  loop('music', VOLUME.music); loop('fire', VOLUME.fire); ['paper', 'fold', 'sticker', 'peel', 'ribbon', 'wax', 'stamp', 'envelope', 'pen'].forEach(load);
}
let penAt = 0;
export async function sfx(n, vol = 1, rate) {
  if (!on || !ac) return; if (n === 'pen') { const t = Date.now(); if (t - penAt < 170) return; penAt = t; }
  const b = await load(n); if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate || 0.94 + Math.random() * 0.12; g.gain.value = VOLUME.sfx * vol; s.connect(g).connect(master); s.start();
}
export const isOn = () => on;
export function toggle() {
  if (on && (!since || Date.now() - since < 800)) return wake(); // 아직 소리가 나기 전에 누른 것은 '켜 달라'는 뜻이다
  on = !on; localStorage.setItem('melio-sound', on ? 'on' : 'off'); if (on) wake(); else quiet?.pause(); if (ac) ramp(master, on ? 1 : 0, 0.12); subs.forEach((f) => f(on));
}
export const onSound = (f) => { subs.add(f); return () => subs.delete(f); };

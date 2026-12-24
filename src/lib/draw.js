// 편지·봉투·스티커·리본·왁스를 캔버스에 그리는 엔진.
// 편집 화면, 받는 사람 화면, 저장 이미지가 모두 이 함수들을 함께 쓰므로 결과가 항상 같습니다.
import { FONTS, GRAIN, MARKS, MELIO_STICKERS, PAPERS, PATTERNS, RIBBON_FILE, STAMPS, WAXES } from '../config';

export const LW = 900, LH = 1260;       // 편지지 좌표계
export const EW = 900, EH = 620, TIP = 352; // 봉투 좌표계, 덮개 끝 높이

const imgs = new Map();
export function loadImg(src) {
  if (!src) return Promise.resolve(null);
  let e = imgs.get(src);
  if (!e) {
    e = {};
    e.p = new Promise((ok) => {
      const i = new Image();
      i.onload = () => { e.img = i; ok(i); };
      i.onerror = () => { imgs.delete(src); ok(null); };
      i.src = src;
    });
    imgs.set(src, e);
  }
  return e.p;
}
export const img = (src) => { const e = imgs.get(src); if (!e) loadImg(src); return e?.img || null; };
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const by = (list, id) => list.find((x) => x.id === id) || list[0];
const memo = new Map();
const keep = (key, make) => { if (!memo.has(key)) { if (memo.size > 260) memo.delete(memo.keys().next().value); memo.set(key, make()); } return memo.get(key); };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// ───────── 필요한 그림 목록 ─────────
export const itemSrc = (it) => it.kind === 'photo' ? it.src : it.kind === 'melio' ? by(MELIO_STICKERS, it.n).file : it.kind === 'stamp' ? by(STAMPS, it.n).file : it.kind === 'mark' ? by(MARKS, it.n).file : bank[it.ch] || null;
export function srcsOf({ letter, env }) {
  const s = [GRAIN];
  if (letter) s.push(by(PAPERS, letter.paper).file, ...letter.items.map(itemSrc));
  if (env) {
    s.push(by(PATTERNS, env.pattern).file, env.photo?.src, ...env.items.map(itemSrc));
    if (env.ribbon) s.push(RIBBON_FILE(env.ribbon.type, 'bow'), RIBBON_FILE(env.ribbon.type, 'strip'), ...(env.ribbon.type === 'check' ? [RIBBON_FILE('check', 'bow-mask'), RIBBON_FILE('check', 'strip-mask')] : []));
  }
  return [...new Set(s.filter(Boolean))];
}
export const preload = (doc) => Promise.all(srcsOf(doc).map(loadImg));

// ───────── 스티커 ─────────
let bank = {}; // 보낸 사람 기기에서 본 이모지 모양 (받는 사람에게도 똑같이 보이도록)
export const setBank = (b) => { bank = b || {}; memo.clear(); };
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
export function emojiCanvas(ch, px = 200) {
  const c = canvas(px * 1.5, px * 1.5), x = c.getContext('2d', { willReadFrequently: true });
  x.font = `${px}px ${EMOJI_FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#333'; x.fillText(ch, px * 0.75, px * 0.78);
  const d = x.getImageData(0, 0, c.width, c.height).data; let a = c.width, b = c.height, r = 0, t = 0; // 여백 잘라내기
  for (let j = 0; j < c.height; j += 2) for (let i = 0; i < c.width; i += 2) if (d[(j * c.width + i) * 4 + 3] > 12) { a = Math.min(a, i); r = Math.max(r, i); b = Math.min(b, j); t = Math.max(t, j); }
  if (r <= a) return c;
  const o = canvas(r - a + 4, t - b + 4); o.getContext('2d').drawImage(c, -a + 1, -b + 1); return o;
}
function dieCut(src, w, h, edge, tone = '#fffdf8') {
  const pad = edge + 14, c = canvas((w + pad * 2) * 2, (h + pad * 2) * 2), x = c.getContext('2d'); x.scale(2, 2); x.imageSmoothingQuality = 'high';
  const m = canvas(c.width, c.height), y = m.getContext('2d'); y.scale(2, 2);
  for (let r = edge; r > 0; r -= Math.max(2, edge / 3)) for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; y.drawImage(src, pad + Math.cos(a) * r, pad + Math.sin(a) * r, w, h); }
  y.globalCompositeOperation = 'source-in'; y.fillStyle = tone; y.fillRect(0, 0, w + pad * 2, h + pad * 2);
  x.save(); x.shadowColor = 'rgba(40,20,8,.5)'; x.shadowBlur = 11; x.shadowOffsetY = 7; x.drawImage(m, 0, 0, w + pad * 2, h + pad * 2); x.restore();
  x.save(); x.shadowColor = 'rgba(40,20,8,.35)'; x.shadowBlur = 2; x.shadowOffsetY = 1; x.drawImage(m, 0, 0, w + pad * 2, h + pad * 2); x.restore();
  x.drawImage(src, pad, pad, w, h);
  // 비닐 코팅의 옅은 광택
  const g = canvas(c.width, c.height), z = g.getContext('2d'); z.drawImage(m, 0, 0); z.globalCompositeOperation = 'source-in';
  const l = z.createLinearGradient(0, 0, g.width, g.height); l.addColorStop(0, 'rgba(255,255,255,.26)'); l.addColorStop(0.42, 'rgba(255,255,255,.04)'); l.addColorStop(0.5, 'rgba(255,255,255,.17)'); l.addColorStop(0.58, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(60,30,10,.07)');
  z.fillStyle = l; z.fillRect(0, 0, g.width, g.height); x.drawImage(g, 0, 0, w + pad * 2, h + pad * 2);
  return { c, w: w + pad * 2, h: h + pad * 2 };
}
function flat(src, w, h, shadow) {
  const p = 10, c = canvas((w + p * 2) * 2, (h + p * 2) * 2), x = c.getContext('2d'); x.scale(2, 2); x.imageSmoothingQuality = 'high';
  if (shadow) { x.shadowColor = 'rgba(40,20,8,.5)'; x.shadowBlur = 8; x.shadowOffsetY = 4; }
  x.drawImage(src, p, p, w, h); return { c, w: w + p * 2, h: h + p * 2 };
}
/** 스티커 한 장의 완성 그림. 원본이 아직 로딩 중이면 null */
export function visual(it) {
  const s = itemSrc(it), i = s ? img(s) : null;
  if (s && !i) return null;
  const key = it.kind + (it.ch || it.n || '') + (it.kind === 'photo' ? s.length + s.slice(-60) : '') + (s ? 'i' : '');
  return keep(key, () => {
    if (it.kind === 'emoji') { const e = i || emojiCanvas(it.ch), k = 118 / Math.max(e.width, e.height); return dieCut(e, e.width * k, e.height * k, 8); }
    if (it.kind === 'melio') { const k = 170 / Math.max(i.width, i.height); return dieCut(i, i.width * k, i.height * k, 9); }
    if (it.kind === 'photo') { const k = 280 / Math.max(i.width, i.height), w = i.width * k, h = i.height * k; return dieCut(i, w, h, 12); }
    if (it.kind === 'mark') { const m = by(MARKS, it.n); return flat(i, m.w, m.h, false); }
    return flat(i, 122, 148, true);
  });
}
export function paintItems(x, items) {
  for (const it of items) { const v = visual(it); if (!v) continue; x.save(); x.translate(it.x, it.y); x.rotate((it.r * Math.PI) / 180); x.scale(it.s, it.s); x.drawImage(v.c, -v.w / 2, -v.h / 2, v.w, v.h); x.restore(); }
}

// ───────── 손그림 ─────────
export function paintStroke(x, s) {
  const p = s.p; if (p.length < 2) return;
  x.globalCompositeOperation = s.e ? 'destination-out' : 'source-over'; x.strokeStyle = x.fillStyle = s.e ? '#000' : s.c; x.lineWidth = s.w; x.lineCap = x.lineJoin = 'round'; x.beginPath();
  if (p.length < 5) { x.arc(p[0], p[1], s.w / 2, 0, 7); x.fill(); } else {
    x.moveTo(p[0], p[1]); for (let i = 2; i < p.length - 2; i += 2) x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    x.lineTo(p[p.length - 2], p[p.length - 1]); x.stroke();
  }
  x.globalCompositeOperation = 'source-over';
}
function paintStrokes(x, strokes, w, h, k) {
  if (!strokes.length) return;
  const c = canvas(w * k, h * k), y = c.getContext('2d'); y.scale(k, k); strokes.forEach((s) => paintStroke(y, s)); x.drawImage(c, 0, 0, w, h);
}
function grain(x, w, h, k, a = 1) {
  const g = img(GRAIN); if (!g) return; x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = a;
  for (let i = 0; i < w; i += 420) for (let j = 0; j < h; j += 420) x.drawImage(g, i, j, 420.5, 420.5); x.restore();
}

// ───────── 편지 ─────────
export const fontOf = (l) => by(FONTS, l.font);
export const textStyle = (l) => { const f = fontOf(l), size = Math.round(l.size * f.k); return { family: f.css, size, line: l.paper === 'lined' ? 58 : Math.round(size * 1.4) }; };
export const loadFonts = (l) => { const s = textStyle(l), t = `${l.to}${l.body}${l.from}To. From. 가`; return Promise.all([document.fonts.load(`${s.size}px "${s.family}"`, t), document.fonts.load('44px "Pinyon Script"', 'ToFrom')]).catch(() => {}); };
/** 화면에 실제로 보이는 줄바꿈을 그대로 기록한다. 받는 사람 기기에서도 줄이 달라지지 않는다. */
export function captureLines(el, root, scale) {
  const node = el.firstChild; if (!node || !node.nodeValue) return [];
  const o = root.getBoundingClientRect(), r = document.createRange(), t = node.nodeValue, out = []; let cur = null;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '\n') { cur = null; continue; }
    const n = t.codePointAt(i) > 0xffff ? 2 : 1; r.setStart(node, i); r.setEnd(node, i + n); const b = r.getClientRects()[0]; if (!b) { i += n - 1; continue; }
    const y = (b.top - o.top) / scale;
    if (!cur || Math.abs(cur.y - y) > 12) { cur = { t: '', x: (b.left - o.left) / scale, y, h: b.height / scale }; out.push(cur); }
    cur.t += t.substr(i, n); i += n - 1;
  }
  return out.map((l) => [l.t.replace(/\s+$/, ''), Math.round(l.x * 10) / 10, Math.round((l.y + l.h / 2) * 10) / 10]).filter((l) => l[0]);
}
export function renderLetter(letter, k = 1.2) {
  const c = canvas(LW * k, LH * k), x = c.getContext('2d'); x.scale(k, k); x.imageSmoothingQuality = 'high';
  const p = img(by(PAPERS, letter.paper).file); x.fillStyle = '#f4e9d2'; x.fillRect(0, 0, LW, LH); if (p) x.drawImage(p, 0, 0, LW, LH); grain(x, LW, LH, k);
  const s = textStyle(letter); x.fillStyle = letter.ink; x.textBaseline = 'alphabetic'; x.globalAlpha = 0.93;
  for (const [t, lx, mid, label] of letter.lines || []) { x.font = label ? '46px "Pinyon Script"' : `${s.size}px "${s.family}"`; const m = x.measureText(t); x.fillText(t, lx, mid + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); }
  x.globalAlpha = 1; paintItems(x, letter.items); paintStrokes(x, letter.strokes, LW, LH, k); return c;
}

// ───────── 봉투 ─────────
export function flapPath(x, inset = 0) { x.beginPath(); x.moveTo(-2, -2 - inset); x.lineTo(0, 8); x.quadraticCurveTo(EW * 0.24, TIP * 0.54, EW / 2 - 34, TIP - 16); x.quadraticCurveTo(EW / 2, TIP + 9, EW / 2 + 34, TIP - 16); x.quadraticCurveTo(EW * 0.76, TIP * 0.54, EW, 8); x.lineTo(EW + 2, -2 - inset); x.closePath(); }
function bodyPath(x) { const r = 10; x.beginPath(); x.moveTo(r, 0); x.arcTo(EW, 0, EW, EH, r); x.arcTo(EW, EH, 0, EH, r); x.arcTo(0, EH, 0, 0, r); x.arcTo(0, 0, EW, 0, r); x.closePath(); }
function paintPhoto(x, ph) {
  const i = img(ph.src); x.fillStyle = ph.bg; x.fillRect(0, 0, EW, EH); if (!i) return;
  x.save(); x.globalAlpha = ph.opacity; x.translate(EW / 2 + ph.x, EH / 2 + ph.y); x.rotate((ph.rot * Math.PI) / 180); x.imageSmoothingQuality = 'high';
  const put = (cx, cy, w, h) => { if (ph.round) { const d = Math.min(i.width, i.height), q = Math.min(w, h); x.save(); x.beginPath(); x.arc(cx, cy, q / 2, 0, 7); x.clip(); x.drawImage(i, (i.width - d) / 2, (i.height - d) * 0.35, d, d, cx - q / 2, cy - q / 2, q, q); x.restore(); } else x.drawImage(i, cx - w / 2, cy - h / 2, w, h); };
  if (ph.mode === 'fill') { const k = Math.max(EW / i.width, EH / i.height) * ph.size; put(0, 0, i.width * k, i.height * k); } else {
    const k = (170 * ph.size) / Math.max(i.width, i.height), w = ph.round ? Math.min(i.width, i.height) * k : i.width * k, h = ph.round ? w : i.height * k, dx = w + ph.gap, dy = h + ph.gap, R = 1250;
    const nx = Math.ceil(R / dx / 1.6) + 1, ny = Math.ceil(R / dy / 1.6) + 1;
    for (let b = -ny; b <= ny; b++) for (let a = -nx; a <= nx; a++) put(a * dx + (ph.mode === 'brick' && b & 1 ? dx / 2 : 0), b * dy, w, h);
  }
  x.restore();
}
export function paintSkin(x, env, k) {
  x.fillStyle = env.color; x.fillRect(0, 0, EW, EH);
  if (env.photo) paintPhoto(x, env.photo);
  else {
    const p = by(PATTERNS, env.pattern);
    if (p.file) { const i = img(p.file); if (i) { const t = Math.round(p.size * env.patSize * k), tc = keep(`t${p.id}${t}`, () => { const c = canvas(t, t); c.getContext('2d').drawImage(i, 0, 0, t, t); return c; }); x.save(); x.scale(1 / k, 1 / k); x.fillStyle = x.createPattern(tc, 'repeat'); x.fillRect(0, 0, EW * k, EH * k); x.restore(); } }
  }
}
function seams(x) {
  // 양옆과 아래에서 접혀 올라온 면의 그림자
  const side = (sx) => { x.save(); x.translate(sx < 0 ? EW : 0, 0); x.scale(sx, 1); x.beginPath(); x.moveTo(0, EH); x.quadraticCurveTo(EW * 0.3, EH * 0.66, EW / 2, EH * 0.51); x.lineTo(EW / 2, EH * 0.51 - 26); x.quadraticCurveTo(EW * 0.26, EH * 0.62, 0, EH - 34); x.closePath(); const g = x.createLinearGradient(200, 380, 232, 440); g.addColorStop(0, 'rgba(50,25,10,0)'); g.addColorStop(1, 'rgba(50,25,10,.30)'); x.fillStyle = g; x.fill();
    x.beginPath(); x.moveTo(0, EH); x.quadraticCurveTo(EW * 0.3, EH * 0.66, EW / 2, EH * 0.51); x.strokeStyle = 'rgba(255,248,230,.42)'; x.lineWidth = 2; x.stroke(); x.restore(); };
  side(1); side(-1);
}
function flapShade(x) {
  x.save(); x.shadowColor = 'rgba(35,16,6,.55)'; x.shadowBlur = 26 * (x.getTransform().a || 1); x.shadowOffsetY = 9 * (x.getTransform().a || 1);
  // 덮개 아래로 떨어지는 그림자만 남긴다
  x.beginPath(); x.rect(0, 0, EW, EH); x.clip(); x.fillStyle = '#6b4a30'; flapPath(x, 60); x.fill(); x.restore();
}
/** 봉투 겉면(무늬 + 접힌 면). 리본·왁스·스티커는 포함하지 않는다 */
export function paintFace(x, env, k) {
  x.save(); bodyPath(x); x.clip(); paintSkin(x, env, k); seams(x); flapShade(x);
  x.save(); flapPath(x); x.clip(); paintSkin(x, env, k); const g = x.createLinearGradient(0, 0, 0, TIP); g.addColorStop(0, 'rgba(40,18,6,.20)'); g.addColorStop(0.1, 'rgba(255,248,232,.10)'); g.addColorStop(0.75, 'rgba(255,248,232,.06)'); g.addColorStop(1, 'rgba(40,18,6,.10)'); x.fillStyle = g; x.fillRect(0, 0, EW, TIP + 10);
  flapPath(x); x.strokeStyle = 'rgba(255,248,230,.6)'; x.lineWidth = 4; x.stroke(); x.restore();
  grain(x, EW, EH, k); const v = x.createLinearGradient(0, 0, EW, EH); v.addColorStop(0, 'rgba(255,240,210,.14)'); v.addColorStop(0.5, 'rgba(255,240,210,0)'); v.addColorStop(1, 'rgba(40,18,6,.20)'); x.fillStyle = v; x.fillRect(0, 0, EW, EH);
  bodyPath(x); x.strokeStyle = 'rgba(50,25,10,.22)'; x.lineWidth = 3; x.stroke(); x.restore();
}
export function renderFace(env, k = 1.34, deco = true) {
  const c = canvas(EW * k, EH * k), x = c.getContext('2d'); x.scale(k, k); paintFace(x, env, k);
  if (deco) { x.save(); bodyPath(x); x.clip(); paintItems(x, env.items); paintStrokes(x, env.strokes, EW, EH, k); x.restore(); } return c;
}
/** 여닫는 애니메이션용으로 완성된 봉투를 앞주머니 / 덮개 / 안감으로 나눈다 */
export function splitFace(env, k = 1.34) {
  const full = renderFace(env, k), cut = (fn, w = EW, h = EH) => { const c = canvas(w * k, h * k), x = c.getContext('2d'); x.scale(k, k); fn(x); return c; };
  const flap = cut((x) => { flapPath(x); x.clip(); x.drawImage(full, 0, 0, EW, EH); }, EW, TIP + 12);
  const bare = env.items.length || env.strokes.length ? renderFace(env, k, false) : full;
  const pocket = cut((x) => { bodyPath(x); x.clip(); // 열었을 때 드러나는 앞주머니: 가운데가 V 자로 파인 모양
    x.beginPath(); x.moveTo(0, 26); x.quadraticCurveTo(EW * 0.28, TIP * 0.6, EW / 2, TIP * 0.84); x.quadraticCurveTo(EW * 0.72, TIP * 0.6, EW, 26); x.lineTo(EW, EH); x.lineTo(0, EH); x.closePath(); x.clip();
    paintSkin(x, env, k); seams(x); grain(x, EW, EH, k);
    const m = canvas(EW * k, EH * k), y = m.getContext('2d'); y.scale(k, k); y.drawImage(full, 0, 0, EW, EH); y.globalCompositeOperation = 'destination-out'; flapPath(y); y.fill(); if (bare !== full) x.drawImage(m, 0, 0, EW, EH);
    x.beginPath(); x.moveTo(0, 26); x.quadraticCurveTo(EW * 0.28, TIP * 0.6, EW / 2, TIP * 0.84); x.quadraticCurveTo(EW * 0.72, TIP * 0.6, EW, 26); x.strokeStyle = 'rgba(255,248,230,.55)'; x.lineWidth = 5; x.stroke(); });
  const lining = (x) => { x.fillStyle = '#8c6d48'; x.fillRect(0, 0, EW, EH); x.fillStyle = 'rgba(244,233,210,.34)'; for (let j = 0; j < 14; j++) for (let i = 0; i < 20; i++) { const cx = i * 48 + (j & 1) * 24, cy = j * 44 + 18; [[0, -6], [0, 6], [-7, 0], [7, 0]].forEach(([a, b]) => { x.beginPath(); x.arc(cx + a, cy + b, 4.4, 0, 7); x.fill(); }); } grain(x, EW, EH, k); };
  const back = cut((x) => { bodyPath(x); x.clip(); lining(x); const g = x.createLinearGradient(0, 0, 0, EH * 0.7); g.addColorStop(0, 'rgba(30,14,5,.18)'); g.addColorStop(1, 'rgba(30,14,5,.62)'); x.fillStyle = g; x.fillRect(0, 0, EW, EH); });
  const flapIn = cut((x) => { x.translate(0, TIP + 12); x.scale(1, -1); flapPath(x); // 뒤로 젖혀질 면이라 위아래를 뒤집어 그린다
    x.fillStyle = '#efe2c6'; x.fill(); x.save(); x.translate(EW / 2, 0); x.scale(0.93, 0.93); x.translate(-EW / 2, 0); flapPath(x); x.clip(); lining(x); x.restore(); }, EW, TIP + 12);
  return { full, flap, pocket, back, flapIn };
}

// ───────── 리본 ─────────
function tint(type, part, color) {
  const src = img(RIBBON_FILE(type, part)), mk = type === 'check' ? img(RIBBON_FILE('check', `${part}-mask`)) : null; if (!src || (type === 'check' && !mk)) return null;
  return keep(`r${type}${part}${color}`, () => {
    const c = canvas(src.width, src.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data, [r, g, b] = hex(color); let m;
    if (mk) { const y = canvas(c.width, c.height).getContext('2d', { willReadFrequently: true }); y.drawImage(mk, 0, 0, c.width, c.height); m = y.getImageData(0, 0, c.width, c.height).data; }
    const gain = type === 'velvet' ? 1.42 : 1.14, sp = type === 'satin' ? 120 : type === 'velvet' ? 26 : 34;
    for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; const L = (a[i] / 255) * gain, h = Math.max(0, L - 0.72) ** 1.6 * sp * 2.2; let R = r, G = g, B = b; if (m) { const t = m[i] / 255, q = t > 0.85 ? 1 : t > 0.35 ? 0.62 : 0.06; R = 244 + (r - 244) * q; G = 233 + (g - 233) * q; B = 212 + (b - 212) * q; } a[i] = R * L + h; a[i + 1] = G * L + h; a[i + 2] = B * L + h * 0.92; }
    x.putImageData(d, 0, 0); return c;
  });
}
const shadow = (x, b, y, a = 0.5) => { const k = x.getTransform().a || 1; x.shadowColor = `rgba(35,16,6,${a})`; x.shadowBlur = b * k; x.shadowOffsetY = y * k; };
export const stripH = (rb) => (rb.type === 'twine' ? 92 : 66) * rb.width;
export function paintStrip(x, rb) {
  const c = tint(rb.type, 'strip', rb.color); if (!c) return; const h = stripH(rb), w = (c.width * h) / c.height;
  const l = canvas(EW * 1.34, h * 1.34), y = l.getContext('2d'); y.scale(1.34, 1.34); for (let i = 0, px = 0; px < EW; i++, px += w) { y.save(); if (i & 1) { y.translate(px + w, 0); y.scale(-1, 1); } else y.translate(px, 0); y.drawImage(c, 0, 0, w + 0.6, h); y.restore(); }
  x.save(); shadow(x, 8, 5); x.drawImage(l, 0, rb.y - h / 2, EW, h); x.restore();
}
export const bowW = (rb) => 330 * rb.width ** 0.7;
export function paintBow(x, rb) { const c = tint(rb.type, 'bow', rb.color); if (!c) return; const w = bowW(rb), k = w / 900; x.save(); shadow(x, 14, 9, 0.55); x.drawImage(c, rb.x - 450 * k, rb.y - 253 * k, w, 760 * k); x.restore(); }

// ───────── 실링왁스 ─────────
const WS = 300;
function motifPath(x, id, ch) {
  x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
  const poly = (n, r1, r2, off = 0) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i & 1 ? r2 : r1, a = (i * Math.PI) / n - Math.PI / 2 + off; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); };
  if (id === 'star') { poly(5, 58, 25); x.fill(); x.lineWidth = 6; x.stroke(); }
  if (id === 'heart') { x.beginPath(); x.moveTo(0, 48); x.bezierCurveTo(-78, -4, -52, -62, 0, -26); x.bezierCurveTo(52, -62, 78, -4, 0, 48); x.fill(); }
  if (id === 'snow') { x.lineWidth = 8; for (let i = 0; i < 6; i++) { x.save(); x.rotate((i * Math.PI) / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -58); x.moveTo(0, -24); x.lineTo(-13, -37); x.moveTo(0, -24); x.lineTo(13, -37); x.moveTo(0, -42); x.lineTo(-10, -52); x.moveTo(0, -42); x.lineTo(10, -52); x.stroke(); x.restore(); } }
  if (id === 'flower') { for (let i = 0; i < 6; i++) { x.save(); x.rotate((i * Math.PI) / 3); x.beginPath(); x.ellipse(0, -34, 16, 25, 0, 0, 7); x.fill(); x.restore(); } x.globalCompositeOperation = 'destination-out'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 16, 0, 7); x.stroke(); x.globalCompositeOperation = 'source-over'; x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill(); }
  if (id === 'mushroom') { x.beginPath(); x.moveTo(-57, 4); x.bezierCurveTo(-58, -40, -26, -58, 0, -58); x.bezierCurveTo(26, -58, 58, -40, 57, 4); x.quadraticCurveTo(0, 22, -57, 4); x.fill(); x.beginPath(); x.moveTo(-15, 20); x.quadraticCurveTo(-13, 40, -21, 58); x.quadraticCurveTo(0, 66, 21, 58); x.quadraticCurveTo(13, 40, 15, 20); x.closePath(); x.fill(); x.globalCompositeOperation = 'destination-out'; for (const [a, b, r] of [[-31, -16, 8], [-6, -36, 9], [8, -9, 8], [32, -22, 7], [-13, -8, 4], [41, -3, 4]]) { x.beginPath(); x.ellipse(a, b, r, r * 0.8, 0, 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over'; }
  if (id === 'initial') { x.font = `600 ${/[ㄱ-힣]/.test(ch) ? 84 : 112}px "Cormorant Garamond","Gowun Batang",serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const m = x.measureText(ch || 'M'); x.fillText(ch || 'M', 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); }
}
function blur(a, n, r) { // 상자 흐림 3회 (사파리는 ctx.filter 를 지원하지 않는다)
  let s = a, d = new Float32Array(a.length); const w = 1 / (2 * r + 1);
  for (let q = 0; q < 3; q++) { for (const [st, ln] of [[1, n], [n, 1]]) { for (let j = 0; j < n; j++) { let t = 0; const o = j * ln; for (let i = -r; i <= r; i++) t += s[o + Math.min(n - 1, Math.max(0, i)) * st]; for (let i = 0; i < n; i++) { d[o + i * st] = t * w; t += s[o + Math.min(n - 1, i + r + 1) * st] - s[o + Math.max(0, i - r) * st]; } } [s, d] = [d, s === a ? new Float32Array(a.length) : s]; } }
  return s;
}
export function waxCanvas(wax, pressed = true) {
  const { color, motif, initial } = wax;
  return keep(`w${color}${motif}${motif === 'initial' ? initial : ''}${pressed}`, () => {
    const n = WS, N = n * n, W = by(WAXES, color), [r0, g0, b0] = hex(W.c), mask = new Float32Array(N), m = new Float32Array(N); const c = canvas(n, n), x = c.getContext('2d', { willReadFrequently: true });
    x.save(); x.translate(n / 2, n / 2); x.scale(1.06, 1.06); motifPath(x, motif, initial); x.restore(); const a = x.getImageData(0, 0, n, n).data; for (let i = 0; i < N; i++) m[i] = a[i * 4 + 3] / 255;
    const h = new Float32Array(N), al = new Float32Array(N), sm = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }, mb = blur(m, n, 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const X = i - n / 2, Y = j - n / 2, t = Math.atan2(Y, X), d = Math.hypot(X, Y), k = j * n + i, R = 124 + 7 * Math.sin(3 * t + 0.8) + 4.5 * Math.sin(5 * t + 2.1) + 2.6 * Math.sin(9 * t) + 5 * Math.max(0, Math.sin(2 * t - 0.6)) ** 3;
      al[k] = sm(R + 1, R - 1.5, d); mask[k] = d < R ? 1 : 0; const u = Math.min(1, d / R), dome = Math.sqrt(Math.max(0, 1 - u ** 7));
      if (pressed) { const disc = sm(97, 88, d); h[k] = 26 * dome * (1 - disc) + disc * (13 + 8.5 * mb[k] + 3.2 * Math.exp(-(((d - 80) / 2.4) ** 2))) + (1 - disc) * 3 * Math.sin(4 * t + d * 0.05) * sm(92, 108, d); } else h[k] = 30 * Math.sqrt(Math.max(0, 1 - u * u * u)) + 2 * Math.sin(3 * t + d * 0.03);
    }
    const H = blur(h, n, 1), lo = blur(h, n, 9), im = x.createImageData(n, n), o = im.data, L1 = [-0.48, -0.62, 0.62], L2 = [0.7, 0.35, 0.45];
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const k = j * n + i; if (al[k] <= 0) continue; const dx = (H[k - 1] - H[k + 1]) * 0.62, dy = (H[k - n] - H[k + n]) * 0.62, q = 1 / Math.hypot(dx, dy, 1), X = dx * q, Y = dy * q, Z = q;
      const df = Math.max(0, X * L1[0] + Y * L1[1] + Z * L1[2]), d2 = Math.max(0, X * L2[0] + Y * L2[1] + Z * L2[2]), hv = (L) => { const a1 = L[0], b1 = L[1], c1 = L[2] + 1, l = Math.hypot(a1, b1, c1); return Math.max(0, (X * a1 + Y * b1 + Z * c1) / l); };
      const ao = Math.min(1.14, Math.max(0.5, 1 + (H[k] - lo[k]) * 0.045)), s1 = hv(L1) ** (W.metal ? 26 : 60), s2 = hv(L2) ** 18, dif = (0.40 + 0.80 * df + 0.14 * d2) * ao, sp = W.metal ? 0.85 * s1 + 0.4 * s2 : 0.55 * s1 + 0.10 * s2;
      o[k * 4] = r0 * dif + 255 * sp * (W.metal ? 0.95 : 1) + 12 * d2; o[k * 4 + 1] = g0 * dif + (W.metal ? 215 : 240) * sp; o[k * 4 + 2] = b0 * dif + (W.metal ? 150 : 225) * sp; o[k * 4 + 3] = al[k] * 255;
    }
    x.putImageData(im, 0, 0); return c;
  });
}
export const WAX_D = 168;
export function paintWax(x, wax) { const c = waxCanvas(wax), d = WAX_D * (wax.s || 1); x.save(); shadow(x, 10, 6, 0.6); x.translate(wax.x, wax.y); x.rotate(((wax.r || 0) * Math.PI) / 180); x.drawImage(c, -d / 2, -d / 2, d, d); x.restore(); }

/** 리본·왁스까지 모두 얹은 완성 봉투. pad 만큼 바깥 여백이 있다 */
export const PAD = 40;
export function renderEnvelope(env, k = 1.34) {
  const c = canvas((EW + PAD * 2) * k, (EH + PAD * 2) * k), x = c.getContext('2d'); x.scale(k, k); x.translate(PAD, PAD); x.drawImage(renderFace(env, k), 0, 0, EW, EH);
  if (env.ribbon) { x.save(); x.beginPath(); x.rect(0, -PAD, EW, EH + PAD * 2); x.clip(); paintStrip(x, env.ribbon); x.restore(); paintBow(x, env.ribbon); } if (env.wax) paintWax(x, env.wax); return c;
}

// 인스타그램 스토리 크기(1080×1920) 이미지 만들기
import { BRAND, ROOM } from '../config';
import points from '../data/points.json';
import { bareName } from './store';
import { LH, LW, canvas, loadFonts, loadImg, preload, renderEnvelope, renderLetter } from './draw';

/** 사각형(w×h)을 네 꼭짓점에 맞추는 CSS matrix3d. 순서: 왼위, 오른위, 오른아래, 왼아래 */
export function quadMatrix(w, h, q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, d = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / d, k = (dx1 * sy - sx * dy1) / d;
  const m = [x1 - x0 + g * x1, x3 - x0 + k * x3, x0, y1 - y0 + g * y1, y3 - y0 + k * y3, y0, g, k, 1];
  return `matrix3d(${m[0] / w},${m[3] / w},0,${m[6] / w},${m[1] / h},${m[4] / h},0,${m[7] / h},0,0,1,0,${m[2]},${m[5]},0,1)`;
}
const W = 1080, H = 1920;
function light(x, list, oy) { x.save(); x.globalCompositeOperation = 'lighter'; list.forEach(([a, b, z], i) => { if (i % 3) return; const r = (0.075 / z) * 2160, X = a * W, Y = b * 2160 + oy, g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(255,214,140,.55)'); g.addColorStop(0.3, 'rgba(255,170,70,.16)'); g.addColorStop(1, 'rgba(255,150,50,0)'); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); }); x.restore(); }
function finish(x, sub) {
  const g = x.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, 'rgba(24,10,5,0)'); g.addColorStop(1, 'rgba(24,10,5,.72)'); x.fillStyle = g; x.fillRect(0, H * 0.7, W, H * 0.3);
  x.textAlign = 'center'; x.fillStyle = '#f4e9d2'; x.shadowColor = 'rgba(20,8,4,.7)'; x.shadowBlur = 14; x.font = '84px "Pinyon Script"'; x.fillText(BRAND.title, W / 2, 1700); if (sub) { x.font = '34px "Gowun Batang"'; x.fillText(sub, W / 2, 1636 - 40); } x.font = '500 27px "Cormorant Garamond"'; x.globalAlpha = 0.82; x.fillText(BRAND.made, W / 2, 1800); x.globalAlpha = 1; x.shadowBlur = 0;
}
const toBlob = (c) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('이미지를 만들지 못했어요'))), 'image/png'));
const uiFonts = (t) => Promise.all([document.fonts.load('84px "Pinyon Script"', BRAND.title), document.fonts.load('34px "Gowun Batang"', t || '가'), document.fonts.load('500 27px "Cormorant Garamond"', BRAND.made)]).catch(() => {});

export async function storyOfEnvelope({ letter, env }) {
  const sub = letter.to ? `${bareName(letter.to)}에게 보내는 편지` : ''; await Promise.all([preload({ env }), uiFonts(sub)]); const bg = await loadImg(ROOM.still('tree', 'p')), c = canvas(W, H), x = c.getContext('2d'), oy = (H - 2160) * 0.55; x.imageSmoothingQuality = 'high'; x.drawImage(bg, 0, oy, W, 2160); const pt = points['tree-p']; light(x, pt.lights, oy);
  const e = renderEnvelope(env, 1.34), q = pt.env.map(([a, b]) => [a * W, b * 2160 + oy]), top = q[0][1], bot = q[3][1], n = Math.round(bot - top);
  x.save(); x.filter = 'none'; for (let i = 0; i < 3; i++) { x.fillStyle = 'rgba(30,12,5,.20)'; x.beginPath(); x.ellipse(W / 2, bot - 2, (q[2][0] - q[3][0]) * (0.47 + i * 0.03), 9 + i * 8, 0, 0, 7); x.fill(); } x.restore();
  for (let i = 0; i < n; i++) { const t = i / n, l = q[0][0] + (q[3][0] - q[0][0]) * t, r = q[1][0] + (q[2][0] - q[1][0]) * t; x.drawImage(e, 0, t * e.height, e.width, e.height / n + 1, l, top + i, r - l, 1.6); }
  for (let i = 0; i < 90; i++) { x.globalAlpha = 0.15 + Math.random() * 0.5; x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(Math.random() * W, Math.random() * H * 0.8, 1 + Math.random() * 3.2, 0, 7); x.fill(); } x.globalAlpha = 1; finish(x, sub); return toBlob(c);
}
export async function storyOfLetter({ letter }) {
  await Promise.all([preload({ letter }), loadFonts(letter), uiFonts()]); const bg = await loadImg(ROOM.still('desk', 'p')), c = canvas(W, H), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bg, 0, -60, W, 2160);
  const l = renderLetter(letter, 1.2), w = 890, h = (w * LH) / LW; x.save(); x.translate(W / 2, 885); x.rotate(-0.018); x.shadowColor = 'rgba(20,8,3,.6)'; x.shadowBlur = 44; x.shadowOffsetY = 20; x.drawImage(l, -w / 2, -h / 2, w, h); x.restore(); finish(x); return toBlob(c);
}
/** 휴대폰은 공유 창(사진 앱에 저장), PC 는 파일 내려받기 */
export async function saveBlob(blob, name) {
  const f = new File([blob], name, { type: 'image/png' }); if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true;
}

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ROOM } from '../config';
import points from '../data/points.json';

const still = matchMedia('(prefers-reduced-motion: reduce)');
export const orient = (w, h) => (w / h > 0.72 ? 'l' : 'p');
/** 화면을 꽉 채우도록 놓인 배경의 실제 크기와 위치 */
export function cover(w, h, o, view) { const r = ROOM.ratio[o], W = Math.max(w, h * r), H = W / r, fy = view === 'tree' ? 0.72 : view === 'desk' ? 0.4 : 0.5; return { W, H, x: (w - W) / 2, y: (h - H) * fy }; }

/** 전구 반짝임, 벽난로 불씨, 창밖의 눈 */
function useLife(ref, view, o, size) {
  useEffect(() => {
    const c = ref.current; if (!c || !size.W || view === 'desk') return;
    const k = Math.min(1.5, devicePixelRatio || 1) * Math.min(1, 1100 / size.W), W = (c.width = size.W * k), H = (c.height = size.H * k), x = c.getContext('2d'), pt = points[`${view}-${o}`], mask = new Image(); mask.src = ROOM.mask(view, o);
    const sn = document.createElement('canvas'); sn.width = W; sn.height = H; const s = sn.getContext('2d');
    const glow = document.createElement('canvas'); glow.width = glow.height = 96; const g = glow.getContext('2d'), gr = g.createRadialGradient(48, 48, 0, 48, 48, 48); gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(0.12, 'rgba(255,206,120,.75)'); gr.addColorStop(0.4, 'rgba(255,160,60,.20)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
    const L = pt.lights.map(([a, b, z], i) => ({ x: a * W, y: b * H, r: (0.055 / z) * H, p: (i * 2.399) % 6.28, v: 0.5 + ((i * 7) % 10) / 9, on: i % 3 }));
    const F = pt.flames.map(([a, b, z], i) => ({ x: a * W, y: b * H, r: (0.13 / z) * H, p: i * 1.7 }));
    const S = Array.from({ length: 150 }, () => ({ x: Math.random(), y: Math.random(), z: 0.35 + Math.random() * 0.65, p: Math.random() * 6 })), E = Array.from({ length: 16 }, () => ({ t: Math.random() }));
    let id, t0 = 0; const tick = (ms) => {
      id = requestAnimationFrame(tick); if (ms - t0 < 32) return; const dt = Math.min(0.1, (ms - t0) / 1000); t0 = ms; const t = ms / 1000; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
      if (mask.complete && mask.naturalWidth) { s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, W, H); s.fillStyle = '#fff'; for (const q of S) { q.y += dt * 0.055 * q.z; q.x += Math.sin(t * 0.6 + q.p) * dt * 0.006; if (q.y > 1) { q.y = 0; q.x = Math.random(); } s.globalAlpha = 0.35 + 0.6 * q.z; s.beginPath(); s.arc(q.x * W * 0.5, q.y * H * 0.62, q.z * H * 0.0021, 0, 7); s.fill(); } s.globalAlpha = 1; s.globalCompositeOperation = 'destination-in'; s.drawImage(mask, 0, 0, W, H); x.drawImage(sn, 0, 0); }
      x.globalCompositeOperation = 'lighter';
      for (const q of L) { const b = Math.max(0, Math.sin(t * q.v * 1.5 + q.p)) ** 3 * (q.on ? 0.55 : 1); if (b < 0.02) continue; x.globalAlpha = b * 0.75; const r = q.r * (0.8 + b * 0.7); x.drawImage(glow, q.x - r, q.y - r, r * 2, r * 2); }
      for (const q of F) { const b = 0.36 + 0.10 * Math.sin(t * 9 + q.p) + 0.08 * Math.sin(t * 5.3 + q.p * 2); x.globalAlpha = b; x.drawImage(glow, q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); }
      const [fx, fy] = pt.fire; if (fx < 1.05) for (const e of E) { e.t += dt * 0.42; if (e.t > 1) { e.t = 0; e.a = Math.random() - 0.5; } if (e.a == null) continue; const r = H * 0.0032 * (1 - e.t); x.globalAlpha = 1 - e.t; x.drawImage(glow, (fx + e.a * 0.07 + Math.sin(e.t * 7 + e.a * 9) * 0.006) * W - r * 2, (fy - e.t * 0.075) * H - r * 2, r * 4, r * 4); }
      x.globalAlpha = 1; if (still.matches) cancelAnimationFrame(id);
    }; id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, [view, o, size.W, size.H]);
}

export default function Room({ view, zoom = 1, focus = [0.5, 0.42], dim = 0, onSettled }) {
  const box = useRef(null), life = useRef(null), vid = useRef(null), [s, setS] = useState({ w: innerWidth, h: innerHeight }), [shown, setShown] = useState(view), [move, setMove] = useState(null), settled = useRef(onSettled); settled.current = onSettled;
  useLayoutEffect(() => { let w0 = 0; const f = () => { const w = innerWidth, h = innerHeight; if (w === w0 && h < s.h && document.activeElement?.matches?.('input,textarea')) return; w0 = w; setS({ w, h }); }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const o = orient(s.w, s.h), size = useMemo(() => cover(s.w, s.h, o, shown), [s, o, shown]);
  useEffect(() => { // 다음 장면을 미리 받아 둔다
    const t = setTimeout(() => { ['room', 'desk', 'tree'].forEach((v) => { new Image().src = ROOM.still(v, o); }); }, 600); return () => clearTimeout(t);
  }, [o]);
  useEffect(() => {
    if (view === shown) { settled.current?.(view); return; } const url = !still.matches && ROOM.moves[`${shown}>${view}`]?.(o);
    if (!url) { setMove({ to: view, fade: true }); const t = setTimeout(() => { setShown(view); setMove(null); }, 900); return () => clearTimeout(t); }
    setMove({ to: view, url });
  }, [view, shown, o]);
  useEffect(() => {
    if (!move?.url) return; const v = vid.current; let done = false; const end = () => { if (done) return; done = true; setShown(move.to); setTimeout(() => setMove(null), 260); };
    v.onended = end; v.onerror = end; v.play().catch(end); const guard = setTimeout(end, 5200); return () => clearTimeout(guard);
  }, [move?.url]);
  useLife(life, shown, o, size);
  const place = { width: size.W, height: size.H, left: size.x, top: size.y }, mv = move && cover(s.w, s.h, o, shown);
  return (
    <div className="room" ref={box} aria-hidden="true">
      <div className="room-cam" style={{ transform: `scale(${zoom})`, transformOrigin: `${focus[0] * 100}% ${focus[1] * 100}%` }}>
        <div className="room-fit" style={place}>
          <img src={ROOM.still(shown, o)} alt="" draggable="false" />
          {shown !== 'desk' && <img className="fire" src={ROOM.fire(shown, o)} alt="" />}
          {shown !== 'desk' && <canvas ref={life} key={shown + o} />}
          {shown === 'desk' && <div className="candle-warm" />}
        </div>
        {move?.fade && <div className="room-fit fade-in" style={(({ W, H, x, y }) => ({ width: W, height: H, left: x, top: y }))(cover(s.w, s.h, o, move.to))}><img src={ROOM.still(move.to, o)} alt="" /></div>}
        {move?.url && <video ref={vid} className="room-fit" style={{ width: mv.W, height: mv.H, left: mv.x, top: mv.y }} src={move.url} muted playsInline preload="auto" />}
      </div>
      <div className="vignette" /><div className="room-dim" style={{ opacity: dim }} />
    </div>
  );
}

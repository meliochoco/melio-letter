import { useCallback, useEffect, useRef, useState } from 'react';

// ───────── IndexedDB (사진이 있어도 넉넉히 저장된다) ─────────
let dbp;
const db = () => (dbp ||= new Promise((ok, no) => { const r = indexedDB.open('melio-letter', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const run = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); };
export const kv = { get: (k) => run('readonly', (s) => s.get(k)).catch(() => undefined), set: (k, v) => run('readwrite', (s) => s.put(v, k)), del: (k) => run('readwrite', (s) => s.delete(k)).catch(() => {}) };

export const uid = () => Math.random().toString(36).slice(2, 9);
/** '지우에게' 처럼 조사까지 적은 이름에서 이름만 남긴다 */
export const bareName = (s = '') => s.trim().replace(/(에게|께|한테)$/, '').trim() || s;
export const newLetter = () => ({ paper: 'ivory', to: '', body: '', from: '', font: 'pen', size: 40, ink: '#2b2522', align: 'left', items: [], strokes: [], lines: [] });
export const newEnvelope = () => ({ pattern: 'burgundy-check', color: '#70242B', patSize: 1, photo: null, items: [], strokes: [], ribbon: null, wax: null });

/** 실행 취소·다시 실행. 같은 key 로 이어지는 변경(타이핑, 슬라이더)은 한 번으로 묶는다 */
export function useHistory(init) {
  const [h, setH] = useState({ past: [], now: init, next: [] }), last = useRef({ key: null, t: 0 });
  const set = useCallback((patch, key) => {
    const t = Date.now(), join = key && last.current.key === key && t - last.current.t < 900; last.current = { key, t };
    setH((s) => { const now = { ...s.now, ...(typeof patch === 'function' ? patch(s.now) : patch) }; return { past: join ? s.past : [...s.past.slice(-59), s.now], now, next: [] }; });
  }, []);
  const quiet = useCallback((patch) => setH((s) => ({ ...s, now: { ...s.now, ...patch } })), []);
  const reset = useCallback((v) => { last.current.key = null; setH({ past: [], now: v, next: [] }); }, []);
  const undo = useCallback(() => { last.current.key = null; setH((s) => s.past.length ? { past: s.past.slice(0, -1), now: s.past.at(-1), next: [s.now, ...s.next] } : s); }, []);
  const redo = useCallback(() => { last.current.key = null; setH((s) => s.next.length ? { past: [...s.past, s.now], now: s.next[0], next: s.next.slice(1) } : s); }, []);
  return { now: h.now, set, quiet, reset, undo, redo, canUndo: h.past.length > 0, canRedo: h.next.length > 0 };
}

export function useSize() {
  const ref = useRef(null), [s, setS] = useState({ w: 0, h: 0 });
  useEffect(() => { const el = ref.current; if (!el) return; const o = new ResizeObserver(() => setS({ w: el.clientWidth, h: el.clientHeight })); o.observe(el); return () => o.disconnect(); }, []);
  return [ref, s];
}

/** 사진을 알맞은 크기로 줄여 data URL 로 바꾼다. 투명한 그림은 투명도를 지킨다 */
export async function readPhoto(file, max = 900) {
  const url = URL.createObjectURL(file);
  try {
    const i = await new Promise((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => no(new Error('사진을 열 수 없어요')); m.src = url; });
    const clear = /png|webp|gif|svg/.test(file.type), k = Math.min(1, (clear ? max * 0.75 : max) / Math.max(i.naturalWidth || 600, i.naturalHeight || 600)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round((i.naturalWidth || 600) * k)); c.height = Math.max(1, Math.round((i.naturalHeight || 600) * k));
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); let alpha = false;
    if (clear) { const d = x.getImageData(0, 0, c.width, c.height).data; for (let p = 3; p < d.length; p += 64) if (d[p] < 250) { alpha = true; break; } }
    return alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}

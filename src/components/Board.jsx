import { useEffect, useMemo, useRef, useState } from 'react';
import { Image as KImage, Layer, Shape, Stage, Transformer } from 'react-konva';
import { itemSrc, loadImg, paintStroke, visual } from '../lib/draw';
import { sfx } from '../lib/audio';

/** 필요한 그림이 다 불러와지면 다시 그리게 하는 훅 */
export function useAssets(srcs) { const key = srcs.filter(Boolean).map((s) => s.length + s.slice(-24)).join('|'), [n, setN] = useState(0); useEffect(() => { let on = true; Promise.all(srcs.filter(Boolean).map(loadImg)).then(() => on && setN((v) => v + 1)); return () => { on = false; }; }, [key]); return n; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * 스티커·손그림 편집판.
 * mode: items(스티커 만지기) / draw(그리기) / off(만지지 않음)
 * extras: 리본·왁스처럼 맨 위에 놓이는 것들 [{id, canvas, w, h, ox, oy, x, y, s, r, free}]
 */
export default function Board({ w, h, scale, items, strokes, mode, sel, onSel, onItem, onStroke, onExtra, pen, extras = [] }) {
  const tr = useRef(null), stage = useRef(null), nodes = useRef({}), live = useRef(null), ink = useRef(null), pinch = useRef(null), [, tick] = useState(0);
  const n = useAssets(items.map(itemSrc)), all = useMemo(() => [...items, ...extras.filter((e) => e.free)], [items, extras]);
  useEffect(() => { const t = tr.current; if (!t) return; const nd = mode === 'items' && sel ? nodes.current[sel] : null; t.nodes(nd ? [nd] : []); t.getLayer()?.batchDraw(); }, [sel, items, extras, mode, n, scale]);

  // 두 손가락으로 크기와 각도를 함께 바꾼다
  const touch = (e) => { const [a, b] = e.touches; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), a: (Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) * 180) / Math.PI, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
  const commit = (id, nd, isX) => (isX ? onExtra : onItem)(id, { x: nd.x(), y: nd.y(), s: nd.scaleX() / (nd.attrs.base || 1), r: nd.rotation() });
  const onTouchStart = (e) => { if (mode !== 'items' || e.touches.length !== 2 || !sel || !nodes.current[sel]) return; const nd = nodes.current[sel]; nd.stopDrag(); nd.draggable(false); pinch.current = { ...touch(e), s: nd.scaleX(), r: nd.rotation(), nx: nd.x(), ny: nd.y() }; };
  const onTouchMove = (e) => { const p = pinch.current; if (!p || e.touches.length !== 2) return; e.preventDefault(); const q = touch(e), nd = nodes.current[sel], k = clamp((p.s * q.d) / p.d, 0.2, 5); nd.scale({ x: k, y: k }); nd.rotation(p.r + q.a - p.a); nd.position({ x: p.nx + (q.x - p.x) / scale, y: p.ny + (q.y - p.y) / scale }); nd.getLayer().batchDraw(); tr.current?.forceUpdate(); };
  const onTouchEnd = () => { if (!pinch.current) return; pinch.current = null; const nd = nodes.current[sel]; nd.draggable(true); commit(sel, nd, !items.some((i) => i.id === sel)); };
  const wheel = (e) => { if (mode !== 'items' || !sel) return; const it = all.find((i) => i.id === sel); if (!it) return; const f = items.includes(it) ? onItem : onExtra; f(sel, e.shiftKey ? { r: it.r + (e.deltaY || e.deltaX) * 0.06 } : { s: clamp(it.s * (1 - e.deltaY * 0.0012), 0.2, 5) }, 'wheel' + sel); };

  const pos = () => { const p = stage.current.getRelativePointerPosition(); return [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]; };
  const down = (e) => {
    if (mode === 'draw') { if (e.evt.isPrimary === false) return; live.current = { c: pen.c, w: pen.w, ...(pen.e ? { e: 1 } : {}), p: pos() }; ink.current.batchDraw(); sfx('pen', 0.8); return; }
    if (mode === 'items' && e.target === e.target.getStage()) onSel(null);
  };
  const go = () => { const s = live.current; if (!s) return; const [x, y] = pos(), l = s.p.length; if (Math.hypot(x - s.p[l - 2], y - s.p[l - 1]) < 2.2) return; s.p.push(x, y); ink.current.batchDraw(); if (l % 24 === 0) sfx('pen', 0.6); };
  const up = () => { const s = live.current; if (!s) return; live.current = null; onStroke(s); };
  useEffect(() => { addEventListener('pointerup', up); addEventListener('pointercancel', up); return () => { removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; });

  const node = (it, isX) => {
    const v = isX ? it : visual(it); if (!v || !(v.c || v.canvas)) return null; const lock = mode !== 'items', base = 1;
    return <KImage key={it.id} ref={(r) => { if (r) nodes.current[it.id] = r; else delete nodes.current[it.id]; }} image={v.c || v.canvas} width={v.w} height={v.h} offsetX={v.ox ?? v.w / 2} offsetY={v.oy ?? v.h / 2} x={it.x} y={it.y} scaleX={it.s} scaleY={it.s} rotation={it.r} base={base} draggable={!lock} listening={!lock}
      onPointerDown={() => { if (sel !== it.id) { onSel(it.id); if (!isX) sfx('peel', 0.7); } }} onDragEnd={(e) => { sfx(isX ? 'ribbon' : 'sticker', 0.6); commit(it.id, e.target, isX); }} dragBoundFunc={isX && it.lockX ? (p) => ({ x: stage.current.getAbsolutePosition().x + it.x * scale, y: p.y }) : undefined}
      onTransformEnd={(e) => commit(it.id, e.target, isX)} onDragMove={isX ? (e) => it.onMove?.(e.target.x(), e.target.y()) : undefined} />;
  };
  const drag = extras.filter((e) => e.free), fixed = extras.filter((e) => !e.free);
  return (
    <div className="board" style={{ width: w * scale, height: h * scale, pointerEvents: mode === 'off' ? 'none' : 'auto' }} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onWheel={wheel}>
      <Stage ref={stage} width={w * scale} height={h * scale} scaleX={scale} scaleY={scale} onPointerDown={down} onPointerMove={go} onPointerUp={() => tick((v) => v + 1)}>
        <Layer>{items.map((it) => node(it, false))}</Layer>
        <Layer ref={ink} listening={false}><Shape sceneFunc={(c) => { const x = c._context; strokes.forEach((s) => paintStroke(x, s)); if (live.current) paintStroke(x, live.current); }} /></Layer>
        <Layer>
          {fixed.map((f) => <KImage key={f.id} image={f.canvas} x={f.x} y={f.y} width={f.w} height={f.h} offsetX={f.ox} offsetY={f.oy} listening={false} />)}
          {drag.map((f) => node(f, true))}
          <Transformer ref={tr} rotateAnchorOffset={26} anchorSize={14} anchorCornerRadius={7} anchorStroke="#C5A167" anchorFill="#fffaf0" borderStroke="#C5A167" borderDash={[5, 4]} enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']} flipEnabled={false} padding={2} boundBoxFunc={(a, b) => (Math.abs(b.width) < 16 ? a : b)} />
        </Layer>
      </Stage>
    </div>
  );
}

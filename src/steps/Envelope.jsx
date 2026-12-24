import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion';
import { ENVELOPE_COLORS, MARKS, MOTIFS, PATTERNS, PENS, RIBBONS, RIBBON_COLORS, STAMPS, WAXES } from '../config';
import { EH, EW, LH, LW, WAX_D, bowW, canvas, paintBow, paintFace, paintItems, paintStrip, srcsOf, stripH, waxCanvas } from '../lib/draw';
import { readPhoto, useSize } from '../lib/store';
import { sfx } from '../lib/audio';
import Board, { useAssets } from '../components/Board';
import { Cv, Envelope3D, FoldingLetter, useLetterCanvas, useReady } from '../components/Paper';
import { Btn, Inks, PhotoPick, Row, Seg, SelBar, Slider, Tabs, Top, useGesture } from '../components/ui';
import { EmojiPick, PenPick, useItems } from './Write';

const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.5 } };
export const envScale = (s) => (s.w ? Math.min((s.w * (s.w > 700 ? 0.8 : 0.92)) / EW, (s.h * 0.86) / EH, 1) : 0);

// ───────── 2. 접기 ─────────
export function Fold({ letter, onBack, onNext }) {
  const [box, s] = useSize(), c = useLetterCanvas(letter), low = useMotionValue(0), high = useMotionValue(0), [n, setN] = useState(0), scale = s.w ? Math.min((s.w * 0.88) / LW, (s.h * 0.92) / LH) : 0;
  const a = useGesture(low, 'up', 210, () => { sfx('fold'); setN(1); }, n === 0), b = useGesture(high, 'down', 210, () => { sfx('fold', 1, 0.86); setN(2); setTimeout(onNext, 750); }, n === 1), g = n === 0 ? a : b;
  const auto = async () => { if (n === 0) { await animate(low, 1, { duration: 1 }); sfx('fold'); setN(1); } await animate(high, 1, { duration: 1 }); sfx('fold', 1, 0.86); setN(2); setTimeout(onNext, 700); };
  const busy = useRef(false);
  return (
    <motion.main className="step" {...fade}>
      <Top onBack={onBack} />
      <div className="work grab" ref={box} {...g.bind}>{c && scale > 0 && <FoldingLetter letterCanvas={c} scale={scale} low={low} high={high} />}</div>
      <footer className="hint"><p>{['아래쪽을 위로 접어 올려요', '이제 위쪽을 아래로 접어요', '곱게 접혔어요'][n]}</p>{n < 2 && <Btn kind="line light" onClick={() => { if (!busy.current) { busy.current = true; auto(); } }}>자동으로 접기</Btn>}</footer>
    </motion.main>
  );
}

// ───────── 3. 봉투 디자인 ─────────
function Face({ env, scale, items }) {
  const k = Math.min(1.7, scale * Math.min(2, devicePixelRatio || 1)), ref = useRef(null), n = useAssets(srcsOf({ env })), raf = useRef(0);
  useEffect(() => { cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => { const c = ref.current; if (!c) return; const W = Math.round(EW * k), H = Math.round(EH * k); if (c.width !== W) c.width = W; if (c.height !== H) c.height = H; const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, EW, EH); paintFace(x, env, k); if (items) paintItems(x, env.items); }); return () => cancelAnimationFrame(raf.current); }, [env.pattern, env.color, env.patSize, env.photo, items && env.items, k, n]);
  return <canvas ref={ref} className="face-cv" style={{ width: EW * scale, height: EH * scale }} />;
}
export function Design({ doc, onBack, onNext, say }) {
  const { now: env, set } = doc, ph = env.photo, [box, s] = useSize(), scale = envScale(s), [tab, setTab] = useState(ph ? 'photo' : 'pattern'), drag = useRef(null), pts = useRef(new Map());
  const setPh = (p, key) => set((d) => ({ photo: { ...d.photo, ...p } }), key);
  const pick = async (f) => { try { const src = await readPhoto(f, 1000); set((d) => ({ photo: { mode: 'repeat', size: 1, gap: 26, rot: 0, x: 0, y: 0, bg: d.color, opacity: 1, round: false, ...(d.photo || {}), src } })); sfx('paper'); } catch (e) { say(e.message); } };
  const two = () => { const [a, b] = [...pts.current.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }; };
  const grab = ph && tab === 'photo' ? { // 봉투 위에서 사진을 직접 끌고, 두 손가락으로 크기와 각도를 바꾼다
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag.current = pts.current.size === 2 ? { ...two(), s: ph.size, r: ph.rot } : { px: e.clientX, py: e.clientY, x: ph.x, y: ph.y }; },
    onPointerMove: (e) => { const g = drag.current; if (!g || !pts.current.has(e.pointerId)) return; pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.current.size === 2 && g.d) { const q = two(); setPh({ size: Math.min(3, Math.max(0.3, (g.s * q.d) / g.d)), rot: Math.round(((g.r + q.a - g.a + 540) % 360) - 180) }, 'ph-drag'); } else if (g.px != null) setPh({ x: Math.round(g.x + (e.clientX - g.px) / scale), y: Math.round(g.y + (e.clientY - g.py) / scale) }, 'ph-drag'); },
    onPointerUp: (e) => { pts.current.delete(e.pointerId); drag.current = null; }, onPointerCancel: (e) => { pts.current.delete(e.pointerId); drag.current = null; },
    onWheel: (e) => setPh({ size: Math.min(3, Math.max(0.3, ph.size * (1 - e.deltaY * 0.0012))) }, 'ph-drag'),
  } : {};
  return (
    <motion.main className="step" {...fade}>
      <Top onBack={onBack} hist={doc} next="편지 넣기" onNext={onNext} />
      <div className="work" ref={box}>{scale > 0 && <motion.div className={`envelope ${ph && tab === 'photo' ? 'grab' : ''}`} initial={{ y: 70, rotate: 4, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.8, ease: [0.2, 0.7, 0.2, 1] }} {...grab}><Face env={env} scale={scale} items /></motion.div>}</div>
      <Tabs tab={tab} onTab={setTab} tabs={[['pattern', '무늬'], ['photo', '내 사진'], ['color', '색']]}>
        {tab === 'pattern' && <><Row className="papers">{PATTERNS.map((p) => <button key={p.id} type="button" className={`sheet sq ${!ph && env.pattern === p.id ? 'on' : ''}`} onClick={() => { set({ pattern: p.id, photo: null }); sfx('paper'); }}><i style={p.file ? { backgroundImage: `url(${p.file})`, backgroundSize: '92px' } : { background: env.color }} /><span>{p.name}</span></button>)}</Row>{!ph && env.pattern !== 'solid' && <Row><Slider label="무늬 크기" min={0.4} max={2.4} value={env.patSize} onChange={(patSize) => set({ patSize }, 'patSize')} /></Row>}</>}
        {tab === 'photo' && (!ph ? <Row className="center"><PhotoPick onFile={pick}>갤러리에서 고르기</PhotoPick></Row> : <>
          <Row><Seg options={[['fill', '가득 채우기'], ['repeat', '반복'], ['brick', '엇갈려 반복']]} value={ph.mode} onChange={(mode) => setPh({ mode, size: mode === 'fill' ? 1 : ph.size, round: mode !== 'fill' && ph.round, x: 0, y: 0 })} />{ph.mode !== 'fill' && <Seg options={[[false, '네모'], [true, '동그라미']]} value={!!ph.round} onChange={(round) => setPh({ round })} />}</Row>
          <Row className="two"><Slider label="크기" min={0.3} max={3} value={ph.size} onChange={(v) => setPh({ size: v }, 'ph1')} />{ph.mode !== 'fill' && <Slider label="간격" min={-40} max={220} step={1} value={ph.gap} onChange={(v) => setPh({ gap: v }, 'ph2')} />}<Slider label="회전" min={-180} max={180} step={1} value={ph.rot} onChange={(v) => setPh({ rot: v }, 'ph3')} /><Slider label="가로 위치" min={-450} max={450} step={1} value={Math.max(-450, Math.min(450, ph.x))} onChange={(v) => setPh({ x: v }, 'ph4')} /><Slider label="세로 위치" min={-310} max={310} step={1} value={Math.max(-310, Math.min(310, ph.y))} onChange={(v) => setPh({ y: v }, 'ph5')} /><Slider label="진하기" min={0.1} max={1} value={ph.opacity} onChange={(v) => setPh({ opacity: v }, 'ph6')} /></Row>
          <Row><Inks list={ENVELOPE_COLORS} value={ph.bg} onChange={(bg) => setPh({ bg }, 'phbg')} custom label="배경색" /></Row><Row><PhotoPick onFile={pick}>다른 사진</PhotoPick><Btn kind="line" onClick={() => set({ photo: null })}>사진 빼기</Btn></Row></>)}
        {tab === 'color' && <Row><Inks list={ENVELOPE_COLORS} value={ph ? ph.bg : env.pattern === 'solid' ? env.color : null} onChange={(c) => (ph ? setPh({ bg: c }, 'phbg') : set({ color: c, pattern: 'solid' }, 'color'))} custom label="봉투 색" /></Row>}
      </Tabs>
    </motion.main>
  );
}

// ───────── 편지 넣고 닫기 ─────────
export function Insert({ env, onBack, onNext }) {
  const [box, s] = useSize(), scale = s.w ? Math.min((s.w * 0.86) / EW, (s.h * 0.5) / EH) : 0, ready = useReady({ env }, [env]), open = useMotionValue(0), out = useMotionValue(1), z = useMotionValue(0), [n, setN] = useState(-1);
  const plain = useMemo(() => ({ ...env, ribbon: null, wax: null }), [env]);
  useEffect(() => { if (!ready || !scale) return; const t = setTimeout(() => { sfx('envelope'); animate(open, 1, { duration: 1.1, ease: [0.4, 0, 0.2, 1] }).then(() => setN(0)); }, 450); return () => clearTimeout(t); }, [!!ready, !!scale]);
  const push = useMotionValue(0), shut = useMotionValue(0);
  useEffect(() => { const a = push.on('change', (v) => out.set(1 - v)), b = shut.on('change', (v) => open.set(1 - v)); return () => { a(); b(); }; }, []);
  const g0 = useGesture(push, 'down', 180, () => { sfx('paper'); setN(1); }, n === 0), g1 = useGesture(shut, 'down', 180, () => { sfx('fold'); setN(2); setTimeout(onNext, 700); }, n === 1), g = n === 1 ? g1 : g0;
  return (
    <motion.main className="step" {...fade}>
      <Top onBack={onBack} />
      <div className="work grab low" ref={box} {...(n >= 0 && n < 2 ? g.bind : {})}>{scale > 0 && <motion.div initial={{ y: 60 }} animate={{ y: n === 2 ? 0 : 40 }} transition={{ duration: 0.8 }}><Envelope3D env={plain} scale={scale} open={open} out={out} bow={z} wax={z} ready={ready} hideLetter={n < 0} /></motion.div>}</div>
      <footer className="hint"><p>{n < 1 ? '편지를 아래로 밀어 넣어요' : n === 1 ? '덮개를 아래로 닫아요' : '이제 마음껏 꾸며 보세요'}</p>{n >= 0 && n < 2 && <Btn kind="line light" onClick={g.finish}>{n ? '덮개 닫기' : '편지 넣기'}</Btn>}</footer>
    </motion.main>
  );
}

// ───────── 4. 꾸미기 ─────────
const part = (w, h, f) => { const c = canvas(w * 1.6, h * 1.6), x = c.getContext('2d'); x.scale(1.6, 1.6); f(x); return c; };
export function Decorate({ doc, onBack, onNext }) {
  const { now: env, set, quiet } = doc, [box, s] = useSize(), scale = envScale(s), [tab, setTab] = useState('sticker'), [pen, setPen] = useState({ c: PENS.at(-1), w: 9 }), it = useItems(doc, [EW / 2, EH * 0.55]), n = useAssets(srcsOf({ env })), rb = env.ribbon, wx = env.wax, [press, setPress] = useState(0);
  const extras = useMemo(() => {
    const e = [];
    if (rb) { const h = stripH(rb) + 40, w = bowW(rb) + 60, bh = w * 0.95, base = { ...rb, x: w / 2, y: w * 0.34 };
      e.push({ id: 'strip', canvas: part(EW, h, (x) => paintStrip(x, { ...rb, y: h / 2 })), x: 0, y: rb.y - h / 2, w: EW, h, ox: 0, oy: 0 });
      e.push({ id: 'bow', key: `bow${rb.width}${rb.type}`, free: true, canvas: part(w, bh, (x) => paintBow(x, base)), w, h: bh, ox: base.x, oy: base.y, x: rb.x, y: rb.y, s: 1, r: 0, onMove: (x, y) => quiet({ ribbon: { ...rb, x, y } }) }); }
    if (wx) { const d = WAX_D + 40; e.push({ id: 'wax', free: true, canvas: part(d, d, (x) => { x.shadowColor = 'rgba(35,16,6,.6)'; x.shadowBlur = 16; x.shadowOffsetY = 10; x.drawImage(waxCanvas(wx, wx.pressed), 20, 20, WAX_D, WAX_D); }), w: d, h: d, ox: d / 2, oy: d / 2, x: wx.x, y: wx.y, s: wx.s || 1, r: wx.r || 0 }); }
    return e;
  }, [rb, wx, n]);
  const lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const onExtra = (id, p, key) => { if (id === 'bow') set((d) => ({ ribbon: { ...d.ribbon, x: lim(p.x ?? d.ribbon.x, 60, EW - 60), y: lim(p.y ?? d.ribbon.y, 40, EH - 40), width: lim(d.ribbon.width * (p.s ?? 1) ** 1.4, 0.4, 2) } }), key); if (id === 'wax') set((d) => ({ wax: { ...d.wax, ...p, s: lim(p.s ?? d.wax.s ?? 1, 0.5, 2) } }), key); };
  const setR = (p, key) => { set((d) => ({ ribbon: { type: 'satin', color: RIBBON_COLORS[0], width: 1, x: EW / 2, y: 470, ...(d.ribbon || {}), ...p } }), key); if (!key) sfx('ribbon'); };
  const setW = (p) => { set((d) => ({ wax: { color: 'burgundy', motif: 'mushroom', initial: 'M', x: EW / 2, y: 338, s: 1, r: 0, ...(d.wax || {}), ...p, pressed: false } })); it.setSel(null); };
  const stampIt = () => { if (press) return; setPress(1); setTimeout(() => sfx('wax', 1, 1), 250); setTimeout(() => { quiet({ wax: { ...wx, pressed: true } }); }, 620); setTimeout(() => setPress(0), 1350); };
  const done = () => { it.setSel(null); if (wx && !wx.pressed) quiet({ wax: { ...wx, pressed: true } }); onNext(); };
  const isX = it.sel === 'bow' || it.sel === 'wax', mode = tab === 'draw' ? 'draw' : 'items';
  const bar = isX ? <SelBar simple onDel={() => { set(it.sel === 'bow' ? { ribbon: null } : { wax: null }); it.setSel(null); sfx('peel'); }} onClose={() => it.setSel(null)} /> : it.bar;
  return (
    <motion.main className="step" {...fade}>
      <Top onBack={onBack} hist={doc} next="완성" onNext={done} />
      <div className="work" ref={box} onPointerDown={(e) => { if (e.target === e.currentTarget) it.setSel(null); }}>{scale > 0 && <motion.div className="envelope" style={{ width: EW * scale, height: EH * scale }} exit={{ scale: 0.5, y: 120, opacity: 0, transition: { duration: 0.8 } }}>
        <Face env={env} scale={scale} />
        <Board w={EW} h={EH} scale={scale} items={env.items} strokes={env.strokes} mode={mode} sel={it.sel} onSel={it.setSel} onItem={it.patch} onExtra={onExtra} extras={extras} pen={pen} onStroke={(q) => set((d) => ({ strokes: [...d.strokes, q] }))} />
        <AnimatePresence>{wx && (!wx.pressed || press > 0) && <motion.button type="button" className="tool" aria-label="도장 찍기" style={{ left: wx.x * scale, top: wx.y * scale, width: 132 * scale * (wx.s || 1) }} initial={{ y: -150, opacity: 0, x: '-50%' }} animate={press ? { y: [-46 * scale, 12 * scale, 16 * scale, 14 * scale, -170 * scale], opacity: [1, 1, 1, 1, 0], x: '-50%' } : { y: [-46 * scale, -62 * scale, -46 * scale], opacity: 1, x: '-50%' }} transition={press ? { duration: 1.3, times: [0, 0.2, 0.3, 0.62, 1] } : { y: { repeat: Infinity, duration: 2.2, ease: 'easeInOut' } }} exit={{ opacity: 0 }} onClick={stampIt}><img src={`${import.meta.env.BASE_URL}assets/ribbon/tool.webp`} alt="" draggable="false" /></motion.button>}</AnimatePresence>
      </motion.div>}</div>
      {bar}
      <Tabs tab={tab} onTab={(t) => { setTab(t); it.setSel(null); }} tabs={[['sticker', '스티커'], ['ribbon', '리본'], ['wax', '실링왁스'], ['stamp', '우표'], ['draw', '그리기']]}>
        {tab === 'sticker' && <>{it.sliders}<EmojiPick onPick={it.add} /></>}
        {tab === 'ribbon' && <><Row><Seg options={[[null, '없음'], ...RIBBONS.map((r) => [r.id, r.name])]} value={rb?.type ?? null} onChange={(t) => (t ? setR({ type: t, ...(RIBBONS.find((r) => r.id === t).color && { color: RIBBONS.find((r) => r.id === t).color }) }) : set({ ribbon: null }))} /></Row>{rb && <><Row><Inks list={RIBBON_COLORS} value={rb.color} onChange={(color) => setR({ color }, 'rc')} custom label="리본 색" /></Row><Row><Slider label="굵기" min={0.4} max={2} value={rb.width} onChange={(width) => setR({ width }, 'rw')} /></Row></>}</>}
        {tab === 'wax' && <><Row className="waxes">{WAXES.map((w) => <button key={w.id} type="button" className={`wax ${wx?.color === w.id ? 'on' : ''}`} aria-label={w.name} onClick={() => setW({ color: w.id })}><Cv c={waxCanvas({ color: w.id, motif: wx?.motif || 'mushroom', initial: wx?.initial || 'M' })} /></button>)}</Row><Row><Seg options={MOTIFS.map((m) => [m.id, m.name])} value={wx?.motif ?? null} onChange={(motif) => setW({ motif })} />{wx?.motif === 'initial' && <input className="initial" value={wx.initial} maxLength={2} aria-label="이니셜" onFocus={(e) => e.target.select()} onChange={(e) => setW({ initial: e.target.value.slice(-1).toUpperCase() })} />}</Row>{wx && <Row className="center">{!wx.pressed && !press && <Btn onClick={stampIt}>도장 찍기</Btn>}<Btn kind="line" onClick={() => { set({ wax: null }); it.setSel(null); }}>왁스 빼기</Btn></Row>}</>}
        {tab === 'stamp' && <>{it.sliders}<Row className="stamps">{STAMPS.map((p) => <button key={p.id} type="button" onClick={() => it.add({ kind: 'stamp', n: p.id, x: 790, y: 130, r: 3 })} aria-label={`우표 ${p.id}`}><img src={p.file} alt="" /></button>)}{MARKS.map((p) => <button key={p.id} type="button" className="mk" onClick={() => it.add({ kind: 'mark', n: p.id, x: 690, y: 150, r: -8 })} aria-label={`소인 ${p.id}`}><img src={p.file} alt="" /></button>)}</Row></>}
        {tab === 'draw' && <PenPick pen={pen} setPen={setPen} has={env.strokes.length} onClear={() => set({ strokes: [] })} />}
      </Tabs>
    </motion.main>
  );
}

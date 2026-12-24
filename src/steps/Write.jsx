import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { EMOJI, FONTS, GRAIN, INKS, MELIO_STICKERS, PAPERS, PENS } from '../config';
import { LH, LW, captureLines, loadFonts, textStyle } from '../lib/draw';
import { readPhoto, uid, useSize } from '../lib/store';
import { sfx } from '../lib/audio';
import Board from '../components/Board';
import { Btn, Inks, PhotoPick, Row, Seg, SelBar, Slider, Tabs, Top } from '../components/ui';

/** 이모지 고르기 (추천 + 키보드로 직접 입력) */
export function EmojiPick({ onPick }) {
  const [v, set] = useState('');
  const put = () => { const seg = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(v.trim())].map((s) => s.segment) : [v.trim()]; const e = seg.filter((s) => /\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\uFE0F?\u20E3/u.test(s)); if (e.length) { e.slice(0, 6).forEach((ch, i) => setTimeout(() => onPick({ kind: 'emoji', ch }), i * 90)); set(''); } };
  return (
    <Row className="stickers">
      {MELIO_STICKERS.map((m) => <button key={m.id} type="button" className="stk" aria-label={`멜리오 버섯 ${m.id}`} onClick={() => onPick({ kind: 'melio', n: m.id })}><img src={m.file} alt="" /></button>)}
      {EMOJI.map((ch) => <button key={ch} type="button" className="stk" onClick={() => onPick({ kind: 'emoji', ch })}>{ch}</button>)}
      <form className="own" onSubmit={(e) => { e.preventDefault(); put(); }}><input value={v} onChange={(e) => set(e.target.value)} placeholder="이모지 입력" aria-label="이모지 직접 입력" /><button type="submit" disabled={!v.trim()}>붙이기</button></form>
    </Row>
  );
}
export const PenPick = ({ pen, setPen, onClear, has }) => (
  <><Row><Inks list={PENS} value={pen.e ? null : pen.c} onChange={(c) => setPen({ ...pen, c, e: false })} custom label="펜 색" /></Row>
    <Row><Seg options={[[false, '펜'], [true, '지우개']]} value={!!pen.e} onChange={(e) => setPen({ ...pen, e })} /><Slider label="굵기" min={2} max={pen.e ? 80 : 34} step={1} value={Math.min(pen.w, pen.e ? 80 : 34)} onChange={(w) => setPen({ ...pen, w })} /><Btn kind="line" onClick={onClear} disabled={!has}>모두 지우기</Btn></Row></>
);
/** 편지와 봉투가 함께 쓰는 스티커 다루기 */
export function useItems(doc, center) {
  const [sel, setSel] = useState(null), { now, set } = doc;
  const add = (it) => { const id = uid(), j = () => (Math.random() - 0.5) * 150; set((d) => ({ items: [...d.items, { id, s: 1, r: Math.round((Math.random() - 0.5) * 22), x: center[0] + j(), y: center[1] + j(), ...it }] })); setSel(id); sfx(it.kind === 'mark' || it.kind === 'stamp' ? 'stamp' : 'sticker'); };
  const patch = (id, p, key) => set((d) => ({ items: d.items.map((i) => (i.id === id ? { ...i, ...p } : i)) }), key);
  const move = (dir) => set((d) => { const a = [...d.items], i = a.findIndex((x) => x.id === sel), j = i + dir; if (i < 0 || j < 0 || j >= a.length) return {}; [a[i], a[j]] = [a[j], a[i]]; return { items: a }; });
  const del = () => { set((d) => ({ items: d.items.filter((i) => i.id !== sel) })); setSel(null); sfx('peel'); };
  const dup = () => { const it = now.items.find((i) => i.id === sel); if (it) add({ ...it, id: uid(), x: it.x + 46, y: it.y + 40 }); };
  const cur = now.items.find((i) => i.id === sel);
  useEffect(() => { const k = (e) => { if (!cur || e.target.matches('input,textarea')) return; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); del(); } if (e.key === 'Escape') setSel(null); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  const bar = cur && <SelBar onUp={() => move(1)} onDown={() => move(-1)} onCopy={dup} onDel={del} onClose={() => setSel(null)} />;
  const sliders = cur && <Row><Slider label="크기" min={0.25} max={3.5} value={Math.min(3.5, cur.s)} onChange={(s) => patch(sel, { s }, 's' + sel)} /><Slider label="회전" min={-180} max={180} step={1} value={((((cur.r + 180) % 360) + 360) % 360) - 180} onChange={(r) => patch(sel, { r }, 'r' + sel)} /></Row>;
  return { sel, setSel, add, patch, cur, bar, sliders };
}

export default function Write({ doc, onBack, onNext, say }) {
  const { now: l, set, quiet } = doc, [tab, setTab] = useState('paper'), [pen, setPen] = useState({ c: PENS[1], w: 7 }), [box, size] = useSize(), root = useRef(null), mir = useRef({}), area = useRef(null), it = useItems(doc, [LW / 2, 640]);
  const scale = size.w ? Math.min((size.w * (size.w > 700 ? 0.86 : 0.93)) / LW, (size.h - 14) / LH) : 0, st = textStyle(l), text = { fontFamily: `"${st.family}"`, fontSize: st.size, color: l.ink }, mode = tab === 'draw' ? 'draw' : tab === 'photo' || tab === 'sticker' ? 'items' : 'off', BH = 14 * 58;
  const [full, setFull] = useState(false);
  useLayoutEffect(() => { const h = mir.current.body?.scrollHeight || 0; if (h > BH + 2) { if (l.size > 26) quiet({ size: l.size - 2 }); else if (!full) { setFull(true); say('편지지가 가득 찼어요'); } } else if (full && h < BH - st.line) setFull(false); }, [l.body, l.size, l.font, l.paper]);
  const next = async () => {
    it.setSel(null); document.activeElement?.blur(); await loadFonts(l); const m = mir.current, cap = (e) => captureLines(e, root.current, scale), lines = [...(l.to ? [...cap(m.toL).map((a) => [...a, 1]), ...cap(m.to)] : []), ...cap(m.body), ...(l.from ? [...cap(m.fromL).map((a) => [...a, 1]), ...cap(m.from)] : [])];
    quiet({ lines }); sfx('paper'); onNext();
  };
  const photo = async (f) => { try { it.add({ kind: 'photo', src: await readPhoto(f), s: 1.2, r: -4 }); setTab('photo'); } catch (e) { say(e.message); } };
  const type = (k) => (e) => { set({ [k]: e.target.value }, 'type' + k); sfx('pen', 0.7); };
  const pick = (id) => { setTab(id); if (id !== 'photo' && id !== 'sticker') it.setSel(null); };
  const sheet = PAPERS.find((p) => p.id === l.paper);
  return (
    <motion.main className="step" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
      <Top onBack={onBack} hist={doc} next="편지 접기" onNext={next} nextOff={!l.body.trim() && !l.items.length && !l.strokes.length} />
      <div className="work" ref={box}>
        {scale > 0 && <motion.div className="letter" style={{ width: LW * scale, height: LH * scale }} initial={{ y: 80, rotate: -3, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ delay: 0.15, duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}>
          <div className="letter-in" ref={root} style={{ width: LW, height: LH, transform: `scale(${scale})`, backgroundImage: `url(${GRAIN}),url(${sheet.file})` }}>
            <div className="to"><span className="script" ref={(e) => (mir.current.toL = e)} style={{ color: l.ink }}>To.</span><label className={`line-in ${l.to ? '' : 'empty'}`} style={text}><span ref={(e) => (mir.current.to = e)}>{l.to || '\u200b'}</span><input value={l.to} maxLength={16} placeholder="받는 사람" aria-label="받는 사람 이름" onFocus={() => pick('text')} onChange={type('to')} /></label></div>
            <div className="body-area" style={{ ...text, lineHeight: `${st.line}px`, textAlign: l.align, height: BH }}><div className="mirror" ref={(e) => (mir.current.body = e)}>{l.body}</div><textarea ref={area} value={l.body} maxLength={full ? l.body.length : 1200} placeholder="이곳에 마음을 적어 보세요" aria-label="편지 본문" spellCheck="false" onFocus={() => tab !== 'text' && pick('text')} onChange={type('body')} /></div>
            <div className="from"><span className="script" ref={(e) => (mir.current.fromL = e)} style={{ color: l.ink }}>From.</span><label className={`line-in ${l.from ? '' : 'empty'}`} style={text}><span ref={(e) => (mir.current.from = e)}>{l.from || '\u200b'}</span><input value={l.from} maxLength={16} placeholder="보내는 사람" aria-label="보내는 사람 이름" onFocus={() => pick('text')} onChange={type('from')} /></label></div>
          </div>
          <Board w={LW} h={LH} scale={scale} items={l.items} strokes={l.strokes} mode={mode} sel={it.sel} onSel={(id) => { if (!id && !it.sel && mode === 'items') { setTab('text'); setTimeout(() => area.current?.focus(), 30); } it.setSel(id); }} onItem={it.patch} onStroke={(s) => set((d) => ({ strokes: [...d.strokes, s] }))} pen={pen} />
        </motion.div>}
      </div>
      {it.bar}
      <Tabs tab={tab} onTab={pick} tabs={[['paper', '편지지'], ['text', '글씨'], ['photo', '사진'], ['sticker', '스티커'], ['draw', '그리기']]}>
        {tab === 'paper' && <Row className="papers">{PAPERS.map((p) => <button key={p.id} type="button" className={`sheet ${l.paper === p.id ? 'on' : ''}`} onClick={() => { set({ paper: p.id }); sfx('paper'); }}><i style={{ backgroundImage: `url(${GRAIN}),url(${p.file})` }} /><span>{p.name}</span></button>)}</Row>}
        {tab === 'text' && <><Row><Seg options={FONTS.map((f) => [f.id, f.name, { fontFamily: `"${f.css}"`, fontSize: 17 * f.k }])} value={l.font} onChange={(font) => set({ font })} /></Row><Row><Slider label="크기" min={26} max={60} step={1} value={l.size} onChange={(s) => set({ size: s }, 'size')} /><Seg options={[['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']]} value={l.align} onChange={(align) => set({ align })} /></Row><Row><Inks list={INKS} value={l.ink} onChange={(ink) => set({ ink }, 'ink')} custom label="잉크" /></Row></>}
        {tab === 'photo' && (it.sliders || <Row className="center"><PhotoPick onFile={photo}>사진 고르기</PhotoPick></Row>)}
        {tab === 'sticker' && <>{it.sliders}<EmojiPick onPick={it.add} /></>}
        {tab === 'draw' && <PenPick pen={pen} setPen={setPen} has={l.strokes.length} onClear={() => set({ strokes: [] })} />}
      </Tabs>
    </motion.main>
  );
}

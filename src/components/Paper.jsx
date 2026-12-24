import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useTransform } from 'framer-motion';
import { EH, EW, LH, LW, PAD, TIP, WAX_D, canvas, paintBow, paintStrip, preload, renderEnvelope, renderLetter, splitFace, loadFonts, waxCanvas } from '../lib/draw';

/** 캔버스를 그대로 화면에 붙인다 */
export function Cv({ c, className, style }) { const r = useRef(null); useEffect(() => { const e = r.current; if (!c || !e) return; e.width = c.width; e.height = c.height; e.getContext('2d').drawImage(c, 0, 0); }, [c]); return <canvas ref={r} className={className} style={style} />; }
export function useReady(doc, dep) { const [ok, set] = useState(0); useEffect(() => { let on = true; Promise.all([preload(doc), doc.letter ? loadFonts(doc.letter) : 0]).then(() => on && set((v) => v + 1)); return () => { on = false; }; }, dep); return ok; }

const P3 = LH / 3;
/** 3단으로 접히는 편지. low: 아래쪽이 접힌 정도, high: 위쪽이 접힌 정도 (0 펼침 ~ 1 접힘) */
export function FoldingLetter({ letterCanvas, scale, low, high, children }) {
  const part = (i) => ({ backgroundImage: `url(${url})`, backgroundSize: `${LW}px ${LH}px`, backgroundPosition: `0 ${-P3 * i}px` });
  const url = useMemo(() => (letterCanvas ? letterCanvas.toDataURL('image/jpeg', 0.92) : ''), [letterCanvas]);
  const rLow = useTransform(low, [0, 1], [0, 179.2]), rHigh = useTransform(high, [0, 1], [0, -178.6]);
  const sLow = useTransform(low, [0, 0.5, 1], [0, 0.55, 0.12]), sHigh = useTransform(high, [0, 0.5, 1], [0, 0.55, 0.1]), cast = useTransform([low, high], ([a, b]) => Math.min(0.5, a * 0.32 * (1 - Math.abs(a - 0.8)) + b * 0.4)), zH = useTransform(high, (v) => (v > 0.5 ? 6 : 1));
  if (!url) return null;
  return (
    <div className="fold" style={{ width: LW * scale, height: LH * scale }}>
      <motion.div className="fold-in" style={{ width: LW, height: LH, scale }}>
        <div className="pan mid" style={{ top: P3, height: P3, ...part(1) }}><motion.i className="cast" style={{ opacity: cast }} /></div>
        <motion.div className="pan3" style={{ top: P3 * 2, height: P3, transformOrigin: '50% 0', rotateX: rLow, zIndex: 3 }}><div className="face" style={part(2)}><motion.i className="shade up" style={{ opacity: sLow }} /></div><div className="face rev"><motion.i className="shade up" style={{ opacity: sLow }} /></div></motion.div>
        <motion.div className="pan3" style={{ top: 0, height: P3, transformOrigin: '50% 100%', rotateX: rHigh, zIndex: zH }}><div className="face" style={part(0)}><motion.i className="shade" style={{ opacity: sHigh }} /></div><div className="face rev"><motion.i className="shade" style={{ opacity: sHigh }} /></div></motion.div>
        <i className="crease" style={{ top: P3 }} /><i className="crease" style={{ top: P3 * 2 }} />
      </motion.div>{children}
    </div>
  );
}

/**
 * 여닫을 수 있는 봉투.
 * open 덮개(0 닫힘~1 열림), out 편지가 나온 정도(0 안~1 밖), bow 리본 풀림, wax 왁스 떼어짐
 */
export function Envelope3D({ env, scale, open, out, bow, wax, showRibbon = true, showWax = true, ready, hideLetter }) {
  const s = useMemo(() => (ready ? splitFace(env, Math.min(1.5, Math.max(0.8, scale * (devicePixelRatio || 1)))) : null), [ready, env, scale]);
  const rb = env.ribbon, rc = useMemo(() => { if (!ready || !rb) return null; const mk = (f) => { const c = canvas((EW + PAD * 2) * 1.34, (EH + PAD * 4) * 1.34), x = c.getContext('2d'); x.scale(1.34, 1.34); x.translate(PAD, PAD); f(x, rb); return c; }; return { strip: mk(paintStrip), bow: mk(paintBow) }; }, [ready, rb]);
  const rot = useTransform(open, [0, 1], [0, 180]), zF = useTransform(open, (v) => (v > 0.5 ? 1 : 5)), ly = useTransform(out, [0, 1], [96, -P3 * 0.92 - 40]), shade = useTransform(open, [0, 0.5, 1], [0, 0.5, 0.05]);
  const bT = useTransform(bow, (v) => `translateY(${v * v * 330}px) rotate(${v * 13}deg) scale(${1 - v * 0.12},${1 + v * 0.16})`), bO = useTransform(bow, [0, 0.6, 1], [1, 1, 0]), sL = useTransform(bow, [0.35, 1], ['0%', '-112%']), sR = useTransform(bow, [0.35, 1], ['0%', '112%']);
  const wT = useTransform(wax, (v) => `translate(${v * 60}px,${-150 * Math.sin(v * 2.2) + 190 * v * v}px) rotate(${v * 38}deg) scale(${1 + Math.sin(v * 3.1) * 0.35}) rotateX(${v * 40}deg)`), wO = useTransform(wax, [0, 0.72, 1], [1, 1, 0]);
  if (!s) return <div style={{ width: EW * scale, height: EH * scale }} />;
  const full = { position: 'absolute', left: 0, top: 0, width: EW, height: EH }, wide = { position: 'absolute', left: -PAD, top: -PAD, width: EW + PAD * 2, height: EH + PAD * 4 };
  return (
    <div className="env3" style={{ width: EW * scale, height: EH * scale }}>
      <div className="env3-in" style={{ width: EW, height: EH, transform: `scale(${scale})` }}>
        <Cv c={s.back} style={{ ...full, zIndex: 0 }} />
        <motion.div className="env3-flap" style={{ width: EW, height: TIP + 12, rotateX: rot, zIndex: zF }}><Cv c={s.flap} className="side" /><Cv c={s.flapIn} className="side in" /><motion.i className="flap-shade" style={{ opacity: shade }} /></motion.div>
        {!hideLetter && <motion.div className="env3-letter" style={{ y: ly, zIndex: 2 }} />}
        <Cv c={s.pocket} style={{ ...full, zIndex: 3 }} />
        {rc && showRibbon && <><motion.div style={{ ...wide, zIndex: 6, clipPath: 'inset(0 50% 0 40px)', x: sL }}><Cv c={rc.strip} style={{ width: '100%', height: '100%' }} /></motion.div><motion.div style={{ ...wide, zIndex: 6, clipPath: 'inset(0 40px 0 50%)', x: sR }}><Cv c={rc.strip} style={{ width: '100%', height: '100%' }} /></motion.div><motion.div style={{ ...wide, zIndex: 7, transform: bT, opacity: bO, transformOrigin: `${rb.x + PAD}px ${rb.y + PAD}px` }}><Cv c={rc.bow} style={{ width: '100%', height: '100%' }} /></motion.div></>}
        {env.wax && showWax && <motion.div className="env3-wax" style={{ left: env.wax.x, top: env.wax.y, width: WAX_D * (env.wax.s || 1), transform: wT, opacity: wO, zIndex: 8 }}><Cv c={waxCanvas(env.wax)} style={{ width: '100%', display: 'block', transform: `rotate(${env.wax.r || 0}deg)` }} /></motion.div>}
      </div>
    </div>
  );
}
export const useLetterCanvas = (letter, k = 1.2) => { const ready = useReady({ letter }, [letter]); return useMemo(() => (ready ? renderLetter(letter, k) : null), [ready, letter]); };
export const useEnvelopeCanvas = (env, k = 1.34) => { const ready = useReady({ env }, [env]); return useMemo(() => (ready ? renderEnvelope(env, k) : null), [ready, env]); };

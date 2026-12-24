import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion';
import { BRAND, KEEP_DAYS, SHOP } from '../config';
import points from '../data/points.json';
import { EH, EW, LH, LW, PAD, setBank } from '../lib/draw';
import { quadMatrix, saveBlob, storyOfEnvelope, storyOfLetter } from '../lib/export';
import { copy, deleteLetter, linkOf, online, openLetter, sendLetter, shareLink } from '../lib/share';
import { useSize } from '../lib/store';
import { sfx } from '../lib/audio';
import { cover, orient } from '../components/Room';
import { Cv, Envelope3D, FoldingLetter, useEnvelopeCanvas, useLetterCanvas, useReady } from '../components/Paper';
import { Btn, Seg, Top, useGesture } from '../components/ui';

const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.6 } };

/** 트리 아래 책에 기대어 놓인 봉투. 3D 장면에서 계산한 네 꼭짓점에 정확히 맞춘다 */
export function UnderTree({ env, onClick, label }) {
  const c = useEnvelopeCanvas(env), [s, set] = useState([innerWidth, innerHeight]); useEffect(() => { const f = () => set([innerWidth, innerHeight]); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const o = orient(...s), v = cover(...s, o, 'tree'), q = points[`tree-${o}`].env.map(([a, b]) => [a * v.W + v.x, b * v.H + v.y]), w = EW + PAD * 2, h = EH + PAD * 2, El = onClick ? motion.button : motion.div; if (!c) return null;
  return <><motion.i className="under-shadow" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} style={{ left: q[3][0], width: q[2][0] - q[3][0], top: q[3][1] - 9 }} /><div className="under" style={{ width: w, height: h, transform: quadMatrix(w, h, q) }}><El type={onClick ? 'button' : undefined} aria-label={label} onClick={onClick} className="under-in" initial={{ y: -90, opacity: 0, rotate: -2 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ opacity: 0, scale: 1.2 }} transition={{ duration: 0.9, ease: [0.3, 0, 0.2, 1] }}><Cv c={c} style={{ width: '100%', height: '100%', display: 'block' }} /></El></div></>;
}

function Sheet({ onClose, children, label }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return <motion.div className="veil" {...fade} transition={{ duration: 0.25 }} onClick={(e) => e.target === e.currentTarget && onClose()}><motion.section className="note" role="dialog" aria-label={label} initial={{ y: 60, rotate: 1.5 }} animate={{ y: 0, rotate: 0 }} exit={{ y: 60 }} transition={{ duration: 0.4, ease: [0.2, 0.7, 0.2, 1] }}><button type="button" className="x" onClick={onClose} aria-label="닫기">×</button>{children}</motion.section></motion.div>;
}
export function SaveSheet({ make, name, onClose, say }) {
  const [r, set] = useState(null); useEffect(() => { let u, on = true; make().then((blob) => { if (!on) return; u = URL.createObjectURL(blob); set({ blob, u }); }).catch((e) => { say(e.message); onClose(); }); return () => { on = false; if (u) URL.revokeObjectURL(u); }; }, []);
  return <Sheet onClose={onClose} label="이미지 저장"><div className="shot">{r ? <img src={r.u} alt="저장할 이미지" /> : <p className="wait">사진을 인화하고 있어요…</p>}</div><Btn disabled={!r} onClick={() => saveBlob(r.blob, name).then((ok) => ok && say('이미지를 저장했어요'))}>저장하기</Btn>{matchMedia('(pointer: coarse)').matches && <p className="tiny">사진을 길게 눌러도 저장할 수 있어요</p>}</Sheet>;
}
function ShareSheet({ doc, onClose, say }) {
  const [days, setDays] = useState(KEEP_DAYS[1]), [sent, setSent] = useState(null), [busy, setBusy] = useState(false), url = sent && linkOf(sent);
  const make = async () => { setBusy(true); try { setSent(await sendLetter(doc, days)); sfx('stamp'); } catch (e) { say(e.message || '링크를 만들지 못했어요'); } setBusy(false); };
  return (
    <Sheet onClose={onClose} label="편지 보내기">
      <h2>편지 보내기</h2>
      {!sent ? <><p className="lab">보관 기간</p><Seg options={KEEP_DAYS.map((d) => [d, d === 365 ? '1년' : `${d}일`])} value={days} onChange={setDays} /><Btn onClick={make} disabled={busy}>{busy ? '봉하는 중…' : '링크 만들기'}</Btn></>
        : <><p className="url">{url}</p>{!online && <p className="warn">지금은 이 기기에서만 열리는 미리보기 링크예요.</p>}<Btn onClick={async () => { const r = await shareLink(url); if (r === 'copied') say('링크를 복사했어요. 대화창에 붙여 넣어 주세요.'); if (r === 'fail') say('링크를 길게 눌러 복사해 주세요'); }}>카카오톡 · DM으로 보내기</Btn><div className="pair"><Btn kind="line" onClick={async () => say((await copy(url)) ? '링크를 복사했어요' : '링크를 길게 눌러 복사해 주세요')}>링크 복사</Btn><a className="btn line" href={url} target="_blank" rel="noreferrer">열어보기</a></div><button type="button" className="txt" onClick={async () => { try { await deleteLetter(sent); setSent(null); say('링크를 지웠어요'); } catch (e) { say(e.message); } }}>이 링크 지우기</button></>}
    </Sheet>
  );
}
function Chocolate({ onClose, say }) {
  const [kind, setKind] = useState(null), [pct, setPct] = useState(null), o = SHOP.options.find((x) => x.id === kind), sub = o?.sub?.find((x) => x.id === pct), ready = o && (!o.sub || sub);
  const go = () => { const u = sub?.url || o?.url || SHOP.home; if (u) window.open(u, '_blank', 'noopener'); else say('스토어를 준비하고 있어요'); };
  return <Sheet onClose={onClose} label="초콜릿 고르기"><h2>편지와 함께, 초콜릿</h2><div className="five">{SHOP.photos.map((p, i) => <img key={p} src={p} alt={`멜리오 버섯 초콜릿 ${i + 1}`} />)}</div><div className="kinds">{SHOP.options.map((x) => <button key={x.id} type="button" className={kind === x.id ? 'on' : ''} onClick={() => { setKind(x.id); setPct(null); sfx('paper', 0.6); }}><img src={x.photo} alt="" /><span>{x.name}</span></button>)}</div><AnimatePresence>{o?.sub && <motion.div className="pct" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>{o.sub.map((x) => <button key={x.id} type="button" className={pct === x.id ? 'on' : ''} onClick={() => setPct(x.id)}><b>{x.name}</b><span>{x.note}</span></button>)}</motion.div>}</AnimatePresence><Btn disabled={!ready} onClick={go}>구경하기</Btn></Sheet>;
}

export function Done({ doc, onBack, onNew, say }) {
  const [sheet, setSheet] = useState(null); useEffect(() => { const t = setTimeout(() => sfx('chime', 0.8, 1), 500); return () => clearTimeout(t); }, []);
  return (
    <motion.main className="step done" {...fade}>
      <Top /><UnderTree env={doc.env} />
      <motion.section className="finish" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1, duration: 0.9 }}>
        <h1>당신의 편지가 완성되었어요.</h1>
        <div className="pair"><Btn onClick={() => setSheet('share')}>편지 보내기</Btn><Btn kind="ivory" onClick={() => setSheet('save')}>이미지 저장</Btn></div>
        <button type="button" className="choco" onClick={() => setSheet('choco')}><span>{SHOP.photos.map((p) => <img key={p} src={p} alt="" />)}</span><em>편지를 보내기 전, 초콜릿을 함께 보내시겠어요?</em></button>
        <div className="links"><button type="button" className="txt" onClick={onBack}>다시 꾸미기</button><button type="button" className="txt" onClick={onNew}>새로운 편지 만들기</button></div>
        <p className="made">{BRAND.made}</p>
      </motion.section>
      <AnimatePresence>{sheet === 'share' && <ShareSheet key="s" doc={doc} say={say} onClose={() => setSheet(null)} />}{sheet === 'save' && <SaveSheet key="i" name="melio-letter.png" make={() => storyOfEnvelope(doc)} say={say} onClose={() => setSheet(null)} />}{sheet === 'choco' && <Chocolate key="c" say={say} onClose={() => setSheet(null)} />}</AnimatePresence>
    </motion.main>
  );
}

// ───────── 받는 사람 ─────────
const HINT = { bow: '리본을 당겨 풀어요', wax: '실링왁스를 떼어내요', flap: '덮개를 위로 열어요', out: '편지를 위로 꺼내요', high: '편지를 위로 펼쳐요', low: '아래로 마저 펼쳐요' }, DIR = { bow: 'any', wax: 'any', flap: 'up', out: 'up', high: 'up', low: 'down' }, SND = { bow: 'ribbon', wax: 'peel', flap: 'envelope', out: 'paper', high: 'fold', low: 'fold' };
function Unwrap({ doc, onRead }) {
  const { env, letter } = doc, steps = useMemo(() => [env.ribbon && 'bow', env.wax && 'wax', 'flap', 'out', 'high', 'low'].filter(Boolean), [env]), [i, setI] = useState(0), now = steps[i], [box, s] = useSize(), scale = s.w ? Math.min((s.w * 0.88) / EW, (s.h * 0.62) / EH) : 0, ls = s.w ? Math.min((s.w * 0.92) / LW, (s.h * 0.96) / LH) : 0;
  const ready = useReady({ env }, [env]), lc = useLetterCanvas(letter), v = { bow: useMotionValue(0), wax: useMotionValue(0), flap: useMotionValue(0), out: useMotionValue(0), high: useMotionValue(1), low: useMotionValue(1) }, p = useMotionValue(0), cur = useRef(now); cur.current = now;
  useEffect(() => p.on('change', (x) => { const k = cur.current; if (k) v[k].set(k === 'high' || k === 'low' ? 1 - x : x); }), []);
  const g = useGesture(p, DIR[now], now === 'bow' || now === 'wax' ? 150 : 190, () => { sfx(SND[now]); const last = i === steps.length - 1; cur.current = null; p.jump(0); if (last) onRead(); else setI(i + 1); }, !!now && !!ready);
  const paper = now === 'high' || now === 'low';
  return (
    <motion.main className="step" {...fade}>
      <Top />
      <div className="work grab" ref={box} {...g.bind}>{scale > 0 && <AnimatePresence mode="popLayout">{!paper ? <motion.div key="e" initial={{ y: 150, scale: 0.55, opacity: 0 }} animate={{ y: now === 'out' ? 70 : 0, scale: 1, opacity: 1 }} exit={{ y: 260, opacity: 0 }} transition={{ duration: 0.85, ease: [0.2, 0.7, 0.2, 1] }}><Envelope3D env={env} scale={scale} open={v.flap} out={v.out} bow={v.bow} wax={v.wax} ready={ready} /></motion.div> : lc && <motion.div key="l" initial={{ y: -40, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ duration: 0.6 }}><FoldingLetter letterCanvas={lc} scale={ls} low={v.low} high={v.high} /></motion.div>}</AnimatePresence>}</div>
      <footer className="hint"><p key={now}>{HINT[now]}</p></footer>
    </motion.main>
  );
}
function Read({ doc, onReply, onMake, say }) {
  const c = useLetterCanvas(doc.letter, 1.6), [save, setSave] = useState(false), text = (doc.letter.lines || []).map((l) => l[0]).join('\n');
  return (
    <motion.main className="step read" {...fade}><Top /><div className="scroll">{c && <motion.div className="read-paper" initial={{ scale: 0.98 }} animate={{ scale: 1 }}><Cv c={c} /><p className="sr">{text}</p></motion.div>}
      <motion.div className="finish" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }}><div className="pair"><Btn onClick={onReply}>답장 쓰기</Btn><Btn kind="ivory" onClick={() => setSave(true)}>편지 저장하기</Btn></div><button type="button" className="txt" onClick={onMake}>나도 편지 만들기</button><p className="made">{BRAND.made}</p></motion.div></div>
      <AnimatePresence>{save && <SaveSheet name="melio-letter.png" make={() => storyOfLetter(doc)} say={say} onClose={() => setSave(false)} />}</AnimatePresence></motion.main>
  );
}
export function Receive({ hash, onStage, onReply, onMake, say }) {
  const [doc, setDoc] = useState(null), [st, setSt] = useState('load');
  useEffect(() => { let on = true; const [id, key] = hash.split('.'); openLetter(id, key || '').then((d) => { if (!on) return; if (!d) return setSt('none'); setBank(d.bank); setDoc(d); setSt('arrive'); }).catch(() => on && setSt('none')); return () => { on = false; }; }, [hash]);
  useEffect(() => onStage(st), [st]);
  if (st === 'load') return <main className="step"><p className="center-msg">편지를 찾고 있어요…</p></main>;
  if (st === 'none') return <motion.main className="step" {...fade}><Top /><div className="center-msg card"><h1>편지를 찾지 못했어요</h1><p>보관 기간이 지났거나 주소가 잘렸을 수 있어요.</p><Btn onClick={onMake}>편지 만들기</Btn></div></motion.main>;
  if (st === 'arrive') return <motion.main className="step done" {...fade}><Top /><UnderTree env={doc.env} label="편지 열기" onClick={() => { sfx('paper'); setSt('open'); }} /><motion.section className="finish" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8, duration: 1 }}><h1>누군가 당신에게 편지를 보냈어요.</h1><Btn onClick={() => { sfx('paper'); setSt('open'); }}>편지 받기</Btn><p className="made">{BRAND.made}</p></motion.section></motion.main>;
  return <AnimatePresence mode="wait">{st === 'open' ? <Unwrap key="u" doc={doc} onRead={() => setSt('read')} /> : <Read key="r" doc={doc} say={say} onReply={() => onReply(doc.letter)} onMake={onMake} />}</AnimatePresence>;
}

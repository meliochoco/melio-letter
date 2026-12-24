import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { BRAND } from './config';
import { bareName, kv, newEnvelope, newLetter, useHistory } from './lib/store';
import { setBank } from './lib/draw';
import { sfx, wake } from './lib/audio';
import Room from './components/Room';
import { Btn, Top } from './components/ui';
import Write from './steps/Write';
import { Decorate, Design, Fold, Insert } from './steps/Envelope';
import { Done, Receive } from './steps/Finish';

const VIEW = { intro: 'room', done: 'tree' }, ZOOM = { fold: 1.05, design: 1.1, insert: 1.1, decorate: 1.18 };
const letterHash = () => /^#\/l\/([\w.]+)/.exec(location.hash)?.[1] || null;
const filled = (l, e) => l.body || l.to || l.items.length || l.strokes.length || e.items.length;

export default function App() {
  const [step, setStep] = useState(null), [hash, setHash] = useState(letterHash), [stage, setStage] = useState('load'), [settled, setSettled] = useState(null), [draft, setDraft] = useState(null), [msg, setMsg] = useState(null), letter = useHistory(newLetter()), env = useHistory(newEnvelope()), mt = useRef(0);
  const say = useCallback((m) => { clearTimeout(mt.current); setMsg(m); mt.current = setTimeout(() => setMsg(null), 2600); }, []);
  useEffect(() => { const f = () => { const h = letterHash(); setHash(h); if (h) setStage('load'); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { const f = () => wake(), ev = ['pointerup', 'touchend', 'click', 'keydown']; ev.forEach((e) => addEventListener(e, f, true)); return () => ev.forEach((e) => removeEventListener(e, f, true)); }, []); // 휴대폰은 손을 뗄 때 비로소 소리를 허락한다
  // 새로고침하면 하던 곳에서 이어지고, 나중에 다시 오면 '이어서 쓰기'로 복구한다
  useEffect(() => { kv.get('draft').then((d) => { if (d) { letter.reset({ ...newLetter(), ...d.letter }); env.reset({ ...newEnvelope(), ...d.env }); if (filled(d.letter, d.env)) setDraft(d.step); } setStep(d && sessionStorage.getItem('melio-live') && !letterHash() ? d.step : 'intro'); }); }, []);
  const save = useRef(null); save.current = step && step !== 'intro' && !hash ? { step, letter: letter.now, env: env.now } : null;
  useEffect(() => { if (!save.current) return; sessionStorage.setItem('melio-live', '1'); const t = setTimeout(() => save.current && kv.set('draft', save.current).catch(() => say('임시 저장 공간이 부족해요')), 350); return () => clearTimeout(t); }, [step, letter.now, env.now, hash]);
  useEffect(() => { const f = () => document.hidden && save.current && kv.set('draft', save.current).catch(() => {}); document.addEventListener('visibilitychange', f); addEventListener('pagehide', f); return () => { document.removeEventListener('visibilitychange', f); removeEventListener('pagehide', f); }; }, []);

  const go = (s) => { setStep(s); if (s === 'intro') sessionStorage.removeItem('melio-live'); };
  const sure = useRef(false), leave = () => { setBank({}); sure.current = false; if (hash) { history.replaceState(null, '', location.pathname + location.search); setHash(null); } }; // 받은 편지에서 나온다. 쓰던 편지는 그대로 둔다
  const fresh = (l = {}, to = 'write') => { leave(); letter.reset({ ...newLetter(), ...l }); env.reset(newEnvelope()); setDraft(null); kv.del('draft'); go(to); };
  const start = (s) => { wake(); sfx('paper'); if (s) go(s); else fresh(); };
  if (!step) return <div className="app" />;
  const view = hash ? 'tree' : VIEW[step] || 'desk', here = settled === view, rd = hash && (stage === 'open' || stage === 'read');
  const doc = { letter: letter.now, env: env.now };
  return (
    <MotionConfig reducedMotion="user"><div className="app">
      <Room view={view} zoom={hash ? (rd ? 1.12 : 1) : ZOOM[step] || 1} focus={hash ? [0.5, 0.6] : [0.5, 0.42]} dim={rd ? 0.55 : 0} onSettled={setSettled} />
      <AnimatePresence mode="wait">
        {hash ? here && <Receive key={hash} hash={hash} onStage={setStage} say={say} onReply={(l) => { if (draft && !sure.current) { sure.current = true; say('쓰던 편지가 있어요. 한 번 더 누르면 지우고 답장을 써요.'); return; } fresh({ to: bareName(l.from), from: bareName(l.to) }); }} onMake={() => { leave(); go('intro'); }} />
          : step === 'intro' ? here && <motion.main key="intro" className="step intro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }} transition={{ duration: 1.1 }}><Top />
            <motion.section className="title-card" initial={{ y: 60, rotateX: 26 }} animate={{ y: 0, rotateX: 13 }} transition={{ duration: 1.3, ease: [0.2, 0.7, 0.2, 1] }}><h1><span>Melio</span>Christmas Letter</h1><p>{BRAND.intro}</p>{draft ? <><Btn onClick={() => start(draft)}>이어서 쓰기</Btn><button type="button" className="txt" onClick={() => start(null)}>새 편지 쓰기</button></> : <Btn onClick={() => start(null)}>편지 쓰기</Btn>}</motion.section><p className="made">{BRAND.made}</p></motion.main>
          : !here ? null
          : step === 'write' ? <Write key="write" doc={letter} say={say} onBack={() => { setDraft('write'); go('intro'); }} onNext={() => go('fold')} />
          : step === 'fold' ? <Fold key="fold" letter={letter.now} onBack={() => go('write')} onNext={() => go('design')} />
          : step === 'design' ? <Design key="design" doc={env} say={say} onBack={() => go('write')} onNext={() => go('insert')} />
          : step === 'insert' ? <Insert key="insert" env={env.now} onBack={() => go('design')} onNext={() => go('decorate')} />
          : step === 'decorate' ? <Decorate key="decorate" doc={env} onBack={() => go('design')} onNext={() => go('done')} />
          : <Done key="done" doc={doc} say={say} onBack={() => go('decorate')} onNew={() => fresh({}, 'intro')} />}
      </AnimatePresence>
      <AnimatePresence>{msg && <motion.p className="toast" role="status" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>{msg}</motion.p>}</AnimatePresence>
    </div></MotionConfig>
  );
}

import { useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';
import { isOn, onSound, sfx, toggle } from '../lib/audio';

export const Btn = ({ kind = '', className = '', ...p }) => <button type="button" className={`btn ${kind} ${className}`} {...p} />;
const I = { undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12h-3', redo: 'M19 7l5 5-5 5M24 12H14a6 6 0 0 0 0 12h3', note: 'M10 22V7l12-3v15M10 22a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM22 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', mute: 'M10 22V7l12-3v15M10 22a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM22 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM3 3l22 23', back: 'M17 6l-8 8 8 8' };
export const Icon = ({ n }) => <svg viewBox="0 0 28 28" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={I[n]} /></svg>;
export function SoundButton() { const [on, set] = useState(isOn()); useEffect(() => onSound(set), []); return <button type="button" className="ico" aria-pressed={on} aria-label={on ? '소리 끄기' : '소리 켜기'} onClick={toggle}><Icon n={on ? 'note' : 'mute'} /></button>; }

export function Top({ onBack, hist, next, onNext, nextOff }) {
  return (
    <header className="top">
      {onBack && <button type="button" className="ico" onClick={onBack} aria-label="이전으로"><Icon n="back" /></button>}
      <SoundButton />
      {hist && <><button type="button" className="ico" onClick={hist.undo} disabled={!hist.canUndo} aria-label="실행 취소"><Icon n="undo" /></button><button type="button" className="ico" onClick={hist.redo} disabled={!hist.canRedo} aria-label="다시 실행"><Icon n="redo" /></button></>}
      <span className="grow" />
      {next && <Btn kind="small" onClick={onNext} disabled={nextOff}>{next}</Btn>}
    </header>
  );
}

export function Tabs({ tabs, tab, onTab, children }) {
  return (
    <section className="tray">
      <nav className="tabs" role="tablist">{tabs.map(([id, name]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => { onTab(id); sfx('paper', 0.35); }}>{name}</button>)}</nav>
      <div className="tray-body" key={tab}>{children}</div>
    </section>
  );
}
export const Row = ({ children, className = '' }) => <div className={`row ${className}`}>{children}</div>;
export const Slider = ({ label, value, min, max, step = 0.01, onChange }) => <label className="slider"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} style={{ '--p': `${((value - min) / (max - min)) * 100}%` }} onChange={(e) => onChange(+e.target.value)} /></label>;
export const Inks = ({ list, value, onChange, custom, label = '색' }) => (
  <div className="inks" role="group" aria-label={label}>{list.map((c) => <button key={c} type="button" className={`ink ${value?.toLowerCase() === c.toLowerCase() ? 'on' : ''}`} style={{ '--c': c }} aria-label={`${label} ${c}`} onClick={() => onChange(c)} />)}
    {custom && <label className="ink any" aria-label="직접 고르기"><input type="color" value={value || '#70242b'} onChange={(e) => onChange(e.target.value)} /></label>}</div>
);
export const Seg = ({ options, value, onChange }) => <div className="seg">{options.map(([id, name, style]) => <button key={id} type="button" className={value === id ? 'on' : ''} style={style} onClick={() => onChange(id)}>{name}</button>)}</div>;
export const PhotoPick = ({ children, onFile, className = 'btn line' }) => <label className={className}>{children}<input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onFile(f); }} /></label>;

export const SelBar = ({ onUp, onDown, onCopy, onDel, onClose, simple }) => (
  <div className="selbar">{!simple && <><button type="button" onClick={onUp}>앞으로</button><button type="button" onClick={onDown}>뒤로</button><button type="button" onClick={onCopy}>복제</button></>}<button type="button" onClick={onDel}>떼기</button><button type="button" onClick={onClose}>완료</button></div>
);

/** 끌거나 톡 누르면 0→1 로 진행하는 손짓. dir: up / down / any */
export function useGesture(mv, dir, dist, onDone, active = true) {
  const g = useRef(null), done = useRef(onDone); done.current = onDone;
  const finish = () => { g.current = 'end'; animate(mv, 1, { duration: 0.75 * (1 - mv.get()) + 0.2, ease: [0.3, 0, 0.2, 1] }).then(() => { g.current = null; done.current(); }); };
  return {
    finish: () => active && g.current !== 'end' && finish(),
    bind: active ? {
      onPointerDown: (e) => { if (g.current === 'end') return; e.currentTarget.setPointerCapture?.(e.pointerId); g.current = { x: e.clientX, y: e.clientY, m: 0 }; },
      onPointerMove: (e) => { const s = g.current; if (!s || s === 'end') return; const dx = e.clientX - s.x, dy = e.clientY - s.y, d = dir === 'up' ? -dy : dir === 'down' ? dy : Math.hypot(dx, dy); s.m = Math.max(s.m, Math.hypot(dx, dy)); mv.set(Math.min(0.96, Math.max(0, d / dist))); },
      onPointerUp: () => { const s = g.current; if (!s || s === 'end') return; if (s.m < 8 || mv.get() > 0.4) finish(); else { g.current = null; animate(mv, 0, { duration: 0.35 }); } },
      onPointerCancel: () => { if (g.current && g.current !== 'end') { g.current = null; animate(mv, 0, { duration: 0.3 }); } },
    } : {},
  };
}

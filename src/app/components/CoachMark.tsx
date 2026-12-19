import React, { useEffect, useState } from 'react';

// A note that points at one control during a coached game: a ring around the
// control and a short instruction next to it. It follows the control if the
// layout moves, and sits at the bottom of the screen if the control is hidden.

export interface CoachStep {
  key: string;
  /** Matches a data-coach="…" attribute on the control. */
  target: string;
  title: string;
  text: string;
  /** The lesson this moment comes from, as a reminder of where to review it. */
  lesson?: string;
}

const PAD = 6;

export function CoachMark({ step, onDismiss }: { step: CoachStep; onDismiss: () => void }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    const measure = () => {
      const el = document.querySelector<HTMLElement>(`[data-coach="${step.target}"]`);
      const r = el?.getBoundingClientRect();
      setRect(r && r.width > 0 && r.height > 0 ? r : null);
    };
    measure();
    const id = setInterval(measure, 300);
    window.addEventListener('resize', measure);
    return () => { clearInterval(id); window.removeEventListener('resize', measure); };
  }, [step.target]);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const width = Math.min(320, vw - 24);
  // Put the note on whichever side of the control has more room.
  const below = rect ? rect.top < vh / 2 : false;
  const left = rect ? Math.max(12, Math.min(vw - width - 12, rect.left + rect.width / 2 - width / 2)) : (vw - width) / 2;
  const notePos: React.CSSProperties = rect
    ? below ? { top: rect.bottom + PAD + 10 } : { bottom: vh - rect.top + PAD + 10 }
    : { bottom: 24 };

  return (
    <>
      {rect && (
        <div aria-hidden="true" className="fixed pointer-events-none z-[45] rounded-lg" style={{
          left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2,
          border: '2.5px solid #D4A574', boxShadow: '0 0 0 4px rgba(212,165,116,0.35)',
          animation: 'coach-pulse 1.6s ease-in-out infinite',
        }} />
      )}
      <div role="dialog" aria-label={`Coach: ${step.title}`} className="fixed z-[46] rounded-lg p-3 flex flex-col gap-2"
        style={{ left, width, ...notePos, background: '#FFFDF7', color: '#1B2A4A', boxShadow: '0 10px 30px rgba(0,0,0,0.35)', border: '1px solid rgba(181,112,79,0.4)', fontFamily: "'Jost', sans-serif" }}>
        {step.lesson && (
          <p className="uppercase" style={{ color: '#B5704F', fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.14em' }}>Coach · {step.lesson}</p>
        )}
        <p style={{ fontWeight: 700, fontSize: '0.9rem' }}>{step.title}</p>
        <p style={{ fontSize: '0.8rem', lineHeight: 1.45, color: '#4A4236' }}>{step.text}</p>
        <button onClick={onDismiss} className="self-end h-9 px-4 rounded-md uppercase tracking-wider"
          style={{ background: '#1B2A4A', color: '#FFFDF7', fontSize: '0.68rem', fontWeight: 700 }}>
          Got it
        </button>
      </div>
      <style>{'@keyframes coach-pulse{0%,100%{box-shadow:0 0 0 4px rgba(212,165,116,0.35)}50%{box-shadow:0 0 0 9px rgba(212,165,116,0.12)}}@media (prefers-reduced-motion: reduce){[aria-hidden="true"][style*="coach-pulse"]{animation:none!important}}'}</style>
    </>
  );
}

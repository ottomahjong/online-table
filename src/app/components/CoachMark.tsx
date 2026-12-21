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
          border: '2.5px solid #d4a074', boxShadow: '0 0 0 4px rgba(212,160,116,0.35)',
          animation: 'coach-pulse 1.6s ease-in-out infinite',
        }} />
      )}
      <div role="dialog" aria-label={`Coach: ${step.title}`} className="fixed z-[46] rounded-lg p-3 flex flex-col gap-2"
        style={{ left, width, ...notePos, background: '#fffaf0', color: '#1a2137', boxShadow: '0 10px 30px rgba(12,16,26,0.35)', border: 'none', borderRadius: 16 }}>
        {step.lesson && (
          <p style={{ color: '#694131', fontFamily: 'Jost, Futura, Arial, sans-serif', fontSize: '0.875rem' }}>Coach · {step.lesson}</p>
        )}
        <p style={{ fontFamily: 'Jost, Futura, Arial, sans-serif', fontWeight: 400, fontSize: '1.05rem' }}>{step.title}</p>
        <p style={{ fontFamily: 'Besley, Georgia, serif', fontSize: '0.95rem', lineHeight: 1.5, color: '#1a2137' }}>{step.text}</p>
        <button onClick={onDismiss} className="self-end min-h-[44px] px-5 rounded-[8px]"
          style={{ background: 'rgba(26,33,55,0.08)', color: '#1a2137', fontFamily: 'Jost, Futura, Arial, sans-serif', fontSize: '0.9rem', fontWeight: 500 }}>
          Got it
        </button>
      </div>
      <style>{'@keyframes coach-pulse{0%,100%{box-shadow:0 0 0 4px rgba(212,160,116,0.35)}50%{box-shadow:0 0 0 9px rgba(212,160,116,0.12)}}@media (prefers-reduced-motion: reduce){[aria-hidden="true"][style*="coach-pulse"]{animation:none!important}}'}</style>
    </>
  );
}

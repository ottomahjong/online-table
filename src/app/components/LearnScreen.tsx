import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { LESSONS, tileFromCode, type Lesson, type Step, type QuizStep, type PickStep } from '../learn/lessons';
import { loadLearnProgress, markLessonDone } from '../storage';
import { TileComponent } from './Tile';
import { PatternDisplayCompact } from './NMJLCard';
import { AppChip } from './AppChip';
import { CheatSheet } from './CheatSheet';
import { CardColorsDemo } from './CardColorsDemo';

// Learn to Play: lessons with practice, a recall check from the last lesson at
// the start of each one, three things to remember at the end, Quick Review
// mixing questions from finished lessons, and a cheat sheet.

const C = { navy: '#1B2A4A', copper: '#B5704F', cream: '#FFFDF7', page: '#F5F0E6', ink: '#4A4236', sage: '#6E7F67', good: '#2D6A4F', bad: '#C4453E' };

type View = { kind: 'list' } | { kind: 'lesson'; index: number } | { kind: 'review' } | { kind: 'cheat' };

interface LearnScreenProps {
  onBack: () => void;
  onPlayCoached: () => void;
}

const shuffle = <T,>(xs: T[]) => [...xs].sort(() => Math.random() - 0.5);

export function LearnScreen({ onBack, onPlayCoached }: LearnScreenProps) {
  const [view, setView] = useState<View>({ kind: 'list' });
  const [done, setDone] = useState<string[]>(() => loadLearnProgress().done);

  const finish = (lesson: Lesson) => setDone(markLessonDone(lesson.id).done);

  return (
    <div className="min-h-screen flex flex-col" style={{
      background: 'linear-gradient(#1B2A4A, #1B2A4A) top / 100% env(safe-area-inset-top, 0px) no-repeat, #F5F0E6',
      paddingTop: 'env(safe-area-inset-top)', fontFamily: "'Jost', sans-serif", color: C.ink,
    }}>
      <div className="w-full max-w-xl mx-auto px-4 py-6 flex flex-col gap-5">
        <header className="flex items-center gap-3">
          <button
            onClick={() => (view.kind === 'list' ? onBack() : setView({ kind: 'list' }))}
            className="h-9 px-3 rounded-md flex items-center gap-1.5 uppercase tracking-wider"
            style={{ border: `1px solid rgba(27,42,74,0.2)`, color: C.navy, fontSize: '0.7rem', fontWeight: 600 }}
          >
            <ArrowLeft size={14} /> {view.kind === 'list' ? 'Setup' : 'Lessons'}
          </button>
          <h1 className="uppercase tracking-[0.12em]" style={{ color: C.navy, fontSize: '1.15rem', fontWeight: 700 }}>Learn to Play</h1>
        </header>

        {view.kind === 'list' && (
          <LessonList done={done} onOpen={i => setView({ kind: 'lesson', index: i })}
            onReview={() => setView({ kind: 'review' })} onCheat={() => setView({ kind: 'cheat' })} onPlayCoached={onPlayCoached} />
        )}
        {view.kind === 'lesson' && (
          <LessonPlayer
            key={view.index}
            index={view.index}
            done={done}
            onFinish={finish}
            onNext={() => setView(view.index + 1 < LESSONS.length ? { kind: 'lesson', index: view.index + 1 } : { kind: 'list' })}
            onPlayCoached={onPlayCoached}
          />
        )}
        {view.kind === 'review' && <QuickReview done={done} onDone={() => setView({ kind: 'list' })} />}
        {view.kind === 'cheat' && (
          <div className="rounded-lg p-4" style={{ background: C.cream, border: '1px solid rgba(27,42,74,0.1)' }}>
            <h2 className="mb-3 uppercase tracking-[0.1em]" style={{ color: C.navy, fontWeight: 700 }}>Cheat sheet</h2>
            <CheatSheet />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Lesson list ─────────────────────────────────────────────────────────

function LessonList({ done, onOpen, onReview, onCheat, onPlayCoached }: {
  done: string[]; onOpen: (i: number) => void; onReview: () => void; onCheat: () => void; onPlayCoached: () => void;
}) {
  const next = LESSONS.findIndex(l => !done.includes(l.id));
  const count = LESSONS.filter(l => done.includes(l.id)).length;
  return (
    <>
      <div className="flex flex-col gap-2">
        <p style={{ fontSize: '0.9rem' }}>Seven short lessons, about two minutes each. Each one ends with a quick practice and three things to remember.</p>
        <div className="flex items-center gap-2" aria-label={`${count} of ${LESSONS.length} lessons done`}>
          <div className="flex gap-1 flex-1">
            {LESSONS.map(l => (
              <span key={l.id} className="h-1.5 flex-1 rounded-full" style={{ background: done.includes(l.id) ? C.good : 'rgba(27,42,74,0.12)' }} />
            ))}
          </div>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: C.navy }}>{count}/{LESSONS.length}</span>
        </div>
      </div>

      <ol className="flex flex-col gap-2">
        {LESSONS.map((l, i) => {
          const isDone = done.includes(l.id);
          const isNext = i === next;
          return (
            <li key={l.id}>
              <button
                onClick={() => onOpen(i)}
                className="w-full text-left rounded-lg p-3 flex items-center gap-3 transition-all hover:brightness-[0.98]"
                style={{ background: C.cream, border: isNext ? `2px solid ${C.copper}` : '1px solid rgba(27,42,74,0.1)' }}
              >
                <span className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{
                  background: isDone ? C.good : isNext ? C.copper : 'rgba(27,42,74,0.08)', color: isDone || isNext ? C.cream : C.navy, fontWeight: 700, fontSize: '0.85rem',
                }}>
                  {isDone ? <Check size={16} /> : i + 1}
                </span>
                <span className="flex flex-col min-w-0">
                  <span style={{ color: C.navy, fontWeight: 600 }}>{l.title}</span>
                  <span style={{ fontSize: '0.78rem' }}>{l.goal}</span>
                </span>
                {isNext && <span className="ml-auto uppercase shrink-0" style={{ color: C.copper, fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em' }}>{count ? 'Next' : 'Start'}</span>}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col sm:flex-row gap-2">
        <button onClick={onReview} disabled={count === 0} className="sm:flex-1 w-full h-11 shrink-0 rounded-md uppercase tracking-[0.12em]"
          style={{ background: count ? C.navy : 'rgba(27,42,74,0.1)', color: count ? C.cream : C.sage, fontSize: '0.75rem', fontWeight: 600 }}
          title={count ? 'Questions from the lessons you have finished' : 'Finish a lesson first'}>
          Quick review
        </button>
        <button onClick={onCheat} className="sm:flex-1 w-full h-11 shrink-0 rounded-md uppercase tracking-[0.12em]"
          style={{ border: `1px solid ${C.navy}`, color: C.navy, fontSize: '0.75rem', fontWeight: 600 }}>
          Cheat sheet
        </button>
      </div>
      <button onClick={onPlayCoached} className="h-12 rounded-md uppercase tracking-[0.16em]"
        style={{ background: C.copper, color: C.cream, fontSize: '0.8rem', fontWeight: 700, boxShadow: '0 4px 12px rgba(181,112,79,0.3)' }}>
        Play a coached game
      </button>
      <p style={{ fontSize: '0.75rem' }}>A coached game is a real game with tips on. The first time each moment comes up, a note points to the button to use.</p>
    </>
  );
}

// ─── One lesson ──────────────────────────────────────────────────────────

function LessonPlayer({ index, done, onFinish, onNext, onPlayCoached }: {
  index: number; done: string[]; onFinish: (l: Lesson) => void; onNext: () => void; onPlayCoached: () => void;
}) {
  const lesson = LESSONS[index];
  // Open with a question from the lesson before, if it was finished: recalling it now is what makes it stick.
  const steps = useMemo<(Step & { recall?: boolean })[]>(() => {
    const prev = LESSONS[index - 1];
    const recall = prev && done.includes(prev.id) ? [{ ...shuffle(prev.review)[0], recall: true }] : [];
    return [...recall, ...lesson.steps];
    // Only pick the recall question once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);
  const [at, setAt] = useState(0);
  const [answered, setAnswered] = useState(false);
  const finished = at >= steps.length;

  const go = (n: number) => {
    setAt(n);
    setAnswered(false);
    if (n >= steps.length) onFinish(lesson);
  };
  const step = steps[at];
  const needsAnswer = step && step.kind !== 'read' && !answered;

  return (
    <article className="rounded-lg p-4 sm:p-5 flex flex-col gap-4" style={{ background: C.cream, border: '1px solid rgba(27,42,74,0.1)' }}>
      <div className="flex items-center justify-between gap-2">
        <p className="uppercase" style={{ color: C.copper, fontWeight: 700, fontSize: '0.65rem', letterSpacing: '0.14em' }}>
          Lesson {index + 1} of {LESSONS.length} · {lesson.title}
        </p>
        {!finished && <p style={{ fontSize: '0.7rem' }}>{at + 1}/{steps.length}</p>}
      </div>
      {!finished && (
        <div className="flex gap-1" aria-hidden="true">
          {steps.map((_, i) => <span key={i} className="h-1 flex-1 rounded-full" style={{ background: i <= at ? C.copper : 'rgba(27,42,74,0.1)' }} />)}
        </div>
      )}

      {!finished && step.kind === 'read' && <ReadView step={step} />}
      {!finished && step.kind === 'quiz' && (
        <QuizView key={at} step={step} label={step.recall ? `Quick check from lesson ${index}` : 'Check yourself'} onAnswered={() => setAnswered(true)} />
      )}
      {!finished && step.kind === 'pick' && <PickView key={at} step={step} onAnswered={() => setAnswered(true)} />}

      {finished && (
        <div className="flex flex-col gap-3">
          <h2 style={{ color: C.navy, fontWeight: 700, fontSize: '1.2rem' }}>Remember</h2>
          <ol className="flex flex-col gap-2">
            {lesson.remember.map((r, i) => (
              <li key={r} className="flex gap-3 items-start">
                <span className="w-6 h-6 rounded-full flex items-center justify-center shrink-0" style={{ background: C.navy, color: C.cream, fontSize: '0.75rem', fontWeight: 700 }}>{i + 1}</span>
                <span style={{ color: C.navy }}>{r}</span>
              </li>
            ))}
          </ol>
          <p style={{ fontSize: '0.78rem' }}>These come back as a quick question at the start of the next lesson, and in Quick review.</p>
        </div>
      )}

      <div className="flex gap-2 pt-1">
        {!finished && at > 0 && (
          <button onClick={() => go(at - 1)} className="h-11 px-4 rounded-md uppercase tracking-wider"
            style={{ border: '1px solid rgba(27,42,74,0.2)', color: C.navy, fontSize: '0.75rem', fontWeight: 600 }}>Back</button>
        )}
        {!finished && (
          <button onClick={() => go(at + 1)} disabled={needsAnswer} className="flex-1 h-11 rounded-md uppercase tracking-[0.14em]"
            style={{ background: needsAnswer ? 'rgba(27,42,74,0.1)' : C.navy, color: needsAnswer ? C.sage : C.cream, fontSize: '0.75rem', fontWeight: 600 }}>
            {needsAnswer ? 'Answer to continue' : at + 1 === steps.length ? 'Finish lesson' : 'Next'}
          </button>
        )}
        {finished && index + 1 < LESSONS.length && (
          <button onClick={onNext} className="flex-1 h-11 rounded-md uppercase tracking-[0.14em]"
            style={{ background: C.navy, color: C.cream, fontSize: '0.75rem', fontWeight: 600 }}>
            Next: {LESSONS[index + 1].title}
          </button>
        )}
        {finished && index + 1 === LESSONS.length && (
          <button onClick={onPlayCoached} className="flex-1 h-11 rounded-md uppercase tracking-[0.14em]"
            style={{ background: C.copper, color: C.cream, fontSize: '0.75rem', fontWeight: 700 }}>
            Play a coached game
          </button>
        )}
      </div>
    </article>
  );
}

function Tiles({ codes, prefix }: { codes: string[]; prefix: string }) {
  return (
    <div className="flex flex-wrap gap-1">
      {codes.map((c, i) => <TileComponent key={i} tile={tileFromCode(c, `${prefix}_${i}`)} size="md" />)}
    </div>
  );
}

// Every suited tile once, with ×4: like a deck of cards, four of each.
function SuitGrid() {
  return (
    <div className="flex flex-col gap-2" role="img" aria-label="Bams, Craks and Dots, each numbered 1 to 9, four of every tile">
      {(['b', 'c', 'd'] as const).map(s => (
        <div key={s} className="flex items-center gap-2">
          <div className="flex gap-0.5">
            {Array.from({ length: 9 }, (_, i) => <TileComponent key={i} tile={tileFromCode(`${i + 1}${s}`, `grid_${s}${i}`)} size="sm" scale={0.82} />)}
          </div>
          <span style={{ color: C.navy, fontWeight: 700, fontSize: '0.95rem', whiteSpace: 'nowrap' }}>×4</span>
        </div>
      ))}
    </div>
  );
}

function ReadView({ step }: { step: Extract<Step, { kind: 'read' }> }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 style={{ color: C.navy, fontWeight: 700, fontSize: '1.15rem', textWrap: 'balance' as never }}>{step.title}</h2>
      {step.body.map(p => <p key={p}>{p}</p>)}
      {step.tiles && <Tiles codes={step.tiles} prefix="read" />}
      {step.suitGrid && <SuitGrid />}
      {step.pattern && <div className="p-2 rounded-md self-start" style={{ background: C.page }}><PatternDisplayCompact pattern="" colorPattern={step.pattern} /></div>}
      {step.colorDemo && <CardColorsDemo />}
      {step.where && (
        <div className="rounded-md p-3 flex flex-col gap-2" style={{ background: C.page, borderLeft: `3px solid ${C.copper}` }}>
          <p className="uppercase" style={{ color: C.copper, fontWeight: 700, fontSize: '0.6rem', letterSpacing: '0.14em' }}>Where in the app</p>
          <div className="flex flex-wrap gap-1.5">{step.where.chips.map(c => <AppChip key={c} name={c} />)}</div>
          <p style={{ color: C.navy, fontSize: '0.85rem' }}>{step.where.text}</p>
        </div>
      )}
    </div>
  );
}

function Feedback({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div role="status" className="rounded-md p-3 flex gap-2 items-start" style={{ background: ok ? '#E4F0E8' : '#F6E1DE', color: ok ? C.good : C.bad }}>
      {ok ? <Check size={16} className="shrink-0 mt-0.5" /> : <X size={16} className="shrink-0 mt-0.5" />}
      <p><strong>{ok ? 'Right. ' : 'Not quite. '}</strong>{text}</p>
    </div>
  );
}

export function QuizView({ step, label, onAnswered }: { step: QuizStep; label: string; onAnswered: (ok: boolean) => void }) {
  const [chosen, setChosen] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <p className="uppercase" style={{ color: C.sage, fontWeight: 700, fontSize: '0.6rem', letterSpacing: '0.14em' }}>{label}</p>
      <h2 style={{ color: C.navy, fontWeight: 700, fontSize: '1.05rem' }}>{step.prompt}</h2>
      {step.tiles && <Tiles codes={step.tiles} prefix="quiz" />}
      {step.pattern && <div className="p-2 rounded-md self-start" style={{ background: C.page }}><PatternDisplayCompact pattern="" colorPattern={step.pattern} /></div>}
      <div className="flex flex-col gap-2">
        {step.options.map((o, i) => {
          const picked = chosen === i;
          const right = chosen !== null && i === step.answer;
          return (
            <button key={o} disabled={chosen !== null}
              onClick={() => { setChosen(i); onAnswered(i === step.answer); }}
              aria-pressed={picked}
              className="min-h-11 px-3 py-2 rounded-md text-left transition-all"
              style={{
                background: right ? '#E4F0E8' : picked ? '#F6E1DE' : '#FFFFFF',
                border: `1.5px solid ${right ? C.good : picked ? C.bad : 'rgba(27,42,74,0.15)'}`,
                color: C.navy,
              }}>
              {o}
            </button>
          );
        })}
      </div>
      {chosen !== null && <Feedback ok={chosen === step.answer} text={step.explain} />}
    </div>
  );
}

function PickView({ step, onAnswered }: { step: PickStep; onAnswered: () => void }) {
  const [picked, setPicked] = useState<number[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const single = step.correct.length === 1;
  const check = (sel: number[]) => {
    const ok = sel.length === step.correct.length && step.correct.every(i => sel.includes(i));
    setResult(ok);
    onAnswered();
  };
  const toggle = (i: number) => {
    if (result) return;
    if (single) { setPicked([i]); check([i]); return; }
    setResult(null);
    setPicked(p => (p.includes(i) ? p.filter(x => x !== i) : [...p, i]));
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="uppercase" style={{ color: C.sage, fontWeight: 700, fontSize: '0.6rem', letterSpacing: '0.14em' }}>Practice</p>
      <h2 style={{ color: C.navy, fontWeight: 700, fontSize: '1.05rem' }}>{step.prompt}</h2>
      <div className="flex flex-wrap gap-1.5 pt-3">
        {step.tiles.map((code, i) => {
          const showRight = result === false && step.correct.includes(i);
          return (
            <button key={i} onClick={() => toggle(i)} aria-pressed={picked.includes(i)} aria-label={`Tile ${i + 1}`}
              className="rounded-sm" style={{ outline: showRight ? `3px solid ${C.good}` : 'none', outlineOffset: 2 }}>
              <TileComponent tile={tileFromCode(code, `pick_${i}`)} size="lg" selected={picked.includes(i)} interactive
                selectedColor={result === null ? C.copper : result ? C.good : C.bad} />
            </button>
          );
        })}
      </div>
      {!single && result !== true && (
        <button onClick={() => check(picked)} disabled={picked.length === 0} className="self-start h-10 px-5 rounded-md uppercase tracking-wider"
          style={{ background: picked.length ? C.copper : 'rgba(27,42,74,0.1)', color: picked.length ? C.cream : C.sage, fontSize: '0.72rem', fontWeight: 700 }}>
          Check
        </button>
      )}
      {result !== null && <Feedback ok={result} text={step.explain} />}
      {result === false && <p style={{ fontSize: '0.78rem' }}>The right tiles are outlined in green. {single ? '' : 'Change your picks and check again, or continue.'}</p>}
    </div>
  );
}

// ─── Quick review ────────────────────────────────────────────────────────

function QuickReview({ done, onDone }: { done: string[]; onDone: () => void }) {
  const qs = useMemo(() => shuffle(LESSONS.filter(l => done.includes(l.id)).flatMap(l => l.review)).slice(0, 5), [done]);
  const [at, setAt] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  if (at >= qs.length) {
    return (
      <div className="rounded-lg p-5 flex flex-col gap-3" style={{ background: C.cream, border: '1px solid rgba(27,42,74,0.1)' }}>
        <h2 style={{ color: C.navy, fontWeight: 700, fontSize: '1.2rem' }}>{score} of {qs.length} right</h2>
        <p>{score === qs.length ? 'All of it stuck. Nice.' : 'The ones you missed come back next time you review.'}</p>
        <button onClick={onDone} className="h-11 rounded-md uppercase tracking-[0.14em]" style={{ background: C.navy, color: C.cream, fontSize: '0.75rem', fontWeight: 600 }}>Back to lessons</button>
      </div>
    );
  }
  return (
    <div className="rounded-lg p-4 sm:p-5 flex flex-col gap-4" style={{ background: C.cream, border: '1px solid rgba(27,42,74,0.1)' }}>
      <QuizView key={at} step={qs[at]} label={`Quick review · ${at + 1} of ${qs.length}`}
        onAnswered={ok => { setAnswered(true); if (ok) setScore(s => s + 1); }} />
      <button onClick={() => { setAt(at + 1); setAnswered(false); }} disabled={!answered} className="h-11 rounded-md uppercase tracking-[0.14em]"
        style={{ background: answered ? C.navy : 'rgba(27,42,74,0.1)', color: answered ? C.cream : C.sage, fontSize: '0.75rem', fontWeight: 600 }}>
        {at + 1 === qs.length ? 'See score' : 'Next'}
      </button>
    </div>
  );
}

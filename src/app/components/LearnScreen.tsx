import React, { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { LESSONS, tileFromCode, type Lesson, type Step, type QuizStep, type PickStep } from '../learn/lessons';
import { loadLearnProgress, markLessonDone, loadFirstTable } from '../storage';
import { CHAPTERS } from './FirstTable';
import { OTTO, PRIMARY, QUIET, DISABLED, LABEL } from '../otto';
import { TileComponent } from './Tile';
import { PatternDisplayCompact } from './NMJLCard';
import { AppChip } from './AppChip';
import { CheatSheet } from './CheatSheet';
import { CardColorsDemo } from './CardColorsDemo';
import { OttoBar } from './OttoBar';

// Learn to Play: lessons with practice, a recall check from the last lesson at
// the start of each one, three things to remember at the end, Quick review
// mixing questions from finished lessons, and a cheat sheet.
// Styled to the OTTO system: Besley body, Jost 300 headings, one primary per view.

type View = { kind: 'list' } | { kind: 'lesson'; index: number } | { kind: 'review' } | { kind: 'cheat' };

interface LearnScreenProps {
  onBack: () => void;
  onPlayCoached: () => void;
  onFindLine?: () => void;
  onFirstTable?: () => void;
}

const shuffle = <T,>(xs: T[]) => [...xs].sort(() => Math.random() - 0.5);

const H1: React.CSSProperties = { fontFamily: OTTO.sans, fontWeight: 300, fontSize: 40, lineHeight: 1.05, letterSpacing: '-0.01em', color: OTTO.navy, textWrap: 'balance' as never };
const H2: React.CSSProperties = { fontFamily: OTTO.sans, fontWeight: 300, fontSize: '1.45rem', lineHeight: 1.2, color: OTTO.navy, textWrap: 'balance' as never };
const BODY: React.CSSProperties = { fontFamily: OTTO.serif, fontSize: '1.0625rem', lineHeight: 1.5, color: OTTO.navy, textWrap: 'pretty' as never };
const SMALL: React.CSSProperties = { fontFamily: OTTO.serif, fontSize: '0.9375rem', lineHeight: 1.5, color: OTTO.walnut, textWrap: 'pretty' as never };
const HAIR = '1px solid rgba(26,33,55,0.12)';
const BTN = 'otto-btn min-h-[52px] px-5 rounded-[8px] flex items-center justify-center gap-2 transition-[filter] hover:brightness-[0.97]';

export function LearnScreen({ onBack, onPlayCoached, onFindLine, onFirstTable }: LearnScreenProps) {
  const [view, setView] = useState<View>({ kind: 'list' });
  const [done, setDone] = useState<string[]>(() => loadLearnProgress().done);

  const finish = (lesson: Lesson) => setDone(markLessonDone(lesson.id).done);

  return (
    <div className="otto-page flex flex-col" style={{ background: OTTO.ivory, ...BODY }}>
      <OttoBar
        onHome={onBack} homeLabel="Otto home"
        back={view.kind === 'list' ? { label: 'Setup', onClick: onBack } : { label: 'Lessons', onClick: () => setView({ kind: 'list' }) }}
      />
      <div className="w-full max-w-[480px] mx-auto px-[22px] pt-7 pb-10 flex flex-col gap-6">
        <header>
          <h1 style={H1}>Learn to Play</h1>
        </header>

        {view.kind === 'list' && (
          <LessonList done={done} onOpen={i => setView({ kind: 'lesson', index: i })}
            onReview={() => setView({ kind: 'review' })} onCheat={() => setView({ kind: 'cheat' })} onPlayCoached={onPlayCoached} onFindLine={onFindLine} onFirstTable={onFirstTable} />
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
          <section className="flex flex-col gap-4">
            <h2 style={H2}>Cheat sheet</h2>
            <CheatSheet />
          </section>
        )}
      </div>
    </div>
  );
}

// ─── Lesson list ─────────────────────────────────────────────────────────

function LessonList({ done, onOpen, onReview, onCheat, onPlayCoached, onFindLine, onFirstTable }: {
  done: string[]; onOpen: (i: number) => void; onReview: () => void; onCheat: () => void; onPlayCoached: () => void; onFindLine?: () => void; onFirstTable?: () => void;
}) {
  const next = LESSONS.findIndex(l => !done.includes(l.id));
  const count = LESSONS.filter(l => done.includes(l.id)).length;
  const ftDone = loadFirstTable().done.filter(id => CHAPTERS.some(c => c.id === id)).length;
  const ftFinished = !onFirstTable || ftDone === CHAPTERS.length;
  return (
    <>
      {onFirstTable && (
        <section className="flex flex-col gap-3" aria-label="First table">
          <h2 style={H2}>First table</h2>
          <p style={BODY}>See it, then do it. Meet the tiles, learn to read a line, then draw and throw your way to a win. About eight minutes.</p>
          <div className="flex items-center gap-3" aria-label={`${ftDone} of ${CHAPTERS.length} chapters done`}>
            <div className="flex gap-1 flex-1">
              {CHAPTERS.map((c, i) => (
                <span key={c.id} className="h-1.5 flex-1 rounded-full" style={{ background: i < ftDone ? OTTO.forest : OTTO.warm }} />
              ))}
            </div>
            <span style={{ ...LABEL, color: OTTO.navy }}>{ftDone} of {CHAPTERS.length}</span>
          </div>
          <button onClick={onFirstTable} className={`${BTN} w-full`} style={ftFinished ? QUIET : PRIMARY}>
            {ftFinished ? 'Play it again' : ftDone ? 'Keep going' : 'Start'}
          </button>
        </section>
      )}

      <div className="flex flex-col gap-3">
        {onFirstTable && <h2 style={H2}>Rules, one at a time</h2>}
        <p style={BODY}>Seven short lessons, about two minutes each. Each one ends with a quick practice and three things to remember.</p>
        <div className="flex items-center gap-3" aria-label={`${count} of ${LESSONS.length} lessons done`}>
          <div className="flex gap-1 flex-1">
            {LESSONS.map(l => (
              <span key={l.id} className="h-1.5 flex-1 rounded-full" style={{ background: done.includes(l.id) ? OTTO.forest : OTTO.warm }} />
            ))}
          </div>
          <span style={{ ...LABEL, color: OTTO.navy }}>{count} of {LESSONS.length}</span>
        </div>
      </div>

      <ol className="flex flex-col" style={{ borderTop: HAIR }}>
        {LESSONS.map((l, i) => {
          const isDone = done.includes(l.id);
          const isNext = i === next;
          return (
            <li key={l.id} style={{ borderBottom: HAIR }}>
              <button onClick={() => onOpen(i)} className="w-full text-left py-3 flex items-center gap-3 min-h-[64px] hover:bg-[#1a2137]/[0.03]">
                <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{
                  background: isDone ? OTTO.forest : 'transparent', border: isDone ? 'none' : `1px solid ${isNext ? OTTO.walnut : 'rgba(26,33,55,0.25)'}`,
                  color: isDone ? OTTO.paper : OTTO.navy, fontFamily: OTTO.sans, fontSize: '0.95rem',
                }}>
                  {isDone ? <Check size={16} aria-label="Done" /> : i + 1}
                </span>
                <span className="flex flex-col min-w-0 flex-1">
                  <span style={{ fontFamily: OTTO.sans, fontWeight: 400, fontSize: '1.0625rem', color: OTTO.navy }}>{l.title}</span>
                  <span style={SMALL}>{l.goal}</span>
                </span>
                {isNext && <span className="shrink-0 pl-3" style={LABEL}>{count ? 'Next' : 'Start'}</span>}
              </button>
            </li>
          );
        })}
      </ol>

      {onFindLine && (
        <button onClick={onFindLine} className="w-full min-h-[64px] px-4 py-3 rounded-[8px] flex items-center justify-between gap-6 text-left" style={{ background: OTTO.paper }}>
          <span className="flex flex-col">
            <span style={{ fontFamily: OTTO.sans, fontSize: '1.0625rem', color: OTTO.navy }}>Find your line</span>
            <span style={SMALL}>Practice turning a deal into a hand. As many as you like.</span>
          </span>
          <span style={{ fontFamily: OTTO.serif, fontSize: 14, color: OTTO.walnut }}>›</span>
        </button>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <button onClick={onReview} disabled={count === 0} className={`${BTN} sm:flex-1 w-full`}
          style={count ? QUIET : DISABLED} title={count ? 'Questions from the lessons you have finished' : 'Finish a lesson first'}>
          Quick review
        </button>
        <button onClick={onCheat} className={`${BTN} sm:flex-1 w-full`} style={QUIET}>
          Cheat sheet
        </button>
      </div>
      <div className="flex flex-col gap-2">
        <button onClick={onPlayCoached} className={`${BTN} w-full`} style={ftFinished ? PRIMARY : QUIET}>
          Play a coached game
        </button>
        <p style={SMALL}>A real game with tips on. The first time each moment comes up, a note points to the button to use.</p>
      </div>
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
    <article className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <p style={LABEL}>Lesson {index + 1} of {LESSONS.length} · {lesson.title}</p>
          {!finished && <p className="shrink-0" style={{ ...LABEL, color: OTTO.navy }}>{at + 1} of {steps.length}</p>}
        </div>
        {!finished && (
          <div className="flex gap-1" aria-hidden="true">
            {steps.map((_, i) => <span key={i} className="h-1 flex-1 rounded-full" style={{ background: i <= at ? OTTO.walnut : OTTO.warm }} />)}
          </div>
        )}
      </div>

      {!finished && step.kind === 'read' && <ReadView step={step} />}
      {!finished && step.kind === 'quiz' && (
        <QuizView key={at} step={step} label={step.recall ? `Quick check from lesson ${index}` : 'Check yourself'} onAnswered={() => setAnswered(true)} />
      )}
      {!finished && step.kind === 'pick' && <PickView key={at} step={step} onAnswered={() => setAnswered(true)} />}

      {finished && (
        <div className="flex flex-col gap-3">
          <h2 style={H2}>Remember</h2>
          <ol className="flex flex-col" style={{ borderTop: HAIR }}>
            {lesson.remember.map((r, i) => (
              <li key={r} className="flex gap-3 items-baseline py-3" style={{ borderBottom: HAIR }}>
                <span className="shrink-0" style={{ fontFamily: OTTO.sans, color: OTTO.walnut, minWidth: '1rem' }}>{i + 1}</span>
                <span style={BODY}>{r}</span>
              </li>
            ))}
          </ol>
          <p style={SMALL}>These come back as a quick question at the start of the next lesson, and in Quick review.</p>
        </div>
      )}

      <div className="flex gap-2">
        {!finished && at > 0 && (
          <button onClick={() => go(at - 1)} className={BTN} style={QUIET}>Back</button>
        )}
        {!finished && (
          <button onClick={() => go(at + 1)} disabled={needsAnswer} className={`${BTN} flex-1`} style={needsAnswer ? DISABLED : PRIMARY}>
            {needsAnswer ? 'Answer to continue' : at + 1 === steps.length ? 'Finish lesson' : 'Next'}
          </button>
        )}
        {finished && index + 1 < LESSONS.length && (
          <button onClick={onNext} className={`${BTN} flex-1`} style={PRIMARY}>
            Next: {LESSONS[index + 1].title}
          </button>
        )}
        {finished && index + 1 === LESSONS.length && (
          <button onClick={onPlayCoached} className={`${BTN} flex-1`} style={PRIMARY}>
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

function Pattern({ pattern }: { pattern: string }) {
  return <div className="self-start py-1"><PatternDisplayCompact pattern="" colorPattern={pattern} /></div>;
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
          <span style={{ color: OTTO.navy, fontWeight: 500, fontFamily: OTTO.sans, fontSize: '0.95rem', whiteSpace: 'nowrap' }}>×4</span>
        </div>
      ))}
    </div>
  );
}

function ReadView({ step }: { step: Extract<Step, { kind: 'read' }> }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 style={H2}>{step.title}</h2>
      {step.body.map(p => <p key={p} style={BODY}>{p}</p>)}
      {step.tiles && <Tiles codes={step.tiles} prefix="read" />}
      {step.suitGrid && <SuitGrid />}
      {step.pattern && <Pattern pattern={step.pattern} />}
      {step.colorDemo && <CardColorsDemo />}
      {step.where && (
        <div className="flex flex-col gap-2 pt-3 mt-1" style={{ borderTop: HAIR }}>
          <p style={LABEL}>Where in the app</p>
          <div className="flex flex-wrap gap-1.5">{step.where.chips.map(c => <AppChip key={c} name={c} />)}</div>
          <p style={BODY}>{step.where.text}</p>
        </div>
      )}
    </div>
  );
}

function Feedback({ ok, text }: { ok: boolean; text: string }) {
  const c = ok ? OTTO.forest : OTTO.walnut;
  return (
    <div role="status" className="flex gap-2 items-start pl-3" style={{ borderLeft: `3px solid ${c}`, color: c }}>
      {ok ? <Check size={18} className="shrink-0 mt-1" /> : <X size={18} className="shrink-0 mt-1" />}
      <p style={{ ...BODY, color: c }}><strong style={{ fontWeight: 500 }}>{ok ? 'Right. ' : 'Not quite. '}</strong>{text}</p>
    </div>
  );
}

export function QuizView({ step, label, onAnswered }: { step: QuizStep; label: string; onAnswered: (ok: boolean) => void }) {
  const [chosen, setChosen] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <p style={LABEL}>{label}</p>
      <h2 style={H2}>{step.prompt}</h2>
      {step.tiles && <Tiles codes={step.tiles} prefix="quiz" />}
      {step.pattern && <Pattern pattern={step.pattern} />}
      <div className="flex flex-col gap-2">
        {step.options.map((o, i) => {
          const picked = chosen === i;
          const right = chosen !== null && i === step.answer;
          const ring = right ? OTTO.forest : picked ? OTTO.walnut : 'transparent';
          return (
            <button key={o} disabled={chosen !== null}
              onClick={() => { setChosen(i); onAnswered(i === step.answer); }}
              aria-pressed={picked}
              className="min-h-[52px] px-4 py-2 rounded-[8px] text-left"
              style={{ ...QUIET, fontFamily: OTTO.serif, fontWeight: 400, fontSize: '1rem', boxShadow: `inset 0 0 0 2px ${ring}`, cursor: chosen === null ? 'pointer' : 'default' }}>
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
      <p style={LABEL}>Practice</p>
      <h2 style={H2}>{step.prompt}</h2>
      <div className="flex flex-wrap gap-1.5 pt-3">
        {step.tiles.map((code, i) => {
          const showRight = result === false && step.correct.includes(i);
          return (
            <button key={i} onClick={() => toggle(i)} aria-pressed={picked.includes(i)} aria-label={`Tile ${i + 1}`}
              className="rounded-[6px]" style={{ outline: showRight ? `3px solid ${OTTO.forest}` : 'none', outlineOffset: 2 }}>
              <TileComponent tile={tileFromCode(code, `pick_${i}`)} size="lg" selected={picked.includes(i)} interactive
                selectedColor={result === null ? OTTO.navy : result ? OTTO.forest : OTTO.walnut} />
            </button>
          );
        })}
      </div>
      {!single && result !== true && (
        <button onClick={() => check(picked)} disabled={picked.length === 0} className={`${BTN} self-start`}
          style={picked.length ? QUIET : DISABLED}>
          Check
        </button>
      )}
      {result !== null && <Feedback ok={result} text={step.explain} />}
      {result === false && <p style={SMALL}>The right tiles are outlined in green. {single ? '' : 'Change your picks and check again, or continue.'}</p>}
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
      <div className="flex flex-col gap-4">
        <h2 style={H2}>{score} of {qs.length} right</h2>
        <p style={BODY}>{score === qs.length ? 'All of it stuck.' : 'The ones you missed come back next time you review.'}</p>
        <button onClick={onDone} className={BTN} style={PRIMARY}>Back to lessons</button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <QuizView key={at} step={qs[at]} label={`Quick review · ${at + 1} of ${qs.length}`}
        onAnswered={ok => { setAnswered(true); if (ok) setScore(s => s + 1); }} />
      <button onClick={() => { setAt(at + 1); setAnswered(false); }} disabled={!answered} className={BTN}
        style={answered ? PRIMARY : DISABLED}>
        {at + 1 === qs.length ? 'See score' : 'Next'}
      </button>
    </div>
  );
}

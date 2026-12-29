import React, { useState } from 'react';
import { ACTIVE_CARD } from '../cards';
import { PRESSED, QUIET, DISABLED } from '../otto';
import { TileKey } from './TileKey';
import { TablePanel } from './TablePanel';

// ─── Theme Colors ──────────────────────────────────────────
const C = {
  navy: '#1a2137',
  terracotta: '#af6b4f',
  green: '#163224',
  cream: '#fffaf0',
  warmGray: '#694131',
  lightCream: '#f5eddf',
  sage: '#694131',
};

// Suit display colors (same colour = same suit)
export const SUIT_COLORS = {
  g: '#163224',   // green suit
  r: '#694131',   // red suit
  b: '#1a2137',   // blue suit
  n: '#1a2137',   // neutral (flowers, winds, dragons, default)
  o: '#694131',   // operator (+, =)
};

// ─── Data Types ────────────────────────────────────────────
type TC = 'g' | 'r' | 'b' | 'n' | 'o';

// Suit background tints for token chips
const SUIT_BG: Record<TC, { bg: string; border: string }> = {
  g: { bg: 'rgba(22,50,36,0.10)', border: 'rgba(22,50,36,0.2)' },
  r: { bg: 'rgba(213,168,150,0.35)', border: 'rgba(105,65,49,0.2)' },
  b: { bg: 'rgba(26,33,55,0.08)', border: 'rgba(26,33,55,0.2)' },
  n: { bg: '#f5eddf', border: 'rgba(26,33,55,0.12)' },
  o: { bg: 'transparent', border: 'transparent' },
};

interface Tok { t: string; c: TC }

interface HandPattern { tokens: Tok[] }

interface HandDef {
  patterns: HandPattern[];
  desc: string;
  concealed: boolean;
  points: number;
}

interface Section {
  name: string;
  hands: HandDef[];
}

// Helper: parse compact token encoding "FFFF:n 2025:g 222:r 222:b"
function p(s: string): Tok[] {
  return s.split(' ').map(part => {
    const idx = part.lastIndexOf(':');
    return { t: part.slice(0, idx), c: part.slice(idx + 1) as TC };
  });
}

// Get pattern string (for plan matching)
function patternStr(patterns: HandPattern[]): string {
  return patterns.map(pat =>
    pat.tokens.filter(tk => tk.c !== 'o').map(tk => tk.t).join(' ')
  ).join(' -or- ');
}

// Get color-encoded string (for compact display)
function colorStr(patterns: HandPattern[]): string {
  return patterns.map(pat =>
    pat.tokens.map(tk => `${tk.t}:${tk.c}`).join(' ')
  ).join(' | ');
}

// ─── The active card, grouped into its printed sections ────

const SECTIONS: Section[] = (ACTIVE_CARD.sectionOrder ?? [...new Set(ACTIVE_CARD.hands.map(h => h.section))]).map(id => ({
  name: ACTIVE_CARD.sectionNames[id] ?? id,
  hands: ACTIVE_CARD.hands.filter(h => h.section === id).sort((x, y) => x.line - y.line).map(h => ({
    patterns: [{ tokens: p(h.variants[0]) }],
    desc: h.desc, concealed: h.concealed, points: h.points,
  })),
}));

// ─── Exports for GameBoard ─────────────────────────────────

export type PlanHand = {
  pattern: string;
  colorPattern: string;
  value: number;
  description: string;
  concealed?: boolean;
  category: string;
  planLabel: 'A' | 'B' | 'C';
};

// ─── Token Display Components ──────────────────────────────

function TokenSpan({ tok, size = 'normal' }: { tok: Tok; size?: 'normal' | 'compact' }) {
  const isOp = tok.c === 'o';
  const color = SUIT_COLORS[tok.c];
  const suitBg = SUIT_BG[tok.c];

  if (isOp) {
    return (
      <span
        style={{
          color: SUIT_COLORS.o,
          fontSize: '0.75rem',
          fontWeight: 600,
          fontFamily: "'Jost', sans-serif",
          padding: '0 1px',
        }}
      >
        {tok.t}
      </span>
    );
  }

  // Determine background based on token type
  let bg = suitBg.bg;
  let borderColor = suitBg.border;

  // Flowers get a special warm tint
  if (/^F+$/.test(tok.t)) {
    bg = '#e9dac2';
    borderColor = 'rgba(175,107,79,0.2)';
  }
  // Winds get a cool blue-gray tint
  else if (/^[NEWS]+$/.test(tok.t)) {
    bg = '#e9d8c4';
    borderColor = 'rgba(26,33,55,0.12)';
  }
  // Dragons: use suit color if colored, otherwise default green tint
  else if (/^D+$/.test(tok.t) && tok.c === 'n') {
    bg = '#e9dac2';
    borderColor = 'rgba(22,50,36,0.2)';
  }

  const isCompact = size === 'compact';

  return (
    <span
      style={{
        display: 'inline-block',
        padding: isCompact ? '0 3px' : '1px 5px',
        borderRadius: 3,
        background: bg,
        color,
        border: `1px solid ${borderColor}`,
        fontFamily: "'Jost', sans-serif",
        fontWeight: 700,
        fontSize: '0.75rem',

        lineHeight: isCompact ? 1.3 : 1.5,
      }}
    >
      {tok.t}
    </span>
  );
}

function PatternDisplay({ patterns }: { patterns: HandPattern[] }) {
  if (patterns.length === 1) {
    return (
      <div className="flex flex-wrap gap-0.5 items-center">
        {patterns[0].tokens.map((tk, i) => (
          <TokenSpan key={i} tok={tk} />
        ))}
      </div>
    );
  }

  // Multiple alternatives
  return (
    <div className="flex flex-col gap-1">
      {patterns.map((pat, pi) => (
        <div key={pi} className="flex flex-wrap gap-0.5 items-center">
          {pi > 0 && (
            <span
              style={{
                color: C.sage,
                fontSize: '0.75rem',
                fontWeight: 600,
                fontStyle: 'italic',
                marginRight: 2,
              }}
            >
              -or-
            </span>
          )}
          {pat.tokens.map((tk, ti) => (
            <TokenSpan key={ti} tok={tk} />
          ))}
        </div>
      ))}
    </div>
  );
}

// Compact version for the plan bar
export function PatternDisplayCompact({ pattern, colorPattern }: { pattern: string; colorPattern?: string }) {
  if (colorPattern) {
    const alternatives = colorPattern.split(' | ');
    if (alternatives.length === 1) {
      // Single pattern
      const tokens = p(alternatives[0]);
      return (
        <div className="flex flex-wrap gap-px items-center">
          {tokens.filter(tk => tk.c !== 'o').map((tk, i) => (
            <TokenSpan key={i} tok={tk} size="compact" />
          ))}
        </div>
      );
    }
    // Multiple alternatives — show all with "-or-" between them
    return (
      <div className="flex flex-col gap-0.5">
        {alternatives.map((alt, ai) => {
          const tokens = p(alt);
          return (
            <div key={ai} className="flex flex-wrap gap-px items-center">
              {ai > 0 && (
                <span
                  style={{
                    color: C.sage,
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    fontStyle: 'italic',
                    marginRight: 2,
                  }}
                >
                  -or-
                </span>
              )}
              {tokens.filter(tk => tk.c !== 'o').map((tk, i) => (
                <TokenSpan key={i} tok={tk} size="compact" />
              ))}
            </div>
          );
        })}
      </div>
    );
  }

  // Fallback: plain pattern string
  const parts = pattern.split(' ');
  return (
    <div className="flex flex-wrap gap-px items-center">
      {parts.map((part, i) => (
        <span
          key={i}
          className="px-1 py-px rounded"
          style={{
            background: C.lightCream,
            color: C.navy,
            fontFamily: "'Jost', sans-serif",
            fontWeight: 700,
            fontSize: '0.75rem',

            border: `1px solid ${C.navy}15`,
          }}
        >
          {part}
        </span>
      ))}
    </div>
  );
}

// ─── Section accent colors ─────────────────────────────────
// One quiet accent per section, in turn.
const ACCENT_CYCLE = ['#af6b4f', '#1a2137', '#c08a5c', '#694131', '#163224'];
const SECTION_ACCENTS: Record<string, string> = Object.fromEntries(SECTIONS.map((sec, i) => [sec.name, ACCENT_CYCLE[i % ACCENT_CYCLE.length]]));

// ─── Main Card Component ───────────────────────────────────

interface NMJLCardProps {
  isOpen: boolean;
  onClose: () => void;
  planHands: (PlanHand | null)[];
  onAddPlan: (hand: Omit<PlanHand, 'planLabel'>) => void;
  /** Takes a hand back off the plan bar, by its slot (0 = A). */
  onRemovePlan?: (slot: number) => void;
  playerBarHeight?: number;
  panelTop?: number;
}

export function NMJLCard({ isOpen, onClose, planHands, onAddPlan, onRemovePlan, playerBarHeight = 0, panelTop = 0 }: NMJLCardProps) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [showTileKey, setShowTileKey] = useState(false);

  if (!isOpen) return null;

  return (
    <TablePanel title="The OTTO card" subtitle={`${ACTIVE_CARD.hands.length} hands`} closeLabel="Close card" onClose={onClose} top={panelTop} bottom={playerBarHeight}>
        {/* Categories */}
        <div className="px-4 py-4">
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 pb-3" style={{ fontFamily: "'Jost', sans-serif", fontSize: 13, color: C.warmGray }}>
            <LegendSwatch label="Suit 1" color={SUIT_COLORS.g} />
            <LegendSwatch label="Suit 2" color={SUIT_COLORS.r} />
            <LegendSwatch label="Suit 3" color={SUIT_COLORS.b} />
            <span>C = concealed only</span>
            <span>Same color = same suit</span>
          </div>
          {/* Tile Key */}
          <div className="mb-2">
            <button
              onClick={() => setShowTileKey(v => !v)}
              aria-expanded={showTileKey}
              className="w-full flex items-center justify-between gap-4 px-4 min-h-[52px] rounded-[8px] transition-colors hover:bg-[#1a2137]/[0.04]"
              style={{ background: C.cream }}
            >
              <span style={{ fontFamily: "'Besley', serif", fontSize: 16, color: C.navy }}>Tile key</span>
              <span className="flex items-center gap-2" style={{ fontFamily: "'Besley', serif", fontSize: 14, color: C.warmGray, whiteSpace: 'nowrap' }}>
                {showTileKey ? 'Hide' : 'Which tile is which'}
                <Chevron open={showTileKey} />
              </span>
            </button>
            {showTileKey && (
              <div className="pt-3 pb-1">
                <TileKey showBlanks />
              </div>
            )}
          </div>

          {SECTIONS.map((section) => {
            const isExpanded = expandedCategory === section.name;
            const accent = SECTION_ACCENTS[section.name] || C.navy;

            return (
              <div key={section.name} className="mb-1">
                <button
                  onClick={() => setExpandedCategory(isExpanded ? null : section.name)}
                  aria-expanded={isExpanded}
                  className="w-full flex items-center justify-between gap-4 px-4 min-h-[52px] rounded-[8px] transition-colors hover:bg-[#1a2137]/[0.04]"
                  style={{ background: C.cream }}
                >
                  <span className="flex items-center gap-2.5 min-w-0" style={{ fontFamily: "'Besley', serif", fontSize: 16, color: C.navy }}>
                    <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0" style={{ background: accent }} />
                    <span className="truncate">{section.name}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0" style={{ fontFamily: "'Besley', serif", fontSize: 14, color: C.warmGray, whiteSpace: 'nowrap' }}>
                    {section.hands.length} hands
                    <Chevron open={isExpanded} />
                  </span>
                </button>

                {isExpanded && (
                  <div className="mt-1 space-y-1.5 px-2 py-2">
                    {section.hands.map((hand, hi) => {
                      const pStr = patternStr(hand.patterns);
                      const cStr = colorStr(hand.patterns);
                      const isAlreadyPlanned = planHands.some(
                        (ph) => ph !== null && ph.pattern === pStr && ph.category === section.name
                      );
                      const planSlotLabel = isAlreadyPlanned
                        ? planHands.find(ph => ph !== null && ph.pattern === pStr && ph.category === section.name)?.planLabel
                        : null;
                      const slotsAvailable = planHands.filter(ph => ph === null).length > 0;

                      return (
                        <div
                          key={hi}
                          className="flex flex-col gap-1.5 p-3 rounded-md"
                          style={{
                            background: isAlreadyPlanned ? 'rgba(213,168,150,0.28)' : 'rgba(255,250,240,0.6)',
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <PatternDisplay patterns={hand.patterns} />
                            <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                              {hand.concealed && (
                                <span
                                  className="px-1.5 py-0.5 rounded"
                                  style={{
                                    background: 'rgba(175,107,79,0.12)',
                                    color: '#694131',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,

                                  }}
                                >
                                  C
                                </span>
                              )}
                              <span style={{ fontFamily: "'Jost', sans-serif", fontSize: 13, color: C.navy, whiteSpace: 'nowrap' }}>
                                {hand.points} pts
                              </span>
                              {isAlreadyPlanned ? (
                                // Tap the badge to take the hand back off the plan bar.
                                <button
                                  onClick={() => {
                                    const slot = planHands.findIndex(ph => ph !== null && ph.pattern === pStr && ph.category === section.name);
                                    if (slot >= 0) onRemovePlan?.(slot);
                                  }}
                                  disabled={!onRemovePlan}
                                  className="px-3 min-h-[44px] rounded-[8px] flex items-center gap-1.5"
                                  style={{ ...PRESSED, fontSize: '0.875rem' }}
                                  title={`Remove from Plan ${planSlotLabel}`}
                                  aria-label={`Remove from Plan ${planSlotLabel}`}
                                >
                                  Plan {planSlotLabel}
                                  {onRemovePlan && <span aria-hidden="true" style={{ fontSize: '0.75rem', lineHeight: 1 }}>&times;</span>}
                                </button>
                              ) : (
                                <button
                                  onClick={() => {
                                    if (slotsAvailable) {
                                      onAddPlan({
                                        pattern: pStr,
                                        colorPattern: cStr,
                                        value: hand.points,
                                        description: hand.desc,
                                        concealed: hand.concealed,
                                        category: section.name,
                                      });
                                    }
                                  }}
                                  disabled={!slotsAvailable}
                                  className="px-3 min-h-[44px] rounded-[8px] transition-[filter] hover:brightness-[0.97]"
                                  style={{ ...(slotsAvailable ? QUIET : DISABLED), fontSize: '0.875rem' }}
                                  title={slotsAvailable ? 'Add to your plan bar' : 'All 3 plan slots are full'}
                                >
                                  + Plan
                                </button>
                              )}
                            </div>
                          </div>
                          {hand.desc && (
                            <p
                              style={{
                                color: C.warmGray,
                                fontFamily: "'Besley', serif",
                                fontSize: 13,
                                lineHeight: 1.45,
                              }}
                            >
                              {hand.desc}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Footer note */}
          <div
            className="mt-5 mb-2 px-2 text-center"
          >
            <p style={{ color: C.sage, fontFamily: "'Besley', serif", fontSize: 13, lineHeight: 1.55 }}>
              The OTTO card is an original card made for Online Table.
              <br />
              For club play, use the card your group plays with.
            </p>
          </div>
        </div>
    </TablePanel>
  );
}

// ─── Small Components ──────────────────────────────────────

function LegendSwatch({ label, color }: { label: string; color: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="inline-block w-3 h-3 rounded-sm" style={{ background: color }} />
      {label}
    </span>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"
      style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }}>
      <path d="M3 4.5L6 7.5L9 4.5" stroke="#694131" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

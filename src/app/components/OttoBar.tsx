import React from 'react';
import OttoMahjongMark from '../../imports/OttoMahjongMark';
import { OTTO } from '../otto';

// Gather's top bar, shared by every screen: navy, the real OTTO mark on the
// left, then a back link that names where it goes, and an optional right side.
// Tapping the mark goes home (Gather rule: the logo is always a way back).

interface OttoBarProps {
  /** Where the mark goes. Omit on the home screen. */
  onHome?: () => void;
  homeLabel?: string;
  /** "‹ Lessons" style back link. */
  back?: { label: string; onClick: () => void };
  /** Shown on the home screen beside the mark. */
  title?: string;
  right?: React.ReactNode;
}

export function OttoBar({ onHome, homeLabel = 'Home', back, title, right }: OttoBarProps) {
  const mark = (
    <span role="img" aria-label="Otto" className="block w-[30px] h-[30px]" style={{ ['--fill-0' as string]: OTTO.tint }}>
      <OttoMahjongMark />
    </span>
  );
  return (
    <div className="otto-bar shrink-0 flex items-center gap-3.5" style={{
      background: OTTO.navy,
      minHeight: 'calc(64px + env(safe-area-inset-top))',
      paddingTop: 'env(safe-area-inset-top)',
      paddingLeft: 'max(22px, env(safe-area-inset-left))',
      paddingRight: 'max(22px, env(safe-area-inset-right))',
    }}>
      {onHome ? (
        <button onClick={onHome} aria-label={homeLabel} className="min-w-[44px] min-h-[44px] flex items-center">{mark}</button>
      ) : mark}
      {title && <span style={{ fontFamily: OTTO.sans, fontSize: 15, color: OTTO.tint }}>{title}</span>}
      {back && (
        <button onClick={back.onClick} className="min-h-[44px] flex items-center gap-1.5 min-w-0" style={{ fontFamily: OTTO.sans, fontSize: 14, color: OTTO.ivory }}>
          <b aria-hidden style={{ fontWeight: 300, fontSize: 30, lineHeight: 1, color: OTTO.tint, marginTop: -3 }}>‹</b>
          <span className="truncate">{back.label}</span>
        </button>
      )}
      {right && <div className="ml-auto flex items-center gap-2">{right}</div>}
    </div>
  );
}

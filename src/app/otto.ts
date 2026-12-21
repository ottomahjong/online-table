import type React from 'react';

// OTTO design tokens and the three button looks (see the OTTO design rules).
// One primary per screen; everything else is a quiet tile or a text link.

export const OTTO = {
  navy: '#1a2137', ivory: '#f5eddf', paper: '#fffaf0', warm: '#e9dac2',
  night: '#0c101a', forest: '#163224', linen: '#e9d8c4',
  bronze: '#af6b4f', tint: '#d5a896', walnut: '#694131',
  dealerLight: '#d4a074', dealer: '#c08a5c',
  sans: "Jost, Futura, Arial, sans-serif",
  serif: "Besley, Georgia, serif",
} as const;

/** The dealer tile: the one bold thing on a screen. Navy text, no stroke, no shadow. */
export const PRIMARY: React.CSSProperties = {
  background: `linear-gradient(180deg, ${OTTO.dealerLight}, ${OTTO.dealer})`,
  color: OTTO.navy, border: 'none', boxShadow: 'none', fontFamily: OTTO.sans, fontWeight: 500,
};

/** Quiet tile on a light ground: navy at 8%. */
export const QUIET: React.CSSProperties = {
  background: 'rgba(26,33,55,0.08)', color: OTTO.navy, border: 'none', boxShadow: 'none', fontFamily: OTTO.sans, fontWeight: 500,
};

/** Quiet tile on a dark ground: ivory at about 10%. */
export const QUIET_DARK: React.CSSProperties = {
  background: 'rgba(245,237,223,0.10)', color: OTTO.ivory, border: 'none', boxShadow: 'none', fontFamily: OTTO.sans, fontWeight: 500,
};

/** A toggle that is on (e.g. Analyze open): solid navy. */
export const PRESSED: React.CSSProperties = {
  background: OTTO.navy, color: OTTO.paper, border: 'none', boxShadow: 'none', fontFamily: OTTO.sans, fontWeight: 500,
};

/** Disabled on a dark ground. */
export const DISABLED_DARK: React.CSSProperties = {
  background: 'rgba(245,237,223,0.06)', color: 'rgba(245,237,223,0.45)', border: 'none', boxShadow: 'none', fontFamily: OTTO.sans, fontWeight: 500, cursor: 'default',
};

/** Disabled on a light ground. */
export const DISABLED: React.CSSProperties = {
  background: 'rgba(26,33,55,0.05)', color: 'rgba(26,33,55,0.45)', border: 'none', boxShadow: 'none', fontFamily: OTTO.sans, fontWeight: 500, cursor: 'default',
};

/** Label text: Jost 400, 14px, sentence case. Walnut on light grounds, tint on dark. */
export const LABEL: React.CSSProperties = { fontFamily: OTTO.sans, fontWeight: 400, fontSize: '0.875rem', color: OTTO.walnut };
export const LABEL_DARK: React.CSSProperties = { ...LABEL, color: OTTO.tint };

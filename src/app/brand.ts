import type React from 'react';

/** OTTO brand guide values, shared with Gather (otto-gatherings styles/tokens.css). */
export const BRAND = {
  navy: '#1A2137', ivory: '#F5EDDF', paper: '#FFFAF0', warm: '#E9DAC2', night: '#0C101A',
  forest: '#163224', bronze: '#AF6B4F', tint: '#D5A896', walnut: '#694131', linen: '#E9D8C4',
  dealerLight: '#D4A074', dealer: '#C08A5C',
  sans: "'Jost', Futura, Arial, sans-serif",
  serif: "'Besley', Georgia, serif",
} as const;

/** Dealer-tile button: gradient face, no stroke, navy text. One per screen. */
export const PRIMARY_BUTTON: React.CSSProperties = {
  background: `linear-gradient(${BRAND.dealerLight}, ${BRAND.dealer})`,
  color: BRAND.navy,
  border: 0,
  fontFamily: BRAND.sans,
  fontWeight: 700,
  letterSpacing: '0.16em',
  textTransform: 'uppercase',
};

/** Quiet secondary: navy face, ivory text. */
export const SECONDARY_BUTTON: React.CSSProperties = {
  background: BRAND.navy,
  color: BRAND.ivory,
  border: 0,
  fontFamily: BRAND.sans,
  fontWeight: 700,
  letterSpacing: '0.16em',
  textTransform: 'uppercase',
};

/** Small label: Jost 400 12px, walnut, light tracking. */
export const LABEL: React.CSSProperties = {
  fontFamily: BRAND.sans, fontWeight: 400, fontSize: 12, letterSpacing: '0.06em',
  textTransform: 'uppercase', color: BRAND.walnut,
};

/** Display heading: Jost 300, sentence case. */
export const DISPLAY: React.CSSProperties = {
  fontFamily: BRAND.sans, fontWeight: 300, letterSpacing: '-0.01em', color: BRAND.navy, lineHeight: 1.1,
};

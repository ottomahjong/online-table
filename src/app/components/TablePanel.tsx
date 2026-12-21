import React, { useEffect } from 'react';

// One shell for every panel that opens over the table (NMJL card, Analyze).
// Phones: a sheet filling the felt, between the top bar and the rack, so the
// rack stays in view. Wider screens: the same sheet docked to the right side.
// Same navy header, same close button, same Escape key.
export function TablePanel({
  title, subtitle, right, onClose, closeLabel = 'Close', top, bottom, children, onMouseLeave, overlay,
}: {
  title: string;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  onClose: () => void;
  closeLabel?: string;
  top: number;
  bottom: number;
  children: React.ReactNode;
  onMouseLeave?: () => void;
  /** Drawn over the whole panel, e.g. a definition pop-up. */
  overlay?: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label={title}
      className="table-panel fixed z-50 flex flex-col inset-x-0 wide:left-auto wide:right-0 wide:w-[420px]"
      style={{
        top, bottom,
        background: '#fffaf0',
        boxShadow: '0 0 32px rgba(12,16,26,0.3)',
        fontFamily: "'Jost', sans-serif",
      }}
      onMouseLeave={onMouseLeave}
    >
      <div className="flex items-center justify-between gap-3 pl-5 pr-2 py-2 shrink-0" style={{ background: '#1a2137' }}>
        <div className="flex items-baseline gap-3 min-w-0">
          <h2 style={{ fontWeight: 300, fontSize: 26, lineHeight: 1.2, color: '#fffaf0' }}>{title}</h2>
          {subtitle && <span className="truncate" style={{ fontSize: 14, color: '#d5a896' }}>{subtitle}</span>}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {right}
          <button
            onClick={onClose}
            aria-label={closeLabel}
            className="w-11 h-11 flex items-center justify-center rounded-full transition-colors hover:bg-[#fffaf0]/10"
            style={{ color: '#fffaf0', fontSize: 28, fontWeight: 300, lineHeight: 1 }}
          >
            &times;
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">{children}</div>
      {overlay}
    </div>
  );
}

import React from 'react';
import { Tile as TileType } from '../types';
import { TileComponent } from './Tile';
import { TablePanel } from './TablePanel';

// The discards, large and sorted, in the same panel as the card and Analyze.
// Same tiles are stacked with a count, so "how many 5 Bams are gone?" is one look.
const SUIT_ORDER = { bam: 0, crak: 1, dot: 2 } as const;
const WIND_ORDER = { north: 0, east: 1, west: 2, south: 3 } as const;
const DRAGON_ORDER = { green: 0, red: 1, soap: 2 } as const;
const SPECIAL_ORDER = { flower: 0, joker: 1, blank: 2 } as const;

function keyOf(t: TileType): string {
  switch (t.type) {
    case 'suited': return `0-${SUIT_ORDER[t.suit]}-${t.value}`;
    case 'wind': return `1-${WIND_ORDER[t.direction]}`;
    case 'dragon': return `2-${DRAGON_ORDER[t.color]}`;
    case 'special': return `3-${SPECIAL_ORDER[t.specialType]}`;
  }
}

function nameOf(t: TileType): string {
  switch (t.type) {
    case 'suited': return `${t.value} ${t.suit.charAt(0).toUpperCase()}${t.suit.slice(1)}`;
    case 'wind': return `${t.direction.charAt(0).toUpperCase()}${t.direction.slice(1)} Wind`;
    case 'dragon': return t.color === 'soap' ? 'Soap' : `${t.color.charAt(0).toUpperCase()}${t.color.slice(1)} Dragon`;
    case 'special': return `${t.specialType.charAt(0).toUpperCase()}${t.specialType.slice(1)}`;
  }
}

export type ShownPlayer = { id: number | string; label: string; handCount: number; exposures: TileType[][] };

export function DiscardsPanel({ open, tiles, latest, players = [], onClose, top, bottom }: {
  open: boolean;
  players?: ShownPlayer[];
  tiles: TileType[];
  latest: TileType | null;
  onClose: () => void;
  top: number;
  bottom: number;
}) {
  if (!open) return null;
  const groups = new Map<string, TileType[]>();
  for (const t of tiles) {
    const k = keyOf(t);
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const sorted = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  const recent = tiles.slice(-4).reverse();

  return (
    <TablePanel title="On the table" subtitle="Tiles, larger" closeLabel="Close table view" onClose={onClose} top={top} bottom={bottom}>
      <div className="px-4 pt-4">
        {players.map(p => (
          <section key={p.id} className="pb-5">
            <div className="flex items-baseline justify-between px-1 pb-2">
              <span style={{ fontSize: 16, color: '#1a2137' }}>{p.label}</span>
              <span style={{ fontSize: 14, color: '#694131' }}>{p.handCount} in hand</span>
            </div>
            {p.exposures.length === 0 ? (
              <p className="px-1" style={{ fontFamily: "'Besley', serif", fontSize: 14, color: '#694131' }}>Nothing shown yet.</p>
            ) : (
              <div className="flex flex-wrap gap-3 px-1">
                {p.exposures.map((g, gi) => (
                  <div key={gi} className="flex gap-0.5 p-1 rounded-[8px]" style={{ background: 'rgba(26,33,55,0.06)' }}>
                    {g.map(t => <TileComponent key={t.id} tile={t} size="md" />)}
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
        <div className="flex items-baseline justify-between px-1 pb-2">
          <span style={{ fontSize: 16, color: '#1a2137' }}>Discards</span>
          <span style={{ fontSize: 14, color: '#694131' }}>{tiles.length} thrown</span>
        </div>
      </div>
      {tiles.length === 0 ? (
        <p className="px-5 pb-6" style={{ fontFamily: "'Besley', serif", fontSize: 15, color: '#694131' }}>Nothing has been thrown yet.</p>
      ) : (
        <div className="px-4 pb-4">
          <p className="px-1 pb-2" style={{ fontSize: 14, color: '#694131' }}>Latest first</p>
          <div className="flex gap-2 px-1 pb-5">
            {recent.map((t, i) => (
              <div key={t.id} style={{ opacity: i === 0 ? 1 : 0.75 }}>
                <TileComponent tile={t} size="md" />
              </div>
            ))}
          </div>
          <p className="px-1 pb-2" style={{ fontSize: 14, color: '#694131' }}>All, by tile</p>
          <div className="grid gap-x-3 gap-y-4 px-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))' }}>
            {sorted.map(([k, ts]) => (
              <div key={k} className="flex flex-col items-center gap-1" aria-label={`${nameOf(ts[0])}: ${ts.length}`}>
                <div style={{ outline: latest && ts.some(t => t.id === latest.id) ? '2px solid #d5a896' : 'none', outlineOffset: 2, borderRadius: 6 }}>
                  <TileComponent tile={ts[0]} size="md" />
                </div>
                <span style={{ fontSize: 13, color: '#1a2137', whiteSpace: 'nowrap' }}>×{ts.length}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </TablePanel>
  );
}

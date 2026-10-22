'use client';

import { useState } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import type { StorageCellSelection, StorageRack } from '@/lib/types';

export interface RackShape {
  id: string;
  code: string;
  name: string | null;
  levels: number;
  cells: number;
  color: string | null;
}

interface RackGridProps {
  rack: RackShape;
  selected?: { level: number; cell: number } | null;
  onSelect?: (level: number, cell: number) => void;
  compact?: boolean;
}

const DEFAULT_COLOR = '#116883';

export function safeRackColor(value: string | null) {
  return value && /^(?:#[0-9a-f]{3}|#[0-9a-f]{4}|#[0-9a-f]{6}|#[0-9a-f]{8})$/i.test(value)
    ? value
    : DEFAULT_COLOR;
}

function numbers(length: number) {
  return Array.from({ length }, (_, index) => index + 1);
}

/** Стеллаж в физической ориентации: верхняя полка сверху, первая полка внизу. */
export function RackGrid({ rack, selected, onSelect, compact = false }: RackGridProps) {
  const levels = numbers(rack.levels).reverse();
  const cells = numbers(rack.cells);
  const color = safeRackColor(rack.color);

  if (compact) {
    const dense = rack.levels > 10 || rack.cells > 10;
    return (
      <div
        aria-hidden="true"
        className="grid h-16 w-28 rounded-lg border-2 border-slate-400 bg-slate-300 p-1 shadow-inner"
        style={{
          gridTemplateColumns: `repeat(${rack.cells}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rack.levels}, minmax(0, 1fr))`,
          gap: dense ? '0.5px' : '1px',
        }}
      >
        {levels.flatMap(level => cells.map(cell => {
          const active = selected?.level === level && selected.cell === cell;
          return (
            <span
              key={`${level}-${cell}`}
              className="min-h-0 min-w-0 rounded-[1px] border border-slate-300"
              style={{ backgroundColor: active ? color : '#f8fafc' }}
            />
          );
        }))}
      </div>
    );
  }

  const minGridWidth = Math.max(260, rack.cells * 34 + 28);
  return (
    <div className="max-w-full overflow-x-auto overscroll-contain pb-1">
      <div style={{ minWidth: minGridWidth }}>
        <div className="mb-1 flex items-center justify-between pl-8 pr-1 text-[10px] text-gray-400">
          <span>↑ {rack.levels}</span>
          <span>→ {rack.cells}</span>
        </div>
        <div className="rounded-xl border-2 border-slate-400 bg-slate-300 p-1.5 shadow-inner">
          <div className="space-y-1">
            {levels.map(level => (
              <div key={level} className="flex items-center gap-1.5">
                <span className="w-5 shrink-0 text-right font-mono text-[10px] font-semibold tabular-nums text-gray-600">
                  {level}
                </span>
                <div
                  className="grid min-w-0 flex-1 gap-1"
                  style={{ gridTemplateColumns: `repeat(${rack.cells}, minmax(28px, 1fr))` }}
                >
                  {cells.map(cell => {
                    const active = selected?.level === level && selected.cell === cell;
                    const common = 'flex h-8 min-w-0 items-center justify-center rounded border font-mono text-[10px] font-semibold tabular-nums transition-colors';
                    if (!onSelect) {
                      return (
                        <span
                          key={cell}
                          className={`${common} border-slate-300 ${active ? 'text-white' : 'bg-white text-gray-400'}`}
                          style={active ? { backgroundColor: color, borderColor: color } : undefined}
                        >
                          {cell}
                        </span>
                      );
                    }
                    return (
                      <button
                        key={cell}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${rack.code}-${level}-${cell}`}
                        onClick={() => onSelect(level, cell)}
                        className={`${common} focus:outline-none focus:ring-2 focus:ring-offset-1 ${
                          active ? 'border-transparent text-white shadow-sm' : 'border-slate-300 bg-white text-gray-500 hover:border-slate-500 hover:bg-slate-50'
                        }`}
                        style={active ? { backgroundColor: color, boxShadow: `0 0 0 2px ${color}` } : undefined}
                      >
                        {cell}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1 grid grid-cols-2 gap-2 text-[10px] text-gray-400">
          <span>{rack.name ?? rack.code}</span>
          <span className="text-right">1 → {rack.cells}</span>
        </div>
      </div>
    </div>
  );
}

interface RackCellPickerProps {
  racks: StorageRack[];
  value: StorageCellSelection | null;
  onChange: (value: StorageCellSelection | null) => void;
  allowClear?: boolean;
}

export function RackCellPicker({ racks, value, onChange, allowClear = true }: RackCellPickerProps) {
  const { t } = useLang();
  const [activeRackId, setActiveRackId] = useState(value?.rackId ?? racks[0]?.id ?? '');

  if (racks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 py-5 text-center text-sm text-amber-700">
        {t('storage.noRacks')}
      </div>
    );
  }

  const rack = racks.find(item => item.id === activeRackId)
    ?? racks.find(item => item.id === value?.rackId)
    ?? racks[0];
  const selectedRack = value ? racks.find(item => item.id === value.rackId) : null;
  const selected = value?.rackId === rack.id ? { level: value.level, cell: value.cell } : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {racks.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveRackId(item.id)}
            className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
              rack.id === item.id
                ? 'border-indigo-400 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}
          >
            <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: safeRackColor(item.color) }} />
            <b className="font-mono">{item.code}</b>{item.name ? ` · ${item.name}` : ''}
          </button>
        ))}
        {allowClear && value && (
          <button type="button" onClick={() => onChange(null)} className="ml-auto text-xs text-red-500 hover:underline">
            {t('storage.clearLocation')}
          </button>
        )}
      </div>

      <RackGrid
        rack={rack}
        selected={selected}
        onSelect={(level, cell) => onChange({ rackId: rack.id, level, cell })}
      />

      <div className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
        {value && selectedRack ? (
          <>{t('storage.selectedLocation')}: <b className="font-mono text-gray-900">{selectedRack.code}-{value.level}-{value.cell}</b></>
        ) : t('storage.pickCellHint')}
      </div>
    </div>
  );
}

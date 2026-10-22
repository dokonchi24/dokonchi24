'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLang } from '@/components/providers/LangProvider';
import type { StorageLocation } from '@/lib/types';

interface RackLocationMapProps {
  location: StorageLocation;
}

interface PopupPosition {
  left: number;
  top: number;
  width: number;
}

const DEFAULT_RACK_COLOR = '#116883';

function rackColor(value: string | null) {
  return value && /^(?:#[0-9a-f]{3}|#[0-9a-f]{4}|#[0-9a-f]{6}|#[0-9a-f]{8})$/i.test(value)
    ? value
    : DEFAULT_RACK_COLOR;
}

function range(length: number) {
  return Array.from({ length }, (_, index) => index + 1);
}

/**
 * Физическая схема стеллажа: верхняя полка рисуется сверху, но номера идут снизу вверх;
 * ячейки в каждой полке идут слева направо.
 */
function RackGrid({ location, compact = false }: RackLocationMapProps & { compact?: boolean }) {
  const levels = range(location.rackLevels).reverse();
  const cells = range(location.rackCells);
  const color = rackColor(location.rackColor);

  if (compact) {
    const dense = location.rackLevels > 10 || location.rackCells > 10;
    return (
      <div
        aria-hidden="true"
        className="grid h-10 w-[76px] shrink-0 rounded border-2 border-slate-400 bg-slate-300 p-0.5 shadow-inner"
        style={{
          gridTemplateColumns: `repeat(${location.rackCells}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${location.rackLevels}, minmax(0, 1fr))`,
          gap: dense ? '0.5px' : '1px',
        }}
      >
        {levels.flatMap(level => cells.map(cell => {
          const active = level === location.level && cell === location.cell;
          return (
            <span
              key={`${level}-${cell}`}
              className="min-h-0 min-w-0 rounded-[1px] border border-slate-300"
              style={{
                backgroundColor: active ? color : '#f8fafc',
                boxShadow: active ? `0 0 0 1px ${color}` : undefined,
              }}
            />
          );
        }))}
      </div>
    );
  }

  const rowHeight = Math.max(12, Math.min(30, Math.floor(240 / location.rackLevels)));
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-3 pl-7 text-[10px] text-gray-400">
        <span>↑</span>
        <span>→</span>
      </div>
      <div className="rounded-lg border-2 border-slate-400 bg-slate-300 p-1.5 shadow-inner">
        <div className="space-y-0.5">
          {levels.map(level => (
            <div key={level} className="flex items-center gap-1.5">
              <span className="w-4 shrink-0 text-right font-mono text-[9px] font-semibold tabular-nums text-gray-500">
                {level}
              </span>
              <div
                className="grid min-w-0 flex-1 gap-0.5"
                style={{ gridTemplateColumns: `repeat(${location.rackCells}, minmax(0, 1fr))` }}
              >
                {cells.map(cell => {
                  const active = level === location.level && cell === location.cell;
                  return (
                    <span
                      key={cell}
                      title={`${location.rackCode}-${level}-${cell}`}
                      className="flex min-w-0 items-center justify-center rounded-[2px] border border-slate-300 bg-white font-mono text-[8px] font-bold text-white"
                      style={{
                        height: rowHeight,
                        backgroundColor: active ? color : '#ffffff',
                        boxShadow: active ? `0 0 0 2px ${color}` : undefined,
                      }}
                    >
                      {active ? '•' : ''}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1 flex gap-1.5 pl-[22px]">
        <span className="w-4 shrink-0" />
        <div
          className="grid min-w-0 flex-1 gap-0.5"
          style={{ gridTemplateColumns: `repeat(${location.rackCells}, minmax(0, 1fr))` }}
        >
          {cells.map(cell => (
            <span key={cell} className="text-center font-mono text-[8px] tabular-nums text-gray-500">
              {cell}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RackLocationMap({ location }: RackLocationMapProps) {
  const { t } = useLang();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const tooltipId = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [position, setPosition] = useState<PopupPosition | null>(null);
  const open = hovered || focused || pinned;

  useLayoutEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const anchor = buttonRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const margin = 12;
      const gap = 10;
      const width = Math.min(360, window.innerWidth - margin * 2);
      const popupHeight = popupRef.current?.getBoundingClientRect().height ?? 390;
      const roomOnRight = window.innerWidth - anchor.right;
      const idealLeft = roomOnRight >= width + gap ? anchor.right + gap : anchor.left - width - gap;
      const left = Math.max(margin, Math.min(idealLeft, window.innerWidth - width - margin));
      const top = Math.max(margin, Math.min(anchor.top, window.innerHeight - popupHeight - margin));
      setPosition({ left, top, width });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!pinned) return;
    const closeOutside = (event: PointerEvent) => {
      if (!buttonRef.current?.contains(event.target as Node)) setPinned(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPinned(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [pinned]);

  const popup = open ? createPortal(
    <div
      ref={popupRef}
      id={tooltipId}
      role="tooltip"
      className={`fixed z-[60] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-xl border border-gray-200 bg-white p-4 shadow-2xl ${
        pinned ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      style={{
        left: position?.left ?? -9999,
        top: position?.top ?? -9999,
        width: position?.width ?? 360,
      }}
    >
      <div className="mb-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">{t('storage.rack')}</div>
          <div className="truncate text-sm font-semibold text-gray-900">
            {location.rackCode}{location.rackName ? ` · ${location.rackName}` : ''}
          </div>
        </div>
        <span
          className="shrink-0 rounded-lg px-2.5 py-1 font-mono text-base font-bold tabular-nums text-white"
          style={{ backgroundColor: rackColor(location.rackColor) }}
        >
          {location.label}
        </span>
      </div>
      <RackGrid location={location} />
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-gray-50 px-2.5 py-2 text-gray-500">
          {t('storage.level')}: <b className="font-mono text-gray-900">{location.level}</b>
        </div>
        <div className="rounded-lg bg-gray-50 px-2.5 py-2 text-gray-500">
          {t('storage.cell')}: <b className="font-mono text-gray-900">{location.cell}</b>
        </div>
      </div>
      <p className="mt-2 text-[10px] leading-4 text-gray-400">{t('storage.directionHint')}</p>
    </div>,
    document.body
  ) : null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        aria-label={`${t('storage.location')}: ${location.label}`}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={event => {
          event.stopPropagation();
          setPinned(value => !value);
        }}
        className="flex min-w-[150px] items-center gap-2 rounded-lg p-1 text-left transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-300"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-base font-bold leading-5 tabular-nums text-gray-900">
            {location.label}
          </span>
          <span className="block max-w-[78px] truncate text-[10px] leading-4 text-gray-400">
            {location.rackName ?? `${t('storage.rack')} ${location.rackCode}`}
          </span>
        </span>
        <RackGrid location={location} compact />
      </button>
      {popup}
    </>
  );
}

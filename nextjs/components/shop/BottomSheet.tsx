'use client';

import { useRef, useState, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Подпись на ручке — видна и когда шторка опущена. */
  title: string;
}

/**
 * Шторка поверх карты. Тянется пальцем и переключается нажатием на ручку:
 * карта отвечает на «где это», список — на «куда идти», и оба видны сразу.
 */
export function BottomSheet({ children, title }: Props) {
  const [expanded, setExpanded] = useState(false);
  const dragStart = useRef<number | null>(null);

  function onPointerDown(event: React.PointerEvent) {
    dragStart.current = event.clientY;
  }

  function onPointerUp(event: React.PointerEvent) {
    const start = dragStart.current;
    dragStart.current = null;
    if (start == null) return;
    const delta = event.clientY - start;
    // короткое нажатие — переключаем, протяжка — по направлению
    if (Math.abs(delta) < 12) {
      setExpanded(value => !value);
      return;
    }
    setExpanded(delta < 0);
  }

  return (
    <div
      className={`fixed inset-x-0 bottom-14 z-30 mx-auto flex max-w-2xl flex-col rounded-t-2xl border-t border-gray-200 bg-white shadow-[0_-4px_16px_rgba(0,0,0,0.08)] transition-[height] duration-200 ${
        expanded ? 'h-[76vh]' : 'h-[40vh]'
      }`}
    >
      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        aria-expanded={expanded}
        className="flex w-full flex-col items-center gap-1.5 pt-2 pb-1 touch-none"
      >
        <span className="h-1 w-10 rounded-full bg-gray-300" />
        <span className="text-xs font-medium text-gray-500">{title}</span>
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        {children}
      </div>
    </div>
  );
}

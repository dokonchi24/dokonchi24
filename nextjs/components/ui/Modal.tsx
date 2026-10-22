'use client';

import { ReactNode, useEffect, useId } from 'react';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;

    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);

    // Несколько модалок могут существовать одновременно. Счётчик не даёт
    // первой закрывшейся модалке преждевременно разблокировать фон второй.
    const body = document.body;
    const lockCount = Number(body.dataset.modalLockCount ?? '0');
    if (lockCount === 0) {
      body.dataset.modalPreviousOverflow = body.style.overflow;
      body.style.overflow = 'hidden';
    }
    body.dataset.modalLockCount = String(lockCount + 1);

    return () => {
      document.removeEventListener('keydown', handler);
      const nextCount = Math.max(0, Number(body.dataset.modalLockCount ?? '1') - 1);
      if (nextCount === 0) {
        body.style.overflow = body.dataset.modalPreviousOverflow ?? '';
        delete body.dataset.modalLockCount;
        delete body.dataset.modalPreviousOverflow;
      } else {
        body.dataset.modalLockCount = String(nextCount);
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const sizes = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-6xl' };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative z-10 flex max-h-dvh w-full min-w-0 flex-col overflow-hidden bg-white shadow-xl',
          'rounded-t-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-xl',
          sizes[size]
        )}
      >
        <div className="flex flex-shrink-0 items-center justify-between gap-4 border-b border-gray-200 px-4 py-3 sm:px-6 sm:py-4">
          <h2 id={titleId} className="min-w-0 truncate text-base font-semibold text-gray-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-mr-2 inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-2xl leading-none text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            ×
          </button>
        </div>
        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

'use client';

import type { RefObject } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import { Modal } from '@/components/ui/Modal';
import { qty } from '@/lib/utils';
import type { WeightDraft } from '@/hooks/usePosCart';

interface WeightModalProps {
  draft: WeightDraft;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (input: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Модалка ввода веса/количества. Перенесена из PosPage. */
export function WeightModal({ draft: weightModal, inputRef: weightInputRef, onChange, onCancel, onConfirm: confirmWeight }: WeightModalProps) {
  const { t } = useLang();
  const isWeight = weightModal.item.productType === 'WEIGHT';
  const unit = weightModal.item.unit.toLowerCase();

  return (
    <Modal open onClose={onCancel} title={weightModal.item.name} size="sm">
      <div>
        <div className="mb-5 font-mono text-sm text-gray-400">
          {t('common.stock')}: {qty(weightModal.item.quantity)} {unit}
        </div>
        <label className="text-sm text-gray-500 mb-2 block">
          {t('products.quantity')} ({isWeight ? unit : t('products.pcs')}):
        </label>
        <input
          ref={weightInputRef}
          type="number"
          min={isWeight ? '0.001' : '1'}
          step={isWeight ? '0.001' : '1'}
          placeholder={isWeight ? `0.000 ${unit}` : '1'}
          value={weightModal.input}
          onChange={e => onChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') { e.preventDefault(); confirmWeight(); }
            if (e.key === 'Escape') { onCancel(); }
          }}
          className="w-full px-4 py-3 text-xl font-mono border-2 border-indigo-400 rounded-xl focus:outline-none focus:border-indigo-600 text-center"
        />
        <div className="flex gap-3 mt-5">
          <button
            onClick={onCancel}
            className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-medium hover:bg-gray-50"
          >
            {t('common.cancel')}
          </button>
          <button
            onClick={confirmWeight}
            className="flex-1 py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
          >
            {t('common.add')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

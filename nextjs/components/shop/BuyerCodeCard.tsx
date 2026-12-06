'use client';

import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { useLang } from '@/components/providers/LangProvider';
import { groupBuyerCode } from '@/lib/buyer-code';

/**
 * Код покупателя штрихкодом Code128. Кассир сканирует его с экрана телефона
 * тем же сканером, что уже лежит на прилавке, — телефон руками никто не
 * набирает. Рисует библиотека: самодельная таблица штрихов выглядит правдоподобно
 * для человека, но сканер её не прочитает, а вся механика держится на сканере.
 */
export function BuyerCodeCard({ code }: { code: string }) {
  const { t } = useLang();
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;
    JsBarcode(svgRef.current, code, {
      format: 'CODE128',
      width: 2,
      height: 88,
      displayValue: false,
      margin: 0,
      background: '#ffffff',
      lineColor: '#111827',
    });
  }, [code]);

  return (
    <div className="rounded-[14px] border border-gray-200 bg-white p-4">
      <div className="text-[13px] font-medium leading-[18px] text-gray-500">{t('profile.myCode')}</div>

      <div className="mt-3 overflow-x-auto">
        <svg ref={svgRef} className="mx-auto block" />
      </div>

      {/* цифры под штрихкодом: их можно продиктовать, если экран не читается */}
      <div className="mt-3 text-center font-mono text-[17px] font-semibold leading-6 tabular-nums text-gray-900">
        {groupBuyerCode(code)}
      </div>

      <p className="mt-4 text-[13px] leading-[18px] text-gray-600">{t('profile.myCodeHint')}</p>
      <p className="mt-1 text-[12px] leading-4 text-gray-400">{t('profile.myCodeAfter')}</p>
    </div>
  );
}

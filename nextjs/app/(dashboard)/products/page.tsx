'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useEngine } from '@/hooks/useEngine';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { BarcodeHint, ProductCatalogItem, StorageCellSelection, StorageRack } from '@/lib/types';
import { isOwnerOrManager } from '@/lib/auth';
import { money, qty } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { RackCellPicker } from '@/components/storage/RackCellPicker';

interface ProductForm {
  barcode: string;
  name: string;
  productType: string;
  unit: string;
  purchasePrice: string;
  salePrice: string;
  // Движок AUTO_PARTS
  brand: string;
  partNumber: string;
  fitment: string;
  shelf: string;
  crossNumbers: string; // по одному номеру на строку
  quickAccess: boolean;
}

interface ImportRow {
  barcode: string;
  name: string;
  productType: string;
  unit: string;
  purchasePrice: number;
  salePrice: number;
  initialStock: number;
  error?: string;
}

const emptyForm: ProductForm = {
  barcode: '', name: '', productType: 'PIECE', unit: 'PCS',
  purchasePrice: '0', salePrice: '0',
  brand: '', partNumber: '', fitment: '', shelf: '', crossNumbers: '', quickAccess: false,
};

export default function ProductsPage() {
  const { session } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();
  const engine = useEngine();

  const isParts = session?.storeEngine === 'AUTO_PARTS';
  const canManage = isOwnerOrManager(session);
  const [products, setProducts] = useState<ProductCatalogItem[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<'ALL' | 'QUICK' | 'NO_BARCODE'>('ALL');
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedProducts, setSelectedProducts] = useState<Record<string, string>>({});
  const [bulkArchiveModal, setBulkArchiveModal] = useState(false);
  const [bulkArchiveStep, setBulkArchiveStep] = useState<1 | 2>(1);
  const [bulkConfirmation, setBulkConfirmation] = useState('');
  const [bulkArchiving, setBulkArchiving] = useState(false);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const [productModal, setProductModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  /** Подсказка названия по штрихкоду из общей базы; null — ещё не спрашивали или нечего предложить. */
  const [barcodeHint, setBarcodeHint] = useState<BarcodeHint | null>(null);
  const [hintDismissed, setHintDismissed] = useState(false);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [racks, setRacks] = useState<StorageRack[]>([]);
  const [location, setLocation] = useState<StorageCellSelection | null>(null);

  const [stockModal, setStockModal] = useState(false);
  const [stockProductId, setStockProductId] = useState('');
  const [stockQty, setStockQty] = useState('');
  const [stockReason, setStockReason] = useState('');

  const [importModal, setImportModal] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[]>([]);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  const load = useCallback(async () => {
    if (!session?.accountId || !session?.storeId) return;
    setLoading(true);
    try {
      const result = await api.products.page(session.accountId, session.storeId, session.token, {
        query: search,
        mode,
        page: page - 1,
        size: PAGE_SIZE,
      });
      setProducts(result.items);
      setTotal(result.total);
      setTotalPages(Math.max(1, result.totalPages));
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [session, show, search, mode, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    if (!isParts || !session?.accountId || !session.storeId) return;
    let cancelled = false;
    api.storageRacks.list(session.accountId, session.storeId, session.token)
      .then(items => { if (!cancelled) setRacks(items); })
      .catch(err => { if (!cancelled) show((err as Error).message, 'error'); });
    return () => { cancelled = true; };
  }, [isParts, session, show]);
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const selectedIds = Object.keys(selectedProducts);
  const selectedCount = selectedIds.length;
  const selectedOnPage = products.filter(product => selectedProducts[product.id]).length;
  const allOnPageSelected = products.length > 0 && selectedOnPage === products.length;
  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selectedOnPage > 0 && !allOnPageSelected;
    }
  }, [selectedOnPage, allOnPageSelected]);

  function toggleSelected(product: ProductCatalogItem) {
    if (!selectedProducts[product.id] && selectedCount >= 100) {
      show(t('products.selectionLimit'), 'warning');
      return;
    }
    setSelectedProducts(current => {
      if (current[product.id]) {
        const next = { ...current };
        delete next[product.id];
        return next;
      }
      return { ...current, [product.id]: product.name };
    });
  }

  function toggleCurrentPage() {
    const unselectedOnPage = products.filter(product => !selectedProducts[product.id]).length;
    if (!allOnPageSelected && unselectedOnPage > 100 - selectedCount) {
      show(t('products.selectionLimit'), 'warning');
    }
    setSelectedProducts(current => {
      const next = { ...current };
      if (allOnPageSelected) {
        products.forEach(product => delete next[product.id]);
        return next;
      }
      let slots = 100 - Object.keys(next).length;
      products.forEach(product => {
        if (!next[product.id] && slots > 0) {
          next[product.id] = product.name;
          slots -= 1;
        }
      });
      return next;
    });
  }

  function openBulkArchive() {
    if (selectedCount === 0) return;
    setBulkArchiveStep(1);
    setBulkConfirmation('');
    setBulkArchiveModal(true);
  }

  async function archiveSelectedProducts() {
    if (!session?.accountId || !session.storeId || selectedCount === 0) return;
    const confirmationPhrase = `${t('products.confirmWord')} ${selectedCount}`;
    if (bulkConfirmation.trim() !== confirmationPhrase) return;
    setBulkArchiving(true);
    try {
      const result = await api.products.archiveBulk(
        session.accountId,
        session.storeId,
        selectedIds,
        selectedCount,
        session.token
      );
      show(`${result.archived} ${t('products.archived')}`, 'success');
      setSelectedProducts({});
      setBulkArchiveModal(false);
      if (page === 1) void load();
      else setPage(1);
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setBulkArchiving(false);
    }
  }

  // Штрихкод введён, названия ещё нет — спрашиваем общую базу, как его зовут соседи.
  useEffect(() => {
    const code = form.barcode.trim();
    const canAsk = productModal && !editId && !hintDismissed && !form.name.trim() && code.length >= 6;
    if (!session?.accountId || !session.storeId) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      if (!canAsk) {
        setBarcodeHint(null);
        return;
      }
      api.products.barcodeHint(session.accountId, session.storeId!, session.token, code)
        .then(found => { if (!cancelled) setBarcodeHint(found.name ? found : null); })
        .catch(() => { /* подсказка необязательна: молча обходимся без неё */ });
    }, 350);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [form.barcode, form.name, productModal, editId, hintDismissed, session]);

  function openAdd() {
    setForm(emptyForm);
    setLocation(null);
    setEditId(null);
    setBarcodeHint(null);
    setHintDismissed(false);
    setProductModal(true);
  }

  function openEdit(p: ProductCatalogItem) {
    setBarcodeHint(null);
    setHintDismissed(true);
    setForm({
      barcode: p.barcode ?? '',
      name: p.name,
      productType: p.productType,
      unit: p.unit,
      purchasePrice: String(p.purchasePrice),
      salePrice: String(p.salePrice),
      brand: p.brand ?? '',
      partNumber: p.partNumber ?? '',
      fitment: p.fitment ?? '',
      shelf: p.shelf ?? '',
      crossNumbers: (p.crossNumbers ?? []).join('\n'),
      quickAccess: p.quickAccess,
    });
    setLocation(p.location ? {
      rackId: p.location.rackId,
      level: p.location.level,
      cell: p.location.cell,
    } : null);
    setEditId(p.id);
    setProductModal(true);
  }

  function openStock(productId: string) {
    const s = products.find(i => i.id === productId);
    setStockProductId(productId);
    setStockQty(s ? String(s.quantity) : '0');
    setStockReason('');
    setStockModal(true);
  }

  async function saveProduct() {
    const effectiveBarcode = form.barcode.trim() || (isParts ? form.partNumber.trim() : '');
    if (!form.name) {
      show(t('products.required'), 'warning');
      return;
    }
    if (!session?.accountId || !session?.storeId) return;
    try {
      const payload = {
        barcode: effectiveBarcode,
        name: form.name.trim(),
        productType: form.productType,
        unit: form.unit,
        purchasePrice: parseFloat(form.purchasePrice) || 0,
        salePrice: parseFloat(form.salePrice) || 0,
        quickAccess: form.quickAccess || !effectiveBarcode,
        ...(isParts ? {
          brand: form.brand.trim() || undefined,
          partNumber: form.partNumber.trim() || undefined,
          fitment: form.fitment.trim() || undefined,
          shelf: form.shelf.trim() || undefined,
          crossNumbers: form.crossNumbers.split('\n').map(v => v.trim()).filter(Boolean),
          rackId: location?.rackId ?? null,
          level: location?.level ?? null,
          cell: location?.cell ?? null,
        } : {}),
      };
      if (editId) {
        await api.products.update(session.accountId, session.storeId, editId, session.token, payload);
        show(t('common.success'), 'success');
      } else {
        await api.products.create(session.accountId, session.storeId, session.token, payload);
        show(t('common.success'), 'success');
      }
      setProductModal(false);
      load();
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  async function archiveProduct(id: string) {
    if (!session?.accountId || !session?.storeId) return;
    if (!confirm(t('products.archiveConfirm'))) return;
    try {
      await api.products.remove(session.accountId, session.storeId, id, session.token);
      setSelectedProducts(current => {
        if (!current[id]) return current;
        const next = { ...current };
        delete next[id];
        return next;
      });
      show(t('common.success'), 'success');
      load();
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  async function toggleQuick(product: ProductCatalogItem) {
    if (!session?.accountId || !session.storeId || !canManage) return;
    if (!product.barcode && product.quickAccess) return;
    try {
      await api.products.setQuickAccess(
        session.accountId,
        session.storeId,
        product.id,
        session.token,
        !product.quickAccess
      );
      show(!product.quickAccess ? `⭐ ${t('products.quickTitle')}` : t('common.success'), 'success');
      load();
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  async function saveStock() {
    if (!session?.accountId || !session?.storeId) return;
    const q = parseFloat(stockQty);
    if (isNaN(q) || q < 0) { show(t('pos.invalidQuantity'), 'warning'); return; }
    try {
      await api.inventory.set(session.accountId, session.storeId, stockProductId, session.token, {
        quantity: q,
        reason: stockReason || 'Manual adjustment',
      });
      show(t('common.success'), 'success');
      setStockModal(false);
      load();
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  const currentPage = Math.min(page, totalPages);

  const productTypeOptions = [
    { value: 'PIECE', label: t('products.piece') },
    // Пустой раздел хуже отсутствующего: без весовых товаров тип не предлагаем
    ...(engine.features.weightProducts ? [{ value: 'WEIGHT', label: t('products.weight') }] : []),
  ];

  const unitOptions = [
    { value: 'PCS', label: t('products.pcs') },
    { value: 'KG', label: t('products.kg') },
    { value: 'G', label: t('products.g') },
    { value: 'L', label: t('products.l') },
  ];

  async function downloadTemplate() {
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.aoa_to_sheet([
      ['Shtrixkod', 'Nomi', 'Turi', 'Birlik', 'Kelish narxi', 'Sotuv narxi', 'Boshlang\'ich qoldiq'],
      ['1234567890', 'Coca-Cola 1L', 'dona', 'dona', 3500, 4500, 100],
      ['', "Go'sht", 'vazn', 'kg', 60000, 80000, 50],
      ['', 'Shakar', 'vazn', 'g', 8000, 12000, 5000],
      ['', 'Yog\'', 'vazn', 'l', 25000, 32000, 20],
      [],
      ['--- Qo\'llanma / Справка ---'],
      ['Turi (Тип):',   'dona = штучный',  'vazn = весовой'],
      ['Birlik (Ед.):',  'dona = шт',  'kg = кг',  'g = гр',  'l = л'],
      ['Boshlang\'ich qoldiq:', 'начальный остаток (если нет — оставьте 0)'],
    ]);
    ws['!cols'] = [{ wch: 14 }, { wch: 28 }, { wch: 10 }, { wch: 8 }, { wch: 14 }, { wch: 14 }, { wch: 22 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Tovarlar');
    XLSX.writeFile(wb, 'tovarlar-shablon.xlsx');
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const XLSX = await import('xlsx');
      const data = ev.target?.result;
      const wb = XLSX.read(data, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

      const TYPE_MAP: Record<string, string> = {
        'dona': 'PIECE', 'штучный': 'PIECE', 'штучное': 'PIECE', 'шт': 'PIECE',
        'piece': 'PIECE',
        'vazn': 'WEIGHT', 'весовой': 'WEIGHT', 'вес': 'WEIGHT', 'весовое': 'WEIGHT',
        'weight': 'WEIGHT',
      };
      const UNIT_MAP: Record<string, string> = {
        'dona': 'PCS', 'шт': 'PCS', 'штука': 'PCS', 'pcs': 'PCS',
        'kg': 'KG', 'кг': 'KG', 'килограмм': 'KG',
        'g': 'G', 'гр': 'G', 'г': 'G', 'грамм': 'G',
        'l': 'L', 'л': 'L', 'литр': 'L', 'litr': 'L',
      };

      const parsed: ImportRow[] = rows.map((row) => {
        const barcode = String(row['Shtrixkod'] ?? '').trim();
        const name = String(row['Nomi'] ?? '').trim();
        const rawType = String(row['Turi'] ?? '').trim().toLowerCase();
        const rawUnit = String(row['Birlik'] ?? '').trim().toLowerCase();
        const productType = TYPE_MAP[rawType] ?? rawType.toUpperCase();
        const unit = UNIT_MAP[rawUnit] ?? rawUnit.toUpperCase();
        const purchasePrice = parseFloat(String(row['Kelish narxi'] ?? '0')) || 0;
        const salePrice = parseFloat(String(row['Sotuv narxi'] ?? '0')) || 0;
        const initialStock = parseFloat(String(row["Boshlang'ich qoldiq"] ?? '0')) || 0;

        let error: string | undefined;
        if (!name) error = 'Nomi bo\'sh';
        else if (!['PIECE', 'WEIGHT'].includes(productType)) error = `Turi noto'g'ri: "${row['Turi']}" (dona yoki vazn)`;
        else if (!['PCS', 'KG', 'G', 'L'].includes(unit)) error = `Birlik noto'g'ri: "${row['Birlik']}" (dona, kg, g, l)`;

        return { barcode, name, productType, unit, purchasePrice, salePrice, initialStock, error };
      });

      setImportRows(parsed);
      setImportModal(true);
      e.target.value = '';
    };
    reader.readAsBinaryString(file);
  }

  async function confirmImport() {
    if (!session?.accountId) return;
    const validRows = importRows.filter(r => !r.error);
    if (!validRows.length) { show(t('products.noValid'), 'error'); return; }
    setImporting(true);
    try {
      const result = await api.products.bulkCreate(session.accountId, session.storeId, session.token, validRows);
      show(`✓ ${result.created} ${t('products.added')}${result.skipped ? `, ${result.skipped} ${t('products.skipped')}` : ''}`, 'success');
      setImportModal(false);
      setImportRows([]);
      load();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">{t('products.title')}</h1>
        {canManage && <div className="flex flex-wrap gap-2">
          <button
            onClick={downloadTemplate}
            className="px-4 py-2.5 text-sm font-medium border border-gray-300 rounded-xl text-gray-600 hover:bg-gray-50 transition-colors"
          >
            ⬇ {t('products.template')}
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 text-sm font-medium border border-indigo-300 rounded-xl text-indigo-600 hover:bg-indigo-50 transition-colors"
          >
            📥 Excel import
          </button>
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFileChange} />
          <Button onClick={openAdd}>{t('products.add')}</Button>
        </div>}
      </div>

      {engine.features.quickAccess && (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          <span className="mr-2 text-lg" aria-hidden="true">⭐</span>
          {t('products.quickHint')}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          placeholder={t('products.search')}
          value={searchInput}
          onChange={e => { setSearchInput(e.target.value); setPage(1); }}
          className="w-full sm:max-w-sm"
        />
        <div className="flex rounded-xl border border-gray-200 bg-white p-1">
          {([
            ['ALL', t('products.all')],
            ...(engine.features.quickAccess ? [['QUICK', `⭐ ${t('products.quick')}`] as const] : []),
            ['NO_BARCODE', t('products.noBarcode')],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => { setMode(value); setPage(1); }}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                mode === value ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {canManage && selectedCount > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm font-medium text-red-900">{t('products.selected')}: {selectedCount}</div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelectedProducts({})}>{t('products.clear')}</Button>
            <Button variant="danger" size="sm" onClick={openBulkArchive}>{t('products.archiveSelected')} ({selectedCount})</Button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-400">{t('common.loading')}</div>
        ) : (
          <table className="w-full text-base min-w-[760px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr className="text-left text-sm text-gray-500 uppercase tracking-widest">
                {canManage && (
                  <th className="w-12 px-4 py-4 font-medium">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleCurrentPage}
                      aria-label={`${t('products.selected')}: ${selectedOnPage}`}
                      className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </th>
                )}
                <th className="px-6 py-4 font-medium">{t('products.barcode')}</th>
                <th className="px-6 py-4 font-medium">{t('products.name')}</th>
                <th className="px-6 py-4 font-medium">{t('products.type')}</th>
                <th className="px-6 py-4 font-medium text-right">{t('products.purchasePrice')}</th>
                <th className="px-6 py-4 font-medium text-right">{t('products.salePrice')}</th>
                <th className="px-6 py-4 font-medium text-right">{t('products.stock')}</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {products.length === 0 ? (
                <tr><td colSpan={canManage ? 8 : 7} className="p-8 text-center text-gray-400 text-sm">{t('common.noData')}</td></tr>
              ) : products.map(p => {
                const stock = p.quantity;
                return (
                  <tr key={p.id} className={selectedProducts[p.id] ? 'bg-indigo-50/70 hover:bg-indigo-50' : 'hover:bg-gray-50'}>
                    {canManage && (
                      <td className="w-12 px-4 py-4">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedProducts[p.id])}
                          onChange={() => toggleSelected(p)}
                          aria-label={`${t('products.selected')}: ${p.name}`}
                          className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </td>
                    )}
                    <td className="px-6 py-4 font-mono text-sm text-gray-500">{p.barcode || '—'}</td>
                    <td className="px-6 py-4 font-medium text-gray-900">
                      <div className="flex items-center gap-2">
                        {!engine.features.quickAccess ? null : canManage ? (
                          <button
                            type="button"
                            onClick={() => toggleQuick(p)}
                            disabled={!p.barcode && p.quickAccess}
                            title={t('products.quickTitle')}
                            aria-label={`${t('products.quickTitle')}: ${p.name}`}
                            className={`text-xl leading-none transition-transform ${!p.barcode ? 'cursor-default text-amber-500' : p.quickAccess ? 'text-amber-500 hover:scale-110' : 'text-gray-300 hover:scale-110 hover:text-amber-400'}`}
                          >
                            {p.quickAccess ? '★' : '☆'}
                          </button>
                        ) : p.quickAccess ? <span title={t('products.quickTitle')}>★</span> : null}
                        <span>{p.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={p.productType === 'WEIGHT' ? 'blue' : 'default'}>
                        {p.productType === 'WEIGHT' ? t('products.weight') : t('products.piece')}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right text-gray-600">{money(p.purchasePrice)}</td>
                    <td className="px-6 py-4 text-right font-medium text-gray-900">{money(p.salePrice)}</td>
                    <td className="px-6 py-4 text-right">
                      <span className={stock <= 0 ? 'text-red-600 font-semibold' : stock <= 5 ? 'text-yellow-600 font-semibold' : 'text-gray-700'}>
                        {qty(stock, p.unit.toLowerCase())}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {canManage && <div className="flex gap-2 justify-end">
                        <button onClick={() => openStock(p.id)} className="text-sm text-indigo-600 hover:underline">{t('products.setStock')}</button>
                        <button onClick={() => openEdit(p)} className="text-sm text-gray-600 hover:underline">{t('products.edit')}</button>
                        <button onClick={() => archiveProduct(p.id)} className="text-sm text-red-500 hover:underline">{t('products.archive')}</button>
                      </div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {!loading && total > PAGE_SIZE && (
          <div className="flex flex-col gap-3 border-t border-gray-100 bg-gray-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span className="text-sm text-gray-500">
              {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, total)} / {total} {t('common.product').toLowerCase()}
            </span>
            <div className="flex max-w-full items-center gap-1 overflow-x-auto">
              <button
                onClick={() => setPage(1)}
                disabled={currentPage === 1}
                className="px-2.5 py-1.5 text-sm rounded-lg text-gray-500 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed"
              >«</button>
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 text-sm rounded-lg text-gray-500 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed"
              >‹</button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                .reduce<(number | '...')[]>((acc, p, i, arr) => {
                  if (i > 0 && (p as number) - (arr[i - 1] as number) > 1) acc.push('...');
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) =>
                  p === '...' ? (
                    <span key={`ellipsis-${i}`} className="px-2 text-gray-400 text-sm">…</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPage(p as number)}
                      className={`min-w-[32px] px-2.5 py-1.5 text-sm rounded-lg font-medium transition-colors ${
                        currentPage === p ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-200'
                      }`}
                    >{p}</button>
                  )
                )}

              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 text-sm rounded-lg text-gray-500 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed"
              >›</button>
              <button
                onClick={() => setPage(totalPages)}
                disabled={currentPage === totalPages}
                className="px-2.5 py-1.5 text-sm rounded-lg text-gray-500 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed"
              >»</button>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={bulkArchiveModal}
        onClose={() => { if (!bulkArchiving) setBulkArchiveModal(false); }}
        title={t('products.bulkTitle')}
        size="md"
      >
        {bulkArchiveStep === 1 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-900">
              <div className="font-semibold">{t('products.archiveSelected')}: {selectedCount}</div>
              <div className="mt-1">{t('products.bulkWarning')}</div>
            </div>
            <ul className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
              {Object.values(selectedProducts).slice(0, 12).map((name, index) => <li key={`${name}-${index}`}>• {name}</li>)}
              {selectedCount > 12 && <li className="font-medium text-gray-500">+ {selectedCount - 12} {t('products.more')}</li>}
            </ul>
            <div className="flex gap-3">
              <Button variant="danger" className="flex-1" onClick={() => setBulkArchiveStep(2)}>{t('products.continue')}</Button>
              <Button variant="secondary" className="flex-1" onClick={() => setBulkArchiveModal(false)}>{t('common.cancel')}</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-sm leading-6 text-gray-700">
              {t('products.typePhrase')}:
              <div className="mt-2 select-all rounded-lg bg-gray-100 px-3 py-2 font-mono font-semibold text-gray-900">{t('products.confirmWord')} {selectedCount}</div>
            </div>
            <Input
              value={bulkConfirmation}
              onChange={event => setBulkConfirmation(event.target.value)}
              placeholder={`${t('products.confirmWord')} ${selectedCount}`}
              autoFocus
              autoComplete="off"
            />
            <div className="flex gap-3">
              <Button
                variant="danger"
                className="flex-1"
                disabled={bulkArchiving || bulkConfirmation.trim() !== `${t('products.confirmWord')} ${selectedCount}`}
                onClick={archiveSelectedProducts}
              >
                {bulkArchiving ? t('common.loading') : `${t('products.archiveSelected')} (${selectedCount})`}
              </Button>
              <Button variant="secondary" className="flex-1" disabled={bulkArchiving} onClick={() => setBulkArchiveStep(1)}>{t('common.cancel')}</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Product modal */}
      <Modal open={productModal} onClose={() => setProductModal(false)} title={editId ? t('products.edit') : t('products.add')} size="lg">
        <div className="space-y-3">
          <Input
            label={t('products.barcode')}
            value={form.barcode}
            onChange={e => setForm(f => ({ ...f, barcode: e.target.value }))}
            placeholder={t('products.barcodeOptional')}
          />
          {barcodeHint?.name && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                {t('products.hintTitle')}
              </div>
              <div className="mt-1 text-[15px] font-semibold text-emerald-900">{barcodeHint.name}</div>
              <div className="text-xs text-emerald-600">
                {t('products.hintShops').replace('{n}', String(barcodeHint.storeCount))}
              </div>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setForm(f => ({ ...f, name: barcodeHint.name ?? '' }));
                    setBarcodeHint(null);
                  }}
                  className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white active:bg-emerald-700"
                >
                  {t('products.hintUse')}
                </button>
                <button
                  type="button"
                  onClick={() => { setHintDismissed(true); setBarcodeHint(null); }}
                  className="flex-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm font-bold text-emerald-700 active:bg-emerald-50"
                >
                  {t('products.hintSkip')}
                </button>
              </div>
            </div>
          )}
          <Input label={t('products.name')} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select label={t('products.type')} value={form.productType} onChange={e => setForm(f => ({ ...f, productType: e.target.value }))} options={productTypeOptions} />
            <Select label={t('products.unit')} value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} options={unitOptions} />
          </div>
          {engine.features.quickAccess && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
              <input
                type="checkbox"
                checked={form.quickAccess || !form.barcode.trim()}
                disabled={!form.barcode.trim()}
                onChange={e => setForm(f => ({ ...f, quickAccess: e.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                <span className="block text-sm font-medium text-gray-800">⭐ {t('products.quickTitle')}</span>
                <span className="mt-0.5 block text-xs text-gray-500">{t('products.quickHint')}</span>
              </span>
            </label>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label={t('products.purchasePrice')} type="number" min="0" value={form.purchasePrice} onChange={e => setForm(f => ({ ...f, purchasePrice: e.target.value }))} />
            <Input label={t('products.salePrice')} type="number" min="0" value={form.salePrice} onChange={e => setForm(f => ({ ...f, salePrice: e.target.value }))} />
          </div>
          {isParts && (
            <div className="space-y-3 border-t border-dashed border-gray-200 pt-3">
              <div className="text-xs font-mono uppercase tracking-widest text-indigo-500">{t('products.autoPart')}</div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label={t('products.brand')} value={form.brand} onChange={e => setForm(f => ({ ...f, brand: e.target.value }))} placeholder="GM / PMC / Lemforder" />
                <Input label={t('products.partNumber')} value={form.partNumber} onChange={e => setForm(f => ({ ...f, partNumber: e.target.value }))} placeholder="96FD-2001-AB" />
              </div>
              <Input label={t('products.fitment')} value={form.fitment} onChange={e => setForm(f => ({ ...f, fitment: e.target.value }))} placeholder="Nexia 2008-2016, Cobalt" />
              <div className="space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-gray-800">{t('storage.location')}</div>
                    {form.shelf && !location && (
                      <div className="mt-0.5 text-xs text-gray-400">
                        {t('storage.legacyHint')}: <span className="font-mono">{form.shelf}</span>
                      </div>
                    )}
                  </div>
                </div>
                <RackCellPicker racks={racks} value={location} onChange={setLocation} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium text-gray-700">{t('products.cross')}</label>
                <textarea
                  value={form.crossNumbers}
                  onChange={e => setForm(f => ({ ...f, crossNumbers: e.target.value }))}
                  rows={3}
                  placeholder={"96FD2001AB\n0K2A234300\nPMC PXCWB-101"}
                  className="block w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-base bg-white font-mono placeholder:text-gray-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </div>
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <Button onClick={saveProduct} className="flex-1">{t('products.save')}</Button>
            <Button variant="secondary" onClick={() => setProductModal(false)} className="flex-1">{t('products.cancel')}</Button>
          </div>
        </div>
      </Modal>

      {/* Stock modal */}
      <Modal open={stockModal} onClose={() => setStockModal(false)} title={t('products.setStock')} size="sm">
        <div className="space-y-3">
          <Input label={t('products.quantity')} type="number" min="0" step="0.001" value={stockQty} onChange={e => setStockQty(e.target.value)} autoFocus />
          <Input label={t('products.reason')} value={stockReason} onChange={e => setStockReason(e.target.value)} placeholder={t('products.inventory')} />
          <div className="flex gap-3 pt-2">
            <Button onClick={saveStock} className="flex-1">{t('common.save')}</Button>
            <Button variant="secondary" onClick={() => setStockModal(false)} className="flex-1">{t('common.cancel')}</Button>
          </div>
        </div>
      </Modal>

      {/* Import preview modal */}
      <Modal open={importModal} onClose={() => { setImportModal(false); setImportRows([]); }} title={t('products.importPreview')} size="lg">
        <div className="space-y-4">
          <div className="flex gap-4 text-sm">
            <span className="text-green-600 font-medium">✓ {importRows.filter(r => !r.error).length} {t('products.ready')}</span>
            {importRows.filter(r => r.error).length > 0 && (
              <span className="text-red-500 font-medium">✕ {importRows.filter(r => r.error).length} {t('products.errors')}</span>
            )}
          </div>

          <div className="max-h-96 overflow-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 sticky top-0">
                <tr className="text-left text-xs text-gray-500 uppercase tracking-widest">
                  <th className="px-4 py-3 font-medium">{t('products.barcode')}</th>
                  <th className="px-4 py-3 font-medium">{t('products.name')}</th>
                  <th className="px-4 py-3 font-medium">{t('products.type')}</th>
                  <th className="px-4 py-3 font-medium">{t('products.unit')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('products.purchasePrice')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('products.salePrice')}</th>
                  <th className="px-4 py-3 font-medium text-right">{t('products.stock')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {importRows.map((row, i) => (
                  <tr key={i} className={row.error ? 'bg-red-50' : 'hover:bg-gray-50'}>
                    <td className="px-4 py-3 text-gray-500">{row.barcode || '—'}</td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {row.name || '—'}
                      {row.error && <div className="text-xs text-red-500 mt-0.5">{row.error}</div>}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{row.productType}</td>
                    <td className="px-4 py-3 text-gray-600">{row.unit}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{money(row.purchasePrice)}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{money(row.salePrice)}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{row.initialStock > 0 ? row.initialStock : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex gap-3">
            <Button
              onClick={confirmImport}
              disabled={importing || importRows.filter(r => !r.error).length === 0}
              className="flex-1"
            >
              {importing ? 'Yuklanmoqda...' : `${importRows.filter(r => !r.error).length} ta tovar qo'shish`}
            </Button>
            <Button variant="secondary" onClick={() => { setImportModal(false); setImportRows([]); }} className="flex-1">
              Bekor
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

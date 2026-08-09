'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { ProductCatalogItem } from '@/lib/types';
import { isOwnerOrManager } from '@/lib/auth';
import { money, qty } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';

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
  const { t, lang } = useLang();
  const copy = {
    uz: { template: 'Shablon', autoPart: 'Avto-ehtiyot qism', brand: 'Brend', partNumber: 'Artikul', fitment: "Mashina (qo'llanishi)", shelf: 'Polka / joy', cross: 'Kross-nomerlar (analoglar) — har birini yangi qatorga', inventory: 'Inventarizatsiya', importPreview: "Excel import — ko'rib chiqish", ready: 'ta tayyor', errors: 'ta xato', archiveConfirm: 'Arxivlashni tasdiqlaysizmi?', required: 'Tovar nomini kiriting', noValid: "Hech qanday to'g'ri qator yo'q", added: "ta tovar qo'shildi", skipped: "ta o'tkazib yuborildi", quick: 'Tezkor', quickTitle: 'Kassada tezkor tugma sifatida ko‘rsatish', quickHint: "Shtrixkodsiz tovarlar avtomatik ravishda tezkor bo'ladi. Kassada faqat ⭐ bilan belgilangan tovarlar doimiy ko'rinadi.", all: 'Barcha', noBarcode: 'Shtrixkodsiz', barcodeOptional: "Ixtiyoriy — shtrixkod bo'lmasa bo'sh qoldiring", selected: 'Tanlandi', clear: 'Tanlovni bekor qilish', archiveSelected: 'Tanlanganlarni arxivlash', bulkTitle: 'Tovarlarni arxivlash', bulkWarning: "Tanlangan tovarlar kassadan va faol ro'yxatdan yo'qoladi. Oldingi savdo tarixi saqlanadi.", continue: 'Davom etish', typePhrase: 'Tasdiqlash uchun aynan shu iborani kiriting', archived: 'ta tovar arxivlandi', more: 'yana', selectionLimit: "Bir martada ko'pi bilan 100 ta tovarni tanlash mumkin.", confirmWord: 'ARXIV' },
    ru: { template: 'Шаблон', autoPart: 'Автозапчасть', brand: 'Бренд', partNumber: 'Артикул', fitment: 'Применимость к автомобилю', shelf: 'Полка / место', cross: 'Кросс-номера (аналоги) — каждый с новой строки', inventory: 'Инвентаризация', importPreview: 'Предпросмотр импорта Excel', ready: 'готово', errors: 'ошибок', archiveConfirm: 'Переместить товар в архив?', required: 'Введите название товара', noValid: 'Нет корректных строк', added: 'товаров добавлено', skipped: 'пропущено', quick: 'Быстрые', quickTitle: 'Показывать быстрой кнопкой на кассе', quickHint: 'Товары без штрихкода закрепляются автоматически. На кассе постоянно видны только позиции со ⭐.', all: 'Все', noBarcode: 'Без штрихкода', barcodeOptional: 'Необязательно — оставьте пустым, если штрихкода нет', selected: 'Выбрано', clear: 'Снять выделение', archiveSelected: 'Архивировать выбранные', bulkTitle: 'Архивирование товаров', bulkWarning: 'Выбранные товары исчезнут из кассы и активного списка. История прошлых продаж сохранится.', continue: 'Продолжить', typePhrase: 'Для подтверждения введите эту фразу без изменений', archived: 'товаров перемещено в архив', more: 'ещё', selectionLimit: 'За один раз можно выбрать не более 100 товаров.', confirmWord: 'АРХИВ' },
    en: { template: 'Template', autoPart: 'Auto part', brand: 'Brand', partNumber: 'Part number', fitment: 'Vehicle fitment', shelf: 'Shelf / location', cross: 'Cross-reference numbers — one per line', inventory: 'Stocktake', importPreview: 'Excel import preview', ready: 'ready', errors: 'errors', archiveConfirm: 'Archive this product?', required: 'Enter a product name', noValid: 'No valid rows found', added: 'products added', skipped: 'skipped', quick: 'Quick', quickTitle: 'Show as a quick button at checkout', quickHint: 'Products without a barcode are pinned automatically. Only starred products stay visible at checkout.', all: 'All', noBarcode: 'No barcode', barcodeOptional: 'Optional — leave empty when the product has no barcode', selected: 'Selected', clear: 'Clear selection', archiveSelected: 'Archive selected', bulkTitle: 'Archive products', bulkWarning: 'Selected products will disappear from checkout and the active catalog. Previous sales history will be preserved.', continue: 'Continue', typePhrase: 'Enter this exact phrase to confirm', archived: 'products archived', more: 'more', selectionLimit: 'You can select up to 100 products at a time.', confirmWord: 'ARCHIVE' },
  }[lang];
  const { show } = useNotice();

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
  const [form, setForm] = useState<ProductForm>(emptyForm);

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
      show(copy.selectionLimit, 'warning');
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
      show(copy.selectionLimit, 'warning');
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
    const confirmationPhrase = `${copy.confirmWord} ${selectedCount}`;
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
      show(`${result.archived} ${copy.archived}`, 'success');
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

  function openAdd() {
    setForm(emptyForm);
    setEditId(null);
    setProductModal(true);
  }

  function openEdit(p: ProductCatalogItem) {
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
      show(copy.required, 'warning');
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
    if (!confirm(copy.archiveConfirm)) return;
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
      show(!product.quickAccess ? `⭐ ${copy.quickTitle}` : t('common.success'), 'success');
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
    { value: 'WEIGHT', label: t('products.weight') },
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
    if (!validRows.length) { show(copy.noValid, 'error'); return; }
    setImporting(true);
    try {
      const result = await api.products.bulkCreate(session.accountId, session.storeId, session.token, validRows);
      show(`✓ ${result.created} ${copy.added}${result.skipped ? `, ${result.skipped} ${copy.skipped}` : ''}`, 'success');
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
            ⬇ {copy.template}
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

      <div className="rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
        <span className="mr-2 text-lg" aria-hidden="true">⭐</span>
        {copy.quickHint}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          placeholder={t('products.search')}
          value={searchInput}
          onChange={e => { setSearchInput(e.target.value); setPage(1); }}
          className="w-full sm:max-w-sm"
        />
        <div className="flex rounded-xl border border-gray-200 bg-white p-1">
          {([
            ['ALL', copy.all],
            ['QUICK', `⭐ ${copy.quick}`],
            ['NO_BARCODE', copy.noBarcode],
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
          <div className="text-sm font-medium text-red-900">{copy.selected}: {selectedCount}</div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelectedProducts({})}>{copy.clear}</Button>
            <Button variant="danger" size="sm" onClick={openBulkArchive}>{copy.archiveSelected} ({selectedCount})</Button>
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
                      aria-label={`${copy.selected}: ${selectedOnPage}`}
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
                          aria-label={`${copy.selected}: ${p.name}`}
                          className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </td>
                    )}
                    <td className="px-6 py-4 font-mono text-sm text-gray-500">{p.barcode || '—'}</td>
                    <td className="px-6 py-4 font-medium text-gray-900">
                      <div className="flex items-center gap-2">
                        {canManage ? (
                          <button
                            type="button"
                            onClick={() => toggleQuick(p)}
                            disabled={!p.barcode && p.quickAccess}
                            title={copy.quickTitle}
                            aria-label={`${copy.quickTitle}: ${p.name}`}
                            className={`text-xl leading-none transition-transform ${!p.barcode ? 'cursor-default text-amber-500' : p.quickAccess ? 'text-amber-500 hover:scale-110' : 'text-gray-300 hover:scale-110 hover:text-amber-400'}`}
                          >
                            {p.quickAccess ? '★' : '☆'}
                          </button>
                        ) : p.quickAccess ? <span title={copy.quickTitle}>★</span> : null}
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
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50">
            <span className="text-sm text-gray-500">
              {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, total)} / {total} {t('common.product').toLowerCase()}
            </span>
            <div className="flex items-center gap-1">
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
        title={copy.bulkTitle}
        size="md"
      >
        {bulkArchiveStep === 1 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-900">
              <div className="font-semibold">{copy.archiveSelected}: {selectedCount}</div>
              <div className="mt-1">{copy.bulkWarning}</div>
            </div>
            <ul className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
              {Object.values(selectedProducts).slice(0, 12).map((name, index) => <li key={`${name}-${index}`}>• {name}</li>)}
              {selectedCount > 12 && <li className="font-medium text-gray-500">+ {selectedCount - 12} {copy.more}</li>}
            </ul>
            <div className="flex gap-3">
              <Button variant="danger" className="flex-1" onClick={() => setBulkArchiveStep(2)}>{copy.continue}</Button>
              <Button variant="secondary" className="flex-1" onClick={() => setBulkArchiveModal(false)}>{t('common.cancel')}</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-sm leading-6 text-gray-700">
              {copy.typePhrase}:
              <div className="mt-2 select-all rounded-lg bg-gray-100 px-3 py-2 font-mono font-semibold text-gray-900">{copy.confirmWord} {selectedCount}</div>
            </div>
            <Input
              value={bulkConfirmation}
              onChange={event => setBulkConfirmation(event.target.value)}
              placeholder={`${copy.confirmWord} ${selectedCount}`}
              autoFocus
              autoComplete="off"
            />
            <div className="flex gap-3">
              <Button
                variant="danger"
                className="flex-1"
                disabled={bulkArchiving || bulkConfirmation.trim() !== `${copy.confirmWord} ${selectedCount}`}
                onClick={archiveSelectedProducts}
              >
                {bulkArchiving ? t('common.loading') : `${copy.archiveSelected} (${selectedCount})`}
              </Button>
              <Button variant="secondary" className="flex-1" disabled={bulkArchiving} onClick={() => setBulkArchiveStep(1)}>{t('common.cancel')}</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Product modal */}
      <Modal open={productModal} onClose={() => setProductModal(false)} title={editId ? t('products.edit') : t('products.add')} size="md">
        <div className="space-y-3">
          <Input
            label={t('products.barcode')}
            value={form.barcode}
            onChange={e => setForm(f => ({ ...f, barcode: e.target.value }))}
            placeholder={copy.barcodeOptional}
          />
          <Input label={t('products.name')} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          <div className="grid grid-cols-2 gap-3">
            <Select label={t('products.type')} value={form.productType} onChange={e => setForm(f => ({ ...f, productType: e.target.value }))} options={productTypeOptions} />
            <Select label={t('products.unit')} value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} options={unitOptions} />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
            <input
              type="checkbox"
              checked={form.quickAccess || !form.barcode.trim()}
              disabled={!form.barcode.trim()}
              onChange={e => setForm(f => ({ ...f, quickAccess: e.target.checked }))}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>
              <span className="block text-sm font-medium text-gray-800">⭐ {copy.quickTitle}</span>
              <span className="mt-0.5 block text-xs text-gray-500">{copy.quickHint}</span>
            </span>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Input label={t('products.purchasePrice')} type="number" min="0" value={form.purchasePrice} onChange={e => setForm(f => ({ ...f, purchasePrice: e.target.value }))} />
            <Input label={t('products.salePrice')} type="number" min="0" value={form.salePrice} onChange={e => setForm(f => ({ ...f, salePrice: e.target.value }))} />
          </div>
          {isParts && (
            <div className="space-y-3 border-t border-dashed border-gray-200 pt-3">
              <div className="text-xs font-mono uppercase tracking-widest text-indigo-500">{copy.autoPart}</div>
              <div className="grid grid-cols-2 gap-3">
                <Input label={copy.brand} value={form.brand} onChange={e => setForm(f => ({ ...f, brand: e.target.value }))} placeholder="GM / PMC / Lemforder" />
                <Input label={copy.partNumber} value={form.partNumber} onChange={e => setForm(f => ({ ...f, partNumber: e.target.value }))} placeholder="96FD-2001-AB" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label={copy.fitment} value={form.fitment} onChange={e => setForm(f => ({ ...f, fitment: e.target.value }))} placeholder="Nexia 2008-2016, Cobalt" />
                <Input label={copy.shelf} value={form.shelf} onChange={e => setForm(f => ({ ...f, shelf: e.target.value }))} placeholder="A3-12" />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium text-gray-700">{copy.cross}</label>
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
          <Input label={t('products.reason')} value={stockReason} onChange={e => setStockReason(e.target.value)} placeholder={copy.inventory} />
          <div className="flex gap-3 pt-2">
            <Button onClick={saveStock} className="flex-1">{t('common.save')}</Button>
            <Button variant="secondary" onClick={() => setStockModal(false)} className="flex-1">{t('common.cancel')}</Button>
          </div>
        </div>
      </Modal>

      {/* Import preview modal */}
      <Modal open={importModal} onClose={() => { setImportModal(false); setImportRows([]); }} title={copy.importPreview} size="lg">
        <div className="space-y-4">
          <div className="flex gap-4 text-sm">
            <span className="text-green-600 font-medium">✓ {importRows.filter(r => !r.error).length} {copy.ready}</span>
            {importRows.filter(r => r.error).length > 0 && (
              <span className="text-red-500 font-medium">✕ {importRows.filter(r => r.error).length} {copy.errors}</span>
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

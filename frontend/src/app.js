import { PosApi, loadSettings, saveSettings } from './api.js';

const state = {
  settings: loadSettings(),
  stores: [],
  products: [],
  inventory: [],
  members: [],
  sales: [],
  expenses: [],
  cart: [],
  productDraftId: '',
  inventoryDraftProductId: '',
  importRows: [],
  importStats: null
};

const api = new PosApi(state.settings);

const viewTitles = {
  pos: 'Касса',
  products: 'Товары',
  members: 'Сотрудники',
  import: 'Импорт',
  sales: 'Продажи',
  expenses: 'Расходы',
  analytics: 'Аналитика',
  settings: 'Настройки'
};

const els = {
  authScreen: document.querySelector('#auth-screen'),
  appShell: document.querySelector('#app-shell'),
  tenantLabel: document.querySelector('#tenantLabel'),
  apiStatusDot: document.querySelector('#apiStatusDot'),
  apiStatusText: document.querySelector('#apiStatusText'),
  viewTitle: document.querySelector('#viewTitle'),
  notice: document.querySelector('#notice'),
  barcodeInput: document.querySelector('#barcodeInput'),
  productSearch: document.querySelector('#productSearch'),
  cartBody: document.querySelector('#cartBody'),
  productsBody: document.querySelector('#productsBody'),
  membersBody: document.querySelector('#membersBody'),
  importPreviewBody: document.querySelector('#importPreviewBody'),
  importSummary: document.querySelector('#importSummary'),
  importFile: document.querySelector('#importFile'),
  importText: document.querySelector('#importText'),
  parseImportButton: document.querySelector('#parseImportButton'),
  runImportButton: document.querySelector('#runImportButton'),
  salesBody: document.querySelector('#salesBody'),
  expensesBody: document.querySelector('#expensesBody'),
  cartTotal: document.querySelector('#cartTotal'),
  cartCount: document.querySelector('#cartCount'),
  inventoryCount: document.querySelector('#inventoryCount'),
  salesTotal: document.querySelector('#salesTotal'),
  paymentMethod: document.querySelector('#paymentMethod'),
  discountInput: document.querySelector('#discountInput'),
  metricSalesCount: document.querySelector('#metricSalesCount'),
  metricRevenue: document.querySelector('#metricRevenue'),
  metricProfit: document.querySelector('#metricProfit'),
  metricExpenses: document.querySelector('#metricExpenses'),
  lowStockList: document.querySelector('#lowStockList'),
  memberAccessHint: document.querySelector('#memberAccessHint'),
  memberForm: document.querySelector('#memberForm'),
  memberName: document.querySelector('#memberName'),
  memberEmail: document.querySelector('#memberEmail'),
  memberPassword: document.querySelector('#memberPassword'),
  memberRole: document.querySelector('#memberRole'),
  memberStoreId: document.querySelector('#memberStoreId'),
  apiBaseUrl: document.querySelector('#apiBaseUrl'),
  authState: document.querySelector('#authState'),
  authEmail: document.querySelector('#authEmail'),
  authPassword: document.querySelector('#authPassword'),
  ownerName: document.querySelector('#ownerName'),
  registerAccountName: document.querySelector('#registerAccountName'),
  registerStoreName: document.querySelector('#registerStoreName'),
  accountName: document.querySelector('#accountName'),
  storeSelect: document.querySelector('#storeSelect'),
  newStoreName: document.querySelector('#newStoreName'),
  accountId: document.querySelector('#accountId'),
  storeName: document.querySelector('#storeName'),
  storeId: document.querySelector('#storeId'),
  productForm: document.querySelector('#productForm'),
  productBarcode: document.querySelector('#productBarcode'),
  productName: document.querySelector('#productName'),
  productType: document.querySelector('#productType'),
  productUnit: document.querySelector('#productUnit'),
  productPurchasePrice: document.querySelector('#productPurchasePrice'),
  productSalePrice: document.querySelector('#productSalePrice'),
  saveProductButton: document.querySelector('#saveProductButton'),
  resetProductButton: document.querySelector('#resetProductButton'),
  inventoryForm: document.querySelector('#inventoryForm'),
  inventoryProductLabel: document.querySelector('#inventoryProductLabel'),
  inventoryQuantity: document.querySelector('#inventoryQuantity'),
  inventoryReason: document.querySelector('#inventoryReason')
};

function money(value) {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(Number(value) || 0);
}

function qty(value) {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 }).format(Number(value) || 0);
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function showNotice(message, type = 'info') {
  els.notice.textContent = message;
  els.notice.className = `notice ${type}`;
}

function hideNotice() {
  els.notice.className = 'notice hidden';
  els.notice.textContent = '';
}

function setApiStatus(kind, text) {
  els.apiStatusDot.className = `status-dot ${kind}`;
  els.apiStatusText.textContent = text;
}

function hasTenant() {
  return Boolean(
    state.settings.apiBaseUrl &&
    state.settings.authToken &&
    state.settings.accountId &&
    state.settings.storeId
  );
}

function canManageMembers() {
  return ['OWNER', 'ADMIN'].includes(String(state.settings.role || '').toUpperCase());
}

function canManageImports() {
  return ['OWNER', 'ADMIN'].includes(String(state.settings.role || '').toUpperCase());
}

function syncSettingsForm() {
  els.apiBaseUrl.value = state.settings.apiBaseUrl || 'http://localhost:5173';
  els.accountId.value = state.settings.accountId || '';
  els.accountName.value = state.settings.accountName || '';
  els.storeId.value = state.settings.storeId || '';
  els.storeName.value = state.settings.storeName || '';
  els.authState.textContent = state.settings.authToken
    ? `${state.settings.role || 'USER'} · ${state.settings.email || 'auth ok'}`
    : 'Требуется вход';
  const selectedStore = state.stores.find(store => store.id === state.settings.storeId);
  els.tenantLabel.textContent = selectedStore
    ? `${selectedStore.name}`
    : state.settings.storeName
      ? state.settings.storeName
      : state.settings.accountName
        ? state.settings.accountName
        : state.settings.storeId
          ? `Store ${state.settings.storeId.slice(0, 8)}`
          : 'Магазин не выбран';
  renderTenantSelectors();
}

function syncShellVisibility() {
  const authenticated = Boolean(state.settings.authToken);
  els.authScreen.classList.toggle('hidden', authenticated);
  els.appShell.classList.toggle('hidden', !authenticated);
}

function renderTenantSelectors() {
  els.storeSelect.innerHTML = [
    '<option value="">Выберите магазин</option>',
    ...state.stores.map(store => `<option value="${store.id}">${escapeHtml(store.name)}</option>`)
  ].join('');
  els.storeSelect.value = state.settings.storeId || '';

  els.memberStoreId.innerHTML = [
    '<option value="">Весь аккаунт</option>',
    ...state.stores.map(store => `<option value="${store.id}">${escapeHtml(store.name)}</option>`)
  ].join('');
}

function persistSettings(partial = {}) {
  state.settings = {
    ...state.settings,
    ...partial,
    apiBaseUrl: (partial.apiBaseUrl ?? state.settings.apiBaseUrl ?? '').trim().replace(/\/$/, ''),
    authToken: (partial.authToken ?? state.settings.authToken ?? '').trim(),
    accountId: (partial.accountId ?? state.settings.accountId ?? '').trim(),
    accountName: (partial.accountName ?? state.settings.accountName ?? '').trim(),
    storeId: (partial.storeId ?? state.settings.storeId ?? '').trim(),
    storeName: (partial.storeName ?? state.settings.storeName ?? '').trim(),
    role: (partial.role ?? state.settings.role ?? '').trim(),
    email: (partial.email ?? state.settings.email ?? '').trim(),
    name: (partial.name ?? state.settings.name ?? '').trim()
  };
  saveSettings(state.settings);
  api.updateSettings(state.settings);
  syncSettingsForm();
}

function switchView(view) {
  document.querySelectorAll('.nav-item').forEach(button => {
    button.classList.toggle('active', button.dataset.view === view);
  });
  document.querySelectorAll('.view').forEach(section => {
    section.classList.toggle('active', section.id === `view-${view}`);
  });
  els.viewTitle.textContent = viewTitles[view] || 'POS SaaS';

  if (view === 'pos') {
    setTimeout(() => els.barcodeInput.focus(), 50);
  }
}

function productByBarcode(barcode) {
  const normalized = String(barcode || '').trim();
  return state.products.find(product => String(product.barcode).trim() === normalized);
}

function stockByProductId(productId) {
  return state.inventory.find(item => item.productId === productId);
}

function productById(productId) {
  return state.products.find(product => product.id === productId);
}

function clearProductDraft() {
  state.productDraftId = '';
  els.productForm.reset();
  els.saveProductButton.textContent = 'Сохранить товар';
}

function renderMembers() {
  if (!canManageMembers()) {
    els.memberAccessHint.textContent = 'Только OWNER / ADMIN';
    els.membersBody.innerHTML = '<tr><td colspan="5" class="empty">У вашей роли нет доступа к сотрудникам</td></tr>';
    return;
  }

  els.memberAccessHint.textContent = state.settings.role || 'OWNER / ADMIN';
  if (!state.members?.length) {
    els.membersBody.innerHTML = '<tr><td colspan="5" class="empty">Сотрудники пока не добавлены</td></tr>';
    return;
  }

  els.membersBody.innerHTML = state.members.map(member => {
    const store = member.storeId ? state.stores.find(item => item.id === member.storeId) : null;
    return `
      <tr>
        <td><b>${escapeHtml(member.name)}</b></td>
        <td>${escapeHtml(member.email)}</td>
        <td>${escapeHtml(member.role)}</td>
        <td>${escapeHtml(store ? store.name : 'Весь аккаунт')}</td>
        <td>${escapeHtml(new Date(member.createdAt).toLocaleString('ru-RU'))}</td>
      </tr>
    `;
  }).join('');
}

function parseCsv(text) {
  const rows = [];
  const lines = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(line => line.trim().length > 0);
  if (!lines.length) return rows;

  const parseLine = line => {
    const cells = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      const next = line[i + 1];
      if (char === '"') {
        if (inQuotes && next === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = parseLine(lines[0]).map(header => header.trim());
  for (let i = 1; i < lines.length; i += 1) {
    const values = parseLine(lines[i]);
    const row = {};
    headers.forEach((header, index) => {
      row[header] = (values[index] || '').trim();
    });
    rows.push(row);
  }
  return rows;
}

function normalizeImportRows(rows) {
  const normalizeProductType = value => {
    const normalized = String(value || '').trim().toUpperCase();
    if (['WEIGHT', 'ВЕСОВОЙ', 'WEIGHTED'].includes(normalized)) return 'WEIGHT';
    return 'PIECE';
  };

  const normalizeUnit = value => {
    const normalized = String(value || '').trim().toUpperCase();
    if (['KG', 'КГ', 'KILO', 'KILOGRAM'].includes(normalized)) return 'KG';
    if (['G', 'Г', 'GRAM'].includes(normalized)) return 'G';
    if (['L', 'Л', 'LITER'].includes(normalized)) return 'L';
    return 'PCS';
  };

  return rows.map((row, index) => {
    const barcode = String(row.barcode || row.Barcode || row.штрихкод || '').trim();
    const name = String(row.name || row.Name || row.название || '').trim();
    const productType = normalizeProductType(row.productType || row.ProductType || row.type || row.тип);
    const unit = normalizeUnit(row.unit || row.Unit || row.единица || row.ед || row.measure);
    const purchasePrice = Number(String(row.purchasePrice ?? row.PurchasePrice ?? row.purchase ?? '0').replace(',', '.')) || 0;
    const salePrice = Number(String(row.salePrice ?? row.SalePrice ?? row.sale ?? '0').replace(',', '.')) || 0;
    const quantityRaw = String(row.quantity ?? row.Quantity ?? row.остаток ?? '').trim();
    const quantity = quantityRaw === '' ? null : (Number(quantityRaw.replace(',', '.')) || 0);

    return {
      index,
      barcode,
      name,
      productType,
      unit,
      purchasePrice,
      salePrice,
      quantity,
      raw: row,
      status: barcode && name ? 'готов' : 'нужно заполнить barcode и name'
    };
  });
}

function renderImportPreview() {
  if (!state.importRows.length) {
    els.importPreviewBody.innerHTML = '';
    els.importSummary.textContent = 'Пока ничего не загружено';
    els.runImportButton.disabled = true;
    return;
  }

  const ready = state.importRows.filter(row => row.barcode && row.name).length;
  const withStock = state.importRows.filter(row => row.quantity !== null && row.quantity > 0).length;
  els.importSummary.textContent = `${state.importRows.length} строк, ${ready} готовы, ${withStock} с остатком`;
  els.runImportButton.disabled = ready === 0 || !canManageImports();

  els.importPreviewBody.innerHTML = state.importRows.map(row => `
    <tr>
      <td>${escapeHtml(row.barcode || '—')}</td>
      <td>${escapeHtml(row.name || '—')}</td>
      <td class="num">${money(row.salePrice)}</td>
      <td class="num">${row.quantity === null ? '—' : qty(row.quantity)}</td>
      <td>${escapeHtml(row.status)}</td>
    </tr>
  `).join('');
}

function fillProductDraft(product) {
  state.productDraftId = product.id;
  els.productBarcode.value = product.barcode || '';
  els.productName.value = product.name || '';
  els.productType.value = product.productType || 'PIECE';
  els.productUnit.value = product.unit || 'PCS';
  els.productPurchasePrice.value = product.purchasePrice ?? 0;
  els.productSalePrice.value = product.salePrice ?? 0;
  els.saveProductButton.textContent = 'Обновить товар';
  switchView('products');
}

function fillInventoryDraft(productId) {
  const product = productById(productId);
  if (!product) {
    return;
  }
  const stock = stockByProductId(productId);
  state.inventoryDraftProductId = productId;
  els.inventoryProductLabel.value = `${product.barcode} · ${product.name}`;
  els.inventoryQuantity.value = stock ? stock.quantity : 0;
  els.inventoryReason.value = '';
  switchView('products');
  els.inventoryQuantity.focus();
}

function cartSubtotal() {
  return state.cart.reduce((sum, item) => sum + item.quantity * item.salePrice, 0);
}

function renderCart() {
  els.cartTotal.textContent = money(cartSubtotal());
  els.cartCount.textContent = state.cart.length;

  if (!state.cart.length) {
    els.cartBody.innerHTML = '<tr><td colspan="5" class="empty">Корзина пуста</td></tr>';
    return;
  }

  els.cartBody.innerHTML = state.cart.map(item => `
    <tr>
      <td>
        <b>${escapeHtml(item.name)}</b>
        <span class="subline">${escapeHtml(item.barcode)}</span>
      </td>
      <td class="num">
        <input class="qty-input" type="number" min="0.001" step="0.001" value="${item.quantity}" data-cart-product="${item.productId}">
      </td>
      <td class="num">${money(item.salePrice)}</td>
      <td class="num">${money(item.salePrice * item.quantity)}</td>
      <td class="num"><button class="mini-danger" data-remove-product="${item.productId}">Удалить</button></td>
    </tr>
  `).join('');
}

function renderProducts() {
  els.inventoryCount.textContent = state.inventory.length;
  const query = (els.productSearch.value || '').trim().toLowerCase();
  const rows = state.products
    .filter(product => {
      return !query ||
        String(product.name || '').toLowerCase().includes(query) ||
        String(product.barcode || '').toLowerCase().includes(query);
    })
    .map(product => {
      const stock = stockByProductId(product.id);
      return { ...product, quantity: stock ? stock.quantity : 0 };
    });

  if (!rows.length) {
    els.productsBody.innerHTML = '<tr><td colspan="6" class="empty">Нет товаров</td></tr>';
    return;
  }

  els.productsBody.innerHTML = rows.map(product => `
    <tr>
      <td>${escapeHtml(product.barcode)}</td>
      <td><b>${escapeHtml(product.name)}</b></td>
      <td>${escapeHtml(product.productType)} / ${escapeHtml(product.unit)}</td>
      <td class="num">${money(product.salePrice)}</td>
      <td class="num">${qty(product.quantity)}</td>
      <td class="num row-actions">
        <button class="mini-button" data-edit-product="${product.id}">Ред.</button>
        <button class="mini-button" data-set-stock="${product.id}">Ост.</button>
        <button class="mini-danger" data-archive-product="${product.id}">Архив</button>
      </td>
    </tr>
  `).join('');
}

function renderSales() {
  const total = state.sales.reduce((sum, sale) => sum + Number(sale.total || 0), 0);
  els.salesTotal.textContent = money(total);

  if (!state.sales.length) {
    els.salesBody.innerHTML = '<tr><td colspan="5" class="empty">Продаж пока нет</td></tr>';
    return;
  }

  els.salesBody.innerHTML = state.sales.map(sale => `
    <tr>
      <td>${escapeHtml(new Date(sale.createdAt).toLocaleString('ru-RU'))}</td>
      <td>${escapeHtml(String(sale.id).slice(0, 8))}</td>
      <td class="num">${money(sale.total)}</td>
      <td class="num">${money(sale.profit)}</td>
      <td>${escapeHtml(sale.paymentMethod)}</td>
    </tr>
  `).join('');
}

function renderExpenses() {
  if (!state.expenses.length) {
    els.expensesBody.innerHTML = '<tr><td colspan="4" class="empty">Расходов пока нет</td></tr>';
    return;
  }

  els.expensesBody.innerHTML = state.expenses.map(expense => `
    <tr>
      <td>${escapeHtml(new Date(expense.createdAt).toLocaleString('ru-RU'))}</td>
      <td>${escapeHtml(expense.description)}</td>
      <td>${escapeHtml(expense.category)}</td>
      <td class="num">${money(expense.amount)}</td>
    </tr>
  `).join('');
}

function renderAnalytics() {
  const revenue = state.sales.reduce((sum, sale) => sum + Number(sale.total || 0), 0);
  const profit = state.sales.reduce((sum, sale) => sum + Number(sale.profit || 0), 0);
  const expenses = state.expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const lowStock = state.inventory.filter(item => Number(item.quantity || 0) <= 5);

  els.metricSalesCount.textContent = state.sales.length;
  els.metricRevenue.textContent = money(revenue);
  els.metricProfit.textContent = money(profit - expenses);
  els.metricExpenses.textContent = money(expenses);

  els.lowStockList.innerHTML = lowStock.length
    ? lowStock.map(item => `<div><b>${escapeHtml(item.name)}</b><span>${qty(item.quantity)} ${escapeHtml(item.unit)}</span></div>`).join('')
    : '<p class="empty-block">Нет товаров с низким остатком</p>';
}

function renderAll() {
  syncSettingsForm();
  syncShellVisibility();
  renderCart();
  renderProducts();
  renderMembers();
  renderSales();
  renderExpenses();
  renderAnalytics();
}

async function refreshData() {
  if (!hasTenant()) {
    showNotice('Войдите в аккаунт и выберите магазин в настройках.', 'warning');
    switchView('settings');
    return;
  }

  hideNotice();
  setApiStatus('loading', 'Загрузка');
  try {
    const [products, inventory, sales, expenses] = await Promise.all([
      api.products(),
      api.inventory(),
      api.sales(),
      api.expenses()
    ]);
    state.products = products || [];
    state.inventory = inventory || [];
    state.sales = sales || [];
    state.expenses = expenses || [];
    renderImportPreview();
    if (canManageMembers()) {
      try {
        state.members = await api.members();
      } catch (memberError) {
        state.members = [];
        if ((memberError.message || '').includes('403')) {
          els.memberAccessHint.textContent = 'Нет доступа';
        }
      }
    } else {
      state.members = [];
    }
    if (state.productDraftId && !productById(state.productDraftId)) {
      clearProductDraft();
    }
    if (state.inventoryDraftProductId && !productById(state.inventoryDraftProductId)) {
      state.inventoryDraftProductId = '';
      els.inventoryProductLabel.value = '';
      els.inventoryQuantity.value = '';
      els.inventoryReason.value = '';
    }
    setApiStatus('ok', 'API подключен');
    renderAll();
  } catch (error) {
    setApiStatus('error', 'Ошибка API');
    showNotice(error.message, 'error');
  }
}

function readProductPayload() {
  return {
    barcode: els.productBarcode.value.trim(),
    name: els.productName.value.trim(),
    productType: els.productType.value,
    unit: els.productUnit.value,
    purchasePrice: Number(els.productPurchasePrice.value || 0),
    salePrice: Number(els.productSalePrice.value || 0)
  };
}

async function saveProduct() {
  if (!hasTenant()) {
    showNotice('Сначала выберите аккаунт и магазин.', 'warning');
    return;
  }

  const payload = readProductPayload();
  if (!payload.barcode || !payload.name) {
    showNotice('Заполните штрихкод и название.', 'warning');
    return;
  }

  try {
    if (state.productDraftId) {
      await api.updateProduct(state.productDraftId, payload);
      showNotice('Товар обновлен.', 'success');
    } else {
      await api.createProduct(payload);
      showNotice('Товар создан.', 'success');
    }
    clearProductDraft();
    await refreshData();
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

async function archiveProduct(productId) {
  try {
    await api.deleteProduct(productId);
    if (state.productDraftId === productId) {
      clearProductDraft();
    }
    if (state.inventoryDraftProductId === productId) {
      state.inventoryDraftProductId = '';
      els.inventoryProductLabel.value = '';
      els.inventoryQuantity.value = '';
      els.inventoryReason.value = '';
    }
    showNotice('Товар архивирован.', 'success');
    await refreshData();
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

async function saveInventory() {
  if (!state.inventoryDraftProductId) {
    showNotice('Сначала выберите товар в списке.', 'warning');
    return;
  }
  if (!hasTenant()) {
    showNotice('Сначала выберите аккаунт и магазин.', 'warning');
    return;
  }

  const quantity = Number(els.inventoryQuantity.value);
  if (Number.isNaN(quantity) || quantity < 0) {
    showNotice('Введите корректный остаток.', 'warning');
    return;
  }

  try {
    await api.setInventory(state.inventoryDraftProductId, {
      quantity,
      reason: els.inventoryReason.value.trim()
    });
    showNotice('Остаток сохранен.', 'success');
    await refreshData();
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

async function parseImportInput() {
  const text = els.importText.value.trim();
  let rows = [];

  if (els.importFile.files?.length) {
    const file = els.importFile.files[0];
    const fileText = await file.text();
    rows = parseCsv(fileText);
  } else if (text) {
    rows = parseCsv(text);
  }

  state.importRows = normalizeImportRows(rows);
  renderImportPreview();
  if (!state.importRows.length) {
    showNotice('CSV пустой или не распознан.', 'warning');
  } else {
    showNotice('CSV разобран. Проверьте preview перед импортом.', 'success');
  }
}

async function runImport() {
  if (!canManageImports()) {
    showNotice('Импорт доступен только OWNER / ADMIN.', 'error');
    return;
  }
  if (!hasTenant()) {
    showNotice('Сначала выберите аккаунт и магазин.', 'warning');
    return;
  }
  if (!state.importRows.length) {
    showNotice('Сначала разберите CSV.', 'warning');
    return;
  }

  const readyRows = state.importRows.filter(row => row.barcode && row.name);
  if (!readyRows.length) {
    showNotice('Нет готовых строк для импорта.', 'warning');
    return;
  }

  const barcodeMap = new Map(state.products.map(product => [String(product.barcode).trim(), product]));
  let created = 0;
  let updated = 0;
  let stockApplied = 0;

  for (const row of readyRows) {
    const payload = {
      barcode: row.barcode,
      name: row.name,
      productType: row.productType === 'WEIGHT' ? 'WEIGHT' : 'PIECE',
      unit: ['KG', 'G', 'L', 'PCS'].includes(row.unit) ? row.unit : 'PCS',
      purchasePrice: row.purchasePrice,
      salePrice: row.salePrice
    };

    const existing = barcodeMap.get(row.barcode);
    let product;
    if (existing) {
      product = await api.updateProduct(existing.id, payload);
      updated += 1;
    } else {
      product = await api.createProduct(payload);
      created += 1;
    }
    barcodeMap.set(row.barcode, product);

    if (row.quantity !== null) {
      await api.setInventory(product.id, { quantity: row.quantity, reason: 'CSV import' });
      stockApplied += 1;
    }
  }

  showNotice(`Импорт завершен: создано ${created}, обновлено ${updated}, остатков ${stockApplied}.`, 'success');
  state.importStats = { created, updated, stockApplied };
  await refreshData();
}

async function saveMember() {
  if (!canManageMembers()) {
    showNotice('У вашей роли нет доступа к сотрудникам.', 'error');
    return;
  }
  const payload = {
    name: els.memberName.value.trim(),
    email: els.memberEmail.value.trim(),
    password: els.memberPassword.value,
    role: els.memberRole.value,
    storeId: els.memberStoreId.value || null
  };

  if (!payload.name || !payload.email || !payload.password || !payload.role) {
    showNotice('Заполните имя, email, пароль и роль.', 'warning');
    return;
  }

  if (payload.role === 'CASHIER' && !payload.storeId) {
    showNotice('Для CASHIER нужно выбрать магазин.', 'warning');
    return;
  }

  try {
    await api.createMember(payload);
    els.memberForm.reset();
    els.memberStoreId.value = '';
    showNotice('Сотрудник добавлен.', 'success');
    await refreshData();
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

function applyAuthResponse(auth) {
  persistSettings({
    authToken: auth.token,
    accountId: auth.accountId || '',
    accountName: auth.accountName || '',
    storeId: auth.storeId || '',
    storeName: auth.storeName || '',
    role: auth.role || '',
    email: auth.email || '',
    name: auth.name || ''
  });
}

async function registerAccount() {
  const payload = {
    accountName: els.registerAccountName.value.trim(),
    storeName: els.registerStoreName.value.trim(),
    timezone: 'Asia/Tashkent',
    ownerName: els.ownerName.value.trim(),
    email: els.authEmail.value.trim(),
    password: els.authPassword.value
  };

  if (!payload.accountName || !payload.storeName || !payload.ownerName || !payload.email || !payload.password) {
    showNotice('Для регистрации заполните email, пароль, владельца, компанию и магазин.', 'warning');
    return;
  }

  persistSettings({ apiBaseUrl: els.apiBaseUrl.value });
  try {
    const auth = await api.registerAccount(payload);
    applyAuthResponse(auth);
    state.stores = auth.storeId ? [{ id: auth.storeId, name: auth.storeName || payload.storeName }] : [];
    els.authPassword.value = '';
    showNotice('Аккаунт зарегистрирован, вход выполнен.', 'success');
    await refreshData();
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

async function login() {
  const payload = {
    email: els.authEmail.value.trim(),
    password: els.authPassword.value
  };

  if (!payload.email || !payload.password) {
    showNotice('Введите email и пароль.', 'warning');
    return;
  }

  persistSettings({ apiBaseUrl: els.apiBaseUrl.value });
  try {
    const auth = await api.login(payload);
    applyAuthResponse(auth);
    els.authPassword.value = '';
    showNotice('Вход выполнен. Выберите магазин, если он не выбран автоматически.', 'success');
    await loadStores();
    if (state.settings.storeId) {
      await refreshData();
    }
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

function logout() {
  state.stores = [];
  state.products = [];
  state.inventory = [];
  state.sales = [];
  state.expenses = [];
  state.cart = [];
  persistSettings({
    authToken: '',
    accountId: '',
    accountName: '',
    storeId: '',
    storeName: '',
    role: '',
    email: '',
    name: ''
  });
  setApiStatus('idle', 'Вход не выполнен');
  showNotice('Вы вышли из аккаунта.', 'success');
  renderAll();
  switchView('settings');
}

async function loadStores() {
  persistSettings({
    apiBaseUrl: els.apiBaseUrl.value,
    accountId: els.accountId.value
  });

  if (!state.settings.accountId) {
    showNotice('Сначала войдите или зарегистрируйте компанию.', 'warning');
    return;
  }

  setApiStatus('loading', 'Загрузка stores');
  try {
    state.stores = await api.stores();
    if (!state.settings.storeId && state.stores.length === 1) {
      persistSettings({
        storeId: state.stores[0].id,
        storeName: state.stores[0].name
      });
    }
    setApiStatus('ok', 'Stores загружены');
    hideNotice();
    syncSettingsForm();
  } catch (error) {
    setApiStatus('error', 'Ошибка stores');
    showNotice(error.message, 'error');
  }
}

async function createStore() {
  const name = els.newStoreName.value.trim();
  if (!name) {
    showNotice('Введите название магазина.', 'warning');
    return;
  }

  persistSettings({
    apiBaseUrl: els.apiBaseUrl.value,
    accountId: els.accountId.value
  });

  if (!state.settings.accountId) {
    showNotice('Сначала войдите или зарегистрируйте компанию.', 'warning');
    return;
  }

  try {
    const store = await api.createStore(state.settings.accountId, {
      name,
      timezone: 'Asia/Tashkent'
    });
    state.stores = [store, ...state.stores.filter(item => item.id !== store.id)];
    els.newStoreName.value = '';
    persistSettings({ storeId: store.id, storeName: store.name });
    showNotice('Магазин создан. Можно открыть кассу.', 'success');
    await refreshData();
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

function addBarcodeToCart() {
  const barcode = els.barcodeInput.value.trim();
  if (!barcode) {
    return;
  }

  const product = productByBarcode(barcode);
  if (!product) {
    showNotice(`Товар со штрихкодом ${barcode} не найден`, 'error');
    els.barcodeInput.select();
    return;
  }

  const stock = stockByProductId(product.id);
  if (!stock || Number(stock.quantity) <= 0) {
    showNotice(`Нет остатка для товара ${product.name}`, 'error');
    els.barcodeInput.select();
    return;
  }

  const existing = state.cart.find(item => item.productId === product.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({
      productId: product.id,
      barcode: product.barcode,
      name: product.name,
      salePrice: Number(product.salePrice) || 0,
      quantity: 1
    });
  }

  els.barcodeInput.value = '';
  hideNotice();
  renderCart();
}

async function completeSale() {
  if (!state.cart.length) {
    showNotice('Корзина пуста.', 'warning');
    return;
  }

  const payload = {
    paymentMethod: els.paymentMethod.value,
    discountTotal: Number(els.discountInput.value || 0),
    items: state.cart.map(item => ({
      productId: item.productId,
      quantity: item.quantity
    }))
  };

  try {
    await api.completeSale(payload);
    state.cart = [];
    els.discountInput.value = '0';
    showNotice('Продажа завершена.', 'success');
    await refreshData();
    switchView('pos');
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

async function createExpense(event) {
  event.preventDefault();
  const payload = {
    description: document.querySelector('#expenseDescription').value.trim(),
    amount: Number(document.querySelector('#expenseAmount').value),
    category: document.querySelector('#expenseCategory').value.trim(),
    paymentMethod: document.querySelector('#expensePaymentMethod').value,
    comment: document.querySelector('#expenseComment').value.trim()
  };

  try {
    await api.createExpense(payload);
    event.currentTarget.reset();
    showNotice('Расход добавлен.', 'success');
    await refreshData();
  } catch (error) {
    showNotice(error.message, 'error');
  }
}

function bindEvents() {
  document.querySelectorAll('.nav-item').forEach(button => {
    button.addEventListener('click', () => switchView(button.dataset.view));
  });

  document.querySelector('#openSettingsButton').addEventListener('click', () => switchView('settings'));
  document.querySelector('#refreshButton').addEventListener('click', refreshData);
  document.querySelector('#addBarcodeButton').addEventListener('click', addBarcodeToCart);
  document.querySelector('#clearCartButton').addEventListener('click', () => {
    state.cart = [];
    renderCart();
  });
  document.querySelector('#completeSaleButton').addEventListener('click', completeSale);
  els.memberForm.addEventListener('submit', event => {
    event.preventDefault();
    saveMember();
  });
  els.parseImportButton.addEventListener('click', parseImportInput);
  els.runImportButton.addEventListener('click', runImport);
  document.querySelector('#expenseForm').addEventListener('submit', createExpense);
  document.querySelector('#checkApiButton').addEventListener('click', async () => {
    try {
      await api.health();
      setApiStatus('ok', 'API отвечает');
      showNotice('Backend доступен.', 'success');
    } catch (error) {
      setApiStatus('error', 'API недоступен');
      showNotice(error.message, 'error');
    }
  });
  document.querySelector('#loadStoresButton').addEventListener('click', loadStores);
  document.querySelector('#registerButton').addEventListener('click', registerAccount);
  document.querySelector('#loginButton').addEventListener('click', login);
  document.querySelector('#logoutButton').addEventListener('click', logout);
  document.querySelector('#createStoreButton').addEventListener('click', createStore);
  els.productForm.addEventListener('submit', event => {
    event.preventDefault();
    saveProduct();
  });
  els.resetProductButton.addEventListener('click', clearProductDraft);
  els.inventoryForm.addEventListener('submit', event => {
    event.preventDefault();
    saveInventory();
  });
  els.storeSelect.addEventListener('change', () => {
    const selectedStore = state.stores.find(store => store.id === els.storeSelect.value);
    persistSettings({
      storeId: els.storeSelect.value,
      storeName: selectedStore ? selectedStore.name : ''
    });
    if (state.settings.storeId) {
      refreshData();
    }
  });

  els.barcodeInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addBarcodeToCart();
    }
  });

  els.cartBody.addEventListener('input', event => {
    const productId = event.target.dataset.cartProduct;
    if (!productId) return;
    const item = state.cart.find(cartItem => cartItem.productId === productId);
    if (!item) return;
    item.quantity = Math.max(Number(event.target.value) || 0.001, 0.001);
    renderCart();
  });

  els.cartBody.addEventListener('click', event => {
    const productId = event.target.dataset.removeProduct;
    if (!productId) return;
    state.cart = state.cart.filter(item => item.productId !== productId);
    renderCart();
  });

  els.productSearch.addEventListener('input', renderProducts);
  els.importText.addEventListener('input', () => {
    state.importRows = [];
    renderImportPreview();
  });
  els.importFile.addEventListener('change', () => {
    if (els.importFile.files?.length) {
      els.importText.value = '';
    }
  });
  els.productsBody.addEventListener('click', event => {
    const editId = event.target.dataset.editProduct;
    const archiveId = event.target.dataset.archiveProduct;
    const stockId = event.target.dataset.setStock;
    if (editId) {
      const product = productById(editId);
      if (product) {
        fillProductDraft(product);
      }
      return;
    }
    if (archiveId) {
      archiveProduct(archiveId);
      return;
    }
    if (stockId) {
      fillInventoryDraft(stockId);
    }
  });

  document.querySelector('#settingsForm').addEventListener('submit', event => {
    event.preventDefault();
    persistSettings({
      apiBaseUrl: els.apiBaseUrl.value.trim().replace(/\/$/, ''),
      accountId: els.accountId.value.trim(),
      accountName: els.accountName.value.trim(),
      storeId: els.storeId.value.trim(),
      storeName: els.storeName.value.trim()
    });
    showNotice('Настройки сохранены.', 'success');
    refreshData();
  });
}

bindEvents();
renderAll();
if (state.settings.authToken) {
  refreshData();
} else {
  syncShellVisibility();
  showNotice('Сначала войдите или зарегистрируйте компанию.', 'warning');
}

import type {
  AuthResponse,
  BarcodeHint,
  NavState,
  Store,
  Product,
  InventoryItem,
  CustomerOrder,
  CustomerOrderPage,
  PartsSearchItem,
  BasketSearch,
  PopularProduct,
  Suggestion,
  PublicProductPage,
  PublicSearchPage,
  PublicStoreHit,
  PriceTier,
  ReturnReason,
  Sale,
  SalePage,
  Expense,
  ExpensePage,
  AnalyticsResponse,
  Member,
  PaymentMethod,
  MetricSummary,
  PurchaseSuggestion,
  PurchaseSuggestionPage,
  PurchaseAiAdvice,
  PlatformAccount,
  PlatformAccountPage,
  PlatformAccountDetails,
  PlatformStats,
  PlatformStore,
  PlatformMember,
  PlatformBillingRecord,
  PlatformAuditPage,
  PlatformSystemStatus,
  ProductCatalogPage,
  StorageCellSelection,
  StorageRack,
  StorageRackPayload,
  AssistantChatResponse,
  AssistantHistoryMessage,
  AssistantUsageStatus,
  Customer,
  Debt,
  DebtSummary,
  GrowthOpportunityReport,
  DeliveryOrder,
  DeliveryOrderPage,
  DeliveryOrderStatus,
  PublicDeliveryOrder,
  BuyerCodeSent,
  BuyerOrder,
  BuyerProfile,
  BuyerReceipt,
  BuyerReceiptDetail,
  BuyerSession,
  PosBuyer,
  SlotCard,
  DeliveryQuote,
  Fulfillment,
} from './types';

/** Ошибка запроса с кодом ответа — экранам нужен статус, а не только текст. */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getApiBase(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string;
    absolute?: boolean;
  } = {}
): Promise<T> {
  const base = getApiBase().replace(/\/$/, '');
  const url = `${base}${path}`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  const res = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    // Витрина и аккаунт покупателя живут под /api/public: там 401 значит
    // «покупатель не вошёл», а не «сессия сотрудника протухла» —
    // выбрасывать человека из кабинета и гнать на /login в этом случае нельзя.
    const isPublicPath = path.startsWith('/api/public/');
    if ((res.status === 401 || res.status === 403) && !isPublicPath) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('pos-session');
        localStorage.removeItem('platform-session');
        window.location.href = '/login';
      }
    }
    const text = await res.text();
    let message = text;
    if (text) {
      try {
        const parsed = JSON.parse(text) as { message?: string; error?: string };
        message = parsed.message || parsed.error || text;
      } catch {
        // The backend may deliberately return plain text.
      }
    }
    throw new ApiError(message || `HTTP ${res.status}`, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  /** Витрина для покупателя: без токена, только опубликованные магазины. */
  publicShops: {
    /** Координаты покупателя необязательны: без них список придёт без расстояний. */
    stores(coords?: { lat: number; lon: number; radiusKm?: number } | null): Promise<PublicStoreHit[]> {
      if (!coords) return request('/api/public/stores');
      const params = new URLSearchParams({ lat: String(coords.lat), lon: String(coords.lon) });
      if (coords.radiusKm != null) params.set('radiusKm', String(coords.radiusKm));
      return request(`/api/public/stores?${params}`);
    },
    /** Поиск товара по всем магазинам: где он есть в наличии и почём. */
    search(
      query: string,
      coords?: { lat: number; lon: number; radiusKm?: number } | null,
      page = 0,
      size = 20
    ): Promise<PublicSearchPage> {
      const params = new URLSearchParams({ query, page: String(page), size: String(size) });
      if (coords) {
        params.set('lat', String(coords.lat));
        params.set('lon', String(coords.lon));
        if (coords.radiusKm != null) params.set('radiusKm', String(coords.radiusKm));
      }
      return request(`/api/public/search?${params}`);
    },
    store(storeId: string, coords?: { lat: number; lon: number } | null): Promise<PublicStoreHit> {
      if (!coords) return request(`/api/public/stores/${storeId}`);
      const params = new URLSearchParams({ lat: String(coords.lat), lon: String(coords.lon) });
      return request(`/api/public/stores/${storeId}?${params}`);
    },
    products(storeId: string, query = '', page = 0, size = 30): Promise<PublicProductPage> {
      const params = new URLSearchParams({ query, page: String(page), size: String(size) });
      return request(`/api/public/stores/${storeId}/products?${params}`);
    },
    /**
     * Список покупок: где есть всё сразу. Человек идёт не за одним товаром,
     * поэтому сервер считает полноту списка и сумму по каждому магазину.
     */
    basket(
      items: string[],
      coords?: { lat: number; lon: number; radiusKm?: number } | null
    ): Promise<BasketSearch> {
      return request('/api/public/search/basket', {
        method: 'POST',
        body: {
          items,
          lat: coords?.lat ?? null,
          lon: coords?.lon ?? null,
          radiusKm: coords?.radiusKm ?? null,
        },
      });
    },
    /** Подсказки на ввод: одинаковые названия из разных магазинов схлопнуты в одну строку. */
    suggest(
      query: string,
      coords?: { lat: number; lon: number; radiusKm?: number } | null,
      limit = 8
    ): Promise<Suggestion[]> {
      const params = new URLSearchParams({ query, limit: String(limit) });
      if (coords) {
        params.set('lat', String(coords.lat));
        params.set('lon', String(coords.lon));
        if (coords.radiusKm != null) params.set('radiusKm', String(coords.radiusKm));
      }
      return request(`/api/public/search/suggest?${params}`);
    },
    /** Что покупают поблизости, с ценой «от». */
    popular(
      coords?: { lat: number; lon: number; radiusKm?: number } | null,
      limit = 8
    ): Promise<PopularProduct[]> {
      const params = new URLSearchParams({ limit: String(limit) });
      if (coords) {
        params.set('lat', String(coords.lat));
        params.set('lon', String(coords.lon));
        if (coords.radiusKm != null) params.set('radiusKm', String(coords.radiusKm));
      }
      return request(`/api/public/search/popular?${params}`);
    },
    /** Заявка на товар, которого нет на полке: магазин увидит её в заказах под клиента. */
    requestProduct(
      storeId: string,
      payload: {
        buyerName: string;
        buyerPhone: string;
        note?: string | null;
        items: Array<{ name: string; brand?: string | null; partNumber?: string | null; quantity: number }>;
      }
    ): Promise<{ requestId: string; storeName: string }> {
      return request(`/api/public/stores/${storeId}/product-requests`, {
        method: 'POST', body: payload,
      });
    },
    /** Стоимость доставки до оформления — покупатель видит итог заранее. */
    quote(
      storeId: string,
      fulfillment: Fulfillment,
      itemsAmount: number,
      coords?: { lat: number; lon: number } | null
    ): Promise<DeliveryQuote> {
      const params = new URLSearchParams({ fulfillment, itemsAmount: String(itemsAmount) });
      if (coords) {
        params.set('lat', String(coords.lat));
        params.set('lon', String(coords.lon));
      }
      return request(`/api/public/stores/${storeId}/delivery-orders/quote?${params}`);
    },
    /**
     * Заказ с витрины: цены сервер берёт из каталога сам.
     * С токеном покупателя заказ попадает в его историю; без токена — обычный заказ.
     */
    orderDelivery(
      storeId: string,
      payload: {
        buyerName: string;
        buyerPhone: string;
        fulfillment: Fulfillment;
        address?: string | null;
        note?: string | null;
        latitude?: number | null;
        longitude?: number | null;
        items: Array<{ productId: string; quantity: number }>;
      },
      buyerToken?: string | null
    ): Promise<PublicDeliveryOrder> {
      return request(`/api/public/stores/${storeId}/delivery-orders`, {
        method: 'POST', body: payload, token: buyerToken ?? undefined,
      });
    },
    trackDelivery(storeId: string, orderId: string, phone: string): Promise<PublicDeliveryOrder> {
      const params = new URLSearchParams({ phone });
      return request(`/api/public/stores/${storeId}/delivery-orders/${orderId}?${params}`);
    },
    /**
     * Слот главного экрана: сервер сам решает, какую одну карточку показать.
     * Язык передаём параметром — правила и их формулировки живут на сервере,
     * чтобы их правка не требовала новой сборки витрины.
     */
    slot(storeId: string, buyerToken: string, lang: string): Promise<SlotCard> {
      return request(`/api/public/stores/${storeId}/slot?lang=${lang}`, { token: buyerToken });
    },
    /** Нажатие по карточке: только по этому и видно, что возвращает людей. */
    slotClick(storeId: string, buyerToken: string, eventId: string): Promise<void> {
      return request(`/api/public/stores/${storeId}/slot/${eventId}/click`, {
        method: 'POST', token: buyerToken,
      });
    },
  },

  /** Аккаунт покупателя приложения: вход по телефону, своя история заказов. */
  buyer: {
    sendCode(phone: string): Promise<BuyerCodeSent> {
      return request('/api/public/buyer/send-code', { method: 'POST', body: { phone } });
    },
    verifyCode(payload: {
      phone: string;
      code: string;
      firstName?: string | null;
      lastName?: string | null;
    }): Promise<BuyerSession> {
      return request('/api/public/buyer/verify-code', { method: 'POST', body: payload });
    },
    /** Профиль с кодом для сканера: в сессиях, сохранённых до его появления, кода нет. */
    me(token: string): Promise<BuyerProfile> {
      return request('/api/public/buyer/me', { token });
    },
    updateProfile(token: string, payload: { firstName: string; lastName?: string | null }): Promise<BuyerSession> {
      return request('/api/public/buyer/me', { method: 'PUT', token, body: payload });
    },
    orders(token: string): Promise<BuyerOrder[]> {
      return request('/api/public/buyer/orders', { token });
    },
    /** Чеки покупателя: только его собственные и только по его токену. */
    receipts(token: string, limit = 50): Promise<BuyerReceipt[]> {
      return request(`/api/public/buyer/receipts?limit=${limit}`, { token });
    },
    receipt(token: string, saleId: string): Promise<BuyerReceiptDetail> {
      return request(`/api/public/buyer/receipts/${saleId}`, { token });
    },
  },

  /** Сторона магазина: входящие заказы на доставку. */
  delivery: {
    list(
      accountId: string,
      storeId: string,
      token: string,
      status: 'ACTIVE' | 'ALL' | DeliveryOrderStatus = 'ACTIVE',
      page = 0,
      size = 20
    ): Promise<DeliveryOrderPage> {
      const params = new URLSearchParams({ status, page: String(page), size: String(size) });
      return request(
        `/api/accounts/${accountId}/stores/${storeId}/delivery-orders?${params}`,
        { token }
      );
    },
    updateStatus(
      accountId: string,
      storeId: string,
      token: string,
      orderId: string,
      status: DeliveryOrderStatus,
      cancelReason?: string
    ): Promise<DeliveryOrder> {
      return request(
        `/api/accounts/${accountId}/stores/${storeId}/delivery-orders/${orderId}/status`,
        { method: 'PATCH', token, body: { status, cancelReason: cancelReason ?? null } }
      );
    },
  },

  auth: {
    // SMS/OTP: отключено — раскомментировать когда Eskiz аккаунт будет одобрен
    // sendOtp(phone: string): Promise<{ sent: boolean; devCode?: string }> {
    //   return request('/api/auth/send-otp', { method: 'POST', body: { phone } });
    // },
    registerAccount(payload: {
      email: string;
      // phone: string;  // SMS flow
      // otp: string;    // SMS flow
      ownerName: string;
      accountName: string;
      storeName: string;
      timezone: string;
      storeEngine?: string;
      password: string;
    }): Promise<AuthResponse> {
      return request('/api/auth/register-account', { method: 'POST', body: payload });
    },
    login(payload: { email: string; password: string }): Promise<AuthResponse> {
      return request('/api/auth/login', { method: 'POST', body: payload });
    },
    googleLogin(credential: string): Promise<AuthResponse> {
      return request('/api/auth/google', { method: 'POST', body: { credential } });
    },
    forgotPassword(email: string, language: 'uz' | 'ru' | 'en'): Promise<{ accepted: boolean; message: string }> {
      return request('/api/auth/forgot-password', { method: 'POST', body: { email, language } });
    },
    resetPassword(token: string, password: string): Promise<{ reset: boolean }> {
      return request('/api/auth/reset-password', { method: 'POST', body: { token, password } });
    },
    health(): Promise<unknown> {
      return request('/actuator/health');
    },
  },

  stores: {
    list(accountId: string, token: string): Promise<Store[]> {
      return request(`/api/accounts/${accountId}/stores`, { token });
    },
    create(accountId: string, token: string, payload: { name: string; address?: string; timezone?: string }): Promise<Store> {
      return request(`/api/accounts/${accountId}/stores`, { method: 'POST', body: payload, token });
    },
    updateStorefront(
      accountId: string,
      storeId: string,
      token: string,
      payload: {
        phone?: string | null;
        latitude?: number | null;
        longitude?: number | null;
        opensAt?: string | null;
        closesAt?: string | null;
        temporarilyClosed: boolean;
        publicVisible: boolean;
        deliveryEnabled?: boolean;
        pickupEnabled?: boolean;
        deliveryFee?: number | null;
        freeDeliveryFrom?: number | null;
        deliveryRadiusKm?: number | null;
        deliveryMinutes?: number | null;
      }
    ): Promise<Store> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/storefront`, {
        method: 'PUT', body: payload, token,
      });
    },
  },

  members: {
    list(accountId: string, token: string): Promise<Member[]> {
      return request(`/api/accounts/${accountId}/members`, { token });
    },
    create(
      accountId: string,
      token: string,
      payload: { name: string; email: string; password: string; role: string; storeId?: string | null }
    ): Promise<Member> {
      return request(`/api/accounts/${accountId}/members`, { method: 'POST', body: payload, token });
    },
    remove(accountId: string, membershipId: string, token: string): Promise<void> {
      return request(`/api/accounts/${accountId}/members/${membershipId}`, { method: 'DELETE', token });
    },
  },

  navState: {
    get(accountId: string, storeId: string, token: string): Promise<NavState> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/nav-state`, { token });
    },
  },

  products: {
    list(accountId: string, storeId: string, token: string): Promise<Product[]> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/products`, { token });
    },
    /** Как этот штрихкод назвали в других магазинах. Пустое имя — никто не знает. */
    barcodeHint(accountId: string, storeId: string, token: string, barcode: string): Promise<BarcodeHint> {
      const params = new URLSearchParams({ barcode });
      return request(`/api/accounts/${accountId}/stores/${storeId}/products/barcode-hint?${params}`, { token });
    },
    bulkCreate(
      accountId: string,
      storeId: string,
      token: string,
      rows: Array<{ barcode: string; name: string; productType: string; unit: string; purchasePrice: number; salePrice: number; initialStock: number }>
    ): Promise<{ created: number; skipped: number; errors: Array<{ row: number; barcode: string; reason: string }> }> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/products/bulk`, { method: 'POST', body: { rows }, token });
    },
    page(
      accountId: string,
      storeId: string,
      token: string,
      options: { query?: string; mode?: 'ALL' | 'QUICK' | 'NO_BARCODE'; page?: number; size?: number } = {}
    ): Promise<ProductCatalogPage> {
      const params = new URLSearchParams({
        query: options.query ?? '',
        mode: options.mode ?? 'ALL',
        page: String(options.page ?? 0),
        size: String(options.size ?? 50),
      });
      return request(`/api/accounts/${accountId}/stores/${storeId}/products/page?${params}`, { token });
    },
    create(
      accountId: string,
      storeId: string,
      token: string,
      payload: {
        barcode: string;
        name: string;
        productType: string;
        unit: string;
        purchasePrice: number;
        salePrice: number;
        brand?: string;
        partNumber?: string;
        fitment?: string;
        shelf?: string;
        crossNumbers?: string[];
        rackId?: string | null;
        level?: number | null;
        cell?: number | null;
        quickAccess?: boolean;
      }
    ): Promise<Product> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/products`, { method: 'POST', body: payload, token });
    },
    update(
      accountId: string,
      storeId: string,
      productId: string,
      token: string,
      payload: {
        barcode: string;
        name: string;
        productType: string;
        unit: string;
        purchasePrice: number;
        salePrice: number;
        brand?: string;
        partNumber?: string;
        fitment?: string;
        shelf?: string;
        crossNumbers?: string[];
        rackId?: string | null;
        level?: number | null;
        cell?: number | null;
        quickAccess?: boolean;
      }
    ): Promise<Product> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/products/${productId}`, { method: 'PUT', body: payload, token });
    },
    remove(accountId: string, storeId: string, productId: string, token: string): Promise<void> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/products/${productId}`, { method: 'DELETE', token });
    },
    archiveBulk(
      accountId: string,
      storeId: string,
      productIds: string[],
      confirmationCount: number,
      token: string
    ): Promise<{ archived: number }> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/products/archive-bulk`, {
        method: 'POST',
        body: { productIds, confirmationCount },
        token,
      });
    },
    setQuickAccess(
      accountId: string,
      storeId: string,
      productId: string,
      token: string,
      quickAccess: boolean
    ): Promise<Product> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/products/${productId}/quick-access`, {
        method: 'PATCH',
        body: { quickAccess },
        token,
      });
    },
    setLocation(
      accountId: string,
      storeId: string,
      productId: string,
      token: string,
      location: StorageCellSelection | null
    ): Promise<Product> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/products/${productId}/location`, {
        method: 'PATCH',
        body: location ?? { rackId: null },
        token,
      });
    },
  },

  storageRacks: {
    list(accountId: string, storeId: string, token: string): Promise<StorageRack[]> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/storage-racks`, { token });
    },
    create(accountId: string, storeId: string, token: string, payload: StorageRackPayload): Promise<StorageRack> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/storage-racks`, {
        method: 'POST', body: payload, token,
      });
    },
    update(
      accountId: string,
      storeId: string,
      rackId: string,
      token: string,
      payload: StorageRackPayload
    ): Promise<StorageRack> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/storage-racks/${rackId}`, {
        method: 'PUT', body: payload, token,
      });
    },
    archive(accountId: string, storeId: string, rackId: string, token: string): Promise<void> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/storage-racks/${rackId}`, {
        method: 'DELETE', token,
      });
    },
  },

  inventory: {
    list(accountId: string, storeId: string, token: string): Promise<InventoryItem[]> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/inventory`, { token });
    },
    quickAccess(accountId: string, storeId: string, token: string): Promise<InventoryItem[]> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/inventory/quick-access`, { token });
    },
    search(accountId: string, storeId: string, token: string, query: string, limit = 20): Promise<InventoryItem[]> {
      const params = new URLSearchParams({ query, limit: String(limit) });
      return request(`/api/accounts/${accountId}/stores/${storeId}/inventory/search?${params}`, { token });
    },
    /** Поиск детали по артикулу с типом совпадения (движок AUTO_PARTS). */
    partsSearch(
      accountId: string,
      storeId: string,
      token: string,
      query: string,
      limit = 30
    ): Promise<PartsSearchItem[]> {
      const params = new URLSearchParams({ query, limit: String(limit) });
      return request(`/api/accounts/${accountId}/stores/${storeId}/inventory/parts-search?${params}`, { token });
    },
    /** Взаимозаменяемые детали того же магазина. */
    analogs(accountId: string, storeId: string, token: string, productId: string): Promise<InventoryItem[]> {
      const params = new URLSearchParams({ productId });
      return request(`/api/accounts/${accountId}/stores/${storeId}/inventory/analogs?${params}`, { token });
    },
    set(
      accountId: string,
      storeId: string,
      productId: string,
      token: string,
      payload: { quantity: number; reason?: string }
    ): Promise<InventoryItem> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/inventory/${productId}`, {
        method: 'PUT',
        body: payload,
        token,
      });
    },
    adjust(
      accountId: string,
      storeId: string,
      productId: string,
      token: string,
      payload: { delta: number; reason?: string }
    ): Promise<InventoryItem> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/inventory/${productId}/adjust`, {
        method: 'POST',
        body: payload,
        token,
      });
    },
  },

  sales: {
    list(accountId: string, storeId: string, token: string, from?: string, to?: string): Promise<Sale[]> {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const query = params.toString() ? `?${params}` : '';
      return request(`/api/accounts/${accountId}/stores/${storeId}/sales${query}`, { token });
    },
    page(
      accountId: string,
      storeId: string,
      token: string,
      options: { from?: string; to?: string; page?: number; size?: number } = {}
    ): Promise<SalePage> {
      const params = new URLSearchParams({
        page: String(options.page ?? 0),
        size: String(options.size ?? 50),
      });
      if (options.from) params.set('from', options.from);
      if (options.to) params.set('to', options.to);
      return request(`/api/accounts/${accountId}/stores/${storeId}/sales/page?${params}`, { token });
    },
    complete(
      accountId: string,
      storeId: string,
      token: string,
      payload: {
        paymentMethod: PaymentMethod;
        discountTotal: number;
        items: Array<{ productId: string; quantity: number }>;
        customerId?: string;
        dueDate?: string;
        paidAmount?: number;
        priceTier?: PriceTier;
      }
    ): Promise<Sale> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/sales`, { method: 'POST', body: payload, token });
    },
    /**
     * Без payload — полный возврат; бэкенд пускает так только чек со статусом COMPLETED.
     * С позициями — частичный возврат указанных количеств.
     */
    returnSale(
      accountId: string,
      storeId: string,
      saleId: string,
      token: string,
      payload?: { items: Array<{ saleItemId: string; quantity: number }>; reason: ReturnReason }
    ): Promise<Sale> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/sales/${saleId}/return`, {
        method: 'POST',
        body: payload,
        token,
      });
    },
    todayStats(accountId: string, storeId: string, token: string): Promise<MetricSummary> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/analytics/today`, { token });
    },
  },

  customerOrders: {
    create(
      accountId: string,
      storeId: string,
      token: string,
      payload: {
        customerId: string;
        items: Array<{
          productId?: string | null;
          partNumberRaw?: string | null;
          brand?: string | null;
          name?: string | null;
          quantity: number;
          price: number;
          purchasePrice?: number | null;
        }>;
        prepaidAmount?: number;
        expectedDate?: string | null;
        note?: string | null;
      }
    ): Promise<CustomerOrder> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/customer-orders`, {
        method: 'POST', body: payload, token,
      });
    },
    page(
      accountId: string,
      storeId: string,
      token: string,
      options: { status?: string; customerId?: string; page?: number; size?: number } = {}
    ): Promise<CustomerOrderPage> {
      const params = new URLSearchParams({
        page: String(options.page ?? 0),
        size: String(options.size ?? 50),
      });
      if (options.status) params.set('status', options.status);
      if (options.customerId) params.set('customerId', options.customerId);
      return request(`/api/accounts/${accountId}/stores/${storeId}/customer-orders/page?${params}`, { token });
    },
    get(accountId: string, storeId: string, token: string, orderId: string): Promise<CustomerOrder> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/customer-orders/${orderId}`, { token });
    },
    updateStatus(
      accountId: string,
      storeId: string,
      token: string,
      orderId: string,
      status: string
    ): Promise<CustomerOrder> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/customer-orders/${orderId}/status`, {
        method: 'PATCH', body: { status }, token,
      });
    },
    issue(
      accountId: string,
      storeId: string,
      token: string,
      orderId: string,
      payload: { paymentMethod: PaymentMethod }
    ): Promise<CustomerOrder> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/customer-orders/${orderId}/issue`, {
        method: 'POST', body: payload, token,
      });
    },
  },

  customers: {
    list(accountId: string, storeId: string, token: string, query = '', limit = 50): Promise<Customer[]> {
      const params = new URLSearchParams({ query, limit: String(limit) });
      return request(`/api/accounts/${accountId}/stores/${storeId}/customers?${params}`, { token });
    },
    create(
      accountId: string,
      storeId: string,
      token: string,
      payload: { fullName: string; phone: string; notes?: string; smsConsent: boolean }
    ): Promise<Customer> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/customers`, {
        method: 'POST', body: payload, token,
      });
    },
    /**
     * Покупатель по отсканированному коду. Телефон кассир не набирает:
     * сервер находит или заводит клиента сам и возвращает долг и строку слота.
     */
    byBuyerCode(
      accountId: string,
      storeId: string,
      token: string,
      code: string,
      lang: string
    ): Promise<PosBuyer> {
      const params = new URLSearchParams({ code, lang });
      return request(
        `/api/accounts/${accountId}/stores/${storeId}/customers/by-buyer-code?${params}`,
        { token }
      );
    },
  },

  debts: {
    list(accountId: string, storeId: string, token: string, status = 'ALL'): Promise<Debt[]> {
      const params = new URLSearchParams({ status });
      return request(`/api/accounts/${accountId}/stores/${storeId}/debts?${params}`, { token });
    },
    summary(accountId: string, storeId: string, token: string): Promise<DebtSummary> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/debts/summary`, { token });
    },
    addPayment(
      accountId: string,
      storeId: string,
      debtId: string,
      token: string,
      payload: { amount: number; paymentMethod: 'CASH' | 'CARD' | 'TRANSFER' }
    ): Promise<Debt> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/debts/${debtId}/payments`, {
        method: 'POST', body: payload, token,
      });
    },
  },

  growth: {
    report(accountId: string, storeId: string, token: string, analysisDays = 30): Promise<GrowthOpportunityReport> {
      const params = new URLSearchParams({ analysisDays: String(analysisDays) });
      return request(`/api/accounts/${accountId}/stores/${storeId}/growth-opportunities?${params}`, { token });
    },
  },

  expenses: {
    list(accountId: string, storeId: string, token: string): Promise<Expense[]> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/expenses`, { token });
    },
    page(accountId: string, storeId: string, token: string, page = 0, size = 50): Promise<ExpensePage> {
      const params = new URLSearchParams({ page: String(page), size: String(size) });
      return request(`/api/accounts/${accountId}/stores/${storeId}/expenses/page?${params}`, { token });
    },
    create(
      accountId: string,
      storeId: string,
      token: string,
      payload: {
        description: string;
        amount: number;
        category: string;
        paymentMethod: string;
        comment?: string;
      }
    ): Promise<Expense> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/expenses`, { method: 'POST', body: payload, token });
    },
  },

  analytics: {
    get(accountId: string, storeId: string, token: string): Promise<AnalyticsResponse> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/analytics`, { token });
    },
  },

  purchase: {
    suggestions(accountId: string, storeId: string, token: string): Promise<PurchaseSuggestion[]> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/purchase-suggestions`, { token });
    },
    page(
      accountId: string,
      storeId: string,
      token: string,
      page = 0,
      size = 25,
      analysisDays = 30,
      coverageDays = 7,
      budget?: number,
    ): Promise<PurchaseSuggestionPage> {
      const params = new URLSearchParams({
        page: String(page),
        size: String(size),
        analysisDays: String(analysisDays),
        coverageDays: String(coverageDays),
      });
      if (budget !== undefined) params.set('budget', String(budget));
      return request(`/api/accounts/${accountId}/stores/${storeId}/purchase-suggestions/page?${params}`, { token });
    },
    plan(
      accountId: string,
      storeId: string,
      token: string,
      analysisDays = 30,
      coverageDays = 7,
      budget?: number,
    ): Promise<PurchaseSuggestion[]> {
      const params = new URLSearchParams({
        analysisDays: String(analysisDays),
        coverageDays: String(coverageDays),
      });
      if (budget !== undefined) params.set('budget', String(budget));
      return request(`/api/accounts/${accountId}/stores/${storeId}/purchase-suggestions/plan?${params}`, { token });
    },
    aiAdvice(
      accountId: string,
      storeId: string,
      token: string,
      payload: {
        analysisDays: number;
        coverageDays: number;
        budget?: number;
        language: 'uz' | 'ru' | 'en';
        question?: string;
      },
    ): Promise<PurchaseAiAdvice> {
      return request(
        `/api/accounts/${accountId}/stores/${storeId}/purchase-suggestions/ai-advice`,
        { method: 'POST', body: payload, token },
      );
    },
  },

  assistant: {
    status(accountId: string, storeId: string, token: string): Promise<AssistantUsageStatus> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/assistant/status`, { token });
    },
    chat(
      accountId: string,
      storeId: string,
      token: string,
      payload: {
        message: string;
        history: AssistantHistoryMessage[];
        language: 'uz' | 'ru' | 'en';
        analysisDays: number;
        coverageDays: number;
        budget?: number;
        detailed: boolean;
      },
    ): Promise<AssistantChatResponse> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/assistant/chat`, {
        method: 'POST',
        body: payload,
        token,
      });
    },
  },

  platform: {
    stats(token: string): Promise<PlatformStats> {
      return request('/api/platform/stats', { token });
    },
    listAccounts(token: string, options: { query?: string; plan?: string; status?: string; expiring?: boolean; page?: number; size?: number } = {}): Promise<PlatformAccountPage> {
      const params = new URLSearchParams({
        query: options.query ?? '', plan: options.plan ?? '', status: options.status ?? '',
        expiring: String(options.expiring ?? false),
        page: String(options.page ?? 0), size: String(options.size ?? 25),
      });
      return request(`/api/platform/accounts?${params}`, { token });
    },
    /** Присылается полное состояние подписки: paidUntil = null означает «бессрочно», а не «не менять». */
    updatePlan(accountId: string, token: string, plan: 'FREE' | 'PRO', paidUntil: string | null): Promise<PlatformAccount> {
      return request(`/api/platform/accounts/${accountId}/plan`, { method: 'PATCH', body: { plan, paidUntil }, token });
    },
    accountDetails(accountId: string, token: string): Promise<PlatformAccountDetails> {
      return request(`/api/platform/accounts/${accountId}`, { token });
    },
    updateStatus(accountId: string, token: string, status: 'ACTIVE' | 'SUSPENDED'): Promise<PlatformAccount> {
      return request(`/api/platform/accounts/${accountId}/status`, { method: 'PATCH', body: { status }, token });
    },
    updateAccount(accountId: string, token: string, body: { name: string; ownerName: string; ownerEmail: string; ownerPhone?: string }): Promise<PlatformAccount> {
      return request(`/api/platform/accounts/${accountId}`, { method: 'PUT', body, token });
    },
    createStore(accountId: string, token: string, body: { name: string; address?: string; timezone?: string; engine: string; status?: string }): Promise<PlatformStore> {
      return request(`/api/platform/accounts/${accountId}/stores`, { method: 'POST', body, token });
    },
    updateStore(accountId: string, storeId: string, token: string, body: { name: string; address?: string; timezone?: string; engine: string; status: string }): Promise<PlatformStore> {
      return request(`/api/platform/accounts/${accountId}/stores/${storeId}`, { method: 'PUT', body, token });
    },
    updateNickname(accountId: string, storeId: string, token: string, nickname: string): Promise<PlatformStore> {
      return request(`/api/platform/accounts/${accountId}/stores/${storeId}/nickname`, { method: 'PUT', body: { nickname }, token });
    },
    enterStore(accountId: string, storeId: string, token: string): Promise<void> {
      return request(`/api/platform/accounts/${accountId}/stores/${storeId}/enter`, { method: 'POST', token });
    },
    createMember(accountId: string, token: string, body: { name: string; email: string; password?: string; role: string; storeId?: string | null }): Promise<PlatformMember> {
      return request(`/api/platform/accounts/${accountId}/members`, { method: 'POST', body, token });
    },
    updateMember(accountId: string, membershipId: string, token: string, body: { name: string; email: string; phone?: string; role: string; storeId?: string | null; active: boolean }): Promise<PlatformMember> {
      return request(`/api/platform/accounts/${accountId}/members/${membershipId}`, { method: 'PUT', body, token });
    },
    removeMember(accountId: string, membershipId: string, token: string): Promise<void> {
      return request(`/api/platform/accounts/${accountId}/members/${membershipId}`, { method: 'DELETE', token });
    },
    transferOwnership(accountId: string, membershipId: string, token: string): Promise<PlatformMember> {
      return request(`/api/platform/accounts/${accountId}/members/${membershipId}/transfer-ownership`, { method: 'POST', token });
    },
    sendPasswordReset(accountId: string, membershipId: string, token: string): Promise<{ accepted: boolean; message: string }> {
      return request(`/api/platform/accounts/${accountId}/members/${membershipId}/password-reset`, { method: 'POST', token });
    },
    addBilling(accountId: string, token: string, body: { amount: number; currency?: string; status?: string; note?: string; paidAt?: string }): Promise<PlatformBillingRecord> {
      return request(`/api/platform/accounts/${accountId}/billing`, { method: 'POST', body, token });
    },
    audit(token: string, page = 0, accountId?: string): Promise<PlatformAuditPage> {
      const params = new URLSearchParams({ page: String(page), size: '50' });
      if (accountId) params.set('accountId', accountId);
      return request(`/api/platform/audit?${params}`, { token });
    },
    system(token: string): Promise<PlatformSystemStatus> {
      return request('/api/platform/system', { token });
    },
  },
};

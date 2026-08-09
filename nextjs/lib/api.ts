import type {
  AuthResponse,
  Store,
  Product,
  InventoryItem,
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
  ProductCatalogPage,
  AssistantChatResponse,
  AssistantHistoryMessage,
  AssistantUsageStatus,
  Customer,
  Debt,
  DebtSummary,
  GrowthOpportunityReport,
} from './types';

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
    if (res.status === 401 || res.status === 403) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('pos-session');
        localStorage.removeItem('platform-session');
        window.location.href = '/login';
      }
    }
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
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

  products: {
    list(accountId: string, storeId: string, token: string): Promise<Product[]> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/products`, { token });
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
      }
    ): Promise<Sale> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/sales`, { method: 'POST', body: payload, token });
    },
    returnSale(accountId: string, storeId: string, saleId: string, token: string): Promise<Sale> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/sales/${saleId}/return`, { method: 'POST', token });
    },
    todayStats(accountId: string, storeId: string, token: string): Promise<MetricSummary> {
      return request(`/api/accounts/${accountId}/stores/${storeId}/analytics/today`, { token });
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
    listAccounts(token: string): Promise<PlatformAccount[]> {
      return request('/api/platform/accounts', { token });
    },
    updatePlan(accountId: string, token: string, plan: 'FREE' | 'PRO'): Promise<PlatformAccount> {
      return request(`/api/platform/accounts/${accountId}/plan`, { method: 'PATCH', body: { plan }, token });
    },
  },
};

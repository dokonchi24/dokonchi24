const STORAGE_KEY = 'pos-saas-frontend-settings';

export function loadSettings() {
  const defaultBaseUrl = typeof window === 'undefined' ? 'http://localhost:5173' : window.location.origin;
  const fallback = {
    apiBaseUrl: defaultBaseUrl,
    authToken: '',
    accountId: '',
    accountName: '',
    storeId: '',
    storeName: '',
    role: '',
    email: '',
    name: ''
  };

  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') };
  } catch {
    return fallback;
  }
}

export function saveSettings(settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export class PosApi {
  constructor(settings) {
    this.settings = settings;
  }

  updateSettings(settings) {
    this.settings = settings;
  }

  async health() {
    return this.request('/actuator/health', { absolute: true });
  }

  async registerAccount(payload) {
    return this.request('/api/auth/register-account', {
      method: 'POST',
      body: payload
    });
  }

  async login(payload) {
    return this.request('/api/auth/login', {
      method: 'POST',
      body: payload
    });
  }

  async stores(accountId = this.settings.accountId) {
    return this.request(`/api/accounts/${accountId}/stores`);
  }

  async createStore(accountId, payload) {
    return this.request(`/api/accounts/${accountId}/stores`, {
      method: 'POST',
      body: payload
    });
  }

  async members() {
    return this.request(`/api/accounts/${this.settings.accountId}/members`);
  }

  async createMember(payload) {
    return this.request(`/api/accounts/${this.settings.accountId}/members`, {
      method: 'POST',
      body: payload
    });
  }

  async products() {
    return this.request(`/api/accounts/${this.settings.accountId}/products`);
  }

  async createProduct(payload) {
    return this.request(`/api/accounts/${this.settings.accountId}/products`, {
      method: 'POST',
      body: payload
    });
  }

  async updateProduct(productId, payload) {
    return this.request(`/api/accounts/${this.settings.accountId}/products/${productId}`, {
      method: 'PUT',
      body: payload
    });
  }

  async deleteProduct(productId) {
    return this.request(`/api/accounts/${this.settings.accountId}/products/${productId}`, {
      method: 'DELETE'
    });
  }

  async inventory() {
    return this.request(`/api/accounts/${this.settings.accountId}/stores/${this.settings.storeId}/inventory`);
  }

  async setInventory(productId, payload) {
    return this.request(`/api/accounts/${this.settings.accountId}/stores/${this.settings.storeId}/inventory/${productId}`, {
      method: 'PUT',
      body: payload
    });
  }

  async sales() {
    return this.request(`/api/accounts/${this.settings.accountId}/stores/${this.settings.storeId}/sales`);
  }

  async completeSale(payload) {
    return this.request(`/api/accounts/${this.settings.accountId}/stores/${this.settings.storeId}/sales`, {
      method: 'POST',
      body: payload
    });
  }

  async expenses() {
    return this.request(`/api/accounts/${this.settings.accountId}/stores/${this.settings.storeId}/expenses`);
  }

  async createExpense(payload) {
    return this.request(`/api/accounts/${this.settings.accountId}/stores/${this.settings.storeId}/expenses`, {
      method: 'POST',
      body: payload
    });
  }

  async request(path, options = {}) {
    const base = (this.settings.apiBaseUrl || '').replace(/\/$/, '');
    const url = options.absolute ? `${base}${path}` : `${base}${path}`;
    const headers = {
      'Content-Type': 'application/json'
    };
    if (this.settings.authToken) {
      headers.Authorization = `Bearer ${this.settings.authToken}`;
    }

    const response = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(message || `HTTP ${response.status}`);
    }

    if (response.status === 204) {
      return null;
    }

    return response.json();
  }
}

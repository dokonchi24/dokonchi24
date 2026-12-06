export type UserRole = 'OWNER' | 'MANAGER' | 'CASHIER' | 'ACCOUNTANT';
export type StoreEngine = 'GROCERY' | 'AUTO_PARTS' | 'COFFEE' | 'BOOKS';
export type Plan = 'FREE' | 'PRO';
export type ProductType = 'PIECE' | 'WEIGHT';
export type ProductUnit = 'PCS' | 'KG' | 'G' | 'L';
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'CREDIT';
/** Тариф цены продажи (движок AUTO_PARTS): розница или опт для СТО. */
export type PriceTier = 'RETAIL' | 'WHOLESALE';
/** Как деталь найдена в /inventory/parts-search. */
export type PartMatchType = 'EXACT_PART_NUMBER' | 'CROSS_NUMBER' | 'BARCODE' | 'TEXT';
export type SaleStatus = 'COMPLETED' | 'PARTIALLY_RETURNED' | 'REFUND' | 'RETURNED' | 'VOIDED';
/** Причина возврата (движок AUTO_PARTS). */
export type ReturnReason = 'NOT_FITTING' | 'DEFECT' | 'CHANGED_MIND' | 'OTHER';
/** Жизненный цикл заказа под клиента. */
export type CustomerOrderStatus = 'NEW' | 'ORDERED' | 'ARRIVED' | 'ISSUED' | 'CANCELLED';

export interface AuthResponse {
  token: string;
  userId: string;
  accountId: string | null;
  accountName: string | null;
  storeId: string | null;
  storeName: string | null;
  storeEngine: StoreEngine | null;
  role: UserRole | null;
  email: string;
  // phone: string;  // SMS flow — включить когда Eskiz аккаунт будет одобрен
  name: string;
  plan: Plan | null;
  paidUntil: string | null;
  platformAdmin: boolean;
  storeLocked: boolean;
  /** true — аккаунт только что создан автоматически (Google-вход по новой почте) */
  newAccount?: boolean;
}

export interface PlatformSession {
  token: string;
  userId: string;
  email: string;
  name: string;
}

export interface PlatformAccount {
  id: string;
  name: string;
  status: 'ACTIVE' | 'SUSPENDED';
  plan: Plan;
  storeCount: number;
  memberCount: number;
  ownerEmail: string | null;
  ownerName: string | null;
  createdAt: string;
  /** Последний оплаченный день PRO (YYYY-MM-DD); null — бессрочно или FREE. */
  paidUntil: string | null;
}

export interface PlatformStore {
  id: string;
  name: string;
  address: string | null;
  timezone: string;
  engine: StoreEngine;
  status: 'ACTIVE' | 'BLOCKED' | 'ARCHIVED';
  nickname: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformMember {
  membershipId: string;
  userId: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  storeId: string | null;
  storeName: string | null;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface PlatformAccountMetrics {
  revenue30Days: number;
  profit30Days: number;
  checks30Days: number;
  productCount: number;
  inventoryQuantity: number;
  lastSaleAt: string | null;
}

export interface PlatformBillingRecord {
  id: string;
  amount: number;
  currency: string;
  status: 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';
  note: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface PlatformAccountDetails {
  account: PlatformAccount;
  stores: PlatformStore[];
  members: PlatformMember[];
  metrics: PlatformAccountMetrics;
  billing: PlatformBillingRecord[];
}

export interface PlatformAccountPage {
  items: PlatformAccount[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface PlatformStats {
  accounts: number;
  activeAccounts: number;
  stores: number;
  members: number;
  proAccounts: number;
  expiringAccounts: number;
  newAccounts30Days: number;
  newStores30Days: number;
  newMembers30Days: number;
}

export interface PlatformAuditEntry {
  id: string;
  actorUserId: string | null;
  actorEmail: string | null;
  accountId: string | null;
  storeId: string | null;
  action: string;
  description: string;
  createdAt: string;
}

export interface PlatformAuditPage {
  items: PlatformAuditEntry[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface PlatformHttpError {
  id: string;
  userId: string | null;
  method: string;
  path: string;
  status: number;
  message: string | null;
  createdAt: string;
}

export interface PlatformSystemStatus {
  application: string;
  version: string;
  database: string;
  databaseBytes: number | null;
  migrationVersion: string | null;
  startedAt: string;
  checkedAt: string;
  errors24Hours: number;
  recentErrors: PlatformHttpError[];
}

export interface Store {
  id: string;
  name: string;
  address?: string;
  timezone: string;
  engine: StoreEngine;
  // витрина в мобильном приложении
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  opensAt?: string | null;
  closesAt?: string | null;
  temporarilyClosed?: boolean;
  publicVisible?: boolean;
  // как магазин отдаёт заказ покупателю
  deliveryEnabled?: boolean;
  pickupEnabled?: boolean;
  deliveryFee?: number;
  freeDeliveryFrom?: number | null;
  deliveryRadiusKm?: number | null;
  deliveryMinutes?: number | null;
  openNow?: boolean | null;
  createdAt: string;
}

/** Карточка магазина на витрине — отдаётся без авторизации. */
export interface PublicStore {
  id: string;
  name: string;
  engine: StoreEngine;
  address: string | null;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  opensAt: string | null;
  closesAt: string | null;
  openNow: boolean | null;
  /** Минуты до закрытия, если меньше часа; иначе null. */
  minutesToClose: number | null;
}

/** Магазин в списке у покупателя: карточка плюс расстояние и условия доставки. */
export interface PublicStoreHit {
  store: PublicStore;
  distanceKm: number | null;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFee: number;
  freeDeliveryFrom: number | null;
  deliveryRadiusKm: number | null;
  /** Через сколько минут примерно привозят; null — срок не обещают. */
  deliveryMinutes: number | null;
}

/** Уровень наличия вместо точного остатка: цифры наружу не отдаём. */
export type StockLevel = 'IN_STOCK' | 'LOW' | 'OUT';

export interface PublicProduct {
  productId: string;
  name: string;
  barcode: string | null;
  brand: string | null;
  partNumber: string | null;
  fitment: string | null;
  salePrice: number;
  /** Нет в ответе старой сборки бэкенда — тогда уровень выводится из inStock. */
  stockLevel?: StockLevel;
  /** Потолок для счётчика в корзине; у старой сборки его тоже нет. */
  maxOrderQuantity?: number;
  inStock: boolean;
}

/** Подсказка в поиске: название, цена «от» и в скольких магазинах есть. */
export interface Suggestion {
  name: string;
  minPrice: number;
  shopCount: number;
}

export interface PublicProductPage {
  items: PublicProduct[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

/** Строка списка покупок, закрытая конкретным товаром магазина. */
export interface BasketLine {
  query: string;
  productId: string;
  name: string;
  salePrice: number;
}

/** Магазин как вариант закрыть весь список покупок целиком. */
export interface BasketShop {
  store: PublicStore;
  distanceKm: number | null;
  found: BasketLine[];
  missing: string[];
  itemsAmount: number;
  complete: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFee: number;
}

export interface BasketSearch {
  items: string[];
  shops: BasketShop[];
}

/** «Хлеб — от 5 000, в 3 магазинах рядом». */
export interface PopularProduct {
  name: string;
  minPrice: number;
  shopCount: number;
  cheapestStoreId: string;
  cheapestStoreName: string;
}

/** Находка поиска по всем магазинам: товар вместе с магазином, где он лежит. */
export interface PublicSearchHit {
  store: PublicStore;
  product: PublicProduct;
  distanceKm: number | null;
}

export interface PublicSearchPage {
  items: PublicSearchHit[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
  truncated: boolean;
}

/** Доставка: заказ покупателя с витрины. */
export type DeliveryOrderStatus = 'NEW' | 'ACCEPTED' | 'DELIVERING' | 'DELIVERED' | 'CANCELLED';

export interface DeliveryOrderItem {
  productId: string | null;
  name: string;
  barcode: string | null;
  quantity: number;
  price: number;
  lineTotal: number;
}

/** Как покупатель получает заказ. */
export type Fulfillment = 'PICKUP' | 'DELIVERY';

/** Расчёт до подтверждения: товары, доставка и итог отдельными строками. */
export interface DeliveryQuote {
  fulfillment: Fulfillment;
  itemsAmount: number;
  deliveryFee: number;
  totalAmount: number;
  insideZone: boolean;
  distanceKm: number | null;
  radiusKm: number | null;
}

export interface DeliveryOrder {
  orderId: string;
  status: DeliveryOrderStatus;
  fulfillment: Fulfillment;
  buyerName: string;
  buyerPhone: string;
  address: string;
  note: string | null;
  latitude: number | null;
  longitude: number | null;
  itemsAmount: number;
  deliveryFee: number;
  totalAmount: number;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  items: DeliveryOrderItem[];
}

/** Заказ в истории покупателя — с названием магазина, где он заказывал. */
export interface BuyerOrder {
  orderId: string;
  storeId: string;
  storeName: string;
  status: DeliveryOrderStatus;
  fulfillment: Fulfillment;
  address: string | null;
  itemsAmount: number;
  deliveryFee: number;
  totalAmount: number;
  cancelReason: string | null;
  createdAt: string;
  items: DeliveryOrderItem[];
}

/** Сессия покупателя приложения — отдельная от сессии сотрудника. */
export interface BuyerSession {
  buyerId: string;
  firstName: string;
  lastName: string | null;
  phone: string;
  /** Код для сканера на кассе; у сессий, сохранённых до его появления, его нет. */
  code?: string | null;
  token: string;
}

/**
 * Профиль покупателя: тот же состав, что в сессии, но без токена — GET /me
 * токен заново не выдаёт, его держит уже сохранённая сессия.
 */
export type BuyerProfile = Omit<BuyerSession, 'token'> & { token: string | null };

/**
 * Слот на главном экране витрины: одна карточка про этого человека прямо сейчас.
 * Что показать, решает сервер — витрина только рисует присланное.
 */
export type SlotCardType =
  | 'ACTIVE_ORDER'
  | 'DEBT_URGENT'
  | 'DEBT'
  | 'STORE_ANNOUNCEMENT'
  | 'PERSONAL_PRODUCT'
  | 'INVITE';

export interface SlotCard {
  type: SlotCardType;
  title: string;
  text: string;
  amount: number | null;
  dueDate: string | null;
  actionLabel: string | null;
  href: string | null;
  /** Запись показа: по ней отмечается нажатие. null — показ не считался. */
  eventId: string | null;
}

/** Чек покупателя: его покупка на кассе, пришедшая в приложение. */
export interface BuyerReceipt {
  saleId: string;
  storeId: string;
  storeName: string;
  createdAt: string;
  total: number;
  itemCount: number;
  paymentMethod: PaymentMethod | null;
  onCredit: boolean;
  status: SaleStatus;
}

export interface BuyerReceiptItem {
  name: string;
  barcode: string | null;
  quantity: number;
  price: number;
  lineTotal: number;
  returnedQuantity: number;
}

export interface BuyerReceiptDetail {
  saleId: string;
  storeId: string;
  storeName: string;
  createdAt: string;
  subtotal: number;
  discountTotal: number;
  total: number;
  paidAmount: number;
  paymentMethod: PaymentMethod | null;
  onCredit: boolean;
  status: SaleStatus;
  items: BuyerReceiptItem[];
}

/** Покупатель, привязанный к продаже на кассе сканированием его кода. */
export interface PosBuyer {
  customer: Customer;
  buyerCode: string;
  debtOutstanding: number;
  slot: SlotCard;
}

export interface BuyerCodeSent {
  sent: boolean;
  newBuyer: boolean;
  /** Код в ответе приходит, только пока SMS-шлюз не подключён. */
  devCode: string | null;
}

export interface DeliveryOrderPage {
  items: DeliveryOrder[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
  newCount: number;
}

/** То, что видит покупатель после оформления заказа. */
export interface PublicDeliveryOrder {
  orderId: string;
  status: DeliveryOrderStatus;
  fulfillment: Fulfillment;
  itemsAmount: number;
  deliveryFee: number;
  totalAmount: number;
  createdAt: string;
}

export interface Member {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  storeId: string | null;
  createdAt: string;
}

export interface Product {
  id: string;
  storeId: string;
  barcode: string | null;
  name: string;
  productType: ProductType;
  unit: ProductUnit;
  purchasePrice: number;
  salePrice: number;
  active: boolean;
  quickAccess: boolean;
  wholesalePrice?: number | null;
  // Движок AUTO_PARTS
  brand?: string | null;
  partNumber?: string | null;
  fitment?: string | null;
  shelf?: string | null;
  crossNumbers?: string[];
  location?: StorageLocation | null;
  createdAt: string;
}

/** Точный адрес детали в физическом стеллаже магазина. */
export interface StorageLocation {
  rackId: string;
  rackCode: string;
  rackName: string | null;
  rackColor: string | null;
  rackLevels: number;
  rackCells: number;
  /** Полки считаются снизу вверх. */
  level: number;
  /** Ячейки считаются слева направо. */
  cell: number;
  label: string;
}

/** Настроенный физический стеллаж магазина. */
export interface StorageRack {
  id: string;
  code: string;
  name: string | null;
  levels: number;
  cells: number;
  color: string | null;
  sortOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StorageRackPayload {
  code: string;
  name?: string | null;
  levels: number;
  cells: number;
  color?: string | null;
  sortOrder: number;
}

export interface StorageCellSelection {
  rackId: string;
  level: number;
  cell: number;
}

export interface InventoryItem {
  productId: string;
  barcode: string | null;
  name: string;
  productType: ProductType;
  unit: ProductUnit;
  purchasePrice: number;
  salePrice: number;
  wholesalePrice?: number | null;
  quantity: number;
  // Движок AUTO_PARTS
  brand?: string | null;
  partNumber?: string | null;
  fitment?: string | null;
  shelf?: string | null;
  crossNumbers?: string[];
  location?: StorageLocation | null;
  updatedAt: string;
}

/** Позиция выдачи поиска по артикулу: InventoryItem плюс сведения о совпадении. */
export interface PartsSearchItem extends InventoryItem {
  matchType: PartMatchType;
  matchedNumber: string | null;
}

export interface ProductCatalogItem extends Product {
  quantity: number;
}

/** Подсказка названия по штрихкоду из общей базы магазинов: только название и охват. */
export interface BarcodeHint {
  name: string | null;
  storeCount: number;
}

/** Что в магазине уже есть — по этому меню решает, какие разделы показывать. */
export interface NavState {
  products: number;
  sales: number;
  storefrontPublished: boolean;
  activeDeliveryOrders: number;
  members: number;
}

export interface ProductCatalogPage {
  items: ProductCatalogItem[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface SaleItem {
  id: string;
  productId: string;
  barcode: string | null;
  name: string;
  quantity: number;
  /** Сколько из позиции уже вернули; остаток к возврату = quantity - returnedQuantity. */
  returnedQuantity?: number;
  salePrice: number;
  purchasePrice: number;
  lineTotal: number;
  costTotal: number;
  profit: number;
}

export interface Sale {
  id: string;
  status: SaleStatus;
  /** У возвратного документа — чек, который он отменяет. */
  originalSaleId?: string | null;
  returnReason?: ReturnReason | null;
  subtotal: number;
  discountTotal: number;
  total: number;
  costTotal: number;
  profit: number;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  cashierUserId: string | null;
  /** Покупатель чека; null у обычной продажи без привязки. */
  customerId?: string | null;
  items: SaleItem[];
  createdAt: string;
}

export interface SalePage {
  items: Sale[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
  revenue: number;
  profit: number;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  category: string;
  paymentMethod: string;
  comment?: string;
  createdAt: string;
}

export interface ExpensePage {
  items: Expense[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
  totalAmount: number;
}

export interface MetricSummary {
  checks: number;
  revenue: number;
  cost: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
}

export interface LowStockItem {
  productId: string;
  barcode: string | null;
  name: string;
  purchasePrice: number;
  salePrice: number;
  quantity: number;
  status: 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export interface TrendPoint {
  date: string;
  revenue: number;
  profit: number;
  checks: number;
}

export interface PaymentBreakdown {
  cashRevenue: number; cashCount: number;
  cardRevenue: number; cardCount: number;
  transferRevenue: number; transferCount: number;
}

export interface AnalyticsResponse {
  today: MetricSummary;
  week: MetricSummary;
  month: MetricSummary;
  year: MetricSummary;
  allTime: MetricSummary;
  topProducts: Array<{ productId: string; name: string; quantity: number; revenue: number; profit: number }>;
  lowStock: LowStockItem[];
  lowStockTotal: number;
  trend: TrendPoint[];
  paymentBreakdown: PaymentBreakdown;
}

export type PurchasePriority = 'CRITICAL' | 'LOW' | 'SOON' | 'OK';

export interface PurchaseSuggestion {
  productId: string;
  barcode: string | null;
  name: string;
  unit: string;
  currentStock: number;
  sold7: number;
  sold14: number;
  sold30: number;
  sold90: number;
  sold180: number;
  sold365: number;
  avgDailyUsage: number;
  trendPercent: number;
  daysRemaining: number | null;
  suggestedQty: number;
  plannedQty: number;
  purchasePrice: number;
  salePrice: number;
  suggestedCost: number;
  plannedCost: number;
  priority: PurchasePriority;
  priorityScore: number;
  reason: 'RUNS_OUT_NOW' | 'RUNS_OUT_SOON' | 'SALES_GROWING' | 'REPLENISH_FOR_PERIOD';
  missingPurchasePrice: boolean;
}

export interface PurchaseSuggestionPage {
  items: PurchaseSuggestion[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
  analysisDays: number;
  coverageDays: number;
  leadTimeDays: number;
  budget: number | null;
  totalNeedCost: number;
  plannedCost: number;
  remainingBudget: number | null;
  plannedProducts: number;
  missingPriceProducts: number;
}

export interface PurchaseAiAdvice {
  available: boolean;
  advice: string | null;
  model: string | null;
  errorCode:
    | 'NOT_CONFIGURED'
    | 'TEMPORARILY_UNAVAILABLE'
    | 'EMPTY_RESPONSE'
    | 'RATE_LIMITED'
    | 'QUOTA_EXCEEDED'
    | 'DAILY_LIMIT_REACHED'
    | null;
  generatedAt: string;
}

export interface AssistantUsageStatus {
  configured: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  inputTokensToday: number;
  outputTokensToday: number;
}

export interface AssistantHistoryMessage {
  role: 'USER' | 'ASSISTANT';
  content: string;
}

export interface AssistantChatResponse {
  available: boolean;
  answer: string | null;
  model: string | null;
  mode: 'FAST' | 'DEEP' | null;
  errorCode:
    | 'NOT_CONFIGURED'
    | 'TEMPORARILY_UNAVAILABLE'
    | 'EMPTY_RESPONSE'
    | 'RATE_LIMITED'
    | 'QUOTA_EXCEEDED'
    | 'DAILY_LIMIT_REACHED'
    | null;
  usage: AssistantUsageStatus;
  generatedAt: string;
}

export interface CartItem {
  productId: string;
  barcode: string;
  name: string;
  salePrice: number;
  quantity: number;
  /** Движок AUTO_PARTS: по какому тарифу взята цена позиции. */
  priceTier?: PriceTier;
  /** Цены товара на момент добавления — чтобы пересчитать позицию при смене тарифа. */
  retailPrice?: number;
  wholesalePrice?: number | null;
}

export interface CustomerOrderItem {
  id: string;
  /** null — деталь ещё не заведена в каталог, это основной сценарий заказа. */
  productId: string | null;
  partNumberRaw: string | null;
  brand: string | null;
  name: string;
  quantity: number;
  price: number;
  purchasePrice: number | null;
}

export interface CustomerOrder {
  id: string;
  accountId: string;
  storeId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  createdByUserId: string | null;
  status: CustomerOrderStatus;
  totalAmount: number;
  prepaidAmount: number;
  remainingAmount: number;
  expectedDate: string | null;
  note: string | null;
  saleId: string | null;
  createdAt: string;
  updatedAt: string;
  items: CustomerOrderItem[];
}

export interface CustomerOrderPage {
  items: CustomerOrder[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  notes: string | null;
  smsConsent: boolean;
  /** Клиент-СТО: покупает по опт-цене. */
  wholesale?: boolean;
  creditLimit?: number | null;
  active: boolean;
  createdAt: string;
}

export type DebtStatus = 'ACTIVE' | 'DUE_SOON' | 'OVERDUE' | 'PAID' | 'CANCELLED';

export interface DebtPayment {
  id: string;
  amount: number;
  paymentMethod: PaymentMethod;
  createdByUserId: string | null;
  createdAt: string;
}

export interface Debt {
  id: string;
  saleId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  principalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  dueDate: string;
  status: DebtStatus;
  payments: DebtPayment[];
  createdAt: string;
  updatedAt: string;
}

export interface DebtSummary {
  activeCount: number;
  dueSoonCount: number;
  overdueCount: number;
  totalOutstanding: number;
  dueSoonAmount: number;
  overdueAmount: number;
}

export type GrowthOpportunityReason = 'OUT_OF_STOCK' | 'LOW_STOCK' | 'GROWING_DEMAND' | 'HIGH_MARGIN' | 'BESTSELLER';

export interface GrowthOpportunityItem {
  productId: string;
  name: string;
  reason: GrowthOpportunityReason;
  currentRevenue: number;
  previousRevenue: number;
  revenueGrowthPercent: number;
  marginPercent: number;
  soldQuantity: number;
  previousSoldQuantity: number;
  currentStock: number;
  daysOfStock: number | null;
  suggestedPurchaseQuantity: number;
  suggestedStockIncreasePercent: number;
  score: number;
}

export interface GrowthOpportunityReport {
  accountId: string;
  storeId: string;
  analysisDays: number;
  generatedAt: string;
  currentRevenue: number;
  previousRevenue: number;
  revenueGrowthPercent: number;
  currentProfit: number;
  marginPercent: number;
  soldProducts: number;
  opportunityCount: number;
  opportunities: GrowthOpportunityItem[];
}

export interface Session {
  token: string;
  userId: string;
  accountId: string;
  accountName: string;
  storeId: string;
  storeName: string;
  storeEngine: StoreEngine;
  role: UserRole;
  email: string;
  // phone: string;  // SMS flow
  name: string;
  plan: Plan;
  /** Последний оплаченный день PRO (YYYY-MM-DD); null — бессрочно или FREE. */
  paidUntil?: string | null;
  storeLocked: boolean;
  /** Tenant view opened by a platform administrator. Backend authority still comes from the token. */
  platformAdmin?: boolean;
}

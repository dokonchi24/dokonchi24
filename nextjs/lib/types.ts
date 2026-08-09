export type UserRole = 'OWNER' | 'MANAGER' | 'CASHIER' | 'ACCOUNTANT';
export type StoreEngine = 'GROCERY' | 'AUTO_PARTS' | 'COFFEE' | 'BOOKS';
export type Plan = 'FREE' | 'PRO';
export type ProductType = 'PIECE' | 'WEIGHT';
export type ProductUnit = 'PCS' | 'KG' | 'G' | 'L';
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'CREDIT';
export type SaleStatus = 'COMPLETED' | 'RETURNED' | 'VOIDED';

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
  status: string;
  plan: Plan;
  storeCount: number;
  memberCount: number;
  ownerEmail: string | null;
  ownerName: string | null;
  createdAt: string;
}

export interface Store {
  id: string;
  name: string;
  address?: string;
  timezone: string;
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
  // Движок AUTO_PARTS
  brand?: string | null;
  partNumber?: string | null;
  fitment?: string | null;
  shelf?: string | null;
  crossNumbers?: string[];
  createdAt: string;
}

export interface InventoryItem {
  productId: string;
  barcode: string | null;
  name: string;
  productType: ProductType;
  unit: ProductUnit;
  purchasePrice: number;
  salePrice: number;
  quantity: number;
  // Движок AUTO_PARTS
  brand?: string | null;
  partNumber?: string | null;
  fitment?: string | null;
  shelf?: string | null;
  crossNumbers?: string[];
  updatedAt: string;
}

export interface ProductCatalogItem extends Product {
  quantity: number;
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
  salePrice: number;
  purchasePrice: number;
  lineTotal: number;
  costTotal: number;
  profit: number;
}

export interface Sale {
  id: string;
  status: SaleStatus;
  subtotal: number;
  discountTotal: number;
  total: number;
  costTotal: number;
  profit: number;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  cashierUserId: string | null;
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
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  notes: string | null;
  smsConsent: boolean;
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
  storeLocked: boolean;
}

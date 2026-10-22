package com.possaas.analytics;

import com.possaas.debts.DebtPayment;
import com.possaas.debts.DebtPaymentRepository;
import com.possaas.expenses.ExpenseRepository;
import com.possaas.inventory.InventoryRepository;
import com.possaas.sales.Sale;
import com.possaas.sales.PaymentMethod;
import com.possaas.sales.SaleRepository;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AnalyticsService {

  private static final Instant SYSTEM_START = Instant.parse("2000-01-01T00:00:00Z");

  private final StoreRepository storeRepository;
  private final SaleRepository saleRepository;
  private final ExpenseRepository expenseRepository;
  private final InventoryRepository inventoryRepository;
  private final DebtPaymentRepository debtPaymentRepository;

  public AnalyticsService(
      StoreRepository storeRepository,
      SaleRepository saleRepository,
      ExpenseRepository expenseRepository,
      InventoryRepository inventoryRepository,
      DebtPaymentRepository debtPaymentRepository) {
    this.storeRepository = storeRepository;
    this.saleRepository = saleRepository;
    this.expenseRepository = expenseRepository;
    this.inventoryRepository = inventoryRepository;
    this.debtPaymentRepository = debtPaymentRepository;
  }

  @Transactional(readOnly = true)
  public AnalyticsResponse getStoreAnalytics(UUID accountId, UUID storeId) {
    Store store = storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
    ZoneId zoneId = ZoneId.of(store.getTimezone());
    Instant now = Instant.now();
    LocalDate today = LocalDate.now(zoneId);
    Instant todayStart = today.atStartOfDay(zoneId).toInstant();
    Instant weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).atStartOfDay(zoneId).toInstant();
    Instant monthStart = today.withDayOfMonth(1).atStartOfDay(zoneId).toInstant();
    Instant yearStart = today.withDayOfYear(1).atStartOfDay(zoneId).toInstant();
    Instant trendFrom = today.minusDays(29).atStartOfDay(zoneId).toInstant();

    // Load last 30 days of sales once — reuse for trend + payment breakdown
    // Документы частичного возврата (REFUND) входят со знаком минус — тренд и разбивка
    // по оплатам гасятся ровно на возвращённую часть чека.
    List<Sale> trendSales = saleRepository.findStoreSaleSummaries(accountId, storeId, trendFrom, now)
        .stream().filter(s -> s.getStatus().countsTowardsRevenue()).toList();

    BigDecimal lowStockThreshold = BigDecimal.valueOf(5);

    return new AnalyticsResponse(
        accountId,
        storeId,
        now,
        buildSummary(accountId, storeId, todayStart, now),
        buildSummary(accountId, storeId, weekStart, now),
        buildSummary(accountId, storeId, monthStart, now),
        buildSummary(accountId, storeId, yearStart, now),
        buildSummary(accountId, storeId, SYSTEM_START, now),
        buildTopProducts(accountId, storeId, trendFrom, now),
        buildLowStock(accountId, storeId, lowStockThreshold),
        inventoryRepository.countLowStock(accountId, storeId, lowStockThreshold),
        buildTrend(trendSales, zoneId),
        buildPaymentBreakdown(
            trendSales,
            debtPaymentRepository.findByAccountIdAndStoreIdAndInitialPaymentFalseAndCreatedAtBetween(
                accountId, storeId, trendFrom, now)));
  }

  @Transactional(readOnly = true)
  public MetricSummaryResponse getTodaySummary(UUID accountId, UUID storeId) {
    Store store = storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
    ZoneId zoneId = ZoneId.of(store.getTimezone());
    Instant now = Instant.now();
    Instant todayStart = LocalDate.now(zoneId).atStartOfDay(zoneId).toInstant();
    return buildSummary(accountId, storeId, todayStart, now);
  }

  private MetricSummaryResponse buildSummary(UUID accountId, UUID storeId, Instant from, Instant to) {
    SalesSummaryProjection sales = saleRepository.summarizeCompletedSales(accountId, storeId, from, to);
    BigDecimal revenue = money(sales.getRevenue());
    BigDecimal cost = money(sales.getCost());
    BigDecimal grossProfit = money(sales.getGrossProfit());
    BigDecimal expenses = money(expenseRepository.sumExpenses(accountId, storeId, from, to));
    BigDecimal netProfit = money(grossProfit.subtract(expenses));
    return new MetricSummaryResponse(revenue, cost, grossProfit, expenses, netProfit, sales.getChecks());
  }

  private List<TrendPointResponse> buildTrend(List<Sale> sales, ZoneId zoneId) {
    // Aggregate by local date
    Map<LocalDate, long[]> byDay = new TreeMap<>(); // [revenue_cents, profit_cents, checks]
    for (Sale s : sales) {
      LocalDate date = s.getCreatedAt().atZone(zoneId).toLocalDate();
      byDay.compute(date, (d, acc) -> {
        if (acc == null) acc = new long[3];
        acc[0] += s.getTotal().multiply(BigDecimal.valueOf(100)).longValue();
        acc[1] += s.getProfit().multiply(BigDecimal.valueOf(100)).longValue();
        if (s.getStatus().countsAsCheck()) acc[2]++;
        return acc;
      });
    }
    List<TrendPointResponse> result = new ArrayList<>();
    for (var entry : byDay.entrySet()) {
      long[] v = entry.getValue();
      result.add(new TrendPointResponse(
          entry.getKey().toString(),
          BigDecimal.valueOf(v[0], 2),
          BigDecimal.valueOf(v[1], 2),
          v[2]));
    }
    return result;
  }

  private PaymentBreakdownResponse buildPaymentBreakdown(List<Sale> sales, List<DebtPayment> debtPayments) {
    BigDecimal cash = BigDecimal.ZERO, card = BigDecimal.ZERO, transfer = BigDecimal.ZERO;
    long cashC = 0, cardC = 0, transferC = 0;
    for (Sale s : sales) {
      // возврат уменьшает кассу (paidAmount отрицательный), но отдельной операцией не считается
      long counted = s.getStatus().countsAsCheck() ? 1 : 0;
      switch (s.getPaymentMethod()) {
        case CASH -> { cash = cash.add(s.getPaidAmount()); cashC += counted; }
        case CARD -> { card = card.add(s.getPaidAmount()); cardC += counted; }
        case TRANSFER -> { transfer = transfer.add(s.getPaidAmount()); transferC += counted; }
        case CREDIT, MIXED -> { }
      }
    }
    for (DebtPayment payment : debtPayments) {
      switch (payment.getPaymentMethod()) {
        case CASH -> { cash = cash.add(payment.getAmount()); cashC++; }
        case CARD -> { card = card.add(payment.getAmount()); cardC++; }
        case TRANSFER -> { transfer = transfer.add(payment.getAmount()); transferC++; }
        case CREDIT, MIXED -> { }
      }
    }
    return new PaymentBreakdownResponse(money(cash), cashC, money(card), cardC, money(transfer), transferC);
  }

  private BigDecimal money(BigDecimal value) {
    return (value == null ? BigDecimal.ZERO : value).setScale(2, RoundingMode.HALF_UP);
  }

  private List<TopProductResponse> buildTopProducts(UUID accountId, UUID storeId, Instant from, Instant to) {
    return saleRepository.findTopProducts(accountId, storeId, from, to, PageRequest.of(0, 10)).stream()
        .map(item -> new TopProductResponse(
            item.getProductId(),
            item.getName(),
            item.getQuantity(),
            money(item.getRevenue()),
            money(item.getProfit())))
        .toList();
  }

  private List<LowStockResponse> buildLowStock(
      UUID accountId,
      UUID storeId,
      BigDecimal threshold) {
    return inventoryRepository.findLowStock(
            accountId,
            storeId,
            threshold,
            PageRequest.of(0, 100))
        .stream()
        .map(LowStockResponse::from)
        .toList();
  }
}

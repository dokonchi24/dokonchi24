package com.possaas.purchase;

import com.possaas.inventory.Inventory;
import com.possaas.inventory.InventoryRepository;
import com.possaas.products.ProductType;
import com.possaas.sales.SaleRepository;
import com.possaas.stores.StoreRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PurchaseService {

  private static final int LEAD_TIME_DAYS = 1;
  private static final BigDecimal ZERO_MONEY = BigDecimal.ZERO.setScale(2);

  private final StoreRepository storeRepository;
  private final InventoryRepository inventoryRepository;
  private final SaleRepository saleRepository;

  public PurchaseService(
      StoreRepository storeRepository,
      InventoryRepository inventoryRepository,
      SaleRepository saleRepository) {
    this.storeRepository = storeRepository;
    this.inventoryRepository = inventoryRepository;
    this.saleRepository = saleRepository;
  }

  @Transactional(readOnly = true)
  public List<PurchaseSuggestionResponse> getSuggestions(
      UUID accountId,
      UUID storeId,
      int analysisDays,
      int coverageDays,
      BigDecimal budget) {
    return buildPlan(accountId, storeId, analysisDays, coverageDays, budget).items().stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional(readOnly = true)
  public PurchaseSuggestionPageResponse getSuggestionsPage(
      UUID accountId,
      UUID storeId,
      int page,
      int size,
      int analysisDays,
      int coverageDays,
      BigDecimal budget) {
    int safePage = Math.max(0, page);
    int safeSize = Math.max(10, Math.min(size, 100));
    PurchasePlan plan = buildPlan(accountId, storeId, analysisDays, coverageDays, budget);
    int fromIndex = Math.min(safePage * safeSize, plan.items().size());
    int toIndex = Math.min(fromIndex + safeSize, plan.items().size());
    int totalPages = plan.items().isEmpty()
        ? 0
        : (int) Math.ceil(plan.items().size() / (double) safeSize);
    List<PurchaseSuggestionResponse> items = plan.items().subList(fromIndex, toIndex).stream()
        .map(this::toResponse)
        .toList();

    return new PurchaseSuggestionPageResponse(
        items,
        plan.items().size(),
        safePage,
        safeSize,
        totalPages,
        plan.analysisDays(),
        plan.coverageDays(),
        LEAD_TIME_DAYS,
        plan.budget(),
        plan.totalNeedCost(),
        plan.plannedCost(),
        plan.remainingBudget(),
        plan.items().stream().filter(item -> item.plannedQty.signum() > 0).count(),
        plan.items().stream().filter(item -> item.missingPurchasePrice).count());
  }

  private PurchasePlan buildPlan(
      UUID accountId,
      UUID storeId,
      int requestedAnalysisDays,
      int requestedCoverageDays,
      BigDecimal requestedBudget) {
    storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));

    int analysisDays = sanitizeAnalysisDays(requestedAnalysisDays);
    int coverageDays = Math.max(1, Math.min(requestedCoverageDays, 90));
    BigDecimal budget = requestedBudget == null
        ? null
        : requestedBudget.max(BigDecimal.ZERO).setScale(2, RoundingMode.DOWN);

    Instant now = Instant.now();
    Map<UUID, Demand> demandByProduct = new HashMap<>();
    saleRepository.summarizeProductDemand(
            accountId,
            storeId,
            now.minus(7, ChronoUnit.DAYS),
            now.minus(14, ChronoUnit.DAYS),
            now.minus(30, ChronoUnit.DAYS),
            now.minus(90, ChronoUnit.DAYS),
            now.minus(180, ChronoUnit.DAYS),
            now.minus(365, ChronoUnit.DAYS),
            now)
        .forEach(row -> demandByProduct.put(row.getProductId(), new Demand(
            value(row.getQuantity7()),
            value(row.getQuantity14()),
            value(row.getQuantity30()),
            value(row.getQuantity90()),
            value(row.getQuantity180()),
            value(row.getQuantity365()))));

    List<PlanItem> items = new ArrayList<>();
    for (Inventory inventory : inventoryRepository.findStoreInventory(accountId, storeId)) {
      if (!inventory.getProduct().isActive()) continue;
      Demand demand = demandByProduct.get(inventory.getProduct().getId());
      if (demand == null) continue;

      double forecastDaily = forecastDaily(demand, analysisDays);
      if (forecastDaily <= 0) continue;
      double rate7 = demand.quantity7.doubleValue() / 7.0;
      double rate30 = demand.quantity30.doubleValue() / 30.0;
      double trendPercent = rate30 <= 0
          ? (rate7 > 0 ? 100.0 : 0.0)
          : ((rate7 - rate30) / rate30) * 100.0;
      double safetyFactor = trendPercent > 20 ? 1.25 : trendPercent < -20 ? 1.05 : 1.15;
      double currentStock = inventory.getQuantity().doubleValue();
      double targetStock = forecastDaily * (coverageDays + LEAD_TIME_DAYS) * safetyFactor;
      BigDecimal suggestedQty = roundQuantity(
          Math.max(0, targetStock - currentStock),
          inventory.getProduct().getProductType());
      if (suggestedQty.signum() <= 0) continue;

      Double daysRemaining = currentStock <= 0 ? 0.0 : currentStock / forecastDaily;
      String priority = priority(daysRemaining, coverageDays);
      String reason = reason(priority, trendPercent);
      BigDecimal purchasePrice = value(inventory.getProduct().getPurchasePrice());
      boolean missingPrice = purchasePrice.signum() <= 0;
      BigDecimal suggestedCost = missingPrice
          ? ZERO_MONEY
          : money(suggestedQty.multiply(purchasePrice));

      PlanItem item = new PlanItem(
          inventory,
          demand,
          forecastDaily,
          trendPercent,
          daysRemaining,
          suggestedQty,
          purchasePrice,
          value(inventory.getProduct().getSalePrice()),
          suggestedCost,
          priority,
          reason,
          missingPrice);
      items.add(item);
    }

    double maxDailyRevenue = items.stream()
        .mapToDouble(item -> item.forecastDaily * item.salePrice.doubleValue())
        .max()
        .orElse(0);
    for (PlanItem item : items) {
      item.priorityScore = priorityScore(item, maxDailyRevenue, coverageDays);
    }
    items.sort(Comparator
        .comparingInt((PlanItem item) -> priorityOrder(item.priority))
        .thenComparing(Comparator.comparingDouble((PlanItem item) -> item.priorityScore).reversed())
        .thenComparing(item -> item.inventory.getProduct().getName(), String.CASE_INSENSITIVE_ORDER));

    allocateBudget(items, budget);

    BigDecimal totalNeedCost = money(items.stream()
        .map(item -> item.suggestedCost)
        .reduce(BigDecimal.ZERO, BigDecimal::add));
    BigDecimal plannedCost = money(items.stream()
        .map(item -> item.plannedCost)
        .reduce(BigDecimal.ZERO, BigDecimal::add));
    BigDecimal remainingBudget = budget == null
        ? null
        : money(budget.subtract(plannedCost).max(BigDecimal.ZERO));
    return new PurchasePlan(
        items, analysisDays, coverageDays, budget, totalNeedCost, plannedCost, remainingBudget);
  }

  private void allocateBudget(List<PlanItem> items, BigDecimal budget) {
    if (budget == null) {
      for (PlanItem item : items) {
        item.plannedQty = item.suggestedQty;
        item.plannedCost = item.suggestedCost;
      }
      return;
    }

    BigDecimal remaining = budget;
    PriorityQueue<PlanItem> queue = new PriorityQueue<>(
        Comparator.comparingDouble((PlanItem item) -> allocationScore(item)).reversed());
    items.stream()
        .filter(item -> !item.missingPurchasePrice)
        .filter(item -> item.suggestedQty.signum() > 0)
        .forEach(queue::offer);

    int allocations = 0;
    while (!queue.isEmpty() && remaining.signum() > 0 && allocations < 1_000_000) {
      PlanItem item = queue.poll();
      BigDecimal stillNeeded = item.suggestedQty.subtract(item.plannedQty);
      if (stillNeeded.signum() <= 0) continue;

      BigDecimal chunk = oneDayChunk(item).min(stillNeeded);
      BigDecimal affordable = affordableQuantity(
          remaining, item.purchasePrice, item.inventory.getProduct().getProductType());
      BigDecimal quantity = chunk.min(affordable);
      if (quantity.signum() <= 0) continue;

      BigDecimal cost = money(quantity.multiply(item.purchasePrice));
      if (cost.compareTo(remaining) > 0) continue;
      item.plannedQty = item.plannedQty.add(quantity);
      item.plannedCost = money(item.plannedQty.multiply(item.purchasePrice));
      remaining = remaining.subtract(cost);
      allocations++;
      if (item.plannedQty.compareTo(item.suggestedQty) < 0) queue.offer(item);
    }
  }

  private double allocationScore(PlanItem item) {
    double coverageAfterPurchase = (item.inventory.getQuantity().doubleValue()
        + item.plannedQty.doubleValue()) / item.forecastDaily;
    double emergencyBonus = coverageAfterPurchase <= LEAD_TIME_DAYS ? 1_000 : 0;
    return emergencyBonus + item.priorityScore - coverageAfterPurchase * 2;
  }

  private BigDecimal oneDayChunk(PlanItem item) {
    return roundQuantity(item.forecastDaily, item.inventory.getProduct().getProductType());
  }

  private BigDecimal affordableQuantity(
      BigDecimal remaining,
      BigDecimal price,
      ProductType productType) {
    if (price.signum() <= 0) return BigDecimal.ZERO;
    int scale = productType == ProductType.PIECE ? 0 : 3;
    return remaining.divide(price, scale, RoundingMode.DOWN);
  }

  private PurchaseSuggestionResponse toResponse(PlanItem item) {
    return new PurchaseSuggestionResponse(
        item.inventory.getProduct().getId(),
        item.inventory.getProduct().getBarcode(),
        item.inventory.getProduct().getName(),
        item.inventory.getProduct().getUnit().name(),
        item.inventory.getQuantity(),
        item.demand.quantity7,
        item.demand.quantity14,
        item.demand.quantity30,
        item.demand.quantity90,
        item.demand.quantity180,
        item.demand.quantity365,
        round(item.forecastDaily),
        round(item.trendPercent),
        item.daysRemaining == null ? null : round(item.daysRemaining),
        item.suggestedQty,
        item.plannedQty,
        item.purchasePrice,
        item.salePrice,
        item.suggestedCost,
        item.plannedCost,
        item.priority,
        round(item.priorityScore),
        item.reason,
        item.missingPurchasePrice);
  }

  private double forecastDaily(Demand demand, int analysisDays) {
    double rate7 = demand.quantity7.doubleValue() / 7.0;
    double rate14 = demand.quantity14.doubleValue() / 14.0;
    double rate30 = demand.quantity30.doubleValue() / 30.0;
    double rate90 = demand.quantity90.doubleValue() / 90.0;
    double rate180 = demand.quantity180.doubleValue() / 180.0;
    double rate365 = demand.quantity365.doubleValue() / 365.0;
    return switch (analysisDays) {
      case 90 -> rate7 * .30 + rate14 * .25 + rate30 * .25 + rate90 * .20;
      case 180 -> rate7 * .25 + rate14 * .20 + rate30 * .25 + rate90 * .20 + rate180 * .10;
      case 365 -> rate7 * .20 + rate14 * .15 + rate30 * .25 + rate90 * .15
          + rate180 * .10 + rate365 * .15;
      default -> rate7 * .45 + rate14 * .30 + rate30 * .25;
    };
  }

  private BigDecimal roundQuantity(double quantity, ProductType productType) {
    int scale = productType == ProductType.PIECE ? 0 : 3;
    return BigDecimal.valueOf(quantity).setScale(scale, RoundingMode.CEILING);
  }

  private String priority(Double daysRemaining, int coverageDays) {
    if (daysRemaining == null || daysRemaining <= LEAD_TIME_DAYS) return "CRITICAL";
    if (daysRemaining <= 3) return "LOW";
    if (daysRemaining <= coverageDays + LEAD_TIME_DAYS) return "SOON";
    return "OK";
  }

  private String reason(String priority, double trendPercent) {
    if ("CRITICAL".equals(priority)) return "RUNS_OUT_NOW";
    if ("LOW".equals(priority)) return "RUNS_OUT_SOON";
    if (trendPercent > 20) return "SALES_GROWING";
    return "REPLENISH_FOR_PERIOD";
  }

  private double priorityScore(PlanItem item, double maxDailyRevenue, int coverageDays) {
    double urgency = item.daysRemaining <= LEAD_TIME_DAYS
        ? 60
        : Math.max(0, 60 * (1 - item.daysRemaining / (coverageDays + LEAD_TIME_DAYS)));
    double dailyRevenue = item.forecastDaily * item.salePrice.doubleValue();
    double velocity = maxDailyRevenue <= 0 ? 0 : 30 * dailyRevenue / maxDailyRevenue;
    double trend = Math.max(0, Math.min(10, item.trendPercent / 10));
    return Math.max(0, Math.min(100, urgency + velocity + trend));
  }

  private int priorityOrder(String priority) {
    return switch (priority) {
      case "CRITICAL" -> 0;
      case "LOW" -> 1;
      case "SOON" -> 2;
      default -> 3;
    };
  }

  private int sanitizeAnalysisDays(int requested) {
    if (requested <= 30) return 30;
    if (requested <= 90) return 90;
    if (requested <= 180) return 180;
    return 365;
  }

  private BigDecimal value(BigDecimal value) {
    return value == null ? BigDecimal.ZERO : value;
  }

  private BigDecimal money(BigDecimal value) {
    return value.setScale(2, RoundingMode.HALF_UP);
  }

  private double round(double value) {
    return Math.round(value * 100.0) / 100.0;
  }

  private record Demand(
      BigDecimal quantity7,
      BigDecimal quantity14,
      BigDecimal quantity30,
      BigDecimal quantity90,
      BigDecimal quantity180,
      BigDecimal quantity365) {}

  private record PurchasePlan(
      List<PlanItem> items,
      int analysisDays,
      int coverageDays,
      BigDecimal budget,
      BigDecimal totalNeedCost,
      BigDecimal plannedCost,
      BigDecimal remainingBudget) {}

  private static final class PlanItem {
    private final Inventory inventory;
    private final Demand demand;
    private final double forecastDaily;
    private final double trendPercent;
    private final Double daysRemaining;
    private final BigDecimal suggestedQty;
    private final BigDecimal purchasePrice;
    private final BigDecimal salePrice;
    private final BigDecimal suggestedCost;
    private final String priority;
    private final String reason;
    private final boolean missingPurchasePrice;
    private BigDecimal plannedQty = BigDecimal.ZERO;
    private BigDecimal plannedCost = ZERO_MONEY;
    private double priorityScore;

    private PlanItem(
        Inventory inventory,
        Demand demand,
        double forecastDaily,
        double trendPercent,
        Double daysRemaining,
        BigDecimal suggestedQty,
        BigDecimal purchasePrice,
        BigDecimal salePrice,
        BigDecimal suggestedCost,
        String priority,
        String reason,
        boolean missingPurchasePrice) {
      this.inventory = inventory;
      this.demand = demand;
      this.forecastDaily = forecastDaily;
      this.trendPercent = trendPercent;
      this.daysRemaining = daysRemaining;
      this.suggestedQty = suggestedQty;
      this.purchasePrice = purchasePrice;
      this.salePrice = salePrice;
      this.suggestedCost = suggestedCost;
      this.priority = priority;
      this.reason = reason;
      this.missingPurchasePrice = missingPurchasePrice;
    }
  }
}

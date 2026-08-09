package com.possaas.growth;

import com.possaas.inventory.Inventory;
import com.possaas.inventory.InventoryRepository;
import com.possaas.sales.SaleItemRepository;
import com.possaas.stores.StoreRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GrowthService {

  private static final int MAX_OPPORTUNITIES = 20;
  private final StoreRepository storeRepository;
  private final SaleItemRepository saleItemRepository;
  private final InventoryRepository inventoryRepository;

  public GrowthService(
      StoreRepository storeRepository,
      SaleItemRepository saleItemRepository,
      InventoryRepository inventoryRepository) {
    this.storeRepository = storeRepository;
    this.saleItemRepository = saleItemRepository;
    this.inventoryRepository = inventoryRepository;
  }

  @Transactional(readOnly = true)
  public GrowthOpportunityReportResponse getReport(UUID accountId, UUID storeId, int analysisDays) {
    storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
    int days = Math.max(7, Math.min(analysisDays, 90));
    Instant to = Instant.now();
    Instant currentFrom = to.minus(days, ChronoUnit.DAYS);
    Instant previousFrom = currentFrom.minus(days, ChronoUnit.DAYS);
    List<GrowthProductProjection> products = saleItemRepository.summarizeGrowthProducts(
        accountId, storeId, previousFrom, currentFrom, to);
    Map<UUID, Inventory> inventory = inventoryRepository.findStoreInventory(accountId, storeId).stream()
        .collect(Collectors.toMap(item -> item.getProduct().getId(), Function.identity()));

    BigDecimal currentRevenue = products.stream().map(GrowthProductProjection::getCurrentRevenue)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
    BigDecimal previousRevenue = products.stream().map(GrowthProductProjection::getPreviousRevenue)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
    BigDecimal currentProfit = products.stream().map(GrowthProductProjection::getCurrentProfit)
        .reduce(BigDecimal.ZERO, BigDecimal::add);

    List<GrowthOpportunityItemResponse> candidates = new ArrayList<>();
    for (GrowthProductProjection product : products) {
      BigDecimal revenue = safe(product.getCurrentRevenue());
      BigDecimal sold = quantity(product.getCurrentQuantity());
      if (revenue.signum() <= 0 || sold.signum() <= 0) continue;
      BigDecimal previous = safe(product.getPreviousRevenue());
      BigDecimal growth = percentChange(revenue, previous);
      BigDecimal margin = percent(safe(product.getCurrentProfit()), revenue);
      BigDecimal stock = inventory.containsKey(product.getProductId())
          ? quantity(inventory.get(product.getProductId()).getQuantity())
          : BigDecimal.ZERO;
      BigDecimal dailySales = sold.divide(BigDecimal.valueOf(days), 6, RoundingMode.HALF_UP);
      BigDecimal daysOfStock = dailySales.signum() == 0
          ? null
          : stock.max(BigDecimal.ZERO).divide(dailySales, 1, RoundingMode.HALF_UP);
      String reason = reason(stock, daysOfStock, growth, margin);
      BigDecimal suggested = suggestedPurchase(stock, dailySales, reason);
      int increasePercent = "GROWING_DEMAND".equals(reason)
          ? Math.max(10, Math.min(30, growth.divide(BigDecimal.valueOf(2), 0, RoundingMode.HALF_UP).intValue()))
          : 0;
      BigDecimal score = score(reason, growth, margin, revenue, currentRevenue);
      candidates.add(new GrowthOpportunityItemResponse(
          product.getProductId(), product.getName(), reason, money(revenue), money(previous),
          oneDecimal(growth), oneDecimal(margin), sold, quantity(product.getPreviousQuantity()), stock,
          daysOfStock, suggested, increasePercent, oneDecimal(score)));
    }
    List<GrowthOpportunityItemResponse> opportunities = candidates.stream()
        .sorted(Comparator.comparing(GrowthOpportunityItemResponse::score).reversed())
        .limit(MAX_OPPORTUNITIES)
        .toList();

    return new GrowthOpportunityReportResponse(
        accountId,
        storeId,
        days,
        to,
        money(currentRevenue),
        money(previousRevenue),
        oneDecimal(percentChange(currentRevenue, previousRevenue)),
        money(currentProfit),
        oneDecimal(percent(currentProfit, currentRevenue)),
        products.size(),
        opportunities.size(),
        opportunities);
  }

  private String reason(BigDecimal stock, BigDecimal daysOfStock, BigDecimal growth, BigDecimal margin) {
    if (stock.signum() <= 0) return "OUT_OF_STOCK";
    if (daysOfStock != null && daysOfStock.compareTo(BigDecimal.valueOf(7)) <= 0) return "LOW_STOCK";
    if (growth.compareTo(BigDecimal.valueOf(20)) >= 0) return "GROWING_DEMAND";
    if (margin.compareTo(BigDecimal.valueOf(25)) >= 0) return "HIGH_MARGIN";
    return "BESTSELLER";
  }

  private BigDecimal suggestedPurchase(BigDecimal stock, BigDecimal dailySales, String reason) {
    if (!"OUT_OF_STOCK".equals(reason) && !"LOW_STOCK".equals(reason) && !"GROWING_DEMAND".equals(reason)) {
      return BigDecimal.ZERO.setScale(3);
    }
    BigDecimal target = dailySales.multiply(BigDecimal.valueOf(14));
    return quantity(target.subtract(stock).max(BigDecimal.ZERO));
  }

  private BigDecimal score(
      String reason, BigDecimal growth, BigDecimal margin, BigDecimal revenue, BigDecimal totalRevenue) {
    BigDecimal base = switch (reason) {
      case "OUT_OF_STOCK" -> BigDecimal.valueOf(100);
      case "LOW_STOCK" -> BigDecimal.valueOf(75);
      case "GROWING_DEMAND" -> BigDecimal.valueOf(55);
      case "HIGH_MARGIN" -> BigDecimal.valueOf(35);
      default -> BigDecimal.valueOf(20);
    };
    BigDecimal growthScore = growth.max(BigDecimal.ZERO).min(BigDecimal.valueOf(100))
        .multiply(BigDecimal.valueOf(0.2));
    BigDecimal marginScore = margin.max(BigDecimal.ZERO).min(BigDecimal.valueOf(60))
        .multiply(BigDecimal.valueOf(0.15));
    BigDecimal revenueScore = totalRevenue.signum() == 0
        ? BigDecimal.ZERO
        : revenue.divide(totalRevenue, 6, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(20));
    return base.add(growthScore).add(marginScore).add(revenueScore);
  }

  private BigDecimal percentChange(BigDecimal current, BigDecimal previous) {
    if (previous == null || previous.signum() == 0) return current.signum() == 0 ? BigDecimal.ZERO : BigDecimal.valueOf(100);
    return current.subtract(previous).multiply(BigDecimal.valueOf(100))
        .divide(previous.abs(), 2, RoundingMode.HALF_UP);
  }

  private BigDecimal percent(BigDecimal part, BigDecimal total) {
    if (total == null || total.signum() == 0) return BigDecimal.ZERO;
    return part.multiply(BigDecimal.valueOf(100)).divide(total, 2, RoundingMode.HALF_UP);
  }

  private BigDecimal safe(BigDecimal value) { return value == null ? BigDecimal.ZERO : value; }
  private BigDecimal money(BigDecimal value) { return safe(value).setScale(2, RoundingMode.HALF_UP); }
  private BigDecimal quantity(BigDecimal value) { return safe(value).setScale(3, RoundingMode.HALF_UP); }
  private BigDecimal oneDecimal(BigDecimal value) { return safe(value).setScale(1, RoundingMode.HALF_UP); }
}

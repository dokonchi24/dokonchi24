package com.possaas.delivery;

import com.possaas.buyers.AppBuyer;
import com.possaas.inventory.Inventory;
import com.possaas.inventory.InventoryRepository;
import com.possaas.products.Product;
import com.possaas.publicapi.PublicErrors;
import com.possaas.publicapi.GeoDistance;
import com.possaas.publicapi.PublicCatalogService;
import com.possaas.stores.Store;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Доставка: приём заказа с витрины и работа магазина с ним. */
@Service
public class DeliveryOrderService {

  /** Больше позиций в одном заказе — это уже не розничная доставка. */
  private static final int MAX_ITEMS = 50;

  /** Защита от спама с витрины: столько незакрытых заказов на один телефон. */
  private static final int MAX_ACTIVE_ORDERS_PER_PHONE = 10;

  private final DeliveryOrderRepository deliveryOrderRepository;
  private final InventoryRepository inventoryRepository;
  private final PublicCatalogService publicCatalogService;

  public DeliveryOrderService(
      DeliveryOrderRepository deliveryOrderRepository,
      InventoryRepository inventoryRepository,
      PublicCatalogService publicCatalogService) {
    this.deliveryOrderRepository = deliveryOrderRepository;
    this.inventoryRepository = inventoryRepository;
    this.publicCatalogService = publicCatalogService;
  }

  /** Заказ с витрины. Цены берём из каталога, из запроса они не принимаются. */
  @Transactional
  public PublicDeliveryOrderResponse createFromStorefront(
      UUID storeId, CreateDeliveryOrderRequest request, AppBuyer buyer) {
    Store store = publicCatalogService.requireVisibleStore(storeId);
    Fulfillment fulfillment = request.fulfillment();
    requireFulfillmentAllowed(store, fulfillment);

    String address = trimToNull(request.address());
    if (fulfillment.needsAddress() && address == null) {
      throw PublicErrors.of(HttpStatus.BAD_REQUEST, PublicErrors.ADDRESS_REQUIRED);
    }
    if (!fulfillment.needsAddress()) {
      // самовывоз: адрес покупателя магазину не нужен, не храним его зря
      address = null;
    }

    Map<UUID, BigDecimal> merged = mergeItems(request.items());
    if (merged.size() > MAX_ITEMS) {
      throw PublicErrors.of(HttpStatus.BAD_REQUEST, PublicErrors.TOO_MANY_ITEMS);
    }

    String phone = buyer != null ? buyer.getPhone() : request.buyerPhone().trim();
    long active = deliveryOrderRepository.findTop20ByBuyerPhoneOrderByCreatedAtDesc(phone).stream()
        .filter(order -> order.getStatus().isActive())
        .count();
    if (active >= MAX_ACTIVE_ORDERS_PER_PHONE) {
      throw PublicErrors.of(HttpStatus.TOO_MANY_REQUESTS, PublicErrors.TOO_MANY_ORDERS);
    }

    if (fulfillment.needsAddress()) {
      requireInsideDeliveryZone(store, request.latitude(), request.longitude());
    }

    String buyerName = buyer != null ? buyer.fullName() : request.buyerName().trim();
    DeliveryOrder order = new DeliveryOrder(
        store.getAccount(), store, buyerName, phone, fulfillment, address);
    order.setBuyer(buyer);
    order.setNote(trimToNull(request.note()));
    order.setCoordinates(request.latitude(), request.longitude());

    for (Map.Entry<UUID, BigDecimal> entry : merged.entrySet()) {
      Inventory inventory = inventoryRepository
          .findByAccountIdAndStoreIdAndProductId(store.getAccount().getId(), store.getId(), entry.getKey())
          .orElseThrow(() -> PublicErrors.of(HttpStatus.NOT_FOUND, PublicErrors.PRODUCT_NOT_FOUND));
      Product product = inventory.getProduct();
      if (!product.isActive()) {
        throw PublicErrors.of(HttpStatus.NOT_FOUND, PublicErrors.PRODUCT_NOT_FOUND);
      }
      if (inventory.getQuantity().compareTo(entry.getValue()) < 0) {
        throw PublicErrors.of(HttpStatus.CONFLICT, PublicErrors.OUT_OF_STOCK, product.getName());
      }
      order.addItem(new DeliveryOrderItem(product, entry.getValue(), product.getSalePrice()));
    }

    // сумма товаров нужна раньше тарифа: от неё зависит порог бесплатной доставки
    order.recalculateTotal(BigDecimal.ZERO);
    BigDecimal fee = fulfillment.needsAddress()
        ? store.deliveryFeeFor(order.getItemsAmount())
        : BigDecimal.ZERO;
    order.recalculateTotal(fee);

    // saveAndFlush: иначе время создания проставится только при фиксации, и покупатель получит пустое поле
    return PublicDeliveryOrderResponse.from(deliveryOrderRepository.saveAndFlush(order));
  }

  /**
   * Сколько покупатель заплатит за доставку, до оформления заказа.
   * Витрина показывает это рядом с суммой товаров, как требует ТЗ.
   */
  @Transactional(readOnly = true)
  public DeliveryQuoteResponse quote(
      UUID storeId, Fulfillment fulfillment, BigDecimal itemsAmount, BigDecimal lat, BigDecimal lon) {
    Store store = publicCatalogService.requireVisibleStore(storeId);
    BigDecimal items = itemsAmount == null ? BigDecimal.ZERO : itemsAmount;
    if (fulfillment == null || !fulfillment.needsAddress()) {
      return new DeliveryQuoteResponse(
          Fulfillment.PICKUP, items, BigDecimal.ZERO, items, true, null, null);
    }
    Double distanceKm = GeoDistance.betweenKm(lat, lon, store.getLatitude(), store.getLongitude());
    boolean insideZone = insideDeliveryZone(store, distanceKm);
    BigDecimal fee = store.deliveryFeeFor(items);
    return new DeliveryQuoteResponse(
        Fulfillment.DELIVERY, items, fee, items.add(fee), insideZone, distanceKm,
        store.getDeliveryRadiusKm());
  }

  private void requireFulfillmentAllowed(Store store, Fulfillment fulfillment) {
    boolean allowed = fulfillment.needsAddress() ? store.isDeliveryEnabled() : store.isPickupEnabled();
    if (!allowed) {
      throw PublicErrors.of(
          HttpStatus.BAD_REQUEST,
          fulfillment.needsAddress()
              ? PublicErrors.DELIVERY_NOT_AVAILABLE
              : PublicErrors.PICKUP_NOT_AVAILABLE);
    }
  }

  /** Зона доставки: за радиусом магазин заказ не принимает. */
  private void requireInsideDeliveryZone(Store store, BigDecimal lat, BigDecimal lon) {
    Double distanceKm = GeoDistance.betweenKm(lat, lon, store.getLatitude(), store.getLongitude());
    if (!insideDeliveryZone(store, distanceKm)) {
      throw PublicErrors.of(HttpStatus.BAD_REQUEST, PublicErrors.OUTSIDE_ZONE);
    }
  }

  /**
   * Радиус не задан — возим куда угодно. Координат покупателя нет — не отказываем:
   * он мог не дать доступ к геолокации, адрес останется текстом, магазин разберётся.
   */
  private boolean insideDeliveryZone(Store store, Double distanceKm) {
    if (store.getDeliveryRadiusKm() == null || distanceKm == null) {
      return true;
    }
    return distanceKm <= store.getDeliveryRadiusKm().doubleValue();
  }

  private String trimToNull(String value) {
    return value == null || value.isBlank() ? null : value.trim();
  }

  /** История заказов покупателя по всем магазинам. */
  @Transactional(readOnly = true)
  public List<BuyerOrderResponse> buyerHistory(UUID buyerId) {
    return deliveryOrderRepository.findBuyerHistory(buyerId).stream()
        .map(BuyerOrderResponse::from)
        .toList();
  }

  /** Покупатель смотрит свой заказ: номер заказа плюс тот же телефон. */
  @Transactional(readOnly = true)
  public PublicDeliveryOrderResponse trackForBuyer(UUID storeId, UUID orderId, String phone) {
    Store store = publicCatalogService.requireVisibleStore(storeId);
    DeliveryOrder order = deliveryOrderRepository
        .findWithItems(store.getAccount().getId(), store.getId(), orderId)
        .filter(found -> phone != null && found.getBuyerPhone().equals(phone.trim()))
        .orElseThrow(() -> PublicErrors.of(HttpStatus.NOT_FOUND, PublicErrors.ORDER_NOT_FOUND));
    return PublicDeliveryOrderResponse.from(order);
  }

  @Transactional(readOnly = true)
  public DeliveryOrderPageResponse list(
      UUID accountId, UUID storeId, String statusFilter, int page, int size) {
    int safePage = Math.max(0, page);
    int safeSize = Math.max(10, Math.min(size, 100));
    List<DeliveryOrderStatus> statuses = parseStatuses(statusFilter);

    Page<DeliveryOrder> result = deliveryOrderRepository.findPage(
        accountId, storeId, statuses, PageRequest.of(safePage, safeSize));

    // позиции догружаем одним запросом на всю страницу
    if (!result.getContent().isEmpty()) {
      deliveryOrderRepository.fetchItems(result.getContent());
    }

    return new DeliveryOrderPageResponse(
        result.getContent().stream().map(DeliveryOrderResponse::from).toList(),
        result.getTotalElements(),
        safePage,
        safeSize,
        result.getTotalPages(),
        deliveryOrderRepository.countByAccountIdAndStoreIdAndStatus(
            accountId, storeId, DeliveryOrderStatus.NEW));
  }

  @Transactional(readOnly = true)
  public DeliveryOrderResponse get(UUID accountId, UUID storeId, UUID orderId) {
    return DeliveryOrderResponse.from(requireOrder(accountId, storeId, orderId));
  }

  @Transactional
  public DeliveryOrderResponse updateStatus(
      UUID accountId, UUID storeId, UUID orderId, UpdateDeliveryOrderStatusRequest request) {
    DeliveryOrder order = requireOrder(accountId, storeId, orderId);
    if (!order.getStatus().canTransitionTo(request.status())) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT,
          "Cannot change status from " + order.getStatus() + " to " + request.status());
    }
    order.setStatus(request.status());
    if (request.status() == DeliveryOrderStatus.CANCELLED) {
      order.setCancelReason(
          request.cancelReason() == null || request.cancelReason().isBlank()
              ? null
              : request.cancelReason().trim());
    }
    return DeliveryOrderResponse.from(order);
  }

  private DeliveryOrder requireOrder(UUID accountId, UUID storeId, UUID orderId) {
    return deliveryOrderRepository.findWithItems(accountId, storeId, orderId)
        .orElseThrow(() -> PublicErrors.of(HttpStatus.NOT_FOUND, PublicErrors.ORDER_NOT_FOUND));
  }

  /** Одинаковые товары в корзине складываем, иначе получится несколько строк одного товара. */
  private Map<UUID, BigDecimal> mergeItems(List<DeliveryOrderItemRequest> items) {
    Map<UUID, BigDecimal> merged = new LinkedHashMap<>();
    for (DeliveryOrderItemRequest item : items) {
      merged.merge(item.productId(), item.quantity(), BigDecimal::add);
    }
    return merged;
  }

  private List<DeliveryOrderStatus> parseStatuses(String filter) {
    if (filter == null || filter.isBlank() || "ALL".equalsIgnoreCase(filter)) {
      return null;
    }
    if ("ACTIVE".equalsIgnoreCase(filter)) {
      return List.of(
          DeliveryOrderStatus.NEW, DeliveryOrderStatus.ACCEPTED, DeliveryOrderStatus.DELIVERING);
    }
    List<DeliveryOrderStatus> statuses = new ArrayList<>();
    for (String part : filter.split(",")) {
      String trimmed = part.trim();
      if (trimmed.isEmpty()) {
        continue;
      }
      try {
        statuses.add(DeliveryOrderStatus.valueOf(trimmed.toUpperCase()));
      } catch (IllegalArgumentException ignored) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown status: " + trimmed);
      }
    }
    return statuses.isEmpty() ? null : statuses;
  }
}

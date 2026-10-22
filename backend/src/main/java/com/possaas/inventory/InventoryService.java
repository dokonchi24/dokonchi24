package com.possaas.inventory;

import com.possaas.products.Product;
import com.possaas.products.ProductRepository;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class InventoryService {

  private final StoreRepository storeRepository;
  private final ProductRepository productRepository;
  private final InventoryRepository inventoryRepository;
  private final InventoryMovementRepository movementRepository;
  private final com.possaas.products.PartNumberRepository partNumberRepository;
  private final com.possaas.storage.StorageLocationLookup locationLookup;

  public InventoryService(
      StoreRepository storeRepository,
      ProductRepository productRepository,
      InventoryRepository inventoryRepository,
      InventoryMovementRepository movementRepository,
      com.possaas.products.PartNumberRepository partNumberRepository,
      com.possaas.storage.StorageLocationLookup locationLookup) {
    this.storeRepository = storeRepository;
    this.productRepository = productRepository;
    this.inventoryRepository = inventoryRepository;
    this.movementRepository = movementRepository;
    this.partNumberRepository = partNumberRepository;
    this.locationLookup = locationLookup;
  }

  @Transactional(readOnly = true)
  public List<InventoryResponse> listStoreInventory(UUID accountId, UUID storeId) {
    ensureStore(accountId, storeId);
    // Кросс-номера одним запросом на весь список (для поиска в POS запчастей)
    return toResponses(accountId, storeId, inventoryRepository.findStoreInventory(accountId, storeId));
  }

  @Transactional(readOnly = true)
  public List<InventoryResponse> listQuickAccess(UUID accountId, UUID storeId) {
    ensureStore(accountId, storeId);
    return toResponses(
        accountId,
        storeId,
        inventoryRepository.findQuickAccessInventory(accountId, storeId));
  }

  @Transactional(readOnly = true)
  public List<InventoryResponse> searchForPos(UUID accountId, UUID storeId, String rawQuery, int limit) {
    ensureStore(accountId, storeId);
    String query = rawQuery == null ? "" : rawQuery.trim();
    if (query.isEmpty()) {
      return List.of();
    }
    Optional<Inventory> exactBarcode = inventoryRepository
        .findByAccountIdAndStoreIdAndProductBarcodeAndProductActiveTrue(accountId, storeId, query);
    if (exactBarcode.isPresent()) {
      return toResponses(accountId, storeId, List.of(exactBarcode.get()));
    }
    int safeLimit = Math.max(1, Math.min(limit, 30));
    String normalized = com.possaas.products.PartNumber.normalize(query);
    return toResponses(
        accountId,
        storeId,
        inventoryRepository.searchPosInventory(
            accountId,
            storeId,
            query,
            normalized,
            PageRequest.of(0, safeLimit)));
  }

  /**
   * Поиск детали по артикулу для движка AUTO_PARTS: продавец вводит номер в произвольном
   * формате, поэтому сравниваем нормализованные номера. Совпадения собираются по убыванию
   * силы (свой артикул → кросс-номер → штрихкод → текст), товар попадает в выдачу один раз
   * с самым сильным типом совпадения.
   */
  @Transactional(readOnly = true)
  public List<PartsSearchItemResponse> searchParts(UUID accountId, UUID storeId, String rawQuery, int limit) {
    ensureStore(accountId, storeId);
    String query = rawQuery == null ? "" : rawQuery.trim();
    if (query.isEmpty()) {
      return List.of();
    }
    int safeLimit = Math.max(1, Math.min(limit, 100));
    String normalized = com.possaas.products.PartNumber.normalize(query);
    PageRequest page = PageRequest.of(0, safeLimit);

    java.util.LinkedHashMap<UUID, Inventory> rowByProduct = new java.util.LinkedHashMap<>();
    java.util.Map<UUID, PartMatchType> typeByProduct = new java.util.HashMap<>();

    if (!normalized.isEmpty()) {
      register(rowByProduct, typeByProduct,
          inventoryRepository.findByExactPartNumberNorm(accountId, storeId, normalized, page),
          PartMatchType.EXACT_PART_NUMBER);
      register(rowByProduct, typeByProduct,
          inventoryRepository.findByCrossNumberNorm(accountId, storeId, normalized, page),
          PartMatchType.CROSS_NUMBER);
    }
    inventoryRepository
        .findByAccountIdAndStoreIdAndProductBarcodeAndProductActiveTrue(accountId, storeId, query)
        .ifPresent(row -> register(rowByProduct, typeByProduct, List.of(row), PartMatchType.BARCODE));
    register(rowByProduct, typeByProduct,
        inventoryRepository.searchPartsText(accountId, storeId, query, normalized, page),
        PartMatchType.TEXT);

    List<Inventory> rows = List.copyOf(rowByProduct.values());
    return toResponses(accountId, storeId, rows).stream()
        .map(item -> {
          PartMatchType matchType = typeByProduct.get(item.productId());
          return PartsSearchItemResponse.from(item, matchType, matchedNumber(item, matchType, normalized));
        })
        .sorted(java.util.Comparator
            .comparing((PartsSearchItemResponse item) -> item.matchType().ordinal())
            .thenComparing(PartsSearchItemResponse::name, String.CASE_INSENSITIVE_ORDER))
        .limit(safeLimit)
        .toList();
  }

  /** Аналоги: активные товары того же магазина с общим нормализованным номером. */
  @Transactional(readOnly = true)
  public List<InventoryResponse> listAnalogs(UUID accountId, UUID storeId, UUID productId) {
    ensureStore(accountId, storeId);
    Product product = productRepository.findByIdAndAccountIdAndStoreId(productId, accountId, storeId)
        .orElseThrow(() -> notFound("Product not found"));

    java.util.LinkedHashSet<String> norms = new java.util.LinkedHashSet<>();
    if (product.getPartNumberNorm() != null && !product.getPartNumberNorm().isEmpty()) {
      norms.add(product.getPartNumberNorm());
    }
    partNumberRepository.findByProductId(productId).stream()
        .map(com.possaas.products.PartNumber::getNumberNorm)
        .filter(norm -> norm != null && !norm.isEmpty())
        .forEach(norms::add);
    if (norms.isEmpty()) {
      return List.of();
    }
    return toResponses(
        accountId,
        storeId,
        inventoryRepository.findAnalogs(accountId, storeId, productId, norms));
  }

  private void register(
      java.util.LinkedHashMap<UUID, Inventory> rowByProduct,
      java.util.Map<UUID, PartMatchType> typeByProduct,
      List<Inventory> rows,
      PartMatchType matchType) {
    for (Inventory row : rows) {
      UUID productId = row.getProduct().getId();
      if (rowByProduct.putIfAbsent(productId, row) == null) {
        typeByProduct.put(productId, matchType);
      }
    }
  }

  private String matchedNumber(InventoryResponse item, PartMatchType matchType, String normalized) {
    return switch (matchType) {
      case EXACT_PART_NUMBER -> item.partNumber();
      case CROSS_NUMBER -> item.crossNumbers().stream()
          .filter(number -> com.possaas.products.PartNumber.normalize(number).equals(normalized))
          .findFirst()
          .orElse(null);
      case BARCODE -> item.barcode();
      case TEXT -> null;
    };
  }

  private List<InventoryResponse> toResponses(UUID accountId, UUID storeId, List<Inventory> rows) {
    List<UUID> productIds = rows.stream().map(r -> r.getProduct().getId()).toList();
    java.util.Map<UUID, List<String>> crossByProduct = productIds.isEmpty()
        ? java.util.Map.of()
        : partNumberRepository.findByProductIds(productIds).stream()
            .collect(java.util.stream.Collectors.groupingBy(
                pn -> pn.getProduct().getId(),
                java.util.stream.Collectors.mapping(
                    com.possaas.products.PartNumber::getNumberRaw,
                    java.util.stream.Collectors.toList())));
    java.util.Map<UUID, com.possaas.storage.StorageLocationResponse> locations =
        locationLookup.forProducts(accountId, storeId, rows.stream().map(Inventory::getProduct).toList());
    return rows.stream()
        .map(row -> InventoryResponse.from(
            row,
            crossByProduct.getOrDefault(row.getProduct().getId(), List.of()),
            locations.get(row.getProduct().getId())))
        .toList();
  }

  @Transactional
  public InventoryResponse setQuantity(
      UUID accountId,
      UUID storeId,
      UUID productId,
      InventoryAdjustmentRequest request) {
    Store store = ensureStore(accountId, storeId);
    Product product = productRepository.findByIdAndAccountIdAndStoreId(productId, accountId, storeId)
        .filter(Product::isActive)
        .orElseThrow(() -> notFound("Product not found"));

    Inventory inventory = inventoryRepository.lockInventory(accountId, storeId, productId)
        .orElseGet(() -> createInventory(store, product));
    BigDecimal previousQuantity = inventory.getQuantity();
    BigDecimal newQuantity = request.quantity();
    BigDecimal delta = newQuantity.subtract(previousQuantity);

    inventory.setQuantity(newQuantity);
    inventoryRepository.save(inventory);

    if (delta.compareTo(BigDecimal.ZERO) != 0) {
      InventoryMovement movement = new InventoryMovement();
      movement.setAccount(store.getAccount());
      movement.setStore(store);
      movement.setProduct(product);
      movement.setType(InventoryMovementType.ADJUSTMENT);
      movement.setQuantityDelta(delta);
      movement.setReason(trimToDefault(request.reason(), "Manual inventory adjustment"));
      movementRepository.save(movement);
    }

    return toResponses(accountId, storeId, List.of(inventory)).get(0);
  }

  private Inventory createInventory(Store store, Product product) {
    Inventory inventory = new Inventory();
    inventory.setAccount(store.getAccount());
    inventory.setStore(store);
    inventory.setProduct(product);
    inventory.setQuantity(BigDecimal.ZERO);
    return inventory;
  }

  private Store ensureStore(UUID accountId, UUID storeId) {
    return storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> notFound("Store not found"));
  }

  private String trimToDefault(String value, String defaultValue) {
    if (value == null || value.trim().isEmpty()) {
      return defaultValue;
    }
    return value.trim();
  }

  private ResponseStatusException notFound(String message) {
    return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
  }
}

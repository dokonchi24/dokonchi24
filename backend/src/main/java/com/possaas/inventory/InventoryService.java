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

  public InventoryService(
      StoreRepository storeRepository,
      ProductRepository productRepository,
      InventoryRepository inventoryRepository,
      InventoryMovementRepository movementRepository,
      com.possaas.products.PartNumberRepository partNumberRepository) {
    this.storeRepository = storeRepository;
    this.productRepository = productRepository;
    this.inventoryRepository = inventoryRepository;
    this.movementRepository = movementRepository;
    this.partNumberRepository = partNumberRepository;
  }

  @Transactional(readOnly = true)
  public List<InventoryResponse> listStoreInventory(UUID accountId, UUID storeId) {
    ensureStore(accountId, storeId);
    List<Inventory> rows = inventoryRepository.findStoreInventory(accountId, storeId);
    // Кросс-номера одним запросом на весь список (для поиска в POS запчастей)
    List<java.util.UUID> productIds = rows.stream().map(r -> r.getProduct().getId()).toList();
    java.util.Map<java.util.UUID, List<String>> crossByProduct = productIds.isEmpty()
        ? java.util.Map.of()
        : partNumberRepository.findByProductIds(productIds).stream()
            .collect(java.util.stream.Collectors.groupingBy(
                pn -> pn.getProduct().getId(),
                java.util.stream.Collectors.mapping(
                    com.possaas.products.PartNumber::getNumberRaw,
                    java.util.stream.Collectors.toList())));
    return rows.stream()
        .map(r -> InventoryResponse.from(r, crossByProduct.getOrDefault(r.getProduct().getId(), List.of())))
        .toList();
  }

  @Transactional(readOnly = true)
  public List<InventoryResponse> listQuickAccess(UUID accountId, UUID storeId) {
    ensureStore(accountId, storeId);
    return toResponses(inventoryRepository.findQuickAccessInventory(accountId, storeId));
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
      return toResponses(List.of(exactBarcode.get()));
    }
    int safeLimit = Math.max(1, Math.min(limit, 30));
    String normalized = com.possaas.products.PartNumber.normalize(query);
    return toResponses(inventoryRepository.searchPosInventory(
        accountId,
        storeId,
        query,
        normalized,
        PageRequest.of(0, safeLimit)));
  }

  private List<InventoryResponse> toResponses(List<Inventory> rows) {
    List<UUID> productIds = rows.stream().map(r -> r.getProduct().getId()).toList();
    java.util.Map<UUID, List<String>> crossByProduct = productIds.isEmpty()
        ? java.util.Map.of()
        : partNumberRepository.findByProductIds(productIds).stream()
            .collect(java.util.stream.Collectors.groupingBy(
                pn -> pn.getProduct().getId(),
                java.util.stream.Collectors.mapping(
                    com.possaas.products.PartNumber::getNumberRaw,
                    java.util.stream.Collectors.toList())));
    return rows.stream()
        .map(row -> InventoryResponse.from(
            row,
            crossByProduct.getOrDefault(row.getProduct().getId(), List.of())))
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

    return InventoryResponse.from(inventory);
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

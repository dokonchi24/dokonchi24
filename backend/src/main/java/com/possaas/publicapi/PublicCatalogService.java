package com.possaas.publicapi;

import com.possaas.inventory.Inventory;
import com.possaas.inventory.InventoryRepository;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Витрина для покупателя: только магазины, которые владелец сам открыл для показа. */
@Service
public class PublicCatalogService {

  private final StoreRepository storeRepository;
  private final InventoryRepository inventoryRepository;

  public PublicCatalogService(StoreRepository storeRepository, InventoryRepository inventoryRepository) {
    this.storeRepository = storeRepository;
    this.inventoryRepository = inventoryRepository;
  }

  @Transactional(readOnly = true)
  public List<PublicStoreResponse> listStores() {
    return storeRepository.findByPublicVisibleTrueAndStatusIgnoreCase("ACTIVE").stream()
        .map(PublicStoreResponse::from)
        // открытые сейчас — выше
        .sorted(Comparator
            .comparing((PublicStoreResponse s) -> !Boolean.TRUE.equals(s.openNow()))
            .thenComparing(PublicStoreResponse::name, String.CASE_INSENSITIVE_ORDER))
        .toList();
  }

  @Transactional(readOnly = true)
  public PublicStoreResponse getStore(UUID storeId) {
    return PublicStoreResponse.from(requireVisibleStore(storeId));
  }

  @Transactional(readOnly = true)
  public PublicProductPageResponse listProducts(UUID storeId, String query, int page, int size) {
    Store store = requireVisibleStore(storeId);
    int safePage = Math.max(0, page);
    int safeSize = Math.max(10, Math.min(size, 100));
    Page<Inventory> result = inventoryRepository.findProductCatalogPage(
        store.getAccount().getId(),
        store.getId(),
        query == null ? "" : query.trim(),
        "ALL",
        PageRequest.of(safePage, safeSize));
    return new PublicProductPageResponse(
        result.getContent().stream().map(PublicProductResponse::from).toList(),
        result.getTotalElements(),
        safePage,
        safeSize,
        result.getTotalPages());
  }

  private Store requireVisibleStore(UUID storeId) {
    return storeRepository.findById(storeId)
        .filter(Store::isPublicVisible)
        .filter(store -> "ACTIVE".equalsIgnoreCase(store.getStatus()))
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
  }
}

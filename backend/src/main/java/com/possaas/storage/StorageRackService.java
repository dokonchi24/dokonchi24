package com.possaas.storage;

import com.possaas.products.ProductRepository;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StorageRackService {

  private final StoreRepository storeRepository;
  private final StorageRackRepository rackRepository;
  private final ProductRepository productRepository;

  public StorageRackService(
      StoreRepository storeRepository,
      StorageRackRepository rackRepository,
      ProductRepository productRepository) {
    this.storeRepository = storeRepository;
    this.rackRepository = rackRepository;
    this.productRepository = productRepository;
  }

  @Transactional(readOnly = true)
  public List<StorageRackResponse> list(UUID accountId, UUID storeId) {
    ensureStore(accountId, storeId);
    return rackRepository
        .findByAccountIdAndStoreIdAndActiveTrueOrderBySortOrderAscCodeAsc(accountId, storeId)
        .stream()
        .map(StorageRackResponse::from)
        .toList();
  }

  @Transactional
  public StorageRackResponse create(UUID accountId, UUID storeId, StorageRackRequest request) {
    Store store = ensureStore(accountId, storeId);
    String code = request.code().trim();
    if (rackRepository.existsByCode(accountId, storeId, code, null)) {
      throw conflict("Rack code already exists: " + code);
    }
    StorageRack rack = new StorageRack();
    rack.setAccount(store.getAccount());
    rack.setStore(store);
    apply(rack, request, code);
    return StorageRackResponse.from(rackRepository.saveAndFlush(rack));
  }

  @Transactional
  public StorageRackResponse update(UUID accountId, UUID storeId, UUID rackId, StorageRackRequest request) {
    ensureStore(accountId, storeId);
    StorageRack rack = loadRack(accountId, storeId, rackId);
    String code = request.code().trim();
    if (rackRepository.existsByCode(accountId, storeId, code, rackId)) {
      throw conflict("Rack code already exists: " + code);
    }
    // Ужимать стеллаж можно только по пустым ячейкам, иначе деталь потеряет адрес
    if (request.levels() < rack.getLevels() || request.cells() < rack.getCells()) {
      long stranded = productRepository.countStoredOutsideBounds(
          accountId, storeId, rackId, request.levels(), request.cells());
      if (stranded > 0) {
        throw conflict("Cannot shrink rack %s to %d×%d: %d product(s) are stored in the cells being cut off"
            .formatted(rack.getCode(), request.levels(), request.cells(), stranded));
      }
    }
    apply(rack, request, code);
    return StorageRackResponse.from(rackRepository.saveAndFlush(rack));
  }

  @Transactional
  public void archive(UUID accountId, UUID storeId, UUID rackId) {
    ensureStore(accountId, storeId);
    StorageRack rack = loadRack(accountId, storeId, rackId);
    long stored = productRepository.countStoredOnRack(accountId, storeId, rackId);
    if (stored > 0) {
      throw conflict("Cannot archive rack %s: %d product(s) are still stored on it"
          .formatted(rack.getCode(), stored));
    }
    rack.setActive(false);
  }

  /** Проверка адреса перед назначением: стеллаж магазина, полка и ячейка в его границах. */
  @Transactional(readOnly = true)
  public StorageRack requireRackForLocation(UUID accountId, UUID storeId, UUID rackId, Short level, Short cell) {
    StorageRack rack = loadRack(accountId, storeId, rackId);
    if (!rack.isActive()) {
      throw conflict("Rack is archived: " + rack.getCode());
    }
    if (level == null || cell == null) {
      throw badRequest("Level and cell are required when a rack is set");
    }
    if (level < 1 || level > rack.getLevels()) {
      throw badRequest("Level %d is outside rack %s (1..%d)".formatted(level, rack.getCode(), rack.getLevels()));
    }
    if (cell < 1 || cell > rack.getCells()) {
      throw badRequest("Cell %d is outside rack %s (1..%d)".formatted(cell, rack.getCode(), rack.getCells()));
    }
    return rack;
  }

  private void apply(StorageRack rack, StorageRackRequest request, String code) {
    rack.setCode(code);
    rack.setName(trimToNull(request.name()));
    rack.setLevels(request.levels());
    rack.setCells(request.cells());
    rack.setColor(trimToNull(request.color()));
    rack.setSortOrder(request.sortOrder() == null ? 0 : request.sortOrder());
  }

  private StorageRack loadRack(UUID accountId, UUID storeId, UUID rackId) {
    return rackRepository.findByIdAndAccountIdAndStoreId(rackId, accountId, storeId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rack not found"));
  }

  private Store ensureStore(UUID accountId, UUID storeId) {
    return storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
  }

  private String trimToNull(String value) {
    return (value == null || value.trim().isEmpty()) ? null : value.trim();
  }

  private ResponseStatusException conflict(String message) {
    return new ResponseStatusException(HttpStatus.CONFLICT, message);
  }

  private ResponseStatusException badRequest(String message) {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
  }
}

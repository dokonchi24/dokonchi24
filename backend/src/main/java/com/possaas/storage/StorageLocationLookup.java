package com.possaas.storage;

import com.possaas.products.Product;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Адреса для целой выдачи: стеллажи подтягиваются одним запросом независимо от числа строк,
 * иначе поиск по артикулу превратился бы в N+1.
 */
@Service
public class StorageLocationLookup {

  private final StorageRackRepository rackRepository;

  public StorageLocationLookup(StorageRackRepository rackRepository) {
    this.rackRepository = rackRepository;
  }

  @Transactional(readOnly = true)
  public Map<UUID, StorageLocationResponse> forProducts(
      UUID accountId,
      UUID storeId,
      Collection<Product> products) {
    Set<UUID> rackIds = products.stream()
        .map(Product::getRackId)
        .filter(Objects::nonNull)
        .collect(Collectors.toSet());
    if (rackIds.isEmpty()) {
      return Map.of();
    }
    Map<UUID, StorageRack> racksById = rackRepository
        .findByAccountIdAndStoreIdAndActiveTrueAndIdIn(accountId, storeId, rackIds)
        .stream()
        .collect(Collectors.toMap(StorageRack::getId, Function.identity()));

    Map<UUID, StorageLocationResponse> locations = new HashMap<>();
    for (Product product : products) {
      if (product.getRackId() == null) {
        continue;
      }
      StorageLocationResponse location = StorageLocationResponse.of(
          racksById.get(product.getRackId()), product.getLevel(), product.getCell());
      if (location != null) {
        locations.put(product.getId(), location);
      }
    }
    return locations;
  }
}

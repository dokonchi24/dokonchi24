package com.possaas.products;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductRepository extends JpaRepository<Product, UUID> {

  List<Product> findByAccountIdAndStoreIdAndActiveTrueOrderByName(UUID accountId, UUID storeId);

  Optional<Product> findByIdAndAccountIdAndStoreId(UUID id, UUID accountId, UUID storeId);

  List<Product> findAllByIdInAndAccountIdAndStoreIdAndActiveTrue(
      List<UUID> ids,
      UUID accountId,
      UUID storeId);

  Optional<Product> findByAccountIdAndStoreIdAndBarcode(UUID accountId, UUID storeId, String barcode);

  boolean existsByAccountIdAndStoreIdAndBarcode(UUID accountId, UUID storeId, String barcode);
}

package com.possaas.products;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PartNumberRepository extends JpaRepository<PartNumber, UUID> {

  List<PartNumber> findByProductId(UUID productId);

  @Query("select pn from PartNumber pn where pn.product.id in :productIds")
  List<PartNumber> findByProductIds(@Param("productIds") List<UUID> productIds);

  @Modifying
  @Query("delete from PartNumber pn where pn.product.id = :productId")
  void deleteByProductId(@Param("productId") UUID productId);
}

package com.possaas.publicapi;

import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Открытая часть API: работает без токена, отдаёт только разрешённое владельцем. */
@RestController
@RequestMapping("/api/public/stores")
public class PublicStoreController {

  private final PublicCatalogService publicCatalogService;

  public PublicStoreController(PublicCatalogService publicCatalogService) {
    this.publicCatalogService = publicCatalogService;
  }

  @GetMapping
  public List<PublicStoreResponse> stores() {
    return publicCatalogService.listStores();
  }

  @GetMapping("/{storeId}")
  public PublicStoreResponse store(@PathVariable UUID storeId) {
    return publicCatalogService.getStore(storeId);
  }

  @GetMapping("/{storeId}/products")
  public PublicProductPageResponse products(
      @PathVariable UUID storeId,
      @RequestParam(defaultValue = "") String query,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "30") int size) {
    return publicCatalogService.listProducts(storeId, query, page, size);
  }
}

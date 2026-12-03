package com.possaas.products;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/products")
public class ProductController {

  private final ProductService productService;

  public ProductController(ProductService productService) {
    this.productService = productService;
  }

  @GetMapping
  public List<ProductResponse> list(@PathVariable UUID accountId, @PathVariable UUID storeId) {
    return productService.listProducts(accountId, storeId);
  }

  @GetMapping("/page")
  public ProductCatalogPageResponse page(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam(defaultValue = "") String query,
      @RequestParam(defaultValue = "ALL") String mode,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "50") int size) {
    return productService.getCatalogPage(accountId, storeId, query, mode, page, size);
  }

  /** Подсказка названия по штрихкоду: только название и сколько магазинов его так зовут. */
  @GetMapping("/barcode-hint")
  public BarcodeHintResponse barcodeHint(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam String barcode) {
    return productService.barcodeHint(accountId, storeId, barcode);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public ProductResponse create(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @Valid @RequestBody ProductRequest request) {
    return productService.createProduct(accountId, storeId, request);
  }

  @PutMapping("/{productId}")
  public ProductResponse update(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID productId,
      @Valid @RequestBody ProductRequest request) {
    return productService.updateProduct(accountId, storeId, productId, request);
  }

  @PatchMapping("/{productId}/quick-access")
  public ProductResponse updateQuickAccess(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID productId,
      @Valid @RequestBody UpdateQuickAccessRequest request) {
    return productService.updateQuickAccess(accountId, storeId, productId, request);
  }

  @PatchMapping("/{productId}/location")
  public ProductResponse updateLocation(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID productId,
      @Valid @RequestBody(required = false) UpdateProductLocationRequest request) {
    return productService.updateLocation(accountId, storeId, productId, request);
  }

  @PostMapping("/bulk")
  public ProductBulkResponse bulkCreate(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestBody ProductBulkRequest request) {
    return productService.bulkCreate(accountId, storeId, request);
  }

  @PostMapping("/archive-bulk")
  public ProductBulkArchiveResponse archiveBulk(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @Valid @RequestBody ProductBulkArchiveRequest request) {
    return productService.archiveProducts(accountId, storeId, request);
  }

  @DeleteMapping("/{productId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void archive(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID productId) {
    productService.archiveProduct(accountId, storeId, productId);
  }
}

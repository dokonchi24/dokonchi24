package com.possaas.products;

import com.possaas.accounts.Account;
import com.possaas.accounts.AccountRepository;
import com.possaas.inventory.Inventory;
import com.possaas.inventory.InventoryRepository;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProductService {

  private final AccountRepository accountRepository;
  private final ProductRepository productRepository;
  private final StoreRepository storeRepository;
  private final InventoryRepository inventoryRepository;
  private final PartNumberRepository partNumberRepository;
  private final com.possaas.storage.StorageRackService storageRackService;
  private final com.possaas.storage.StorageLocationLookup locationLookup;

  public ProductService(
      AccountRepository accountRepository,
      ProductRepository productRepository,
      StoreRepository storeRepository,
      InventoryRepository inventoryRepository,
      PartNumberRepository partNumberRepository,
      com.possaas.storage.StorageRackService storageRackService,
      com.possaas.storage.StorageLocationLookup locationLookup) {
    this.accountRepository = accountRepository;
    this.productRepository = productRepository;
    this.storeRepository = storeRepository;
    this.inventoryRepository = inventoryRepository;
    this.partNumberRepository = partNumberRepository;
    this.storageRackService = storageRackService;
    this.locationLookup = locationLookup;
  }

  @Transactional(readOnly = true)
  public List<ProductResponse> listProducts(UUID accountId, UUID storeId) {
    ensureStore(accountId, storeId);
    List<Product> products =
        productRepository.findByAccountIdAndStoreIdAndActiveTrueOrderByName(accountId, storeId);
    java.util.Map<UUID, List<String>> crossByProduct = crossNumbersFor(products);
    java.util.Map<UUID, com.possaas.storage.StorageLocationResponse> locations =
        locationLookup.forProducts(accountId, storeId, products);
    return products.stream()
        .map(p -> ProductResponse.from(
            p,
            crossByProduct.getOrDefault(p.getId(), List.of()),
            locations.get(p.getId())))
        .toList();
  }

  /**
   * Подсказка названия по штрихкоду из общей базы всех магазинов.
   *
   * <p>Нужна, чтобы продавец не вбивал название руками: код отсканирован, название
   * уже известно соседям. Отдаём только название и сколько магазинов его так зовут —
   * цены, закупки и остатки чужих магазинов наружу не уходят.
   */
  @Transactional(readOnly = true)
  public BarcodeHintResponse barcodeHint(UUID accountId, UUID storeId, String barcode) {
    ensureStore(accountId, storeId);
    String code = normalizeBarcode(barcode);
    if (code == null) {
      return BarcodeHintResponse.empty();
    }
    // у себя такой товар уже есть — подсказывать нечего, его найдёт обычный поиск
    if (productRepository.existsByAccountIdAndStoreIdAndBarcode(accountId, storeId, code)) {
      return BarcodeHintResponse.empty();
    }
    List<String> names = productRepository.findBarcodeNamesElsewhere(code, storeId);
    if (names.isEmpty()) {
      return BarcodeHintResponse.empty();
    }
    return new BarcodeHintResponse(
        names.get(0), productRepository.countStoresWithBarcode(code, storeId));
  }

  private java.util.Map<UUID, List<String>> crossNumbersFor(List<Product> products) {
    if (products.isEmpty()) {
      return java.util.Map.of();
    }
    List<UUID> ids = products.stream().map(Product::getId).toList();
    return partNumberRepository.findByProductIds(ids).stream()
        .collect(java.util.stream.Collectors.groupingBy(
            pn -> pn.getProduct().getId(),
            java.util.stream.Collectors.mapping(PartNumber::getNumberRaw, java.util.stream.Collectors.toList())));
  }

  @Transactional
  public ProductResponse createProduct(UUID accountId, UUID storeId, ProductRequest request) {
    Account account = accountRepository.findById(accountId)
        .orElseThrow(() -> notFound("Account not found"));
    Store store = ensureStore(accountId, storeId);
    String barcode = normalizeBarcode(request.barcode());

    if (barcode != null && productRepository.existsByAccountIdAndStoreIdAndBarcode(accountId, storeId, barcode)) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Product barcode already exists");
    }

    Product product = new Product();
    product.setAccount(account);
    product.setStore(store);
    apply(product, request, barcode);

    Product saved = productRepository.save(product);
    Inventory inventory = new Inventory();
    inventory.setAccount(account);
    inventory.setStore(store);
    inventory.setProduct(saved);
    inventory.setQuantity(BigDecimal.ZERO);
    inventoryRepository.save(inventory);
    List<String> crosses = replaceCrossNumbers(saved, request.crossNumbers());
    return ProductResponse.from(saved, crosses, locationOf(saved));
  }

  @Transactional
  public ProductResponse updateProduct(UUID accountId, UUID storeId, UUID productId, ProductRequest request) {
    Product product = productRepository.findByIdAndAccountIdAndStoreId(productId, accountId, storeId)
        .orElseThrow(() -> notFound("Product not found"));
    String barcode = normalizeBarcode(request.barcode());

    if (barcode != null) {
      productRepository.findByAccountIdAndStoreIdAndBarcode(accountId, storeId, barcode)
          .filter(existing -> !existing.getId().equals(productId))
          .ifPresent(existing -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Product barcode already exists");
          });
    }

    apply(product, request, barcode);
    List<String> crosses = replaceCrossNumbers(product, request.crossNumbers());
    return ProductResponse.from(product, crosses, locationOf(product));
  }

  @Transactional
  public ProductBulkResponse bulkCreate(UUID accountId, UUID storeId, ProductBulkRequest request) {
    Account account = accountRepository.findById(accountId)
        .orElseThrow(() -> notFound("Account not found"));
    Store store = ensureStore(accountId, storeId);

    int created = 0, skipped = 0;
    java.util.List<ProductBulkResponse.RowError> errors = new java.util.ArrayList<>();

    java.util.List<ProductBulkRequest.Row> rows = request.rows() == null ? List.of() : request.rows();
    for (int i = 0; i < rows.size(); i++) {
      ProductBulkRequest.Row row = rows.get(i);
      int rowNum = i + 2; // 1-based + header

      if (row.name() == null || row.name().isBlank()) {
        errors.add(new ProductBulkResponse.RowError(rowNum, row.barcode(), "Nomi bo'sh"));
        skipped++;
        continue;
      }

      ProductType productType;
      ProductUnit unit;
      try {
        productType = ProductType.valueOf(row.productType() == null ? "" : row.productType().trim().toUpperCase());
      } catch (IllegalArgumentException e) {
        errors.add(new ProductBulkResponse.RowError(rowNum, row.barcode(), "Turi noto'g'ri: " + row.productType()));
        skipped++;
        continue;
      }
      try {
        unit = ProductUnit.valueOf(row.unit() == null ? "" : row.unit().trim().toUpperCase());
      } catch (IllegalArgumentException e) {
        errors.add(new ProductBulkResponse.RowError(rowNum, row.barcode(), "Birlik noto'g'ri: " + row.unit()));
        skipped++;
        continue;
      }

      String barcode = normalizeBarcode(row.barcode());
      if (barcode != null && productRepository.existsByAccountIdAndStoreIdAndBarcode(accountId, storeId, barcode)) {
        errors.add(new ProductBulkResponse.RowError(rowNum, barcode, "Shtrixkod allaqachon mavjud"));
        skipped++;
        continue;
      }

      Product product = new Product();
      product.setAccount(account);
      product.setStore(store);
      product.setBarcode(barcode);
      product.setName(row.name().trim());
      product.setProductType(productType);
      product.setUnit(unit);
      product.setPurchasePrice(row.purchasePrice() != null ? row.purchasePrice() : java.math.BigDecimal.ZERO);
      product.setSalePrice(row.salePrice() != null ? row.salePrice() : java.math.BigDecimal.ZERO);
      product.setQuickAccess(barcode == null);
      Product saved = productRepository.save(product);

      BigDecimal stock = row.initialStock() != null && row.initialStock().compareTo(BigDecimal.ZERO) > 0
          ? row.initialStock() : BigDecimal.ZERO;
      Inventory inv = new Inventory();
      inv.setAccount(account);
      inv.setStore(store);
      inv.setProduct(saved);
      inv.setQuantity(stock);
      inventoryRepository.save(inv);

      created++;
    }

    return new ProductBulkResponse(created, skipped, errors);
  }

  @Transactional
  public void archiveProduct(UUID accountId, UUID storeId, UUID productId) {
    Product product = productRepository.findByIdAndAccountIdAndStoreId(productId, accountId, storeId)
        .orElseThrow(() -> notFound("Product not found"));
    product.setActive(false);
  }

  @Transactional
  public ProductBulkArchiveResponse archiveProducts(
      UUID accountId,
      UUID storeId,
      ProductBulkArchiveRequest request) {
    ensureStore(accountId, storeId);
    List<UUID> productIds = request.productIds().stream().distinct().toList();
    if (productIds.size() != request.productIds().size()) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Product selection contains duplicates");
    }
    if (request.confirmationCount() != productIds.size()) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Confirmation count does not match selection");
    }

    List<Product> products = productRepository.findAllByIdInAndAccountIdAndStoreIdAndActiveTrue(
        productIds,
        accountId,
        storeId);
    if (products.size() != productIds.size()) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT,
          "Some selected products are missing, already archived, or belong to another store");
    }

    products.forEach(product -> product.setActive(false));
    return new ProductBulkArchiveResponse(products.size());
  }

  @Transactional
  public ProductResponse updateQuickAccess(
      UUID accountId,
      UUID storeId,
      UUID productId,
      UpdateQuickAccessRequest request) {
    Product product = productRepository.findByIdAndAccountIdAndStoreId(productId, accountId, storeId)
        .filter(Product::isActive)
        .orElseThrow(() -> notFound("Product not found"));
    product.setQuickAccess(product.getBarcode() == null || request.quickAccess());
    List<String> crosses = partNumberRepository.findByProductId(productId).stream()
        .map(PartNumber::getNumberRaw)
        .toList();
    return ProductResponse.from(product, crosses, locationOf(product));
  }

  /**
   * Адрес хранения назначается прямо с кассы, поэтому это отдельный маленький эндпоинт,
   * а не полное обновление товара. Пустое тело или rackId = null очищает адрес.
   */
  @Transactional
  public ProductResponse updateLocation(
      UUID accountId,
      UUID storeId,
      UUID productId,
      UpdateProductLocationRequest request) {
    Product product = productRepository.findByIdAndAccountIdAndStoreId(productId, accountId, storeId)
        .filter(Product::isActive)
        .orElseThrow(() -> notFound("Product not found"));

    UUID rackId = request == null ? null : request.rackId();
    if (rackId == null) {
      product.setLocation(null, null, null);
      return ProductResponse.from(product, crossNumbersOf(productId));
    }
    com.possaas.storage.StorageRack rack =
        storageRackService.requireRackForLocation(accountId, storeId, rackId, request.level(), request.cell());
    product.setLocation(rack.getId(), request.level(), request.cell());
    return ProductResponse.from(
        product,
        crossNumbersOf(productId),
        com.possaas.storage.StorageLocationResponse.of(rack, product.getLevel(), product.getCell()));
  }

  private com.possaas.storage.StorageLocationResponse locationOf(Product product) {
    return locationLookup.forProducts(
        product.getAccount().getId(),
        product.getStore().getId(),
        List.of(product)).get(product.getId());
  }

  private List<String> crossNumbersOf(UUID productId) {
    return partNumberRepository.findByProductId(productId).stream()
        .map(PartNumber::getNumberRaw)
        .toList();
  }

  @Transactional(readOnly = true)
  public ProductCatalogPageResponse getCatalogPage(
      UUID accountId,
      UUID storeId,
      String query,
      String mode,
      int page,
      int size) {
    ensureStore(accountId, storeId);
    String safeQuery = query == null ? "" : query.trim();
    String safeMode = switch (mode == null ? "ALL" : mode.trim().toUpperCase()) {
      case "QUICK" -> "QUICK";
      case "NO_BARCODE" -> "NO_BARCODE";
      default -> "ALL";
    };
    int safePage = Math.max(0, page);
    int safeSize = Math.max(10, Math.min(size, 100));
    Page<Inventory> result = inventoryRepository.findProductCatalogPage(
        accountId,
        storeId,
        safeQuery,
        safeMode,
        PageRequest.of(safePage, safeSize));

    List<Product> products = result.getContent().stream().map(Inventory::getProduct).toList();
    java.util.Map<UUID, List<String>> crossByProduct = crossNumbersFor(products);
    java.util.Map<UUID, com.possaas.storage.StorageLocationResponse> locations =
        locationLookup.forProducts(accountId, storeId, products);
    List<ProductCatalogItemResponse> items = result.getContent().stream()
        .map(inventory -> ProductCatalogItemResponse.from(
            inventory,
            crossByProduct.getOrDefault(inventory.getProduct().getId(), List.of()),
            locations.get(inventory.getProduct().getId())))
        .toList();
    return new ProductCatalogPageResponse(
        items,
        result.getTotalElements(),
        safePage,
        safeSize,
        result.getTotalPages());
  }

  private Store ensureStore(UUID accountId, UUID storeId) {
    return storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> notFound("Store not found"));
  }

  private void apply(Product product, ProductRequest request, String barcode) {
    product.setBarcode(barcode);
    product.setName(request.name().trim());
    product.setProductType(request.productType());
    product.setUnit(request.unit());
    product.setPurchasePrice(request.purchasePrice());
    product.setSalePrice(request.salePrice());
    product.setWholesalePrice(request.wholesalePrice());
    product.setBrand(trimToNull(request.brand()));
    product.setPartNumber(trimToNull(request.partNumber()));
    product.setFitment(trimToNull(request.fitment()));
    product.setShelf(trimToNull(request.shelf()));
    if (request.rackId() == null) {
      product.setLocation(null, null, null);
    } else {
      com.possaas.storage.StorageRack rack = storageRackService.requireRackForLocation(
          product.getAccount().getId(),
          product.getStore().getId(),
          request.rackId(),
          request.level(),
          request.cell());
      product.setLocation(rack.getId(), request.level(), request.cell());
    }
    if (barcode == null) {
      product.setQuickAccess(true);
    } else if (request.quickAccess() != null) {
      product.setQuickAccess(request.quickAccess());
    }
  }

  /** Полная замена кросс-номеров детали; дубликаты и пустые строки отбрасываются. */
  private List<String> replaceCrossNumbers(Product product, List<String> raw) {
    partNumberRepository.deleteByProductId(product.getId());
    if (raw == null || raw.isEmpty()) {
      return List.of();
    }
    java.util.LinkedHashMap<String, String> unique = new java.util.LinkedHashMap<>();
    for (String r : raw) {
      if (r == null) continue;
      String trimmed = r.trim();
      String norm = PartNumber.normalize(trimmed);
      if (!norm.isEmpty()) {
        unique.putIfAbsent(norm, trimmed);
      }
    }
    List<String> saved = new java.util.ArrayList<>();
    for (String rawNumber : unique.values()) {
      PartNumber pn = new PartNumber();
      pn.setProduct(product);
      pn.setNumberRaw(rawNumber);
      partNumberRepository.save(pn);
      saved.add(rawNumber);
    }
    return saved;
  }

  private String trimToNull(String value) {
    return (value == null || value.trim().isEmpty()) ? null : value.trim();
  }

  private String normalizeBarcode(String barcode) {
    if (barcode == null || barcode.trim().isEmpty()) {
      return null;
    }
    return barcode.trim();
  }

  private ResponseStatusException notFound(String message) {
    return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
  }
}

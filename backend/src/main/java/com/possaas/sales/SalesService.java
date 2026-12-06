package com.possaas.sales;

import com.possaas.customers.Customer;
import com.possaas.customers.CustomerRepository;
import com.possaas.debts.DebtService;
import com.possaas.inventory.Inventory;
import com.possaas.inventory.InventoryMovement;
import com.possaas.inventory.InventoryMovementRepository;
import com.possaas.inventory.InventoryMovementType;
import com.possaas.inventory.InventoryRepository;
import com.possaas.products.Product;
import com.possaas.products.ProductRepository;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import com.possaas.analytics.SalesSummaryProjection;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SalesService {

  private final StoreRepository storeRepository;
  private final ProductRepository productRepository;
  private final InventoryRepository inventoryRepository;
  private final InventoryMovementRepository movementRepository;
  private final SaleRepository saleRepository;
  private final CustomerRepository customerRepository;
  private final DebtService debtService;

  public SalesService(
      StoreRepository storeRepository,
      ProductRepository productRepository,
      InventoryRepository inventoryRepository,
      InventoryMovementRepository movementRepository,
      SaleRepository saleRepository,
      CustomerRepository customerRepository,
      DebtService debtService) {
    this.storeRepository = storeRepository;
    this.productRepository = productRepository;
    this.inventoryRepository = inventoryRepository;
    this.movementRepository = movementRepository;
    this.saleRepository = saleRepository;
    this.customerRepository = customerRepository;
    this.debtService = debtService;
  }

  @Transactional
  public SaleResponse completeSale(UUID accountId, UUID storeId, UUID userId, CompleteSaleRequest request) {
    return completeSale(accountId, storeId, userId, request, Map.of());
  }

  /**
   * Продажа по заранее согласованным ценам позиций. Единственный потребитель — выдача заказа
   * под клиента: цену обсудили при заказе, и прайс на день выдачи её менять не должен.
   * Себестоимость и прибыль считаются как обычно, от purchase_price товара.
   */
  @Transactional
  public SaleResponse completeSaleAtAgreedPrices(
      UUID accountId,
      UUID storeId,
      UUID userId,
      List<AgreedPriceSaleItem> agreedItems,
      PaymentMethod paymentMethod) {
    Map<UUID, BigDecimal> agreedPrices = new LinkedHashMap<>();
    List<CompleteSaleItemRequest> items = new ArrayList<>();
    for (AgreedPriceSaleItem item : agreedItems) {
      BigDecimal price = money(item.unitPrice());
      BigDecimal existing = agreedPrices.putIfAbsent(item.productId(), price);
      if (existing != null && existing.compareTo(price) != 0) {
        throw conflict("The same product is listed twice at different prices");
      }
      items.add(new CompleteSaleItemRequest(item.productId(), item.quantity()));
    }
    return completeSale(
        accountId,
        storeId,
        userId,
        new CompleteSaleRequest(userId, paymentMethod, BigDecimal.ZERO, items, null, null, null, null),
        agreedPrices);
  }

  private SaleResponse completeSale(
      UUID accountId,
      UUID storeId,
      UUID userId,
      CompleteSaleRequest request,
      Map<UUID, BigDecimal> agreedPrices) {
    Store store = ensureStore(accountId, storeId);
    List<CompleteSaleItemRequest> normalizedItems = mergeDuplicateItems(request.items());
    BigDecimal discountTotal = money(request.discountTotal() == null ? BigDecimal.ZERO : request.discountTotal());
    PriceTier priceTier = request.priceTier() == null ? PriceTier.RETAIL : request.priceTier();

    Sale sale = new Sale();
    sale.setAccount(store.getAccount());
    sale.setStore(store);
    sale.setCashierUserId(userId);
    sale.setStatus(SaleStatus.COMPLETED);
    sale.setDiscountTotal(discountTotal);

    BigDecimal subtotal = BigDecimal.ZERO;
    BigDecimal costTotal = BigDecimal.ZERO;

    for (CompleteSaleItemRequest itemRequest : normalizedItems) {
      Product product = productRepository.findByIdAndAccountIdAndStoreId(itemRequest.productId(), accountId, storeId)
          .filter(Product::isActive)
          .orElseThrow(() -> notFound("Product not found: " + itemRequest.productId()));
      BigDecimal quantity = quantity(itemRequest.quantity());
      Inventory inventory = inventoryRepository.lockInventory(accountId, storeId, product.getId())
          .orElseThrow(() -> conflict("Inventory not found for product: " + product.getName()));

      if (inventory.getQuantity().compareTo(quantity) < 0) {
        throw conflict("Insufficient stock for product: " + product.getName());
      }

      BigDecimal unitPrice = agreedPrices.getOrDefault(product.getId(), unitPrice(product, priceTier));
      BigDecimal lineTotal = money(unitPrice.multiply(quantity));
      BigDecimal lineCostTotal = money(product.getPurchasePrice().multiply(quantity));
      BigDecimal lineProfit = money(lineTotal.subtract(lineCostTotal));

      inventory.setQuantity(quantity(inventory.getQuantity().subtract(quantity)));

      SaleItem saleItem = new SaleItem();
      saleItem.setAccount(store.getAccount());
      saleItem.setStore(store);
      saleItem.setProduct(product);
      saleItem.setBarcodeSnapshot(product.getBarcode());
      saleItem.setNameSnapshot(product.getName());
      saleItem.setQuantity(quantity);
      saleItem.setSalePrice(unitPrice);
      saleItem.setPurchasePrice(product.getPurchasePrice());
      saleItem.setLineTotal(lineTotal);
      saleItem.setCostTotal(lineCostTotal);
      saleItem.setProfit(lineProfit);
      sale.addItem(saleItem);

      InventoryMovement movement = new InventoryMovement();
      movement.setAccount(store.getAccount());
      movement.setStore(store);
      movement.setProduct(product);
      movement.setType(InventoryMovementType.SALE);
      movement.setQuantityDelta(quantity.negate());
      movement.setReason("Sale");
      movementRepository.save(movement);

      subtotal = subtotal.add(lineTotal);
      costTotal = costTotal.add(lineCostTotal);
    }

    if (discountTotal.compareTo(subtotal) > 0) {
      throw conflict("Discount cannot be greater than subtotal");
    }

    BigDecimal total = money(subtotal.subtract(discountTotal));
    BigDecimal profit = money(total.subtract(costTotal));
    sale.setSubtotal(money(subtotal));
    sale.setTotal(total);
    sale.setCostTotal(money(costTotal));
    sale.setProfit(profit);

    // Покупатель чека. Касса привязывает его сканированием кода покупателя, и сама
    // привязка продажу долговой не делает: долг — это срок и неполная оплата.
    Customer customer = request.customerId() == null
        ? null
        : customerRepository.findByIdAndAccountId(request.customerId(), accountId)
            .filter(Customer::isActive)
            .orElseThrow(() -> notFound("Customer not found"));
    sale.setCustomer(customer);

    boolean debtSale = request.dueDate() != null || request.paidAmount() != null;
    BigDecimal paidAmount;
    if (debtSale) {
      if (customer == null || request.dueDate() == null) {
        throw conflict("Customer and due date are required for a debt sale");
      }
      LocalDate today = LocalDate.now(ZoneId.of(store.getTimezone()));
      if (request.dueDate().isBefore(today)) {
        throw conflict("Debt due date cannot be in the past");
      }
      paidAmount = money(request.paidAmount() == null ? BigDecimal.ZERO : request.paidAmount());
      if (paidAmount.compareTo(total) >= 0) {
        throw conflict("Debt sale must have an outstanding amount");
      }
      debtService.ensureWithinCreditLimit(accountId, customer, total.subtract(paidAmount));
      sale.setPaymentMethod(paidAmount.signum() == 0 ? PaymentMethod.CREDIT : request.paymentMethod());
    } else {
      validateImmediatePaymentMethod(request.paymentMethod());
      paidAmount = total;
      sale.setPaymentMethod(request.paymentMethod());
    }
    sale.setPaidAmount(paidAmount);

    // saveAndFlush: @CreationTimestamp заполняется только при flush,
    // иначе createdAt в ответе будет null
    Sale saved = saleRepository.saveAndFlush(sale);
    if (debtSale) {
      debtService.createForSale(
          store,
          saved,
          customer,
          total,
          paidAmount,
          request.dueDate(),
          request.paymentMethod(),
          userId);
    }
    return SaleResponse.from(saved);
  }

  /**
   * Возврат чека. Без тела запроса — полный возврат (так вызывает продуктовая касса),
   * с items — возврат указанных количеств.
   */
  @Transactional
  public SaleResponse returnSale(UUID accountId, UUID storeId, UUID saleId, ReturnSaleRequest request) {
    ReturnReason reason = request == null ? null : request.reason();
    if (request == null || request.items() == null) {
      return returnWholeSale(accountId, storeId, saleId, reason);
    }
    if (request.items().isEmpty()) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Return items must not be empty");
    }
    return returnSaleItems(accountId, storeId, saleId, request.items(), reason);
  }

  private SaleResponse returnWholeSale(UUID accountId, UUID storeId, UUID saleId, ReturnReason reason) {
    Store store = ensureStore(accountId, storeId);
    Sale original = saleRepository.findById(saleId)
        .filter(s -> s.getAccount().getId().equals(accountId) && s.getStore().getId().equals(storeId))
        .orElseThrow(() -> notFound("Sale not found"));

    if (original.getStatus() != SaleStatus.COMPLETED) {
      throw conflict("Only COMPLETED sales can be returned");
    }

    debtService.cancelForReturn(accountId, storeId, saleId);

    Sale returnSale = new Sale();
    returnSale.setAccount(store.getAccount());
    returnSale.setStore(store);
    returnSale.setCashierUserId(original.getCashierUserId());
    returnSale.setStatus(SaleStatus.RETURNED);
    returnSale.setOriginalSale(original);
    returnSale.setReturnReason(reason);
    returnSale.setPaymentMethod(original.getPaymentMethod());
    returnSale.setPaidAmount(original.getPaidAmount().negate());
    returnSale.setDiscountTotal(original.getDiscountTotal().negate());

    for (SaleItem originalItem : original.getItems()) {
      Inventory inventory = inventoryRepository.lockInventory(accountId, storeId, originalItem.getProduct().getId())
          .orElseThrow(() -> conflict("Inventory not found for: " + originalItem.getNameSnapshot()));

      inventory.setQuantity(quantity(inventory.getQuantity().add(originalItem.getQuantity())));
      originalItem.setReturnedQuantity(originalItem.getQuantity());

      SaleItem item = new SaleItem();
      item.setAccount(store.getAccount());
      item.setStore(store);
      item.setProduct(originalItem.getProduct());
      item.setBarcodeSnapshot(originalItem.getBarcodeSnapshot());
      item.setNameSnapshot(originalItem.getNameSnapshot());
      item.setQuantity(originalItem.getQuantity().negate());
      item.setSalePrice(originalItem.getSalePrice());
      item.setPurchasePrice(originalItem.getPurchasePrice());
      item.setLineTotal(originalItem.getLineTotal().negate());
      item.setCostTotal(originalItem.getCostTotal().negate());
      item.setProfit(originalItem.getProfit().negate());
      returnSale.addItem(item);

      InventoryMovement movement = new InventoryMovement();
      movement.setAccount(store.getAccount());
      movement.setStore(store);
      movement.setProduct(originalItem.getProduct());
      movement.setType(InventoryMovementType.RETURN);
      movement.setQuantityDelta(originalItem.getQuantity());
      movement.setReason("Return of sale " + saleId);
      movementRepository.save(movement);
    }

    returnSale.setSubtotal(original.getSubtotal().negate());
    returnSale.setTotal(original.getTotal().negate());
    returnSale.setCostTotal(original.getCostTotal().negate());
    returnSale.setProfit(original.getProfit().negate());

    original.setStatus(SaleStatus.RETURNED);

    return SaleResponse.from(saleRepository.saveAndFlush(returnSale));
  }

  /**
   * Частичный возврат: остаток возвращается на склад, returned_quantity растёт, исходный чек
   * становится PARTIALLY_RETURNED, а когда возвращено всё — RETURNED. Скидка исходного чека
   * распределяется пропорционально возвращаемой сумме.
   */
  private SaleResponse returnSaleItems(
      UUID accountId,
      UUID storeId,
      UUID saleId,
      List<ReturnSaleItemRequest> requestedItems,
      ReturnReason reason) {
    Store store = ensureStore(accountId, storeId);
    Sale original = saleRepository.findById(saleId)
        .filter(s -> s.getAccount().getId().equals(accountId) && s.getStore().getId().equals(storeId))
        .orElseThrow(() -> notFound("Sale not found"));

    if (original.getStatus() != SaleStatus.COMPLETED && original.getStatus() != SaleStatus.PARTIALLY_RETURNED) {
      throw conflict("Only COMPLETED or PARTIALLY_RETURNED sales can be returned");
    }
    if (debtService.hasOpenDebt(accountId, storeId, saleId)) {
      throw conflict("Partial return is not supported for a debt sale: return the whole sale instead");
    }

    Map<UUID, SaleItem> originalItems = original.getItems().stream()
        .collect(Collectors.toMap(SaleItem::getId, Function.identity()));
    Map<UUID, BigDecimal> requestedQuantities = new LinkedHashMap<>();
    for (ReturnSaleItemRequest item : requestedItems) {
      requestedQuantities.merge(item.saleItemId(), item.quantity(), BigDecimal::add);
    }

    Sale returnSale = new Sale();
    returnSale.setAccount(store.getAccount());
    returnSale.setStore(store);
    returnSale.setCashierUserId(original.getCashierUserId());
    returnSale.setStatus(SaleStatus.REFUND);
    returnSale.setOriginalSale(original);
    returnSale.setReturnReason(reason);
    returnSale.setPaymentMethod(original.getPaymentMethod());

    BigDecimal returnedSubtotal = BigDecimal.ZERO;
    BigDecimal returnedCostTotal = BigDecimal.ZERO;

    for (Map.Entry<UUID, BigDecimal> entry : requestedQuantities.entrySet()) {
      SaleItem originalItem = originalItems.get(entry.getKey());
      if (originalItem == null) {
        throw notFound("Sale item not found: " + entry.getKey());
      }
      BigDecimal returnQuantity = quantity(entry.getValue());
      BigDecimal remaining = quantity(originalItem.getQuantity().subtract(originalItem.getReturnedQuantity()));
      if (returnQuantity.compareTo(remaining) > 0) {
        throw conflict("Cannot return more than remains for %s: %s left"
            .formatted(originalItem.getNameSnapshot(), remaining.stripTrailingZeros().toPlainString()));
      }

      Inventory inventory = inventoryRepository.lockInventory(accountId, storeId, originalItem.getProduct().getId())
          .orElseThrow(() -> conflict("Inventory not found for: " + originalItem.getNameSnapshot()));
      inventory.setQuantity(quantity(inventory.getQuantity().add(returnQuantity)));
      originalItem.setReturnedQuantity(quantity(originalItem.getReturnedQuantity().add(returnQuantity)));

      BigDecimal lineTotal = money(originalItem.getSalePrice().multiply(returnQuantity));
      BigDecimal lineCostTotal = money(originalItem.getPurchasePrice().multiply(returnQuantity));

      SaleItem item = new SaleItem();
      item.setAccount(store.getAccount());
      item.setStore(store);
      item.setProduct(originalItem.getProduct());
      item.setBarcodeSnapshot(originalItem.getBarcodeSnapshot());
      item.setNameSnapshot(originalItem.getNameSnapshot());
      item.setQuantity(returnQuantity.negate());
      item.setSalePrice(originalItem.getSalePrice());
      item.setPurchasePrice(originalItem.getPurchasePrice());
      item.setLineTotal(lineTotal.negate());
      item.setCostTotal(lineCostTotal.negate());
      item.setProfit(money(lineTotal.subtract(lineCostTotal)).negate());
      returnSale.addItem(item);

      InventoryMovement movement = new InventoryMovement();
      movement.setAccount(store.getAccount());
      movement.setStore(store);
      movement.setProduct(originalItem.getProduct());
      movement.setType(InventoryMovementType.RETURN);
      movement.setQuantityDelta(returnQuantity);
      movement.setReason("Return of sale " + saleId);
      movementRepository.save(movement);

      returnedSubtotal = returnedSubtotal.add(lineTotal);
      returnedCostTotal = returnedCostTotal.add(lineCostTotal);
    }

    BigDecimal discountShare = original.getSubtotal().signum() == 0
        ? BigDecimal.ZERO
        : money(original.getDiscountTotal()
            .multiply(returnedSubtotal)
            .divide(original.getSubtotal(), 10, RoundingMode.HALF_UP));
    BigDecimal returnTotal = money(returnedSubtotal.subtract(discountShare));

    returnSale.setSubtotal(money(returnedSubtotal).negate());
    returnSale.setDiscountTotal(discountShare.negate());
    returnSale.setTotal(returnTotal.negate());
    returnSale.setCostTotal(money(returnedCostTotal).negate());
    returnSale.setProfit(money(returnTotal.subtract(returnedCostTotal)).negate());
    returnSale.setPaidAmount(returnTotal.negate());

    boolean fullyReturned = original.getItems().stream()
        .allMatch(item -> item.getReturnedQuantity().compareTo(item.getQuantity()) >= 0);
    if (fullyReturned) {
      // Вернули всё: чек и все его возвраты уходят в RETURNED и выпадают из отчётов
      // вместе — ровно так же, как при полном возврате одним документом.
      original.setStatus(SaleStatus.RETURNED);
      saleRepository.findByOriginalSaleIdAndStatus(original.getId(), SaleStatus.REFUND)
          .forEach(refund -> refund.setStatus(SaleStatus.RETURNED));
      returnSale.setStatus(SaleStatus.RETURNED);
    } else {
      original.setStatus(SaleStatus.PARTIALLY_RETURNED);
    }

    return SaleResponse.from(saleRepository.saveAndFlush(returnSale));
  }

  @Transactional(readOnly = true)
  public List<SaleResponse> listSales(UUID accountId, UUID storeId, Instant from, Instant to) {
    ensureStore(accountId, storeId);
    Instant safeTo = to == null ? Instant.now().plus(1, ChronoUnit.DAYS) : to;
    Instant safeFrom = from == null ? safeTo.minus(30, ChronoUnit.DAYS) : from;
    return saleRepository.findStoreSales(accountId, storeId, safeFrom, safeTo).stream()
        .map(SaleResponse::from)
        .toList();
  }

  @Transactional(readOnly = true)
  public SalePageResponse getSalesPage(
      UUID accountId,
      UUID storeId,
      Instant from,
      Instant to,
      int page,
      int size) {
    ensureStore(accountId, storeId);
    Instant safeTo = to == null ? Instant.now().plus(1, ChronoUnit.DAYS) : to;
    Instant safeFrom = from == null ? safeTo.minus(30, ChronoUnit.DAYS) : from;
    int safePage = Math.max(0, page);
    int safeSize = Math.max(10, Math.min(size, 100));

    Page<UUID> idPage = saleRepository.findStoreSaleIds(
        accountId,
        storeId,
        safeFrom,
        safeTo,
        PageRequest.of(safePage, safeSize));
    Map<UUID, Sale> salesById = idPage.isEmpty()
        ? Map.of()
        : saleRepository.findWithItemsByIds(idPage.getContent()).stream()
            .collect(Collectors.toMap(Sale::getId, Function.identity()));
    List<SaleResponse> items = idPage.getContent().stream()
        .map(salesById::get)
        .filter(java.util.Objects::nonNull)
        .map(SaleResponse::from)
        .toList();
    SalesSummaryProjection summary = saleRepository.summarizeCompletedSales(
        accountId, storeId, safeFrom, safeTo);

    return new SalePageResponse(
        items,
        idPage.getTotalElements(),
        safePage,
        safeSize,
        idPage.getTotalPages(),
        money(summary.getRevenue()),
        money(summary.getGrossProfit()));
  }

  private Store ensureStore(UUID accountId, UUID storeId) {
    return storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> notFound("Store not found"));
  }

  private List<CompleteSaleItemRequest> mergeDuplicateItems(List<CompleteSaleItemRequest> items) {
    Map<UUID, BigDecimal> quantityByProduct = new LinkedHashMap<>();
    for (CompleteSaleItemRequest item : items) {
      quantityByProduct.merge(item.productId(), item.quantity(), BigDecimal::add);
    }
    return quantityByProduct.entrySet().stream()
        .map(entry -> new CompleteSaleItemRequest(entry.getKey(), quantity(entry.getValue())))
        .toList();
  }

  /** Опт-цена применяется только при тарифе WHOLESALE и только если она заполнена. */
  private BigDecimal unitPrice(Product product, PriceTier priceTier) {
    if (priceTier == PriceTier.WHOLESALE && product.getWholesalePrice() != null) {
      return product.getWholesalePrice();
    }
    return product.getSalePrice();
  }

  private BigDecimal money(BigDecimal value) {
    return value.setScale(2, RoundingMode.HALF_UP);
  }

  private void validateImmediatePaymentMethod(PaymentMethod method) {
    if (method != PaymentMethod.CASH && method != PaymentMethod.CARD && method != PaymentMethod.TRANSFER) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment method");
    }
  }

  private BigDecimal quantity(BigDecimal value) {
    return value.setScale(3, RoundingMode.HALF_UP);
  }

  private ResponseStatusException notFound(String message) {
    return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
  }

  private ResponseStatusException conflict(String message) {
    return new ResponseStatusException(HttpStatus.CONFLICT, message);
  }
}

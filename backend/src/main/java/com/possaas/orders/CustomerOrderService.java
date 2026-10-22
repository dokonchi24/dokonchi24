package com.possaas.orders;

import com.possaas.customers.Customer;
import com.possaas.customers.CustomerRepository;
import com.possaas.products.Product;
import com.possaas.products.ProductRepository;
import com.possaas.sales.AgreedPriceSaleItem;
import com.possaas.sales.PaymentMethod;
import com.possaas.sales.SaleResponse;
import com.possaas.sales.SaleRepository;
import com.possaas.sales.SalesService;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CustomerOrderService {

  private final StoreRepository storeRepository;
  private final CustomerRepository customerRepository;
  private final ProductRepository productRepository;
  private final CustomerOrderRepository orderRepository;
  private final SaleRepository saleRepository;
  private final SalesService salesService;

  public CustomerOrderService(
      StoreRepository storeRepository,
      CustomerRepository customerRepository,
      ProductRepository productRepository,
      CustomerOrderRepository orderRepository,
      SaleRepository saleRepository,
      SalesService salesService) {
    this.storeRepository = storeRepository;
    this.customerRepository = customerRepository;
    this.productRepository = productRepository;
    this.orderRepository = orderRepository;
    this.saleRepository = saleRepository;
    this.salesService = salesService;
  }

  @Transactional
  public CustomerOrderResponse create(
      UUID accountId,
      UUID storeId,
      UUID userId,
      CreateCustomerOrderRequest request) {
    Store store = ensureStore(accountId, storeId);
    Customer customer = customerRepository.findByIdAndAccountId(request.customerId(), accountId)
        .filter(Customer::isActive)
        .orElseThrow(() -> notFound("Customer not found"));

    CustomerOrder order = new CustomerOrder();
    order.setAccount(store.getAccount());
    order.setStore(store);
    order.setCustomer(customer);
    order.setCreatedByUserId(userId);
    order.setStatus(CustomerOrderStatus.NEW);
    order.setExpectedDate(request.expectedDate());
    order.setNote(trimToNull(request.note()));

    BigDecimal totalAmount = BigDecimal.ZERO;
    for (CustomerOrderItemRequest itemRequest : request.items()) {
      Product product = null;
      if (itemRequest.productId() != null) {
        product = productRepository
            .findByIdAndAccountIdAndStoreId(itemRequest.productId(), accountId, storeId)
            .orElseThrow(() -> notFound("Product not found: " + itemRequest.productId()));
      }
      String name = trimToNull(itemRequest.name());
      if (name == null) {
        name = product != null ? product.getName() : trimToNull(itemRequest.partNumberRaw());
      }
      if (name == null) {
        throw badRequest("Order item needs a name or a part number");
      }

      CustomerOrderItem item = new CustomerOrderItem();
      item.setProduct(product);
      item.setPartNumberRaw(trimToNull(itemRequest.partNumberRaw()) != null
          ? trimToNull(itemRequest.partNumberRaw())
          : (product == null ? null : product.getPartNumber()));
      item.setBrand(trimToNull(itemRequest.brand()) != null
          ? trimToNull(itemRequest.brand())
          : (product == null ? null : product.getBrand()));
      item.setNameSnapshot(name);
      item.setQuantity(quantity(itemRequest.quantity()));
      item.setPrice(money(itemRequest.price()));
      item.setPurchasePrice(itemRequest.purchasePrice() == null ? null : money(itemRequest.purchasePrice()));
      order.addItem(item);

      totalAmount = totalAmount.add(money(item.getPrice().multiply(item.getQuantity())));
    }

    BigDecimal prepaid = money(request.prepaidAmount() == null ? BigDecimal.ZERO : request.prepaidAmount());
    order.setTotalAmount(money(totalAmount));
    if (prepaid.compareTo(order.getTotalAmount()) > 0) {
      throw conflict("Prepaid amount cannot exceed the order total");
    }
    order.setPrepaidAmount(prepaid);

    return CustomerOrderResponse.from(orderRepository.saveAndFlush(order));
  }

  @Transactional(readOnly = true)
  public CustomerOrderPageResponse getPage(
      UUID accountId,
      UUID storeId,
      String status,
      UUID customerId,
      int page,
      int size) {
    ensureStore(accountId, storeId);
    CustomerOrderStatus statusFilter = parseStatusFilter(status);
    int safePage = Math.max(0, page);
    int safeSize = Math.max(10, Math.min(size, 100));

    Page<UUID> idPage = orderRepository.findPageIds(
        accountId,
        storeId,
        statusFilter,
        customerId,
        PageRequest.of(safePage, safeSize));
    Map<UUID, CustomerOrder> ordersById = idPage.isEmpty()
        ? Map.of()
        : orderRepository.findWithItemsByIds(idPage.getContent()).stream()
            .collect(Collectors.toMap(CustomerOrder::getId, Function.identity()));
    List<CustomerOrderResponse> items = idPage.getContent().stream()
        .map(ordersById::get)
        .filter(java.util.Objects::nonNull)
        .map(CustomerOrderResponse::from)
        .toList();

    return new CustomerOrderPageResponse(
        items,
        idPage.getTotalElements(),
        safePage,
        safeSize,
        idPage.getTotalPages());
  }

  @Transactional(readOnly = true)
  public CustomerOrderResponse get(UUID accountId, UUID storeId, UUID orderId) {
    ensureStore(accountId, storeId);
    return CustomerOrderResponse.from(loadOrder(accountId, storeId, orderId));
  }

  @Transactional
  public CustomerOrderResponse updateStatus(
      UUID accountId,
      UUID storeId,
      UUID orderId,
      UpdateCustomerOrderStatusRequest request) {
    ensureStore(accountId, storeId);
    CustomerOrder order = loadOrder(accountId, storeId, orderId);
    if (!order.getStatus().canTransitionTo(request.status())) {
      throw conflict("Cannot change order status from %s to %s"
          .formatted(order.getStatus(), request.status()));
    }
    order.setStatus(request.status());
    return CustomerOrderResponse.from(orderRepository.saveAndFlush(order));
  }

  /**
   * Выдача заказа: обычная продажа по позициям заказа, заказ переходит в ISSUED и
   * связывается с созданной продажей. Предоплата через кассу на этом этапе не проводится.
   */
  @Transactional
  public CustomerOrderResponse issue(
      UUID accountId,
      UUID storeId,
      UUID orderId,
      UUID userId,
      IssueCustomerOrderRequest request) {
    ensureStore(accountId, storeId);
    CustomerOrder order = loadOrder(accountId, storeId, orderId);
    if (order.getStatus() != CustomerOrderStatus.ARRIVED) {
      throw conflict("Only an ARRIVED order can be issued, this one is " + order.getStatus());
    }

    // Цена берётся из заказа, а не из прайса на день выдачи: клиент согласовал её при заказе
    // и часто уже внёс предоплату.
    List<AgreedPriceSaleItem> saleItems = order.getItems().stream()
        .map(item -> {
          if (item.getProduct() == null) {
            throw conflict("Add %s to the catalog before issuing this order"
                .formatted(item.getNameSnapshot()));
          }
          return new AgreedPriceSaleItem(item.getProduct().getId(), item.getQuantity(), item.getPrice());
        })
        .toList();

    PaymentMethod paymentMethod = request == null || request.paymentMethod() == null
        ? PaymentMethod.CASH
        : request.paymentMethod();
    SaleResponse sale = salesService.completeSaleAtAgreedPrices(
        accountId, storeId, userId, saleItems, paymentMethod);

    order.setSale(saleRepository.getReferenceById(sale.id()));
    order.setStatus(CustomerOrderStatus.ISSUED);
    return CustomerOrderResponse.from(orderRepository.saveAndFlush(order));
  }

  private CustomerOrder loadOrder(UUID accountId, UUID storeId, UUID orderId) {
    return orderRepository.findWithItems(accountId, storeId, orderId)
        .orElseThrow(() -> notFound("Customer order not found"));
  }

  private CustomerOrderStatus parseStatusFilter(String status) {
    if (status == null || status.isBlank() || "ALL".equalsIgnoreCase(status.trim())) {
      return null;
    }
    try {
      return CustomerOrderStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
    } catch (IllegalArgumentException exception) {
      throw badRequest("Unknown order status: " + status);
    }
  }

  private Store ensureStore(UUID accountId, UUID storeId) {
    return storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> notFound("Store not found"));
  }

  private String trimToNull(String value) {
    return (value == null || value.trim().isEmpty()) ? null : value.trim();
  }

  private BigDecimal money(BigDecimal value) {
    return value.setScale(2, RoundingMode.HALF_UP);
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

  private ResponseStatusException badRequest(String message) {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
  }
}

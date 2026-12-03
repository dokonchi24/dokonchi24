package com.possaas.requests;

import com.possaas.buyers.PhoneNumbers;
import com.possaas.customers.Customer;
import com.possaas.customers.CustomerRepository;
import com.possaas.orders.CustomerOrder;
import com.possaas.orders.CustomerOrderItem;
import com.possaas.orders.CustomerOrderRepository;
import com.possaas.publicapi.PublicCatalogService;
import com.possaas.stores.Store;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Заявка с витрины на товар, которого нет в наличии.
 * Ложится в тот же «заказ под клиента», с которым магазин уже работает в кассе —
 * отдельной сущности не заводим, иначе у магазина было бы два списка заявок.
 */
@Service
public class PublicProductRequestService {

  private final PublicCatalogService publicCatalogService;
  private final CustomerRepository customerRepository;
  private final CustomerOrderRepository customerOrderRepository;

  public PublicProductRequestService(
      PublicCatalogService publicCatalogService,
      CustomerRepository customerRepository,
      CustomerOrderRepository customerOrderRepository) {
    this.publicCatalogService = publicCatalogService;
    this.customerRepository = customerRepository;
    this.customerOrderRepository = customerOrderRepository;
  }

  @Transactional
  public ProductRequestPayload.Created create(
      java.util.UUID storeId, ProductRequestPayload.Create request) {
    Store store = publicCatalogService.requireVisibleStore(storeId);
    String phone = PhoneNumbers.normalize(request.buyerPhone());
    if (!PhoneNumbers.isValid(phone)) {
      throw com.possaas.publicapi.PublicErrors.of(
          org.springframework.http.HttpStatus.BAD_REQUEST,
          com.possaas.publicapi.PublicErrors.PHONE_INVALID);
    }

    Customer customer = customerRepository
        .findByAccountIdAndPhone(store.getAccount().getId(), phone)
        .orElseGet(() -> {
          Customer created = new Customer();
          created.setAccount(store.getAccount());
          created.setFullName(request.buyerName().trim());
          created.setPhone(phone);
          created.setSmsConsent(false);
          return customerRepository.save(created);
        });

    CustomerOrder order = new CustomerOrder();
    order.setAccount(store.getAccount());
    order.setStore(store);
    order.setCustomer(customer);
    // заявка пришла с витрины, а не от кассира — сотрудника за ней нет
    order.setNote(buildNote(request.note()));

    for (ProductRequestPayload.Item item : request.items()) {
      CustomerOrderItem line = new CustomerOrderItem();
      line.setNameSnapshot(item.name().trim());
      line.setBrand(trimToNull(item.brand()));
      line.setPartNumberRaw(trimToNull(item.partNumber()));
      line.setQuantity(item.quantity() == null ? BigDecimal.ONE : item.quantity());
      // цену назначает магазин, когда найдёт деталь: покупатель её не знает
      line.setPrice(BigDecimal.ZERO);
      order.addItem(line);
    }

    CustomerOrder saved = customerOrderRepository.saveAndFlush(order);
    return new ProductRequestPayload.Created(saved.getId(), store.getName());
  }

  /** Магазин должен видеть, что заявка пришла из приложения, а не заведена вручную. */
  private String buildNote(String note) {
    String prefix = "Ilovadan so'rov";
    String trimmed = trimToNull(note);
    return trimmed == null ? prefix : prefix + ": " + trimmed;
  }

  private String trimToNull(String value) {
    return value == null || value.isBlank() ? null : value.trim();
  }
}

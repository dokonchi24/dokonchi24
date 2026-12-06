package com.possaas.requests;

import com.possaas.customers.Customer;
import com.possaas.customers.CustomerDirectory;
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
  private final CustomerDirectory customerDirectory;
  private final CustomerOrderRepository customerOrderRepository;

  public PublicProductRequestService(
      PublicCatalogService publicCatalogService,
      CustomerDirectory customerDirectory,
      CustomerOrderRepository customerOrderRepository) {
    this.publicCatalogService = publicCatalogService;
    this.customerDirectory = customerDirectory;
    this.customerOrderRepository = customerOrderRepository;
  }

  @Transactional
  public ProductRequestPayload.Created create(
      java.util.UUID storeId, ProductRequestPayload.Create request) {
    Store store = publicCatalogService.requireVisibleStore(storeId);
    // та же запись клиента, что заводит касса по коду покупателя
    Customer customer = customerDirectory.findOrCreate(
        store.getAccount(), request.buyerPhone(), request.buyerName());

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

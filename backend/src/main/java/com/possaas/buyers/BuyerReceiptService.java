package com.possaas.buyers;

import com.possaas.customers.Customer;
import com.possaas.customers.CustomerRepository;
import com.possaas.publicapi.PublicErrors;
import com.possaas.sales.Sale;
import com.possaas.sales.SaleRepository;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Чеки покупателя. Отдаются только по его токену и только его собственные:
 * чужой чек — самая опасная утечка в этой задаче, поэтому владение проверяется
 * в самом запросе, а не фильтром после выборки.
 */
@Service
public class BuyerReceiptService {

  private static final int MAX_SIZE = 100;
  private static final int DEFAULT_SIZE = 50;

  private final CustomerRepository customerRepository;
  private final SaleRepository saleRepository;

  public BuyerReceiptService(
      CustomerRepository customerRepository, SaleRepository saleRepository) {
    this.customerRepository = customerRepository;
    this.saleRepository = saleRepository;
  }

  @Transactional(readOnly = true)
  public List<BuyerReceiptResponse> list(AppBuyer buyer, Integer limit) {
    List<UUID> customerIds = customerIds(buyer);
    if (customerIds.isEmpty()) {
      return List.of();
    }
    int size = limit == null ? DEFAULT_SIZE : Math.max(1, Math.min(limit, MAX_SIZE));
    List<UUID> ids = saleRepository.findBuyerReceiptIds(customerIds, PageRequest.of(0, size));
    if (ids.isEmpty()) {
      return List.of();
    }
    Map<UUID, Sale> byId = saleRepository.findBuyerReceiptsWithItems(ids).stream()
        .collect(java.util.stream.Collectors.toMap(Sale::getId, Function.identity()));
    return ids.stream()
        .map(byId::get)
        .filter(java.util.Objects::nonNull)
        .sorted(Comparator.comparing(Sale::getCreatedAt).reversed())
        .map(BuyerReceiptResponse::from)
        .toList();
  }

  @Transactional(readOnly = true)
  public BuyerReceiptDetailResponse get(AppBuyer buyer, UUID saleId) {
    List<UUID> customerIds = customerIds(buyer);
    if (customerIds.isEmpty()) {
      throw PublicErrors.of(HttpStatus.NOT_FOUND, PublicErrors.RECEIPT_NOT_FOUND);
    }
    return saleRepository.findBuyerReceipt(saleId, customerIds)
        .map(BuyerReceiptDetailResponse::from)
        .orElseThrow(() -> PublicErrors.of(HttpStatus.NOT_FOUND, PublicErrors.RECEIPT_NOT_FOUND));
  }

  /**
   * Записи клиента с его телефоном во всех аккаунтах: покупатель приложения один,
   * а клиентом он числится в каждом магазине, где покупал.
   */
  private List<UUID> customerIds(AppBuyer buyer) {
    return customerRepository.findByPhone(buyer.getPhone()).stream()
        .map(Customer::getId)
        .toList();
  }
}

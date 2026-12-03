package com.possaas.navigation;

import com.possaas.delivery.DeliveryOrderRepository;
import com.possaas.delivery.DeliveryOrderStatus;
import com.possaas.products.ProductRepository;
import com.possaas.sales.SaleRepository;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import com.possaas.users.MembershipRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Считает, что в магазине уже есть, чтобы меню не показывало пустые разделы. */
@Service
public class NavStateService {

  private static final List<DeliveryOrderStatus> ACTIVE = List.of(
      DeliveryOrderStatus.NEW, DeliveryOrderStatus.ACCEPTED, DeliveryOrderStatus.DELIVERING);

  private final StoreRepository storeRepository;
  private final ProductRepository productRepository;
  private final SaleRepository saleRepository;
  private final DeliveryOrderRepository deliveryOrderRepository;
  private final MembershipRepository membershipRepository;

  public NavStateService(
      StoreRepository storeRepository,
      ProductRepository productRepository,
      SaleRepository saleRepository,
      DeliveryOrderRepository deliveryOrderRepository,
      MembershipRepository membershipRepository) {
    this.storeRepository = storeRepository;
    this.productRepository = productRepository;
    this.saleRepository = saleRepository;
    this.deliveryOrderRepository = deliveryOrderRepository;
    this.membershipRepository = membershipRepository;
  }

  @Transactional(readOnly = true)
  public NavStateResponse get(UUID accountId, UUID storeId) {
    Store store = storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
    return new NavStateResponse(
        productRepository.countByAccountIdAndStoreIdAndActiveTrue(accountId, storeId),
        saleRepository.countByAccountIdAndStoreId(accountId, storeId),
        store.isPublicVisible(),
        deliveryOrderRepository.countByAccountIdAndStoreIdAndStatusIn(accountId, storeId, ACTIVE),
        membershipRepository.countByAccountId(accountId));
  }
}

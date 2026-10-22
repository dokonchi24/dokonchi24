package com.possaas.customers;

import com.possaas.stores.StoreRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CustomerService {

  private final StoreRepository storeRepository;
  private final CustomerRepository customerRepository;

  public CustomerService(StoreRepository storeRepository, CustomerRepository customerRepository) {
    this.storeRepository = storeRepository;
    this.customerRepository = customerRepository;
  }

  @Transactional(readOnly = true)
  public List<CustomerResponse> search(UUID accountId, UUID storeId, String query, int limit) {
    ensureStore(accountId, storeId);
    String safeQuery = query == null ? "" : query.trim();
    int safeLimit = Math.max(1, Math.min(limit, 100));
    return customerRepository.search(accountId, safeQuery, PageRequest.of(0, safeLimit)).stream()
        .map(CustomerResponse::from)
        .toList();
  }

  @Transactional
  public CustomerResponse create(UUID accountId, UUID storeId, CustomerRequest request) {
    var store = ensureStore(accountId, storeId);
    String phone = normalizePhone(request.phone());
    if (customerRepository.existsByAccountIdAndPhone(accountId, phone)) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Customer with this phone already exists");
    }
    Customer customer = new Customer();
    customer.setAccount(store.getAccount());
    customer.setFullName(request.fullName().trim());
    customer.setPhone(phone);
    customer.setNotes(blankToNull(request.notes()));
    customer.setSmsConsent(request.smsConsent());
    customer.setWholesale(request.wholesale());
    customer.setCreditLimit(request.creditLimit());
    try {
      return CustomerResponse.from(customerRepository.saveAndFlush(customer));
    } catch (DataIntegrityViolationException exception) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Customer with this phone already exists");
    }
  }

  private com.possaas.stores.Store ensureStore(UUID accountId, UUID storeId) {
    return storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
  }

  public static String normalizePhone(String value) {
    String digits = value == null ? "" : value.replaceAll("\\D", "");
    if (digits.length() == 9) digits = "998" + digits;
    if (digits.length() != 12 || !digits.startsWith("998")) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phone must be an Uzbekistan number in +998 format");
    }
    return "+" + digits;
  }

  private String blankToNull(String value) {
    return value == null || value.isBlank() ? null : value.trim();
  }
}

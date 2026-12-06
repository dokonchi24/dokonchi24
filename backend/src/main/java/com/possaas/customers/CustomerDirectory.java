package com.possaas.customers;

import com.possaas.accounts.Account;
import com.possaas.buyers.PhoneNumbers;
import com.possaas.publicapi.PublicErrors;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Один человек — одна запись клиента в аккаунте, как бы он к магазину ни пришёл:
 * заявкой с витрины или кодом покупателя на кассе. Телефон нормализуется,
 * поэтому «90 111 33 44» и «+998901113344» не плодят двух клиентов.
 */
@Service
public class CustomerDirectory {

  private final CustomerRepository customerRepository;

  public CustomerDirectory(CustomerRepository customerRepository) {
    this.customerRepository = customerRepository;
  }

  /** Приводит телефон к +998XXXXXXXXX, отказывая машинным кодом витрины. */
  public String requireValidPhone(String rawPhone) {
    String phone = PhoneNumbers.normalize(rawPhone);
    if (!PhoneNumbers.isValid(phone)) {
      throw PublicErrors.of(HttpStatus.BAD_REQUEST, PublicErrors.PHONE_INVALID);
    }
    return phone;
  }

  @Transactional
  public Customer findOrCreate(Account account, String rawPhone, String fallbackName) {
    String phone = requireValidPhone(rawPhone);
    return customerRepository.findByAccountIdAndPhone(account.getId(), phone)
        .orElseGet(() -> {
          Customer created = new Customer();
          created.setAccount(account);
          created.setFullName(fallbackName == null || fallbackName.isBlank()
              ? phone
              : fallbackName.trim());
          created.setPhone(phone);
          created.setSmsConsent(false);
          return customerRepository.saveAndFlush(created);
        });
  }

  /** Записи этого человека в аккаунте — по ним собираются его чеки и долги. */
  @Transactional(readOnly = true)
  public Optional<Customer> find(UUID accountId, String rawPhone) {
    String phone = PhoneNumbers.normalize(rawPhone);
    return customerRepository.findByAccountIdAndPhone(accountId, phone);
  }
}

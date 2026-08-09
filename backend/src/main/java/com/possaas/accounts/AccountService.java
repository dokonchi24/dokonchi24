package com.possaas.accounts;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountService {

  private final AccountRepository accountRepository;

  public AccountService(AccountRepository accountRepository) {
    this.accountRepository = accountRepository;
  }

  @Transactional(readOnly = true)
  public List<AccountResponse> listAccounts() {
    return accountRepository.findAll().stream()
        .map(AccountResponse::from)
        .toList();
  }

  @Transactional
  public AccountResponse createAccount(AccountRequest request) {
    Account account = new Account();
    account.setName(request.name().trim());
    return AccountResponse.from(accountRepository.save(account));
  }
}

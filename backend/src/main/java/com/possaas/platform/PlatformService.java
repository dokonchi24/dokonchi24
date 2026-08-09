package com.possaas.platform;

import com.possaas.accounts.Account;
import com.possaas.accounts.AccountRepository;
import com.possaas.stores.StoreRepository;
import com.possaas.users.Membership;
import com.possaas.users.MembershipRepository;
import com.possaas.users.UserRole;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PlatformService {

  private final AccountRepository accountRepository;
  private final StoreRepository storeRepository;
  private final MembershipRepository membershipRepository;

  public PlatformService(
      AccountRepository accountRepository,
      StoreRepository storeRepository,
      MembershipRepository membershipRepository) {
    this.accountRepository = accountRepository;
    this.storeRepository = storeRepository;
    this.membershipRepository = membershipRepository;
  }

  @Transactional(readOnly = true)
  public List<PlatformAccountResponse> listAccounts() {
    return accountRepository.findAll().stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional
  public PlatformAccountResponse updatePlan(UUID accountId, UpdatePlanRequest request) {
    Account account = accountRepository.findById(accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
    account.setPlan(request.plan());
    return toResponse(accountRepository.save(account));
  }

  private PlatformAccountResponse toResponse(Account account) {
    Membership owner = membershipRepository
        .findFirstByAccountIdAndRole(account.getId(), UserRole.OWNER)
        .orElse(null);

    return new PlatformAccountResponse(
        account.getId(),
        account.getName(),
        account.getStatus(),
        account.getPlan(),
        storeRepository.countByAccountId(account.getId()),
        membershipRepository.countByAccountId(account.getId()),
        owner == null ? null : owner.getUser().getEmail(),
        owner == null ? null : owner.getUser().getName(),
        account.getCreatedAt());
  }
}

package com.possaas.users;

import com.possaas.accounts.Account;
import com.possaas.accounts.AccountRepository;
import com.possaas.billing.PlanLimits;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MembershipService {

  private final AccountRepository accountRepository;
  private final StoreRepository storeRepository;
  private final AppUserRepository userRepository;
  private final MembershipRepository membershipRepository;
  private final PasswordEncoder passwordEncoder;

  public MembershipService(
      AccountRepository accountRepository,
      StoreRepository storeRepository,
      AppUserRepository userRepository,
      MembershipRepository membershipRepository,
      PasswordEncoder passwordEncoder) {
    this.accountRepository = accountRepository;
    this.storeRepository = storeRepository;
    this.userRepository = userRepository;
    this.membershipRepository = membershipRepository;
    this.passwordEncoder = passwordEncoder;
  }

  @Transactional(readOnly = true)
  public List<MemberResponse> listMembers(UUID accountId) {
    return membershipRepository.findByAccountIdOrderByCreatedAtDesc(accountId).stream()
        .map(MemberResponse::from)
        .toList();
  }

  @Transactional
  public MemberResponse createMember(UUID accountId, CreateMemberRequest request) {
    Account account = accountRepository.findById(accountId)
        .orElseThrow(() -> notFound("Account not found"));

    long currentMembers = membershipRepository.countByAccountId(accountId);
    if (PlanLimits.forPlan(account.getPlan()).membersExceeded(currentMembers)) {
      throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED,
          "Tarif chegarasi: xodimlar soni yetarli emas. Tarifni yangilang.");
    }

    Store store = resolveStore(accountId, request.storeId(), request.role());
    String email = normalizeEmail(request.email());

    AppUser user = userRepository.findByEmailIgnoreCase(email)
        .orElseGet(() -> createUser(request, email));
    ensureNoDuplicateMembership(accountId, user.getId(), store);

    Membership membership = new Membership();
    membership.setAccount(account);
    membership.setStore(store);
    membership.setUser(user);
    membership.setRole(request.role());
    return MemberResponse.from(membershipRepository.save(membership));
  }

  @Transactional
  public void deleteMember(UUID accountId, UUID membershipId, UUID actingUserId) {
    Membership membership = membershipRepository.findByIdAndAccountId(membershipId, accountId)
        .orElseThrow(() -> notFound("Member not found"));

    if (membership.getRole() == UserRole.OWNER) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Akkaunt egasini o'chirib bo'lmaydi");
    }
    if (membership.getUser().getId().equals(actingUserId)) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "O'zingizni o'chira olmaysiz");
    }

    membershipRepository.delete(membership);
  }

  private AppUser createUser(CreateMemberRequest request, String email) {
    AppUser user = new AppUser();
    user.setName(request.name().trim());
    user.setEmail(email);
    user.setPasswordHash(passwordEncoder.encode(request.password()));
    return userRepository.save(user);
  }

  private Store resolveStore(UUID accountId, UUID storeId, UserRole role) {
    if (role == UserRole.CASHIER && storeId == null) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cashier must be assigned to a store");
    }
    if (storeId == null) {
      return null;
    }
    return storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> notFound("Store not found"));
  }

  private void ensureNoDuplicateMembership(UUID accountId, UUID userId, Store store) {
    boolean exists = store == null
        ? membershipRepository.findByAccountIdAndUserIdAndStoreIsNull(accountId, userId).isPresent()
        : membershipRepository.findByAccountIdAndUserIdAndStoreId(accountId, userId, store.getId()).isPresent();
    if (exists) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Membership already exists");
    }
  }

  private String normalizeEmail(String email) {
    return email == null ? "" : email.trim().toLowerCase();
  }

  private ResponseStatusException notFound(String message) {
    return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
  }
}

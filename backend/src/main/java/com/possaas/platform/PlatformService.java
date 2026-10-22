package com.possaas.platform;

import com.possaas.accounts.Account;
import com.possaas.accounts.AccountRepository;
import com.possaas.auth.AuthPrincipal;
import com.possaas.auth.ForgotPasswordRequest;
import com.possaas.auth.ForgotPasswordResponse;
import com.possaas.auth.PasswordResetService;
import com.possaas.billing.SubscriptionService;
import com.possaas.inventory.InventoryRepository;
import com.possaas.products.ProductRepository;
import com.possaas.sales.SaleRepository;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import com.possaas.users.AppUser;
import com.possaas.users.AppUserRepository;
import com.possaas.users.Membership;
import com.possaas.users.MembershipRepository;
import com.possaas.users.UserRole;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PlatformService {

  /** Горизонт, в пределах которого подписка считается «скоро истекающей». */
  private static final int EXPIRY_WARNING_DAYS = 7;

  private final AccountRepository accountRepository;
  private final StoreRepository storeRepository;
  private final AppUserRepository userRepository;
  private final MembershipRepository membershipRepository;
  private final PlatformStoreNicknameRepository nicknameRepository;
  private final PlatformBillingRecordRepository billingRepository;
  private final ProductRepository productRepository;
  private final InventoryRepository inventoryRepository;
  private final SaleRepository saleRepository;
  private final PasswordEncoder passwordEncoder;
  private final PasswordResetService passwordResetService;
  private final PlatformAuditService auditService;

  public PlatformService(
      AccountRepository accountRepository,
      StoreRepository storeRepository,
      AppUserRepository userRepository,
      MembershipRepository membershipRepository,
      PlatformStoreNicknameRepository nicknameRepository,
      PlatformBillingRecordRepository billingRepository,
      ProductRepository productRepository,
      InventoryRepository inventoryRepository,
      SaleRepository saleRepository,
      PasswordEncoder passwordEncoder,
      PasswordResetService passwordResetService,
      PlatformAuditService auditService) {
    this.accountRepository = accountRepository;
    this.storeRepository = storeRepository;
    this.userRepository = userRepository;
    this.membershipRepository = membershipRepository;
    this.nicknameRepository = nicknameRepository;
    this.billingRepository = billingRepository;
    this.productRepository = productRepository;
    this.inventoryRepository = inventoryRepository;
    this.saleRepository = saleRepository;
    this.passwordEncoder = passwordEncoder;
    this.passwordResetService = passwordResetService;
    this.auditService = auditService;
  }

  @Transactional(readOnly = true)
  public PlatformStatsResponse stats() {
    Instant monthAgo = Instant.now().minus(30, ChronoUnit.DAYS);
    return new PlatformStatsResponse(accountRepository.count(),
        accountRepository.countByStatusIgnoreCase("ACTIVE"),
        storeRepository.countByStatus("ACTIVE"), membershipRepository.count(),
        accountRepository.countByPlanIgnoreCase("PRO"),
        accountRepository.countByPlanIgnoreCaseAndPaidUntilNotNullAndPaidUntilLessThanEqual(
            "PRO", expiryHorizon()),
        accountRepository.countByCreatedAtAfter(monthAgo),
        storeRepository.countByCreatedAtAfter(monthAgo),
        membershipRepository.countByCreatedAtAfter(monthAgo));
  }

  @Transactional(readOnly = true)
  public PlatformAccountPageResponse listAccounts(String query, String plan, String status, boolean expiring,
      int page, int size) {
    int safeSize = Math.min(Math.max(size, 1), 100);
    var pageable = PageRequest.of(Math.max(page, 0), safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));
    var result = accountRepository.findPlatformAccounts(clean(query), clean(plan).toUpperCase(),
        clean(status).toUpperCase(), expiring, expiryHorizon(), pageable);
    return new PlatformAccountPageResponse(result.getContent().stream().map(this::toResponse).toList(),
        result.getTotalElements(), result.getNumber(), result.getSize(), result.getTotalPages());
  }

  private LocalDate expiryHorizon() {
    return SubscriptionService.today().plusDays(EXPIRY_WARNING_DAYS);
  }

  @Transactional(readOnly = true)
  public PlatformAccountDetailsResponse getAccountDetails(UUID accountId, UUID adminUserId) {
    Account account = findAccount(accountId);
    Map<UUID, String> nicknames = new HashMap<>();
    nicknameRepository.findByAdminUserIdAndStoreAccountId(adminUserId, accountId)
        .forEach(value -> nicknames.put(value.getStore().getId(), value.getNickname()));
    List<PlatformStoreResponse> stores = storeRepository.findByAccountIdOrderByName(accountId).stream()
        .map(store -> toStoreResponse(store, nicknames.get(store.getId())))
        .toList();
    List<PlatformMemberResponse> members = membershipRepository.findByAccountIdOrderByCreatedAtDesc(accountId)
        .stream().map(PlatformMemberResponse::from).toList();
    PlatformAccountMetricsProjection summary = saleRepository.summarizePlatformAccount(
        accountId, Instant.now().minus(30, ChronoUnit.DAYS));
    PlatformAccountMetricsResponse metrics = new PlatformAccountMetricsResponse(
        zero(summary.getRevenue()), zero(summary.getProfit()), summary.getChecks(),
        productRepository.countByAccountIdAndActiveTrue(accountId),
        zero(inventoryRepository.sumQuantityByAccountId(accountId)), summary.getLastSaleAt());
    List<PlatformBillingRecordResponse> billing = billingRepository.findByAccountIdOrderByCreatedAtDesc(accountId)
        .stream().map(PlatformBillingRecordResponse::from).toList();
    return new PlatformAccountDetailsResponse(toResponse(account), stores, members, metrics, billing);
  }

  @Transactional
  public PlatformAccountResponse updatePlan(UUID accountId, UpdatePlanRequest request, AuthPrincipal actor) {
    Account account = findAccount(accountId);
    String before = account.getPlan();
    LocalDate beforePaidUntil = account.getPaidUntil();
    // У FREE нет оплаченного срока — иначе аккаунт остался бы в выборке «скоро истекает».
    LocalDate paidUntil = "PRO".equals(request.plan()) ? request.paidUntil() : null;
    account.setPlan(request.plan());
    account.setPaidUntil(paidUntil);
    PlatformAccountResponse response = toResponse(accountRepository.save(account));
    auditService.record(actor, accountId, null, "ACCOUNT_PLAN_CHANGED",
        before + " → " + request.plan() + " · оплачено до: "
            + describe(beforePaidUntil) + " → " + describe(paidUntil));
    return response;
  }

  private String describe(LocalDate paidUntil) {
    return paidUntil == null ? "бессрочно" : paidUntil.toString();
  }

  @Transactional
  public PlatformAccountResponse updateStatus(UUID accountId, UpdateAccountStatusRequest request, AuthPrincipal actor) {
    Account account = findAccount(accountId);
    String before = account.getStatus();
    account.setStatus(request.status());
    PlatformAccountResponse response = toResponse(accountRepository.save(account));
    auditService.record(actor, accountId, null, "ACCOUNT_STATUS_CHANGED", before + " → " + request.status());
    return response;
  }

  @Transactional
  public PlatformAccountResponse updateAccount(UUID accountId, UpdatePlatformAccountRequest request, AuthPrincipal actor) {
    Account account = findAccount(accountId);
    Membership owner = findOwner(accountId);
    String email = request.ownerEmail().trim().toLowerCase();
    userRepository.findByEmailIgnoreCase(email)
        .filter(existing -> !existing.getId().equals(owner.getUser().getId()))
        .ifPresent(existing -> { throw conflict("Email already belongs to another user"); });
    account.setName(request.name().trim());
    owner.getUser().setName(request.ownerName().trim());
    owner.getUser().setEmail(email);
    owner.getUser().setPhone(nullable(request.ownerPhone()));
    userRepository.save(owner.getUser());
    PlatformAccountResponse response = toResponse(accountRepository.save(account));
    auditService.record(actor, accountId, null, "ACCOUNT_UPDATED", "Updated company and owner profile");
    return response;
  }

  @Transactional
  public PlatformStoreResponse createStore(UUID accountId, PlatformStoreRequest request, AuthPrincipal actor) {
    Account account = findAccount(accountId);
    Store store = new Store();
    store.setAccount(account);
    applyStore(store, request);
    store = storeRepository.save(store);
    auditService.record(actor, accountId, store.getId(), "STORE_CREATED", store.getName());
    return toStoreResponse(store, null);
  }

  @Transactional
  public PlatformStoreResponse updateStore(UUID accountId, UUID storeId, PlatformStoreRequest request,
      UUID adminUserId, AuthPrincipal actor) {
    Store store = findStore(accountId, storeId);
    applyStore(store, request);
    store = storeRepository.save(store);
    String nickname = nicknameRepository.findByAdminUserIdAndStoreId(adminUserId, storeId)
        .map(PlatformStoreNickname::getNickname).orElse(null);
    auditService.record(actor, accountId, storeId, "STORE_UPDATED", store.getName() + " · " + store.getStatus());
    return toStoreResponse(store, nickname);
  }

  @Transactional
  public PlatformStoreResponse updateNickname(UUID accountId, UUID storeId, UpdateStoreNicknameRequest request,
      AuthPrincipal actor) {
    Store store = findStore(accountId, storeId);
    String nickname = nullable(request.nickname());
    var existing = nicknameRepository.findByAdminUserIdAndStoreId(actor.userId(), storeId);
    if (nickname == null) {
      existing.ifPresent(nicknameRepository::delete);
    } else {
      PlatformStoreNickname value = existing.orElseGet(PlatformStoreNickname::new);
      value.setAdminUser(userRepository.getReferenceById(actor.userId()));
      value.setStore(store);
      value.setNickname(nickname);
      nicknameRepository.save(value);
    }
    auditService.record(actor, accountId, storeId, "STORE_NICKNAME_CHANGED",
        nickname == null ? "Private nickname removed" : "Private nickname: " + nickname);
    return toStoreResponse(store, nickname);
  }

  @Transactional
  public PlatformMemberResponse createMember(UUID accountId, CreatePlatformMemberRequest request, AuthPrincipal actor) {
    Account account = findAccount(accountId);
    if (request.role() == UserRole.OWNER) {
      throw conflict("Use ownership transfer to assign the OWNER role");
    }
    String email = request.email().trim().toLowerCase();
    AppUser user = userRepository.findByEmailIgnoreCase(email).orElse(null);
    if (user == null) {
      if (request.password() == null || request.password().isBlank()) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is required for a new user");
      }
      user = new AppUser();
      user.setName(request.name().trim());
      user.setEmail(email);
      user.setPasswordHash(passwordEncoder.encode(request.password()));
      user = userRepository.save(user);
    }
    Store store = resolveMemberStore(accountId, request.storeId(), request.role());
    ensureNoMembership(accountId, user.getId(), store);
    Membership membership = new Membership();
    membership.setAccount(account);
    membership.setUser(user);
    membership.setStore(store);
    membership.setRole(request.role());
    membership = membershipRepository.save(membership);
    auditService.record(actor, accountId, store == null ? null : store.getId(), "MEMBER_CREATED", email);
    return PlatformMemberResponse.from(membership);
  }

  @Transactional
  public PlatformMemberResponse updateMember(UUID accountId, UUID membershipId,
      UpdatePlatformMemberRequest request, AuthPrincipal actor) {
    Membership membership = findMembership(accountId, membershipId);
    AppUser user = membership.getUser();
    if ((membership.getRole() == UserRole.OWNER) != (request.role() == UserRole.OWNER)) {
      throw conflict("Use ownership transfer to change the OWNER role");
    }
    if (user.getId().equals(actor.userId()) && !request.active()) {
      throw conflict("You cannot block your own platform administrator");
    }
    String email = request.email().trim().toLowerCase();
    userRepository.findByEmailIgnoreCase(email).filter(value -> !value.getId().equals(user.getId()))
        .ifPresent(value -> { throw conflict("Email already belongs to another user"); });
    user.setName(request.name().trim());
    user.setEmail(email);
    user.setPhone(nullable(request.phone()));
    if (user.isActive() != request.active()) user.incrementAuthVersion();
    user.setActive(request.active());
    membership.setRole(request.role());
    membership.setStore(resolveMemberStore(accountId, request.storeId(), request.role()));
    userRepository.save(user);
    membership = membershipRepository.save(membership);
    auditService.record(actor, accountId, membership.getStore() == null ? null : membership.getStore().getId(),
        "MEMBER_UPDATED", email + " · " + request.role() + " · " + (request.active() ? "ACTIVE" : "BLOCKED"));
    return PlatformMemberResponse.from(membership);
  }

  @Transactional
  public PlatformMemberResponse transferOwnership(UUID accountId, UUID membershipId, AuthPrincipal actor) {
    Membership target = findMembership(accountId, membershipId);
    Membership current = findOwner(accountId);
    if (!current.getId().equals(target.getId())) {
      current.setRole(UserRole.MANAGER);
      target.setRole(UserRole.OWNER);
      target.setStore(null);
      membershipRepository.save(current);
      membershipRepository.save(target);
    }
    auditService.record(actor, accountId, null, "OWNERSHIP_TRANSFERRED", target.getUser().getEmail());
    return PlatformMemberResponse.from(target);
  }

  @Transactional
  public void deleteMember(UUID accountId, UUID membershipId, AuthPrincipal actor) {
    Membership membership = findMembership(accountId, membershipId);
    if (membership.getRole() == UserRole.OWNER) throw conflict("Transfer ownership before deleting access");
    membershipRepository.delete(membership);
    auditService.record(actor, accountId, membership.getStore() == null ? null : membership.getStore().getId(),
        "MEMBER_ACCESS_REMOVED", membership.getUser().getEmail());
  }

  public ForgotPasswordResponse sendPasswordReset(UUID accountId, UUID membershipId, AuthPrincipal actor) {
    Membership membership = findMembership(accountId, membershipId);
    if (membership.getUser().getEmail() == null) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "User has no email");
    }
    ForgotPasswordResponse response = passwordResetService.requestReset(
        new ForgotPasswordRequest(membership.getUser().getEmail(), "ru"));
    auditService.record(actor, accountId, null, "PASSWORD_RESET_SENT", membership.getUser().getEmail());
    return response;
  }

  @Transactional
  public PlatformBillingRecordResponse addBillingRecord(UUID accountId, CreateBillingRecordRequest request,
      AuthPrincipal actor) {
    PlatformBillingRecord record = new PlatformBillingRecord();
    record.setAccount(findAccount(accountId));
    record.setAmount(request.amount());
    record.setCurrency(clean(request.currency()).isEmpty() ? "UZS" : request.currency().trim().toUpperCase());
    record.setStatus(clean(request.status()).isEmpty() ? "PAID" : request.status());
    record.setNote(nullable(request.note()));
    record.setPaidAt(request.paidAt() == null && "PAID".equals(record.getStatus()) ? Instant.now() : request.paidAt());
    record.setCreatedByUserId(actor.userId());
    record = billingRepository.save(record);
    auditService.record(actor, accountId, null, "BILLING_RECORD_CREATED",
        record.getAmount() + " " + record.getCurrency() + " · " + record.getStatus());
    return PlatformBillingRecordResponse.from(record);
  }

  public void recordStoreEntry(UUID accountId, UUID storeId, AuthPrincipal actor) {
    findStore(accountId, storeId);
    auditService.record(actor, accountId, storeId, "STORE_DASHBOARD_OPENED", "Opened tenant dashboard");
  }

  private void applyStore(Store store, PlatformStoreRequest request) {
    store.setName(request.name().trim());
    store.setAddress(nullable(request.address()));
    store.setTimezone(clean(request.timezone()).isEmpty() ? "Asia/Tashkent" : request.timezone().trim());
    store.setEngine(request.engine());
    store.setStatus(clean(request.status()).isEmpty() ? "ACTIVE" : request.status());
  }

  private Store resolveMemberStore(UUID accountId, UUID storeId, UserRole role) {
    if (role == UserRole.OWNER) return null;
    if (role == UserRole.CASHIER && storeId == null) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cashier must be assigned to a store");
    }
    return storeId == null ? null : findStore(accountId, storeId);
  }

  private void ensureNoMembership(UUID accountId, UUID userId, Store store) {
    boolean exists = store == null
        ? membershipRepository.findByAccountIdAndUserIdAndStoreIsNull(accountId, userId).isPresent()
        : membershipRepository.findByAccountIdAndUserIdAndStoreId(accountId, userId, store.getId()).isPresent();
    if (exists) throw conflict("Membership already exists");
  }

  private Account findAccount(UUID accountId) {
    return accountRepository.findById(accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
  }

  private Store findStore(UUID accountId, UUID storeId) {
    return storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
  }

  private Membership findMembership(UUID accountId, UUID membershipId) {
    return membershipRepository.findByIdAndAccountId(membershipId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found"));
  }

  private Membership findOwner(UUID accountId) {
    return membershipRepository.findFirstByAccountIdAndRole(accountId, UserRole.OWNER)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Account owner not found"));
  }

  private PlatformAccountResponse toResponse(Account account) {
    Membership owner = membershipRepository.findFirstByAccountIdAndRole(account.getId(), UserRole.OWNER).orElse(null);
    return new PlatformAccountResponse(account.getId(), account.getName(), account.getStatus(), account.getPlan(),
        storeRepository.countByAccountIdAndStatus(account.getId(), "ACTIVE"),
        membershipRepository.countByAccountId(account.getId()),
        owner == null ? null : owner.getUser().getEmail(), owner == null ? null : owner.getUser().getName(),
        account.getCreatedAt(), account.getPaidUntil());
  }

  private PlatformStoreResponse toStoreResponse(Store store, String nickname) {
    return new PlatformStoreResponse(store.getId(), store.getName(), store.getAddress(), store.getTimezone(),
        store.getEngine(), store.getStatus(), nickname, store.getCreatedAt(), store.getUpdatedAt());
  }

  private BigDecimal zero(BigDecimal value) { return value == null ? BigDecimal.ZERO : value; }
  private String clean(String value) { return value == null ? "" : value.trim(); }
  private String nullable(String value) { String clean = clean(value); return clean.isEmpty() ? null : clean; }
  private ResponseStatusException conflict(String message) {
    return new ResponseStatusException(HttpStatus.CONFLICT, message);
  }
}

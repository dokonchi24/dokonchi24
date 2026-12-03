package com.possaas.auth;

import com.possaas.accounts.Account;
import com.possaas.accounts.AccountRepository;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import com.possaas.users.AppUser;
import com.possaas.users.AppUserRepository;
import com.possaas.users.Membership;
import com.possaas.users.MembershipRepository;
import com.possaas.users.UserRole;
import java.util.Map;
import java.util.Optional;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

// SMS/OTP flow закомментирован — раскомментировать когда Eskiz аккаунт будет одобрен (требует юр. лицо)
// import java.security.SecureRandom;
// import java.time.Instant;
// import java.time.temporal.ChronoUnit;

@Service
public class AuthService {

  // private static final int OTP_EXPIRY_MINUTES = 5;
  // private static final int OTP_RESEND_SECONDS = 60;
  // private static final SecureRandom RANDOM = new SecureRandom();

  private final AccountRepository accountRepository;
  private final StoreRepository storeRepository;
  private final AppUserRepository userRepository;
  private final MembershipRepository membershipRepository;
  private final PasswordEncoder passwordEncoder;
  private final AuthTokenService tokenService;

  // private final OtpCodeRepository otpCodeRepository;
  // private final SmsService smsService;

  private final String googleClientId;
  private final RestTemplate restTemplate = new RestTemplate();

  public AuthService(
      AccountRepository accountRepository,
      StoreRepository storeRepository,
      AppUserRepository userRepository,
      MembershipRepository membershipRepository,
      PasswordEncoder passwordEncoder,
      AuthTokenService tokenService,
      @Value("${app.google.client-id:}") String googleClientId) {
    this.accountRepository = accountRepository;
    this.storeRepository = storeRepository;
    this.userRepository = userRepository;
    this.membershipRepository = membershipRepository;
    this.passwordEncoder = passwordEncoder;
    this.tokenService = tokenService;
    this.googleClientId = googleClientId;
  }

  // SMS/OTP: отключено до получения одобрения Eskiz для юр. лица
  // @Transactional
  // public SendOtpResponse sendOtp(String rawPhone) {
  //   String phone = normalizePhone(rawPhone);
  //   Instant rateLimitCutoff = Instant.now().minus(OTP_RESEND_SECONDS, ChronoUnit.SECONDS);
  //   if (otpCodeRepository.existsByPhoneAndCreatedAtAfter(phone, rateLimitCutoff)) {
  //     throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
  //         "SMS allaqachon yuborildi. " + OTP_RESEND_SECONDS + " soniya kuting.");
  //   }
  //   String code = String.format("%06d", RANDOM.nextInt(1_000_000));
  //   OtpCode otp = new OtpCode();
  //   otp.setPhone(phone); otp.setCode(code);
  //   otp.setExpiresAt(Instant.now().plus(OTP_EXPIRY_MINUTES, ChronoUnit.MINUTES));
  //   otp.setUsed(false);
  //   otpCodeRepository.save(otp);
  //   smsService.sendOtp(phone, code);
  //   return new SendOtpResponse(true, code);
  // }

  @Transactional
  public AuthResponse registerAccount(RegisterAccountRequest request) {
    String email = request.email().trim().toLowerCase();

    if (userRepository.existsByEmailIgnoreCase(email)) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Bu email allaqachon ro'yxatdan o'tgan");
    }

    Account account = new Account();
    account.setName(request.accountName().trim());
    account = accountRepository.save(account);

    Store store = new Store();
    store.setAccount(account);
    store.setName(request.storeName().trim());
    store.setTimezone(trimToDefault(request.timezone(), "Asia/Tashkent"));
    store.setEngine(parseEngine(request.storeEngine()));
    store = storeRepository.save(store);

    AppUser user = new AppUser();
    user.setName(request.ownerName().trim());
    user.setEmail(email);
    // телефон представителя магазина из ТЗ; он же становится контактом витрины
    String phone = com.possaas.buyers.PhoneNumbers.normalize(request.phone());
    if (com.possaas.buyers.PhoneNumbers.isValid(phone)) {
      // телефон в users уникален: без этой проверки повторная регистрация
      // падала бы 500-й от базы вместо понятного ответа
      if (userRepository.existsByPhone(phone)) {
        throw new ResponseStatusException(
            HttpStatus.CONFLICT, "Bu telefon raqami allaqachon ro'yxatdan o'tgan");
      }
      user.setPhone(phone);
      store.setPhone(phone);
      store = storeRepository.saveAndFlush(store);
    }
    user.setPasswordHash(passwordEncoder.encode(request.password()));
    user = userRepository.save(user);

    Membership membership = new Membership();
    membership.setAccount(account);
    membership.setStore(null);
    membership.setUser(user);
    membership.setRole(UserRole.OWNER);
    membershipRepository.save(membership);

    return buildResponse(user, account, store, UserRole.OWNER, null, true);
  }

  @Transactional(readOnly = true)
  public AuthResponse login(LoginRequest request) {
    String email = request.email().trim().toLowerCase();

    AppUser user = userRepository.findByEmailIgnoreCase(email)
        .orElseThrow(this::unauthorized);

    if (user.getPasswordHash() == null
        || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
      throw unauthorized();
    }
    if (!user.isActive()) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "User blocked");
    }
    user.setLastLoginAt(Instant.now());
    userRepository.save(user);

    if (user.isPlatformAdmin()) {
      return buildPlatformResponse(user);
    }

    Membership membership = membershipRepository
        .findFirstByUserIdOrderByCreatedAtAsc(user.getId())
        .orElseThrow(this::unauthorized);

    Store assignedStore = membership.getStore();
    Store displayStore = assignedStore;
    if (displayStore == null) {
      displayStore = storeRepository
          .findFirstByAccountIdAndStatusOrderByCreatedAtAsc(membership.getAccount().getId(), "ACTIVE")
          .orElse(null);
    }

    return buildResponse(user, membership.getAccount(), displayStore, membership.getRole(), assignedStore, false);
  }

  private AuthResponse buildResponse(AppUser user, Account account, Store displayStore, UserRole role, Store assignedStore, boolean newAccount) {
    if (!"ACTIVE".equalsIgnoreCase(account.getStatus())) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Account suspended");
    }
    AuthPrincipal principal = new AuthPrincipal(
        user.getId(),
        account.getId(),
        displayStore == null ? null : displayStore.getId(),
        role,
        user.getEmail(),
        false,
        user.getAuthVersion(),
        assignedStore == null ? null : assignedStore.getId());
    return new AuthResponse(
        tokenService.issue(principal),
        user.getId(),
        account.getId(),
        account.getName(),
        displayStore == null ? null : displayStore.getId(),
        displayStore == null ? null : displayStore.getName(),
        displayStore == null ? null : displayStore.getEngine().name(),
        role,
        user.getEmail(),
        user.getName(),
        account.getPlan(),
        account.getPaidUntil(),
        false,
        assignedStore != null,
        newAccount);
  }

  private AuthResponse buildPlatformResponse(AppUser user) {
    AuthPrincipal principal = new AuthPrincipal(
        user.getId(),
        null,
        null,
        null,
        user.getEmail(),
        true,
        user.getAuthVersion(),
        null);
    return new AuthResponse(
        tokenService.issue(principal),
        user.getId(),
        null,
        null,
        null,
        null,
        null,
        null,
        user.getEmail(),
        user.getName(),
        null,
        null,
        true,
        false,
        false);
  }

  @Transactional
  @SuppressWarnings("unchecked")
  public AuthResponse googleAuth(GoogleAuthRequest request) {
    Map<String, Object> info = restTemplate.getForObject(
        "https://oauth2.googleapis.com/tokeninfo?id_token=" + request.credential(),
        Map.class);

    if (info == null || !"true".equals(info.get("email_verified"))) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google token yaroqsiz");
    }
    if (!googleClientId.isBlank() && !googleClientId.equals(info.get("aud"))) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google client mismatch");
    }

    String email = ((String) info.get("email")).toLowerCase();
    String name = (String) info.getOrDefault("name", email);

    Optional<AppUser> existing = userRepository.findByEmailIgnoreCase(email);
    if (existing.isPresent()) {
      AppUser user = existing.get();
      if (!user.isActive()) {
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "User blocked");
      }
      user.setLastLoginAt(Instant.now());
      userRepository.save(user);
      if (user.isPlatformAdmin()) {
        return buildPlatformResponse(user);
      }
      Membership membership = membershipRepository
          .findFirstByUserIdOrderByCreatedAtAsc(user.getId())
          .orElseThrow(this::unauthorized);
      Store assignedStore = membership.getStore();
      Store displayStore = assignedStore;
      if (displayStore == null) {
        displayStore = storeRepository
            .findFirstByAccountIdAndStatusOrderByCreatedAtAsc(membership.getAccount().getId(), "ACTIVE")
            .orElse(null);
      }
      return buildResponse(user, membership.getAccount(), displayStore, membership.getRole(), assignedStore, false);
    }

    // Auto-register new Google user
    Account account = new Account();
    account.setName(name + " Business");
    account = accountRepository.save(account);

    Store store = new Store();
    store.setAccount(account);
    store.setName("Asosiy do'kon");
    store.setTimezone("Asia/Tashkent");
    store = storeRepository.save(store);

    AppUser user = new AppUser();
    user.setName(name);
    user.setEmail(email);
    user = userRepository.save(user);

    Membership membership = new Membership();
    membership.setAccount(account);
    membership.setStore(null);
    membership.setUser(user);
    membership.setRole(UserRole.OWNER);
    membershipRepository.save(membership);

    return buildResponse(user, account, store, UserRole.OWNER, null, true);
  }

  private com.possaas.stores.StoreEngine parseEngine(String raw) {
    if (raw == null || raw.isBlank()) {
      return com.possaas.stores.StoreEngine.GROCERY;
    }
    try {
      return com.possaas.stores.StoreEngine.valueOf(raw.trim().toUpperCase());
    } catch (IllegalArgumentException e) {
      return com.possaas.stores.StoreEngine.GROCERY;
    }
  }

  private ResponseStatusException unauthorized() {
    return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email yoki parol noto'g'ri");
  }

  private String trimToDefault(String value, String defaultValue) {
    return (value == null || value.trim().isEmpty()) ? defaultValue : value.trim();
  }

  // Phone normalization — для SMS flow
  // private String normalizePhone(String raw) {
  //   if (raw == null) return "";
  //   String digits = raw.replaceAll("[^0-9]", "");
  //   if (digits.startsWith("998") && digits.length() == 12) return "+" + digits;
  //   if (digits.startsWith("8") && digits.length() == 11) return "+998" + digits.substring(1);
  //   if (digits.length() == 9) return "+998" + digits;
  //   return raw.startsWith("+") ? raw.trim() : "+" + digits;
  // }
}

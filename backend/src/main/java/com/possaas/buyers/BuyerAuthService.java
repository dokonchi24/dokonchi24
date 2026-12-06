package com.possaas.buyers;

import com.possaas.auth.OtpCode;
import com.possaas.auth.OtpCodeRepository;
import com.possaas.auth.SmsService;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;
import com.possaas.publicapi.PublicErrors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Регистрация и вход покупателя по телефону: код из SMS, пароля нет. */
@Service
public class BuyerAuthService {

  private static final SecureRandom RANDOM = new SecureRandom();
  private static final int CODE_TTL_MINUTES = 5;
  private static final int RESEND_SECONDS = 60;

  private final AppBuyerRepository buyerRepository;
  private final OtpCodeRepository otpCodeRepository;
  private final SmsService smsService;
  private final BuyerTokenService buyerTokenService;
  private final BuyerCodeService buyerCodeService;

  public BuyerAuthService(
      AppBuyerRepository buyerRepository,
      OtpCodeRepository otpCodeRepository,
      SmsService smsService,
      BuyerTokenService buyerTokenService,
      BuyerCodeService buyerCodeService) {
    this.buyerRepository = buyerRepository;
    this.otpCodeRepository = otpCodeRepository;
    this.smsService = smsService;
    this.buyerTokenService = buyerTokenService;
    this.buyerCodeService = buyerCodeService;
  }

  @Transactional
  public SendCodeResponse sendCode(String rawPhone) {
    String phone = requireValidPhone(rawPhone);

    Instant cutoff = Instant.now().minus(RESEND_SECONDS, ChronoUnit.SECONDS);
    if (otpCodeRepository.existsByPhoneAndCreatedAtAfter(phone, cutoff)) {
      throw PublicErrors.of(
          HttpStatus.TOO_MANY_REQUESTS, PublicErrors.CODE_TOO_SOON, String.valueOf(RESEND_SECONDS));
    }

    String code = String.format("%06d", RANDOM.nextInt(1_000_000));
    OtpCode otp = new OtpCode();
    otp.setPhone(phone);
    otp.setCode(code);
    otp.setExpiresAt(Instant.now().plus(CODE_TTL_MINUTES, ChronoUnit.MINUTES));
    otp.setUsed(false);
    otpCodeRepository.save(otp);
    smsService.sendOtp(phone, code);

    boolean newBuyer = buyerRepository.findByPhone(phone).isEmpty();
    return new SendCodeResponse(true, newBuyer, smsService.isLive() ? null : code);
  }

  @Transactional
  public BuyerSessionResponse verifyCode(BuyerAuthRequests.VerifyCode request) {
    String phone = requireValidPhone(request.phone());

    OtpCode otp = otpCodeRepository
        .findTopByPhoneAndUsedFalseAndExpiresAtAfterOrderByCreatedAtDesc(phone, Instant.now())
        .filter(found -> found.getCode().equals(request.code().trim()))
        .orElseThrow(() -> PublicErrors.of(HttpStatus.UNAUTHORIZED, PublicErrors.CODE_INVALID));
    otp.setUsed(true);

    AppBuyer buyer = buyerRepository.findByPhone(phone).orElse(null);
    if (buyer == null) {
      String firstName = trimToNull(request.firstName());
      if (firstName == null) {
        throw PublicErrors.of(HttpStatus.BAD_REQUEST, PublicErrors.NAME_REQUIRED);
      }
      buyer = buyerRepository.save(new AppBuyer(firstName, trimToNull(request.lastName()), phone));
    } else if (trimToNull(request.firstName()) != null) {
      // первый вход с другого устройства может прийти с уточнённым именем
      buyer.setFirstName(trimToNull(request.firstName()));
      buyer.setLastName(trimToNull(request.lastName()));
    }

    // код для сканера выдаём сразу: он должен быть в сессии с первого входа
    buyerCodeService.ensureCode(buyer);
    return BuyerSessionResponse.of(buyer, buyerTokenService.issue(buyer));
  }

  /** Профиль вместе с кодом: у покупателей, вошедших до появления кода, его ещё нет. */
  @Transactional
  public BuyerSessionResponse profile(String bearerToken) {
    AppBuyer buyer = requireBuyer(bearerToken);
    buyerCodeService.ensureCode(buyer);
    return BuyerSessionResponse.of(buyer, null);
  }

  @Transactional(readOnly = true)
  public AppBuyer requireBuyer(String bearerToken) {
    return findBuyer(bearerToken)
        .orElseThrow(() -> PublicErrors.of(HttpStatus.UNAUTHORIZED, PublicErrors.SIGN_IN_REQUIRED));
  }

  /** Токена может не быть вовсе: заказ разрешён и без входа. */
  @Transactional(readOnly = true)
  public Optional<AppBuyer> findBuyer(String bearerToken) {
    return extractToken(bearerToken)
        .flatMap(buyerTokenService::parseBuyerId)
        .flatMap(buyerRepository::findById);
  }

  @Transactional
  public BuyerSessionResponse updateProfile(String bearerToken, BuyerAuthRequests.UpdateProfile request) {
    AppBuyer buyer = requireBuyer(bearerToken);
    buyer.setFirstName(request.firstName().trim());
    buyer.setLastName(trimToNull(request.lastName()));
    buyerCodeService.ensureCode(buyer);
    return BuyerSessionResponse.of(buyer, buyerTokenService.issue(buyer));
  }

  public UUID buyerIdOrNull(String bearerToken) {
    return findBuyer(bearerToken).map(AppBuyer::getId).orElse(null);
  }

  private Optional<String> extractToken(String header) {
    if (header == null || header.isBlank()) {
      return Optional.empty();
    }
    String value = header.trim();
    return Optional.of(value.regionMatches(true, 0, "Bearer ", 0, 7) ? value.substring(7).trim() : value);
  }

  private String requireValidPhone(String rawPhone) {
    String phone = PhoneNumbers.normalize(rawPhone);
    if (!PhoneNumbers.isValid(phone)) {
      throw PublicErrors.of(HttpStatus.BAD_REQUEST, PublicErrors.PHONE_INVALID);
    }
    return phone;
  }

  private String trimToNull(String value) {
    return value == null || value.trim().isEmpty() ? null : value.trim();
  }
}

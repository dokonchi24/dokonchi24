package com.possaas.auth;

import com.possaas.users.AppUser;
import com.possaas.users.AppUserRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PasswordResetService {

  private static final SecureRandom RANDOM = new SecureRandom();
  private static final int TOKEN_BYTES = 32;
  private static final int EXPIRY_MINUTES = 30;
  private static final int MAX_REQUESTS_PER_HOUR = 3;
  private static final String GENERIC_MESSAGE =
      "If an account exists for this email, a password reset link has been sent.";

  private final AppUserRepository userRepository;
  private final PasswordResetTokenRepository resetTokenRepository;
  private final PasswordResetMailService mailService;
  private final PasswordEncoder passwordEncoder;
  private final String publicBaseUrl;

  public PasswordResetService(
      AppUserRepository userRepository,
      PasswordResetTokenRepository resetTokenRepository,
      PasswordResetMailService mailService,
      PasswordEncoder passwordEncoder,
      @Value("${app.password-reset.public-base-url:https://dokonchi24.uz}") String publicBaseUrl) {
    this.userRepository = userRepository;
    this.resetTokenRepository = resetTokenRepository;
    this.mailService = mailService;
    this.passwordEncoder = passwordEncoder;
    this.publicBaseUrl = publicBaseUrl.replaceAll("/+$", "");
  }

  @Transactional
  public ForgotPasswordResponse requestReset(ForgotPasswordRequest request) {
    if (!mailService.isConfigured()) {
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "Password recovery email is not configured");
    }

    String email = request.email().trim().toLowerCase();
    AppUser user = userRepository.findByEmailIgnoreCase(email).orElse(null);
    if (user == null) {
      return new ForgotPasswordResponse(true, GENERIC_MESSAGE);
    }

    Instant oneHourAgo = Instant.now().minus(1, ChronoUnit.HOURS);
    if (resetTokenRepository.countByUserIdAndCreatedAtAfter(user.getId(), oneHourAgo)
        >= MAX_REQUESTS_PER_HOUR) {
      return new ForgotPasswordResponse(true, GENERIC_MESSAGE);
    }

    Instant now = Instant.now();
    resetTokenRepository.findByUserIdAndUsedAtIsNull(user.getId())
        .forEach(token -> token.setUsedAt(now));

    String rawToken = generateToken();
    PasswordResetToken resetToken = new PasswordResetToken();
    resetToken.setUser(user);
    resetToken.setTokenHash(hash(rawToken));
    resetToken.setExpiresAt(now.plus(EXPIRY_MINUTES, ChronoUnit.MINUTES));
    resetTokenRepository.save(resetToken);

    String language = request.language() == null ? "ru" : request.language();
    String resetLink = publicBaseUrl + "/reset-password?token=" + rawToken;
    try {
      mailService.sendResetLink(user.getEmail(), user.getName(), resetLink, language);
    } catch (MailException exception) {
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "Could not send password recovery email",
          exception);
    }
    return new ForgotPasswordResponse(true, GENERIC_MESSAGE);
  }

  @Transactional
  public ResetPasswordResponse resetPassword(ResetPasswordRequest request) {
    PasswordResetToken resetToken = resetTokenRepository
        .findByTokenHashAndUsedAtIsNullAndExpiresAtAfter(hash(request.token()), Instant.now())
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.BAD_REQUEST,
            "Password reset link is invalid or expired"));

    AppUser user = resetToken.getUser();
    user.setPasswordHash(passwordEncoder.encode(request.password()));
    user.incrementAuthVersion();
    userRepository.save(user);

    Instant now = Instant.now();
    resetTokenRepository.findByUserIdAndUsedAtIsNull(user.getId())
        .forEach(token -> token.setUsedAt(now));
    return new ResetPasswordResponse(true);
  }

  private String generateToken() {
    byte[] bytes = new byte[TOKEN_BYTES];
    RANDOM.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  private String hash(String token) {
    try {
      byte[] digest = MessageDigest.getInstance("SHA-256")
          .digest(token.getBytes(StandardCharsets.UTF_8));
      return java.util.HexFormat.of().formatHex(digest);
    } catch (Exception exception) {
      throw new IllegalStateException("SHA-256 is unavailable", exception);
    }
  }
}

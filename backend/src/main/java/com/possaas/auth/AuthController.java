package com.possaas.auth;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

  private final AuthService authService;
  private final PasswordResetService passwordResetService;

  public AuthController(AuthService authService, PasswordResetService passwordResetService) {
    this.authService = authService;
    this.passwordResetService = passwordResetService;
  }

  // SMS/OTP: отключено — раскомментировать когда Eskiz аккаунт будет одобрен
  // @PostMapping("/send-otp")
  // public SendOtpResponse sendOtp(@Valid @RequestBody SendOtpRequest request) {
  //   return authService.sendOtp(request.phone());
  // }

  @PostMapping("/register-account")
  @ResponseStatus(HttpStatus.CREATED)
  public AuthResponse registerAccount(@Valid @RequestBody RegisterAccountRequest request) {
    return authService.registerAccount(request);
  }

  @PostMapping("/login")
  public AuthResponse login(@Valid @RequestBody LoginRequest request) {
    return authService.login(request);
  }

  @PostMapping("/google")
  public AuthResponse googleAuth(@Valid @RequestBody GoogleAuthRequest request) {
    return authService.googleAuth(request);
  }

  @PostMapping("/forgot-password")
  public ForgotPasswordResponse forgotPassword(
      @Valid @RequestBody ForgotPasswordRequest request) {
    return passwordResetService.requestReset(request);
  }

  @PostMapping("/reset-password")
  public ResetPasswordResponse resetPassword(
      @Valid @RequestBody ResetPasswordRequest request) {
    return passwordResetService.resetPassword(request);
  }
}

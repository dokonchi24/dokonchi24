package com.possaas.auth;

public interface PasswordResetMailService {

  boolean isConfigured();

  void sendResetLink(String email, String name, String resetLink, String language);
}

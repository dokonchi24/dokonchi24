package com.possaas.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class SmtpPasswordResetMailService implements PasswordResetMailService {

  private final JavaMailSender mailSender;
  private final boolean enabled;
  private final String username;
  private final String from;

  public SmtpPasswordResetMailService(
      JavaMailSender mailSender,
      @Value("${app.password-reset.email-enabled:false}") boolean enabled,
      @Value("${spring.mail.username:}") String username,
      @Value("${app.password-reset.from:}") String from) {
    this.mailSender = mailSender;
    this.enabled = enabled;
    this.username = username;
    this.from = from;
  }

  @Override
  public boolean isConfigured() {
    return enabled && !username.isBlank();
  }

  @Override
  public void sendResetLink(String email, String name, String resetLink, String language) {
    String lang = language == null ? "ru" : language;
    String subject = switch (lang) {
      case "uz" -> "Do'konchi 24 — parolni tiklash";
      case "en" -> "Do'konchi 24 — reset your password";
      default -> "Do'konchi 24 — восстановление пароля";
    };
    String greeting = name == null || name.isBlank() ? "" : name + ",\n\n";
    String body = switch (lang) {
      case "uz" -> greeting + "Parolni tiklash uchun quyidagi havolani oching:\n\n" + resetLink
          + "\n\nHavola 30 daqiqa amal qiladi. Agar siz so'rov yubormagan bo'lsangiz, xatni e'tiborsiz qoldiring.";
      case "en" -> greeting + "Open the link below to reset your password:\n\n" + resetLink
          + "\n\nThe link expires in 30 minutes. If you did not request this, ignore this email.";
      default -> greeting + "Откройте ссылку ниже, чтобы установить новый пароль:\n\n" + resetLink
          + "\n\nСсылка действует 30 минут. Если вы не отправляли запрос, проигнорируйте письмо.";
    };

    SimpleMailMessage message = new SimpleMailMessage();
    message.setFrom(from.isBlank() ? username : from);
    message.setTo(email);
    message.setSubject(subject);
    message.setText(body);
    mailSender.send(message);
  }
}

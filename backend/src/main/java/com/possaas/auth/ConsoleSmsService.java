package com.possaas.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnProperty(name = "app.eskiz.enabled", havingValue = "false", matchIfMissing = true)
public class ConsoleSmsService implements SmsService {

  private static final Logger log = LoggerFactory.getLogger(ConsoleSmsService.class);

  @Override
  public void sendOtp(String phone, String code) {
    // Replace with real SMS gateway (e.g. Eskiz.uz) in production
    log.info("==============================");
    log.info("OTP for {} : {}", phone, code);
    log.info("==============================");
  }

  @Override
  public void sendMessage(String phone, String message) {
    log.info("SMS for {} : {}", phone, message);
  }

  @Override
  public boolean isLive() {
    return false;
  }
}

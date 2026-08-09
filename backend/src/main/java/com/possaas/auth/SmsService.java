package com.possaas.auth;

public interface SmsService {
  void sendOtp(String phone, String code);
  void sendMessage(String phone, String message);
  boolean isLive();
}

package com.possaas.auth;

public record SendOtpResponse(boolean sent, String devCode) {}

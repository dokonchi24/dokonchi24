package com.possaas.buyers;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Вход покупателя: телефон, затем код из SMS вместе с именем при первом входе. */
public final class BuyerAuthRequests {

  private BuyerAuthRequests() {
  }

  public record SendCode(@NotBlank String phone) {
  }

  public record VerifyCode(
      @NotBlank String phone,
      @NotBlank @Size(min = 4, max = 8) String code,
      @Size(max = 120) String firstName,
      @Size(max = 120) String lastName
  ) {
  }

  public record UpdateProfile(
      @NotBlank @Size(max = 120) String firstName,
      @Size(max = 120) String lastName
  ) {
  }
}

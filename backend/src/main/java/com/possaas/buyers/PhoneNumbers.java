package com.possaas.buyers;

/** Телефон в единый вид +998XXXXXXXXX: иначе один и тот же человек заведётся дважды. */
public final class PhoneNumbers {

  private PhoneNumbers() {
  }

  public static String normalize(String raw) {
    if (raw == null) {
      return "";
    }
    String digits = raw.replaceAll("[^0-9]", "");
    if (digits.startsWith("998") && digits.length() == 12) {
      return "+" + digits;
    }
    if (digits.startsWith("8") && digits.length() == 11) {
      return "+998" + digits.substring(1);
    }
    if (digits.length() == 9) {
      return "+998" + digits;
    }
    return raw.startsWith("+") ? raw.trim() : "+" + digits;
  }

  /** Узбекский мобильный после нормализации — ровно +998 и девять цифр. */
  public static boolean isValid(String normalized) {
    return normalized != null && normalized.matches("\\+998\\d{9}");
  }
}

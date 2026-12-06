package com.possaas.buyers;

import java.security.SecureRandom;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Код покупателя для сканера. Кассир не должен набирать телефон руками —
 * иначе механикой не будут пользоваться вообще, поэтому код печатается
 * штрих-кодом Code128 в приложении и читается обычным сканером с прилавка.
 *
 * <p>Формат: двенадцать цифр, начинается с {@value #PREFIX}. Префикс нужен,
 * чтобы касса могла отличить код покупателя от штрих-кода товара в той же
 * строке ввода: товарных EAN-13 с таким началом не бывает.
 */
@Service
public class BuyerCodeService {

  static final String PREFIX = "99";
  private static final int TOTAL_LENGTH = 12;
  private static final int ATTEMPTS = 20;

  private static final SecureRandom RANDOM = new SecureRandom();

  private final AppBuyerRepository buyerRepository;

  public BuyerCodeService(AppBuyerRepository buyerRepository) {
    this.buyerRepository = buyerRepository;
  }

  /** Код выдаётся один раз и больше не меняется: человек к нему привыкает. */
  @Transactional
  public String ensureCode(AppBuyer buyer) {
    if (buyer.getCode() != null) {
      return buyer.getCode();
    }
    for (int attempt = 0; attempt < ATTEMPTS; attempt++) {
      String candidate = generate();
      if (!buyerRepository.existsByCode(candidate)) {
        buyer.setCode(candidate);
        buyerRepository.saveAndFlush(buyer);
        return candidate;
      }
    }
    throw new IllegalStateException("Failed to generate a unique buyer code");
  }

  /** Строка из сканера: пробелы и дефисы человек может вставить руками. */
  public static String normalize(String scanned) {
    return scanned == null ? "" : scanned.replaceAll("[^0-9]", "");
  }

  /** Похоже ли отсканированное на код покупателя — касса решает это до запроса. */
  public static boolean looksLikeCode(String scanned) {
    String digits = normalize(scanned);
    return digits.length() == TOTAL_LENGTH && digits.startsWith(PREFIX);
  }

  private String generate() {
    StringBuilder code = new StringBuilder(PREFIX);
    while (code.length() < TOTAL_LENGTH) {
      code.append(RANDOM.nextInt(10));
    }
    return code.toString();
  }
}

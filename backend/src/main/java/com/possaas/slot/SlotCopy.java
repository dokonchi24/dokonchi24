package com.possaas.slot;

import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.Locale;

/**
 * Текст карточек слота. Лежит на сервере вместе с правилами сознательно:
 * правила и их формулировки будут меняться часто, и ни одно изменение не должно
 * требовать новой сборки витрины. Поэтому язык приходит параметром, а не
 * подбирается клиентом, как у машинных кодов ошибок витрины.
 */
final class SlotCopy {

  enum Lang {
    UZ,
    RU,
    EN;

    static Lang from(String raw) {
      if (raw == null) {
        return UZ;
      }
      return switch (raw.trim().toLowerCase(Locale.ROOT)) {
        case "ru" -> RU;
        case "en" -> EN;
        default -> UZ;
      };
    }
  }

  private SlotCopy() {
  }

  static String orderTitle(Lang lang, SlotRules.OrderStage stage) {
    return switch (stage) {
      case READY -> switch (lang) {
        case UZ -> "Olishga tayyor";
        case RU -> "Готов к выдаче";
        case EN -> "Ready for pickup";
      };
      case ON_THE_WAY -> switch (lang) {
        case UZ -> "Kuryer yo'lda";
        case RU -> "Курьер в пути";
        case EN -> "Courier on the way";
      };
      case COLLECTING -> switch (lang) {
        case UZ -> "Yig'ilmoqda";
        case RU -> "Собираем";
        case EN -> "Being prepared";
      };
    };
  }

  /** Подпись под статусом: сколько позиций в заказе. */
  static String orderText(Lang lang, int itemCount) {
    return switch (lang) {
      case UZ -> itemCount + " ta mahsulot";
      case RU -> itemCount + " " + plural(itemCount, "товар", "товара", "товаров");
      case EN -> itemCount + (itemCount == 1 ? " item" : " items");
    };
  }

  static String orderAction(Lang lang) {
    return switch (lang) {
      case UZ -> "Buyurtmani ko'rish";
      case RU -> "Посмотреть заказ";
      case EN -> "View order";
    };
  }

  static String debtTitle(Lang lang, LocalDate dueDate, LocalDate today, boolean urgent) {
    if (!urgent) {
      return switch (lang) {
        case UZ -> "Sizning qarzingiz";
        case RU -> "Ваш долг";
        case EN -> "Your balance due";
      };
    }
    boolean tomorrow = dueDate.isEqual(today.plusDays(1));
    if (tomorrow) {
      return switch (lang) {
        case UZ -> "Qarz · muddati ertaga";
        case RU -> "Долг · срок завтра";
        case EN -> "Debt · due tomorrow";
      };
    }
    // срок сегодня или уже прошёл — в обоих случаях ждать нельзя
    boolean overdue = dueDate.isBefore(today);
    return switch (lang) {
      case UZ -> overdue ? "Qarz · muddati o'tdi" : "Qarz · muddati bugun";
      case RU -> overdue ? "Долг · срок прошёл" : "Долг · срок сегодня";
      case EN -> overdue ? "Debt · overdue" : "Debt · due today";
    };
  }

  static String debtText(Lang lang, LocalDate dueDate) {
    String date = date(lang, dueDate);
    return switch (lang) {
      case UZ -> "Muddati " + date;
      case RU -> "Срок " + date;
      case EN -> "Due " + date;
    };
  }

  static String debtAction(Lang lang) {
    return switch (lang) {
      case UZ -> "Qarzga olingan xaridlar";
      case RU -> "Покупки в долг";
      case EN -> "Purchases on credit";
    };
  }

  static String inviteTitle(Lang lang) {
    return switch (lang) {
      case UZ -> "Kassada kodingizni ko'rsating";
      case RU -> "Покажите код на кассе";
      case EN -> "Show your code at the till";
    };
  }

  static String inviteText(Lang lang) {
    return switch (lang) {
      case UZ -> "Cheklar o'zi shu yerga keladi";
      case RU -> "И чеки будут приходить сюда сами";
      case EN -> "Your receipts will arrive here by themselves";
    };
  }

  static String inviteAction(Lang lang) {
    return switch (lang) {
      case UZ -> "Mening kodim";
      case RU -> "Мой код";
      case EN -> "My code";
    };
  }

  /** Дата человеку: «12 декабря», без года — слот показывает только близкие сроки. */
  private static String date(Lang lang, LocalDate value) {
    Locale locale = switch (lang) {
      case UZ -> Locale.forLanguageTag("uz");
      case RU -> Locale.forLanguageTag("ru");
      case EN -> Locale.ENGLISH;
    };
    // TextStyle.FULL даёт родительный падеж там, где он есть: «12 декабря», а не «12 Декабрь»
    String month = value.getMonth().getDisplayName(TextStyle.FULL, locale);
    return lang == Lang.EN
        ? month + " " + value.getDayOfMonth()
        : value.getDayOfMonth() + " " + month;
  }

  /** Русские «товар / товара / товаров»: без этого строка читается как машинная. */
  private static String plural(int count, String one, String few, String many) {
    int mod100 = count % 100;
    int mod10 = count % 10;
    if (mod100 >= 11 && mod100 <= 14) {
      return many;
    }
    if (mod10 == 1) {
      return one;
    }
    if (mod10 >= 2 && mod10 <= 4) {
      return few;
    }
    return many;
  }
}

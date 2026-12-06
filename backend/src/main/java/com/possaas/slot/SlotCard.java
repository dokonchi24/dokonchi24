package com.possaas.slot;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Карточка слота в готовом виде: клиент её только рисует и ничего не решает сам.
 * Правила будут меняться часто, и каждое изменение не должно требовать
 * новой сборки витрины — поэтому и текст подбирает сервер.
 */
public record SlotCard(
    SlotCardType type,
    String title,
    String text,
    /** Сумма, если она есть у повода (долг); иначе null. */
    BigDecimal amount,
    /** Срок, если он есть у повода (долг); иначе null. */
    LocalDate dueDate,
    /** Подпись действия; null — карточка без перехода. */
    String actionLabel,
    /** Куда ведёт карточка внутри витрины; null — некуда. */
    String href,
    /** Запись показа: по ней витрина отмечает нажатие. null — показ не считается. */
    UUID eventId
) {

  public SlotCard withEventId(UUID eventId) {
    return new SlotCard(type, title, text, amount, dueDate, actionLabel, href, eventId);
  }
}

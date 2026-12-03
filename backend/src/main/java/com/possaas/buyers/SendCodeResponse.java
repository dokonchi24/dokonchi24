package com.possaas.buyers;

/**
 * Код возвращается в ответе только пока SMS-шлюз не подключён (ConsoleSmsService):
 * иначе любой смог бы войти под чужим телефоном, зная только номер.
 */
public record SendCodeResponse(boolean sent, boolean newBuyer, String devCode) {
}

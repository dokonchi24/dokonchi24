package com.possaas.storage;

import java.util.UUID;

/**
 * Адрес детали для выдачи поиска. rackLevels и rackCells отдаются вместе с адресом,
 * чтобы фронт нарисовал сетку стеллажа без отдельного запроса.
 */
public record StorageLocationResponse(
    UUID rackId,
    String rackCode,
    String rackName,
    String rackColor,
    short rackLevels,
    short rackCells,
    short level,
    short cell,
    /** Готовая строка вида «А-3-2». */
    String label
) {

  public static StorageLocationResponse of(StorageRack rack, Short level, Short cell) {
    if (rack == null || level == null || cell == null) {
      return null;
    }
    return new StorageLocationResponse(
        rack.getId(),
        rack.getCode(),
        rack.getName(),
        rack.getColor(),
        rack.getLevels(),
        rack.getCells(),
        level,
        cell,
        "%s-%d-%d".formatted(rack.getCode(), level, cell));
  }
}

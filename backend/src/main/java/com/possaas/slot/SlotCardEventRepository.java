package com.possaas.slot;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SlotCardEventRepository extends JpaRepository<SlotCardEvent, UUID> {

  /**
   * Последний показ того же повода. Нужен, чтобы повторные открытия приложения
   * не плодили строки: иначе «показана / нажата» перестала бы что-то значить.
   */
  Optional<SlotCardEvent> findTopByBuyerIdAndCardKeyAndShownAtAfterOrderByShownAtDesc(
      UUID buyerId, String cardKey, Instant after);

  Optional<SlotCardEvent> findByIdAndBuyerId(UUID id, UUID buyerId);
}

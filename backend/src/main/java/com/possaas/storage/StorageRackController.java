package com.possaas.storage;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/storage-racks")
public class StorageRackController {

  private final StorageRackService storageRackService;

  public StorageRackController(StorageRackService storageRackService) {
    this.storageRackService = storageRackService;
  }

  @GetMapping
  public List<StorageRackResponse> list(@PathVariable UUID accountId, @PathVariable UUID storeId) {
    return storageRackService.list(accountId, storeId);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public StorageRackResponse create(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @Valid @RequestBody StorageRackRequest request) {
    return storageRackService.create(accountId, storeId, request);
  }

  @PutMapping("/{rackId}")
  public StorageRackResponse update(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID rackId,
      @Valid @RequestBody StorageRackRequest request) {
    return storageRackService.update(accountId, storeId, rackId, request);
  }

  @DeleteMapping("/{rackId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void archive(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID rackId) {
    storageRackService.archive(accountId, storeId, rackId);
  }
}

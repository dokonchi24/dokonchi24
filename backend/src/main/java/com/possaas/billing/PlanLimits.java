package com.possaas.billing;

import java.util.Map;

public final class PlanLimits {

  public record Limits(Integer maxStores, Integer maxMembers) {
    public boolean storesExceeded(long currentCount) {
      return maxStores != null && currentCount >= maxStores;
    }

    public boolean membersExceeded(long currentCount) {
      return maxMembers != null && currentCount >= maxMembers;
    }
  }

  private static final Limits FREE = new Limits(1, 3);
  private static final Limits PRO = new Limits(null, null);

  private static final Map<String, Limits> BY_PLAN = Map.of(
      "FREE", FREE,
      "PRO", PRO);

  private PlanLimits() {}

  public static Limits forPlan(String plan) {
    return BY_PLAN.getOrDefault(plan, FREE);
  }
}

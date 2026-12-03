package com.possaas.publicapi;

import java.math.BigDecimal;

/** Расстояние по прямой между двумя точками. Хватает, чтобы отсортировать магазины по близости. */
public final class GeoDistance {

  private static final double EARTH_RADIUS_KM = 6371.0088;

  private GeoDistance() {
  }

  /** Километры между точками; null, если какой-то координаты нет. */
  public static Double betweenKm(
      BigDecimal fromLat, BigDecimal fromLon, BigDecimal toLat, BigDecimal toLon) {
    if (fromLat == null || fromLon == null || toLat == null || toLon == null) {
      return null;
    }
    double lat1 = Math.toRadians(fromLat.doubleValue());
    double lat2 = Math.toRadians(toLat.doubleValue());
    double dLat = lat2 - lat1;
    double dLon = Math.toRadians(toLon.doubleValue() - fromLon.doubleValue());

    double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
        + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1.0, Math.sqrt(a)));
  }

  /**
   * Грубая рамка вокруг точки: отбирает кандидатов в базе, чтобы не считать
   * расстояние до каждого магазина. По широте градус всегда ~111 км,
   * по долготе — меньше, тем сильнее, чем дальше от экватора.
   */
  public static double latDelta(double radiusKm) {
    return radiusKm / 111.0;
  }

  public static double lonDelta(double radiusKm, double atLatitude) {
    double shrink = Math.cos(Math.toRadians(atLatitude));
    // у полюсов косинус стремится к нулю — рамка выродилась бы в бесконечность
    return radiusKm / (111.0 * Math.max(0.1, shrink));
  }
}

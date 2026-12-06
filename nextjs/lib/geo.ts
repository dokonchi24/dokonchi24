'use client';

import { useCallback, useEffect, useState } from 'react';

export interface Coords {
  lat: number;
  lon: number;
}

/**
 * Откуда взялась точка покупателя:
 * 'device' — он дал доступ к геолокации, 'manual' — выбрал район на карте сам.
 */
export type CoordsSource = 'device' | 'manual';

export type GeoStatus = 'idle' | 'asking' | 'granted' | 'denied' | 'unavailable' | 'manual';

const MANUAL_KEY = 'shop-manual-coords';

/** Точка, выбранная вручную, переживает перезагрузку — иначе её пришлось бы ставить каждый раз. */
function readManual(): Coords | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(MANUAL_KEY);
    return raw ? (JSON.parse(raw) as Coords) : null;
  } catch {
    return null;
  }
}

/**
 * Координаты покупателя. По ТЗ: дал доступ — показываем ближайшие магазины;
 * не дал — он выбирает район на карте руками.
 */
export function useBuyerLocation() {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [source, setSource] = useState<CoordsSource | null>(null);
  const [status, setStatus] = useState<GeoStatus>('idle');

  // сохранённый ручной выбор подхватываем сразу, не дожидаясь разрешения.
  // Через таймер, а не прямо в эффекте: localStorage на сервере нет,
  // а состояние, выставленное в теле эффекта, вызывает каскад рендеров.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const manual = readManual();
      if (manual) {
        setCoords(manual);
        setSource('manual');
        setStatus('manual');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const requestDevice = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      return;
    }
    setStatus('asking');
    navigator.geolocation.getCurrentPosition(
      position => {
        setCoords({ lat: position.coords.latitude, lon: position.coords.longitude });
        setSource('device');
        setStatus('granted');
      },
      error => {
        // 1 — PERMISSION_DENIED; остальное (нет сигнала, таймаут) тоже оставляет без координат
        setStatus(error.code === 1 ? 'denied' : 'unavailable');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  const setManual = useCallback((next: Coords) => {
    setCoords(next);
    setSource('manual');
    setStatus('manual');
    try {
      localStorage.setItem(MANUAL_KEY, JSON.stringify(next));
    } catch {
      // приватный режим — точка проживёт до перезагрузки
    }
  }, []);

  const clear = useCallback(() => {
    setCoords(null);
    setSource(null);
    setStatus('idle');
    try {
      localStorage.removeItem(MANUAL_KEY);
    } catch {
      // нечего убирать
    }
  }, []);

  return { coords, source, status, requestDevice, setManual, clear };
}

/**
 * Пешком: шагом 5 км/ч, с округлением вверх. Дальше получаса пешком не идут,
 * поэтому такие расстояния минутами не описываем — там нужна доставка.
 */
export function walkingMinutes(km: number | null | undefined): number | null {
  if (km == null || km > 2.5) return null;
  return Math.max(1, Math.ceil((km / 5) * 60));
}

/** Расстояние человеку: до километра — в метрах, дальше — с одним знаком. */
export function formatDistance(km: number | null | undefined): string | null {
  if (km == null) return null;
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

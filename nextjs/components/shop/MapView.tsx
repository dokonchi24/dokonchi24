'use client';

import { useEffect, useRef, useState } from 'react';
import type { Map as LeafletMap, Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Coords } from '@/lib/geo';

export interface MapPoint {
  id: string;
  lat: number;
  lon: number;
  label: string;
  caption?: string;
  /** Выделить точку — например открытый сейчас магазин. */
  accent?: boolean;
}

interface Props {
  points?: MapPoint[];
  center?: Coords | null;
  me?: Coords | null;
  zoom?: number;
  className?: string;
  /** Выбранная карточка: её метка на карте крупнее и другого цвета. */
  selectedId?: string | null;
  onPointClick?: (id: string) => void;
  /** Включает выбор точки пальцем: клик по карте возвращает координаты. */
  onPick?: (coords: Coords) => void;
  picked?: Coords | null;
  /** Карту подвинули: родитель может предложить «искать в этой области». */
  onMoved?: (center: Coords, radiusKm: number) => void;
  /** Не подгонять карту под точки (когда областью управляет человек). */
  freezeBounds?: boolean;
}

const TASHKENT: Coords = { lat: 41.311081, lon: 69.240562 };

/** Сколько ячеек по ширине экрана: крупнее сетка — меньше меток, но грубее кластеры. */
const GRID = 7;

interface Cluster {
  lat: number;
  lon: number;
  points: MapPoint[];
}

/**
 * Группировка меток по сетке в экранных координатах. На сотне магазинов
 * отдельные метки слипаются в кашу, а кластер читается и подсказывает,
 * что внутри что-то есть.
 */
function clusterPoints(points: MapPoint[], bounds: {
  north: number; south: number; east: number; west: number;
}): Cluster[] {
  const latSpan = Math.max(1e-6, bounds.north - bounds.south);
  const lonSpan = Math.max(1e-6, bounds.east - bounds.west);
  const cells = new Map<string, Cluster>();

  for (const point of points) {
    const row = Math.floor(((bounds.north - point.lat) / latSpan) * GRID);
    const column = Math.floor(((point.lon - bounds.west) / lonSpan) * GRID);
    const key = `${row}:${column}`;
    const cell = cells.get(key);
    if (cell) {
      cell.points.push(point);
      // центр кластера — среднее его точек, иначе метка висит в углу ячейки
      cell.lat = cell.points.reduce((sum, item) => sum + item.lat, 0) / cell.points.length;
      cell.lon = cell.points.reduce((sum, item) => sum + item.lon, 0) / cell.points.length;
    } else {
      cells.set(key, { lat: point.lat, lon: point.lon, points: [point] });
    }
  }
  return [...cells.values()];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Карта внутри приложения: OpenStreetMap через Leaflet.
 * Leaflet грузится внутри эффекта — он лезет в window, на сервере его трогать нельзя.
 * Маркеры рисуются divIcon'ами: картинки Leaflet ищет по путям, которых после сборки нет.
 */
export function MapView({
  points = [],
  center,
  me,
  zoom = 13,
  className = 'h-64 w-full',
  selectedId,
  onPointClick,
  onPick,
  picked,
  onMoved,
  freezeBounds = false,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const meMarkerRef = useRef<Marker | null>(null);
  const pickedMarkerRef = useRef<Marker | null>(null);
  const resizeRef = useRef<ResizeObserver | null>(null);
  const userGestureCleanupRef = useRef<(() => void) | null>(null);
  /** Под какой набор точек карта уже подогнана — чтобы не подгонять её повторно. */
  const fittedRef = useRef<string | null>(null);
  const pickRef = useRef(onPick);
  const clickRef = useRef(onPointClick);
  const movedRef = useRef(onMoved);
  /**
   * «Искать в этой области» имеет смысл только после того, как человек сам
   * подвинул карту. Программные fitBounds и invalidateSize тоже стреляют moveend,
   * поэтому ориентируемся на живое касание контейнера, а не на флаг-счётчик.
   */
  const userMovedRef = useRef(false);
  // пересчёт кластеров привязан к области: меняется зум или сдвиг — меняется разбиение
  const [viewVersion, setViewVersion] = useState(0);

  useEffect(() => {
    pickRef.current = onPick;
    clickRef.current = onPointClick;
    movedRef.current = onMoved;
  }, [onPick, onPointClick, onMoved]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const L = await import('leaflet');
      if (cancelled || !containerRef.current || mapRef.current) return;

      const start = center ?? me ?? TASHKENT;
      const map = L.map(containerRef.current, { zoomControl: true, attributionControl: true })
        .setView([start.lat, start.lon], zoom);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      }).addTo(map);

      map.on('click', event => {
        pickRef.current?.({ lat: event.latlng.lat, lon: event.latlng.lng });
      });
      map.on('moveend zoomend', () => {
        setViewVersion(version => version + 1);
        if (!userMovedRef.current) {
          return;
        }
        const viewCenter = map.getCenter();
        const bounds = map.getBounds();
        // радиус области — половина диагонали видимого прямоугольника
        const radiusKm = viewCenter.distanceTo(bounds.getNorthEast()) / 1000;
        movedRef.current?.({ lat: viewCenter.lat, lon: viewCenter.lng }, radiusKm);
      });

      const markUserMove = () => { userMovedRef.current = true; };
      containerRef.current.addEventListener('pointerdown', markUserMove);
      containerRef.current.addEventListener('wheel', markUserMove, { passive: true });
      userGestureCleanupRef.current = () => {
        containerRef.current?.removeEventListener('pointerdown', markUserMove);
        containerRef.current?.removeEventListener('wheel', markUserMove);
      };

      mapRef.current = map;
      // контейнер мог получить высоту уже после создания карты — иначе тайлы не грузятся
      const resize = new ResizeObserver(() => map.invalidateSize());
      resize.observe(containerRef.current);
      resizeRef.current = resize;
      window.setTimeout(() => map.invalidateSize(), 0);
      setViewVersion(version => version + 1);
    })();

    return () => {
      cancelled = true;
      resizeRef.current?.disconnect();
      resizeRef.current = null;
      userGestureCleanupRef.current?.();
      userGestureCleanupRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current = [];
      meMarkerRef.current = null;
      pickedMarkerRef.current = null;
    };
    // карта создаётся один раз; остальное обновляется эффектами ниже
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // метки и кластеры
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const L = await import('leaflet');
      const map = mapRef.current;
      if (cancelled || !map) return;

      markersRef.current.forEach(marker => marker.remove());
      markersRef.current = [];

      const viewBounds = map.getBounds();
      const clusters = clusterPoints(points, {
        north: viewBounds.getNorth(),
        south: viewBounds.getSouth(),
        east: viewBounds.getEast(),
        west: viewBounds.getWest(),
      });

      for (const cluster of clusters) {
        if (cluster.points.length === 1) {
          const point = cluster.points[0];
          const selected = point.id === selectedId;
          const size = selected ? 26 : 14;
          const color = selected ? '#4338ca' : point.accent ? '#4f46e5' : '#94a3b8';
          const icon = L.divIcon({
            className: '',
            html:
              `<div style="width:${size}px;height:${size}px;border-radius:9999px;`
              + `border:${selected ? 3 : 2}px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);`
              + `background:${color}"></div>`,
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
          });
          const marker = L.marker([point.lat, point.lon], { icon, zIndexOffset: selected ? 1000 : 0 })
            .addTo(map)
            .bindPopup(
              `<strong>${escapeHtml(point.label)}</strong>`
              + (point.caption ? `<br/>${escapeHtml(point.caption)}` : '')
            );
          marker.on('click', () => clickRef.current?.(point.id));
          markersRef.current.push(marker);
          continue;
        }

        const count = cluster.points.length;
        const icon = L.divIcon({
          className: '',
          html:
            `<div style="min-width:30px;height:30px;padding:0 6px;border-radius:9999px;`
            + `display:flex;align-items:center;justify-content:center;border:2px solid #fff;`
            + `box-shadow:0 1px 5px rgba(0,0,0,.4);background:#4f46e5;color:#fff;`
            + `font-size:13px;font-weight:600">${count}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });
        const marker = L.marker([cluster.lat, cluster.lon], { icon }).addTo(map);
        // клик по кластеру приближает к его содержимому, а не открывает случайный магазин
        marker.on('click', () => {
          const bounds = L.latLngBounds(cluster.points.map(point => [point.lat, point.lon]));
          map.fitBounds(bounds.pad(0.3));
        });
        markersRef.current.push(marker);
      }

    })();
    return () => {
      cancelled = true;
    };
  }, [points, selectedId, viewVersion]);

  /**
   * Подгонка карты под точки — отдельно от отрисовки меток и без viewVersion в зависимостях.
   * Иначе получался вечный цикл: fitBounds стреляет moveend, moveend поднимает viewVersion,
   * тот перезапускает эффект, который снова зовёт fitBounds — и вкладка намертво вставала.
   */
  useEffect(() => {
    if (freezeBounds || points.length === 0) return;
    // подгоняем только когда сам набор точек изменился, а не на каждый сдвиг карты
    const signature = points.map(point => `${point.id}:${point.lat}:${point.lon}`).join('|');
    if (signature === fittedRef.current) return;
    fittedRef.current = signature;

    let cancelled = false;
    void (async () => {
      const L = await import('leaflet');
      const map = mapRef.current;
      if (cancelled || !map) return;
      if (points.length === 1) {
        map.setView([points[0].lat, points[0].lon], zoom);
        return;
      }
      const bounds = L.latLngBounds(points.map(point => [point.lat, point.lon]));
      if (me) bounds.extend([me.lat, me.lon]);
      map.fitBounds(bounds.pad(0.2));
    })();
    return () => {
      cancelled = true;
    };
  }, [points, me, zoom, freezeBounds]);

  // точка покупателя
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const L = await import('leaflet');
      const map = mapRef.current;
      if (cancelled || !map) return;
      meMarkerRef.current?.remove();
      meMarkerRef.current = null;
      if (!me) return;
      const icon = L.divIcon({
        className: '',
        html:
          `<div style="width:16px;height:16px;border-radius:9999px;background:#2563eb;`
          + `border:3px solid #fff;box-shadow:0 0 0 4px rgba(37,99,235,.25)"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      meMarkerRef.current = L.marker([me.lat, me.lon], { icon, interactive: false }).addTo(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [me]);

  // точка, выбранная вручную
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const L = await import('leaflet');
      const map = mapRef.current;
      if (cancelled || !map) return;
      pickedMarkerRef.current?.remove();
      pickedMarkerRef.current = null;
      if (!picked) return;
      const icon = L.divIcon({
        className: '',
        html:
          `<div style="width:18px;height:18px;border-radius:9999px;background:#f59e0b;`
          + `border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.45)"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      pickedMarkerRef.current = L.marker([picked.lat, picked.lon], { icon }).addTo(map);
      map.setView([picked.lat, picked.lon], Math.max(map.getZoom(), 14));
    })();
    return () => {
      cancelled = true;
    };
  }, [picked]);

  return <div ref={containerRef} className={`${className} overflow-hidden rounded-xl z-0`} />;
}

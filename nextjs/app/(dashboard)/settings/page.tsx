'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { Store, Member, StorageRack } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { isOwnerOrManager } from '@/lib/auth';
import { RackGrid } from '@/components/storage/RackCellPicker';
import { MapView } from '@/components/shop/MapView';
import type { Coords } from '@/lib/geo';

interface RackForm {
  code: string;
  name: string;
  levels: string;
  cells: string;
  color: string;
  sortOrder: string;
}

const emptyRackForm: RackForm = {
  code: '', name: '', levels: '5', cells: '6', color: '#116883', sortOrder: '0',
};

export default function SettingsPage() {
  const { session, updateStore } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();

  const [stores, setStores] = useState<Store[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [racks, setRacks] = useState<StorageRack[]>([]);

  const [storeModal, setStoreModal] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');

  const [memberModal, setMemberModal] = useState(false);
  const [memberForm, setMemberForm] = useState({ name: '', email: '', password: '', role: 'CASHIER', storeId: '' });

  const [storefront, setStorefront] = useState({
    phone: '', latitude: '', longitude: '', opensAt: '', closesAt: '',
    temporarilyClosed: false, publicVisible: false,
    deliveryEnabled: true, pickupEnabled: true,
    deliveryFee: '', freeDeliveryFrom: '', deliveryRadiusKm: '', deliveryMinutes: '',
  });
  const [storefrontSaving, setStorefrontSaving] = useState(false);
  const [coordsBusy, setCoordsBusy] = useState(false);
  /** «Показывать все разделы» — выбор устройства, а не аккаунта, поэтому в localStorage. */
  const [showAllNav, setShowAllNav] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setShowAllNav(localStorage.getItem('pos-show-all-nav') === '1');
      } catch { /* приватный режим — настройка просто не запомнится */ }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const [coordsError, setCoordsError] = useState<string | null>(null);
  const [storeMapOpen, setStoreMapOpen] = useState(false);

  const [rackModal, setRackModal] = useState(false);
  const [rackEditId, setRackEditId] = useState<string | null>(null);
  const [rackForm, setRackForm] = useState<RackForm>(emptyRackForm);
  const [rackSaving, setRackSaving] = useState(false);

  const canManage = isOwnerOrManager(session);
  const isParts = session?.storeEngine === 'AUTO_PARTS';

  const currentStore = stores.find(store => store.id === session?.storeId);
  const storefrontKey = currentStore
    ? `${currentStore.id}|${currentStore.publicVisible}|${currentStore.phone ?? ''}`
      + `|${currentStore.deliveryFee ?? ''}|${currentStore.deliveryRadiusKm ?? ''}`
    : '';
  useEffect(() => {
    if (!currentStore) return;
    const timer = window.setTimeout(() => {
      setStorefront({
        phone: currentStore.phone ?? '',
        latitude: currentStore.latitude != null ? String(currentStore.latitude) : '',
        longitude: currentStore.longitude != null ? String(currentStore.longitude) : '',
        opensAt: currentStore.opensAt ? currentStore.opensAt.slice(0, 5) : '',
        closesAt: currentStore.closesAt ? currentStore.closesAt.slice(0, 5) : '',
        temporarilyClosed: Boolean(currentStore.temporarilyClosed),
        publicVisible: Boolean(currentStore.publicVisible),
        deliveryEnabled: currentStore.deliveryEnabled !== false,
        pickupEnabled: currentStore.pickupEnabled !== false,
        deliveryFee: currentStore.deliveryFee ? String(currentStore.deliveryFee) : '',
        freeDeliveryFrom: currentStore.freeDeliveryFrom != null ? String(currentStore.freeDeliveryFrom) : '',
        deliveryRadiusKm: currentStore.deliveryRadiusKm != null ? String(currentStore.deliveryRadiusKm) : '',
        deliveryMinutes: currentStore.deliveryMinutes != null ? String(currentStore.deliveryMinutes) : '',
      });
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storefrontKey]);

  /** Точка магазина на карте — то, что сейчас в полях формы. */
  const storePoint: Coords | null =
    storefront.latitude && storefront.longitude
      && !Number.isNaN(Number(storefront.latitude)) && !Number.isNaN(Number(storefront.longitude))
      ? { lat: Number(storefront.latitude), lon: Number(storefront.longitude) }
      : null;

  /**
   * Координаты магазина со смартфона: владелец стоит в магазине и нажимает кнопку.
   * Точку он затем подтверждает или правит на карте — прибор ошибается на десятки метров.
   */
  function detectStoreCoords() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setCoordsError(t('settings.coordsUnavailable'));
      return;
    }
    setCoordsBusy(true);
    setCoordsError(null);
    navigator.geolocation.getCurrentPosition(
      position => {
        setStorefront(form => ({
          ...form,
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6),
        }));
        setStoreMapOpen(true);
        setCoordsBusy(false);
      },
      () => {
        setCoordsError(t('settings.coordsDenied'));
        setCoordsBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function saveStorefront() {
    if (!session?.accountId || !session.storeId) return;
    setStorefrontSaving(true);
    try {
      await api.stores.updateStorefront(session.accountId, session.storeId, session.token, {
        phone: storefront.phone.trim() || null,
        latitude: storefront.latitude ? Number(storefront.latitude) : null,
        longitude: storefront.longitude ? Number(storefront.longitude) : null,
        opensAt: storefront.opensAt ? `${storefront.opensAt}:00` : null,
        closesAt: storefront.closesAt ? `${storefront.closesAt}:00` : null,
        temporarilyClosed: storefront.temporarilyClosed,
        publicVisible: storefront.publicVisible,
        deliveryEnabled: storefront.deliveryEnabled,
        pickupEnabled: storefront.pickupEnabled,
        deliveryFee: storefront.deliveryFee ? Number(storefront.deliveryFee) : 0,
        freeDeliveryFrom: storefront.freeDeliveryFrom ? Number(storefront.freeDeliveryFrom) : null,
        deliveryRadiusKm: storefront.deliveryRadiusKm ? Number(storefront.deliveryRadiusKm) : null,
        deliveryMinutes: storefront.deliveryMinutes ? Number(storefront.deliveryMinutes) : null,
      });
      show(t('settings.storefrontSaved'), 'success');
      await load();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setStorefrontSaving(false);
    }
  }

  const load = useCallback(async () => {
    if (!session?.accountId) return;
    try {
      const [s, m, storage] = await Promise.all([
        api.stores.list(session.accountId, session.token),
        canManage ? api.members.list(session.accountId, session.token) : Promise.resolve([]),
        isParts && session.storeId
          ? api.storageRacks.list(session.accountId, session.storeId, session.token)
          : Promise.resolve([]),
      ]);
      setStores(s);
      setMembers(m);
      setRacks(storage);
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }, [session, show, canManage, isParts]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function saveStore() {
    if (!storeName || !session?.accountId) return;
    try {
      const store = await api.stores.create(session.accountId, session.token, {
        name: storeName.trim(),
        address: storeAddress.trim() || undefined,
        timezone: 'Asia/Tashkent',
      });
      show(t('common.success'), 'success');
      setStoreModal(false);
      setStoreName('');
      setStoreAddress('');
      setStores(prev => [...prev, store]);
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  async function removeMember(membershipId: string) {
    if (!session?.accountId) return;
    if (!confirm(t('settings.removeConfirm'))) return;
    try {
      await api.members.remove(session.accountId, membershipId, session.token);
      show(t('common.success'), 'success');
      setMembers(prev => prev.filter(m => m.membershipId !== membershipId));
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  async function saveMember() {
    if (!memberForm.name || !memberForm.email || !memberForm.password || !session?.accountId) {
      show(t('auth.fillAllFields'), 'warning');
      return;
    }
    try {
      const m = await api.members.create(session.accountId, session.token, {
        ...memberForm,
        storeId: memberForm.storeId || null,
      });
      show(t('common.success'), 'success');
      setMemberModal(false);
      setMemberForm({ name: '', email: '', password: '', role: 'CASHIER', storeId: '' });
      setMembers(prev => [...prev, m]);
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  function openAddRack() {
    setRackEditId(null);
    setRackForm({ ...emptyRackForm, sortOrder: String(racks.length) });
    setRackModal(true);
  }

  function openEditRack(rack: StorageRack) {
    setRackEditId(rack.id);
    setRackForm({
      code: rack.code,
      name: rack.name ?? '',
      levels: String(rack.levels),
      cells: String(rack.cells),
      color: rack.color ?? '#116883',
      sortOrder: String(rack.sortOrder),
    });
    setRackModal(true);
  }

  async function saveRack() {
    if (!session?.accountId || !session.storeId) return;
    const levels = Number(rackForm.levels);
    const cells = Number(rackForm.cells);
    if (!rackForm.code.trim() || !Number.isInteger(levels) || levels < 1 || levels > 20 || !Number.isInteger(cells) || cells < 1 || cells > 20) {
      show(t('storage.rackRequired'), 'warning');
      return;
    }
    setRackSaving(true);
    try {
      const payload = {
        code: rackForm.code.trim(),
        name: rackForm.name.trim() || null,
        levels,
        cells,
        color: rackForm.color || null,
        sortOrder: Number.parseInt(rackForm.sortOrder, 10) || 0,
      };
      if (rackEditId) {
        const updated = await api.storageRacks.update(session.accountId, session.storeId, rackEditId, session.token, payload);
        setRacks(current => current.map(rack => rack.id === updated.id ? updated : rack));
      } else {
        const created = await api.storageRacks.create(session.accountId, session.storeId, session.token, payload);
        setRacks(current => [...current, created].sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code)));
      }
      show(t('common.success'), 'success');
      setRackModal(false);
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setRackSaving(false);
    }
  }

  async function archiveRack(rack: StorageRack) {
    if (!session?.accountId || !session.storeId || !confirm(t('storage.archiveConfirm'))) return;
    try {
      await api.storageRacks.archive(session.accountId, session.storeId, rack.id, session.token);
      setRacks(current => current.filter(item => item.id !== rack.id));
      show(t('common.success'), 'success');
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  const roleOptions = [
    { value: 'CASHIER', label: t('settings.cashier') },
    { value: 'MANAGER', label: t('settings.manager') },
    { value: 'ACCOUNTANT', label: t('settings.accountant') },
  ];

  const roleBadge = (role: string) => {
    if (role === 'OWNER') return <Badge variant="warning">{t('settings.owner')}</Badge>;
    if (role === 'MANAGER') return <Badge variant="blue">{t('settings.manager')}</Badge>;
    if (role === 'CASHIER') return <Badge variant="success">{t('settings.cashier')}</Badge>;
    return <Badge>{role}</Badge>;
  };

  return (
    <div className="p-4 sm:p-6 space-y-8">
      <h1 className="text-xl font-semibold text-gray-900">{t('settings.title')}</h1>

      {/* Stores */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-3 gap-3">
          <h2 className="text-base font-medium text-gray-700">{t('settings.stores')}</h2>
          {canManage && <Button size="sm" onClick={() => setStoreModal(true)}>{t('settings.addStore')}</Button>}
        </div>
        {session?.storeLocked && (
          <p className="text-sm text-gray-400 mb-3">{t('settings.singleStore')}</p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(session?.storeLocked ? stores.filter(s => s.id === session.storeId) : stores).map(store => (
            <div
              key={store.id}
              className={`bg-white rounded-xl border p-4 transition-colors ${session?.storeLocked ? '' : 'cursor-pointer'} ${session?.storeId === store.id ? 'border-indigo-500 ring-1 ring-indigo-300' : 'border-gray-200 hover:border-gray-300'}`}
              onClick={session?.storeLocked ? undefined : () => updateStore(store.id, store.name, store.engine)}
            >
              <div className="font-medium text-gray-900">{store.name}</div>
              {store.address && <div className="text-sm text-gray-500 mt-0.5">{store.address}</div>}
              {session?.storeId === store.id && (
                <div className="mt-2"><Badge variant="blue">{t('settings.selected')}</Badge></div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Вид меню: разделы по мере надобности или всё сразу */}
      <section>
        <h2 className="text-base font-medium text-gray-700">{t('settings.showAllNav')}</h2>
        <p className="mt-0.5 mb-3 text-sm text-gray-400">{t('settings.showAllNavHint')}</p>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={showAllNav}
              onChange={event => {
                const next = event.target.checked;
                setShowAllNav(next);
                try {
                  localStorage.setItem('pos-show-all-nav', next ? '1' : '0');
                } catch { /* приватный режим — настройка просто не запомнится */ }
                // сайдбар слушает это событие и перестраивает меню без перезагрузки
                window.dispatchEvent(new Event('pos-nav-pref'));
              }}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm font-medium text-gray-800">{t('settings.showAllNav')}</span>
          </label>
        </div>
      </section>

      {/* Витрина в мобильном приложении */}
      {canManage && (
        <section>
          <h2 className="text-base font-medium text-gray-700">{t('settings.storefront')}</h2>
          <p className="mt-0.5 mb-3 text-sm text-gray-400">{t('settings.storefrontHint')}</p>

          <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={storefront.publicVisible}
                onChange={event => setStorefront(form => ({ ...form, publicVisible: event.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm font-medium text-gray-800">{t('settings.publicVisible')}</span>
            </label>

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={storefront.temporarilyClosed}
                onChange={event => setStorefront(form => ({ ...form, temporarilyClosed: event.target.checked }))}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm font-medium text-gray-800">{t('settings.temporarilyClosed')}</span>
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label={t('settings.phone')}
                value={storefront.phone}
                onChange={event => setStorefront(form => ({ ...form, phone: event.target.value }))}
                placeholder="+998 90 123 45 67"
              />
              <Input
                label={t('settings.opensAt')}
                type="time"
                value={storefront.opensAt}
                onChange={event => setStorefront(form => ({ ...form, opensAt: event.target.value }))}
              />
              <Input
                label={t('settings.closesAt')}
                type="time"
                value={storefront.closesAt}
                onChange={event => setStorefront(form => ({ ...form, closesAt: event.target.value }))}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label={t('settings.coords')}
                value={storefront.latitude}
                onChange={event => setStorefront(form => ({ ...form, latitude: event.target.value }))}
                placeholder="41.311081"
              />
              <Input
                label="&nbsp;"
                value={storefront.longitude}
                onChange={event => setStorefront(form => ({ ...form, longitude: event.target.value }))}
                placeholder="69.240562"
              />
            </div>

            {/* координаты магазина со смартфона: владелец стоит в магазине и нажимает кнопку */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={detectStoreCoords}
                disabled={coordsBusy}
                className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 disabled:opacity-50"
              >
                {coordsBusy ? t('common.loading') : t('settings.detectCoords')}
              </button>
              <button
                type="button"
                onClick={() => setStoreMapOpen(value => !value)}
                className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700"
              >
                {storeMapOpen ? t('shop.hideMap') : t('settings.checkOnMap')}
              </button>
              {coordsError && <span className="text-xs text-red-600">{coordsError}</span>}
            </div>

            {storeMapOpen && (
              <div>
                <MapView
                  className="h-64 w-full"
                  picked={storePoint}
                  center={storePoint}
                  zoom={16}
                  onPick={point => setStorefront(form => ({
                    ...form,
                    latitude: point.lat.toFixed(6),
                    longitude: point.lon.toFixed(6),
                  }))}
                />
                <p className="mt-2 text-xs text-gray-400">{t('settings.mapPickHint')}</p>
              </div>
            )}

            {/* как магазин отдаёт заказ покупателю */}
            <div className="border-t border-gray-100 pt-4">
              <p className="mb-3 text-sm font-medium text-gray-700">{t('settings.fulfillment')}</p>

              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={storefront.deliveryEnabled}
                  onChange={event => setStorefront(form => ({ ...form, deliveryEnabled: event.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-sm text-gray-800">{t('settings.deliveryEnabled')}</span>
              </label>

              <label className="mt-3 flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={storefront.pickupEnabled}
                  onChange={event => setStorefront(form => ({ ...form, pickupEnabled: event.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-sm text-gray-800">{t('settings.pickupEnabled')}</span>
              </label>

              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Input
                  label={t('settings.deliveryFee')}
                  inputMode="numeric"
                  value={storefront.deliveryFee}
                  onChange={event => setStorefront(form => ({ ...form, deliveryFee: event.target.value }))}
                  placeholder="10000"
                />
                <Input
                  label={t('settings.freeDeliveryFrom')}
                  inputMode="numeric"
                  value={storefront.freeDeliveryFrom}
                  onChange={event => setStorefront(form => ({ ...form, freeDeliveryFrom: event.target.value }))}
                  placeholder="100000"
                />
                <Input
                  label={t('settings.deliveryRadiusKm')}
                  inputMode="decimal"
                  value={storefront.deliveryRadiusKm}
                  onChange={event => setStorefront(form => ({ ...form, deliveryRadiusKm: event.target.value }))}
                  placeholder="5"
                />
                <Input
                  label={t('settings.deliveryMinutes')}
                  inputMode="numeric"
                  value={storefront.deliveryMinutes}
                  onChange={event => setStorefront(form => ({ ...form, deliveryMinutes: event.target.value }))}
                  placeholder="40"
                />
              </div>
            </div>

            <Button onClick={saveStorefront} disabled={storefrontSaving}>
              {storefrontSaving ? t('common.loading') : t('products.save')}
            </Button>
          </div>
        </section>
      )}

      {/* Storage racks — only for auto-parts stores */}
      {isParts && canManage && (
        <section>
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-medium text-gray-700">{t('storage.racksTitle')}</h2>
              <p className="mt-0.5 text-sm text-gray-400">{t('storage.racksHint')}</p>
            </div>
            <Button size="sm" onClick={openAddRack}>{t('storage.addRack')}</Button>
          </div>
          {racks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 px-5 py-8 text-center text-sm text-amber-700">
              {t('storage.emptyRacks')}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {racks.map(rack => (
                <div key={rack.id} className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4">
                  <RackGrid rack={rack} compact />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: rack.color ?? '#116883' }} />
                      <b className="font-mono text-lg text-gray-900">{rack.code}</b>
                    </div>
                    <div className="truncate text-sm text-gray-500">{rack.name ?? '—'}</div>
                    <div className="mt-1 text-xs text-gray-400">{rack.levels} × {rack.cells}</div>
                    <div className="mt-2 flex gap-3 text-xs">
                      <button type="button" onClick={() => openEditRack(rack)} className="text-indigo-600 hover:underline">{t('common.edit')}</button>
                      <button type="button" onClick={() => void archiveRack(rack)} className="text-red-500 hover:underline">{t('common.delete')}</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Members */}
      {canManage && (
        <section>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-3 gap-3">
            <h2 className="text-base font-medium text-gray-700">{t('settings.members')}</h2>
            <Button size="sm" onClick={() => setMemberModal(true)}>{t('settings.addMember')}</Button>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-base min-w-[640px]">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr className="text-left text-sm text-gray-500 uppercase tracking-widest">
                  <th className="px-6 py-4 font-medium">{t('auth.name')}</th>
                  <th className="px-6 py-4 font-medium">Email</th>
                  <th className="px-6 py-4 font-medium">{t('settings.role')}</th>
                  <th className="px-6 py-4 font-medium">{t('common.store')}</th>
                  <th className="px-6 py-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {members.length === 0 ? (
                  <tr key="empty"><td colSpan={5} className="p-8 text-center text-gray-400">{t('settings.noMembers')}</td></tr>
                ) : members.map(m => (
                  <tr key={m.membershipId} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium text-gray-900">{m.name}</td>
                    <td className="px-6 py-4 text-gray-600">{m.email}</td>
                    <td className="px-6 py-4">{roleBadge(m.role)}</td>
                    <td className="px-6 py-4 text-gray-500">{m.storeId ?? t('common.allStores')}</td>
                    <td className="px-6 py-4 text-right">
                      {m.role !== 'OWNER' && m.userId !== session?.userId && (
                        <button onClick={() => removeMember(m.membershipId)} className="text-sm text-red-500 hover:underline">
                          {t('common.delete')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Add store modal */}
      <Modal open={storeModal} onClose={() => setStoreModal(false)} title={t('settings.addStore')} size="sm">
        <div className="space-y-3">
          <Input label={t('common.store')} value={storeName} onChange={e => setStoreName(e.target.value)} autoFocus />
          <Input label={t('settings.storeAddress')} value={storeAddress} onChange={e => setStoreAddress(e.target.value)} />
          <div className="flex gap-3 pt-2">
            <Button onClick={saveStore} className="flex-1">{t('common.save')}</Button>
            <Button variant="secondary" onClick={() => setStoreModal(false)} className="flex-1">{t('common.cancel')}</Button>
          </div>
        </div>
      </Modal>

      {/* Add/edit storage rack */}
      <Modal
        open={rackModal}
        onClose={() => { if (!rackSaving) setRackModal(false); }}
        title={rackEditId ? t('storage.editRack') : t('storage.addRack')}
        size="lg"
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,1fr)]">
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label={t('storage.rackCode')} maxLength={16} value={rackForm.code} onChange={event => setRackForm(form => ({ ...form, code: event.target.value }))} autoFocus />
              <Input label={t('storage.rackName')} maxLength={64} value={rackForm.name} onChange={event => setRackForm(form => ({ ...form, name: event.target.value }))} placeholder="У окна" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label={t('storage.levels')} type="number" min="1" max="20" value={rackForm.levels} onChange={event => setRackForm(form => ({ ...form, levels: event.target.value }))} />
              <Input label={t('storage.cells')} type="number" min="1" max="20" value={rackForm.cells} onChange={event => setRackForm(form => ({ ...form, cells: event.target.value }))} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label={t('storage.color')} type="color" value={rackForm.color} onChange={event => setRackForm(form => ({ ...form, color: event.target.value }))} className="h-[46px] p-1" />
              <Input label={t('storage.sortOrder')} type="number" value={rackForm.sortOrder} onChange={event => setRackForm(form => ({ ...form, sortOrder: event.target.value }))} />
            </div>
            <div className="flex gap-3 pt-2">
              <Button onClick={() => void saveRack()} disabled={rackSaving} className="flex-1">{rackSaving ? t('common.loading') : t('common.save')}</Button>
              <Button variant="secondary" onClick={() => setRackModal(false)} disabled={rackSaving} className="flex-1">{t('common.cancel')}</Button>
            </div>
          </div>
          <div className="min-w-0 rounded-xl bg-gray-50 p-4">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">{t('storage.livePreview')}</div>
            <RackGrid
              rack={{
                id: rackEditId ?? 'preview',
                code: rackForm.code.trim() || 'A',
                name: rackForm.name.trim() || null,
                levels: Math.min(20, Math.max(1, Number.parseInt(rackForm.levels, 10) || 1)),
                cells: Math.min(20, Math.max(1, Number.parseInt(rackForm.cells, 10) || 1)),
                color: rackForm.color,
              }}
              selected={{ level: 1, cell: 1 }}
            />
          </div>
        </div>
      </Modal>

      {/* Add member modal */}
      <Modal open={memberModal} onClose={() => setMemberModal(false)} title={t('settings.addMember')} size="md">
        <div className="space-y-3">
          <Input label={t('auth.name')} value={memberForm.name} onChange={e => setMemberForm(f => ({ ...f, name: e.target.value }))} autoFocus />
          <Input label={t('auth.email')} type="email" value={memberForm.email} onChange={e => setMemberForm(f => ({ ...f, email: e.target.value }))} />
          <Input label={t('auth.password')} type="password" value={memberForm.password} onChange={e => setMemberForm(f => ({ ...f, password: e.target.value }))} />
          <Select label={t('settings.role')} value={memberForm.role} onChange={e => setMemberForm(f => ({ ...f, role: e.target.value }))} options={roleOptions} />
          <Select
            label={t('common.store')}
            value={memberForm.storeId}
            onChange={e => setMemberForm(f => ({ ...f, storeId: e.target.value }))}
            options={[{ value: '', label: t('common.allStores') }, ...stores.map(s => ({ value: s.id, label: s.name }))]}
          />
          <div className="flex gap-3 pt-2">
            <Button onClick={saveMember} className="flex-1">{t('common.save')}</Button>
            <Button variant="secondary" onClick={() => setMemberModal(false)} className="flex-1">{t('common.cancel')}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

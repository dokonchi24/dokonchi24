'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { clearPlatformSession, getPlatformSession } from '@/lib/auth';
import type {
  Plan, PlatformAccount, PlatformAccountDetails, PlatformAuditPage, PlatformMember,
  PlatformSession, PlatformStats, PlatformStore, PlatformSystemStatus, StoreEngine, UserRole,
} from '@/lib/types';
import { daysUntil, formatDate, formatDateOnly, money, qty, shortId } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useLang } from '@/components/providers/LangProvider';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { useAuth } from '@/components/providers/AuthProvider';

type AccountStatus = 'ACTIVE' | 'SUSPENDED';
type Section = 'accounts' | 'audit' | 'system';
type DetailTab = 'overview' | 'stores' | 'members' | 'billing';

const ROLE_OPTIONS = ['OWNER', 'MANAGER', 'ACCOUNTANT', 'CASHIER'].map(value => ({ value, label: value }));
const MEMBER_ROLE_OPTIONS = ['MANAGER', 'ACCOUNTANT', 'CASHIER'].map(value => ({ value, label: value }));
const ENGINE_OPTIONS = ['GROCERY', 'AUTO_PARTS', 'COFFEE', 'BOOKS'].map(value => ({ value, label: value }));
const STORE_STATUS_OPTIONS = ['ACTIVE', 'BLOCKED', 'ARCHIVED'].map(value => ({ value, label: value }));

export default function PlatformPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { lang } = useLang();
  const copy = {
    uz: { title: 'Admin panel', subtitle: 'Akkauntlar va platformani to‘liq boshqarish', accounts: 'Akkauntlar', audit: 'Harakatlar jurnali', system: 'Tizim', search: 'Kompaniya, egasi yoki email…', details: 'Boshqarish', company: 'Kompaniya', owner: 'Egasi', stores: 'Do‘konlar', members: 'Xodimlar', plan: 'Tarif', status: 'Holat', created: 'Yaratilgan', active: 'Faol', pro: 'PRO tarif', empty: 'Hech narsa topilmadi', logout: 'Chiqish', loadError: 'Ma’lumotlarni yuklab bo‘lmadi', paidUntil: 'To‘langan', expiring: 'Muddati tugayapti', allSubs: 'Barcha obunalar', expiringSoon: 'Muddati tugayapti (7 kun)', unlimited: 'Muddatsiz', last30: '30 kunda', resetFilters: 'Filtrlarni tozalash', emptyHint: 'Filtrlarni o‘zgartirib ko‘ring' },
    ru: { title: 'Admin panel', subtitle: 'Полное управление аккаунтами и платформой', accounts: 'Аккаунты', audit: 'Журнал действий', system: 'Система', search: 'Компания, владелец или email…', details: 'Управление', company: 'Компания', owner: 'Владелец', stores: 'Магазины', members: 'Сотрудники', plan: 'Тариф', status: 'Статус', created: 'Создан', active: 'Активные', pro: 'Тариф PRO', empty: 'Ничего не найдено', logout: 'Выйти', loadError: 'Не удалось загрузить данные', paidUntil: 'Оплачено до', expiring: 'Истекает', allSubs: 'Все подписки', expiringSoon: 'Истекает (7 дней)', unlimited: 'Бессрочно', last30: 'за 30 дней', resetFilters: 'Сбросить фильтры', emptyHint: 'Под текущие фильтры ничего не подходит' },
    en: { title: 'Admin panel', subtitle: 'Full account and platform management', accounts: 'Accounts', audit: 'Audit log', system: 'System', search: 'Company, owner, or email…', details: 'Manage', company: 'Company', owner: 'Owner', stores: 'Stores', members: 'Members', plan: 'Plan', status: 'Status', created: 'Created', active: 'Active', pro: 'PRO plan', empty: 'Nothing found', logout: 'Log out', loadError: 'Could not load data', paidUntil: 'Paid until', expiring: 'Expiring', allSubs: 'All subscriptions', expiringSoon: 'Expiring (7 days)', unlimited: 'No expiry', last30: 'in 30 days', resetFilters: 'Reset filters', emptyHint: 'Nothing matches the current filters' },
  }[lang];

  const [session, setSession] = useState<PlatformSession | null>(null);
  const [section, setSection] = useState<Section>('accounts');
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'ALL' | Plan>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AccountStatus>('ALL');
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionKey, setActionKey] = useState<string | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [details, setDetails] = useState<PlatformAccountDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [audit, setAudit] = useState<PlatformAuditPage | null>(null);
  const [system, setSystem] = useState<PlatformSystemStatus | null>(null);

  const loadAccounts = useCallback(async (platformSession: PlatformSession, requestedPage = page) => {
    setLoading(true);
    setError(null);
    try {
      const [accountPage, currentStats] = await Promise.all([
        api.platform.listAccounts(platformSession.token, {
          query, plan: planFilter === 'ALL' ? '' : planFilter,
          status: statusFilter === 'ALL' ? '' : statusFilter, expiring: expiringOnly,
          page: requestedPage, size: 25,
        }),
        api.platform.stats(platformSession.token),
      ]);
      setAccounts(accountPage.items);
      setTotal(accountPage.total);
      setTotalPages(accountPage.totalPages);
      setStats(currentStats);
    } catch (err) { setError((err as Error).message || copy.loadError); }
    finally { setLoading(false); }
  }, [copy.loadError, expiringOnly, page, planFilter, query, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const platformSession = getPlatformSession();
      if (!platformSession) { router.replace('/login'); return; }
      setSession(platformSession);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [router]);

  useEffect(() => {
    if (!session || section !== 'accounts') return;
    const timer = window.setTimeout(() => void loadAccounts(session), 250);
    return () => window.clearTimeout(timer);
  }, [loadAccounts, section, session]);

  useEffect(() => {
    if (!session || section === 'accounts') return;
    const timer = window.setTimeout(() => {
      setLoading(true); setError(null);
      const promise = section === 'audit' ? api.platform.audit(session.token) : api.platform.system(session.token);
      void promise.then(data => {
        if (section === 'audit') setAudit(data as PlatformAuditPage);
        else setSystem(data as PlatformSystemStatus);
      }).catch(err => setError((err as Error).message)).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [section, session]);

  const refreshDetails = useCallback(async (accountId: string, token: string) => {
    setDetailsLoading(true);
    try { setDetails(await api.platform.accountDetails(accountId, token)); }
    catch (err) { setError((err as Error).message); }
    finally { setDetailsLoading(false); }
  }, []);

  function openDetails(accountId: string) {
    if (!session) return;
    setSelectedAccountId(accountId); setDetails(null);
    void refreshDetails(accountId, session.token);
  }

  function patchAccount(updated: PlatformAccount) {
    setAccounts(previous => previous.map(value => value.id === updated.id ? updated : value));
    setDetails(previous => previous?.account.id === updated.id ? { ...previous, account: updated } : previous);
  }

  async function runAction(key: string, action: () => Promise<void>) {
    setActionKey(key); setError(null);
    try { await action(); }
    catch (err) { setError((err as Error).message); }
    finally { setActionKey(null); }
  }

  async function enterStore(store: PlatformStore) {
    if (!session || !details) return;
    setActionKey(`enter-${store.id}`);
    try { await api.platform.enterStore(details.account.id, store.id, session.token); }
    catch { /* Audit failure must not prevent support access. */ }
    login({ token: session.token, userId: session.userId, accountId: details.account.id,
      accountName: details.account.name, storeId: store.id, storeName: store.name,
      storeEngine: store.engine, role: 'OWNER', email: session.email, name: session.name,
      plan: details.account.plan, paidUntil: details.account.paidUntil, storeLocked: false, platformAdmin: true }, '/analytics');
  }

  function logout() { clearPlatformSession(); router.push('/login'); }
  if (!session) return null;

  // Карточки — не просто счётчики: те, что соответствуют фильтру списка, кликабельны,
  // а «Истекает» подсвечивается красным, пока в ней не ноль.
  const noFilters = planFilter === 'ALL' && statusFilter === 'ALL' && !expiringOnly;
  const filtersActive = !noFilters || query.trim() !== '';
  function resetFilters() { setQuery(''); applyFilter('ALL', 'ALL', false); }
  function applyFilter(plan: 'ALL' | Plan, status: 'ALL' | AccountStatus, expiring: boolean) {
    setPlanFilter(plan); setStatusFilter(status); setExpiringOnly(expiring); setPage(0);
  }
  const growth = (count?: number) => count ? `+${count} · ${copy.last30}` : undefined;
  const cards: StatCardData[] = [
    { label: copy.accounts, value: stats?.accounts ?? 0, hint: growth(stats?.newAccounts30Days),
      selected: noFilters, onSelect: () => applyFilter('ALL', 'ALL', false) },
    { label: copy.active, value: stats?.activeAccounts ?? 0,
      selected: statusFilter === 'ACTIVE', onSelect: () => applyFilter(planFilter, 'ACTIVE', false) },
    { label: copy.stores, value: stats?.stores ?? 0, hint: growth(stats?.newStores30Days) },
    { label: copy.members, value: stats?.members ?? 0, hint: growth(stats?.newMembers30Days) },
    { label: copy.pro, value: stats?.proAccounts ?? 0,
      selected: planFilter === 'PRO', onSelect: () => applyFilter('PRO', statusFilter, false) },
    { label: copy.expiring, value: stats?.expiringAccounts ?? 0, alert: (stats?.expiringAccounts ?? 0) > 0,
      selected: expiringOnly, onSelect: () => applyFilter('ALL', 'ALL', true) },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div><div className="flex items-center gap-2"><span className="rounded-lg bg-indigo-600 px-2 py-1 text-xs font-bold text-white">D24</span><h1 className="text-xl font-semibold text-gray-900">{copy.title}</h1></div><p className="mt-1 text-sm text-gray-500">{copy.subtitle}</p></div>
          <div className="flex items-center gap-3"><div className="hidden text-right sm:block"><div className="text-sm font-medium text-gray-800">{session.name}</div><div className="text-xs text-gray-500">{session.email}</div></div><LanguageSwitcher /><Button variant="secondary" size="sm" onClick={logout}>{copy.logout}</Button></div>
        </div>
        <nav className="mx-auto flex max-w-[1600px] gap-1 px-4 sm:px-6">
          {(['accounts', 'audit', 'system'] as Section[]).map(item => <button key={item} onClick={() => setSection(item)} className={`border-b-2 px-4 py-3 text-sm font-semibold ${section === item ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{copy[item]}</button>)}
        </nav>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 sm:px-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {section === 'accounts' && <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{cards.map(card => <StatCard key={card.label} card={card} />)}</section>
          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-gray-200 p-4 lg:flex-row"><div className="flex-1"><Input value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} placeholder={copy.search} /></div><div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:w-[560px] lg:grid-cols-3"><Select value={planFilter} onChange={event => { setPlanFilter(event.target.value as 'ALL' | Plan); setPage(0); }} options={[{ value: 'ALL', label: 'Все тарифы' }, { value: 'FREE', label: 'FREE' }, { value: 'PRO', label: 'PRO' }]} /><Select value={statusFilter} onChange={event => { setStatusFilter(event.target.value as 'ALL' | AccountStatus); setPage(0); }} options={[{ value: 'ALL', label: 'Все статусы' }, { value: 'ACTIVE', label: 'ACTIVE' }, { value: 'SUSPENDED', label: 'SUSPENDED' }]} /><Select value={expiringOnly ? 'EXPIRING' : 'ALL'} onChange={event => { setExpiringOnly(event.target.value === 'EXPIRING'); setPage(0); }} options={[{ value: 'ALL', label: copy.allSubs }, { value: 'EXPIRING', label: copy.expiringSoon }]} /></div></div>
            <div className="overflow-x-auto">{loading ? <TableSkeleton widths={['w-48', 'w-40', 'w-10', 'w-10', 'w-16', 'w-24', 'w-20', 'w-24']} /> : accounts.length === 0 ? <EmptyState title={copy.empty} hint={filtersActive ? copy.emptyHint : undefined} action={filtersActive ? { label: copy.resetFilters, onClick: resetFilters } : undefined} /> : <table className="w-full min-w-[900px] text-sm"><thead className="border-b bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500"><tr><Th>{copy.company}</Th><Th>{copy.owner}</Th><Th>{copy.stores}</Th><Th>{copy.members}</Th><Th>{copy.plan}</Th><Th>{copy.paidUntil}</Th><Th>{copy.status}</Th><Th>{copy.created}</Th><Th /></tr></thead><tbody className="divide-y divide-gray-100">{accounts.map(account => <tr key={account.id} className="hover:bg-gray-50"><td className="px-5 py-4"><div className="flex items-center gap-3"><CompanyAvatar id={account.id} name={account.name} /><div className="min-w-0"><div className="truncate font-semibold text-gray-900">{account.name}</div><div className="font-mono text-[11px] text-gray-400" title={account.id}>{shortId(account.id)}</div></div></div></td><td className="px-5 py-4"><div>{account.ownerName || '—'}</div><div className="text-xs text-gray-400">{account.ownerEmail}</div></td><td className="px-5 py-4">{account.storeCount}</td><td className="px-5 py-4">{account.memberCount}</td><td className="px-5 py-4"><Badge variant={account.plan === 'PRO' ? 'blue' : 'default'}><span className={`mr-1.5 h-1.5 w-1.5 rounded-full ${account.plan === 'PRO' ? 'bg-blue-500' : 'bg-gray-400'}`} />{account.plan}</Badge></td><td className="px-5 py-4"><PaidUntil account={account} unlimitedLabel={copy.unlimited} /></td><td className="px-5 py-4"><Badge variant={account.status === 'ACTIVE' ? 'success' : 'danger'}><span className={`mr-1.5 h-1.5 w-1.5 rounded-full ${account.status === 'ACTIVE' ? 'bg-green-500' : 'bg-red-500'}`} />{account.status}</Badge></td><td className="px-5 py-4 text-gray-500">{formatDateOnly(account.createdAt)}</td><td className="px-5 py-4 text-right"><Button size="sm" variant="ghost" onClick={() => openDetails(account.id)}>{copy.details}</Button></td></tr>)}</tbody></table>}</div>
            <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-gray-500"><span>{total} аккаунтов</span><div className="flex items-center gap-2"><Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(value => value - 1)}>←</Button><span>{totalPages === 0 ? 0 : page + 1} / {totalPages}</span><Button size="sm" variant="secondary" disabled={page + 1 >= totalPages} onClick={() => setPage(value => value + 1)}>→</Button></div></div>
          </section>
        </>}
        {section === 'audit' && <AuditPanel loading={loading} audit={audit} />}
        {section === 'system' && <SystemPanel loading={loading} system={system} />}
      </main>

      <Modal open={selectedAccountId !== null} onClose={() => { setSelectedAccountId(null); setDetails(null); }} title={details?.account.name ?? 'Аккаунт'} size="xl">
        {detailsLoading || !details ? <div className="space-y-4 py-2"><div className="grid grid-cols-2 gap-3 lg:grid-cols-6">{Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-16 rounded-xl" />)}</div><Skeleton className="h-44 rounded-xl" /><Skeleton className="h-36 rounded-xl" /></div> : <AccountManager details={details} token={session.token} actionKey={actionKey} runAction={runAction} refresh={async () => { await Promise.all([refreshDetails(details.account.id, session.token), loadAccounts(session)]); }} patchAccount={patchAccount} enterStore={enterStore} />}
      </Modal>
    </div>
  );
}

function AccountManager({ details, token, actionKey, runAction, refresh, patchAccount, enterStore }: {
  details: PlatformAccountDetails; token: string; actionKey: string | null;
  runAction: (key: string, action: () => Promise<void>) => Promise<void>; refresh: () => Promise<void>;
  patchAccount: (account: PlatformAccount) => void; enterStore: (store: PlatformStore) => Promise<void>;
}) {
  const [tab, setTab] = useState<DetailTab>('overview');
  const [profile, setProfile] = useState({ name: details.account.name, ownerName: details.account.ownerName || '', ownerEmail: details.account.ownerEmail || '', ownerPhone: details.members.find(value => value.role === 'OWNER')?.phone || '' });
  const [showStoreForm, setShowStoreForm] = useState(false);
  const [storeForm, setStoreForm] = useState({ name: '', address: '', timezone: 'Asia/Tashkent', engine: 'GROCERY' as StoreEngine });
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [memberForm, setMemberForm] = useState({ name: '', email: '', password: '', role: 'MANAGER' as UserRole, storeId: '' });
  const [subscription, setSubscription] = useState({ plan: details.account.plan as Plan, paidUntil: details.account.paidUntil ?? '' });
  const [billingForm, setBillingForm] = useState({ amount: '', status: 'PAID', note: '' });
  const accountId = details.account.id;

  async function changeStatus(status: AccountStatus) {
    if (status === 'SUSPENDED' && !window.confirm('Заблокировать аккаунт и немедленно закрыть доступ обычным пользователям?')) return;
    await runAction('account-status', async () => {
      patchAccount(await api.platform.updateStatus(accountId, token, status));
      await refresh();
    });
  }

  async function saveSubscription(event: FormEvent) {
    event.preventDefault();
    await runAction('subscription', async () => {
      // Пустая дата = бессрочная подписка; для FREE срок на бэкенде всё равно обнулится.
      const paidUntil = subscription.plan === 'PRO' && subscription.paidUntil ? subscription.paidUntil : null;
      const updated = await api.platform.updatePlan(accountId, token, subscription.plan, paidUntil);
      patchAccount(updated);
      setSubscription({ plan: updated.plan, paidUntil: updated.paidUntil ?? '' });
      await refresh();
    });
  }

  async function saveProfile(event: FormEvent) { event.preventDefault(); await runAction('profile', async () => { patchAccount(await api.platform.updateAccount(accountId, token, profile)); await refresh(); }); }
  async function createStore(event: FormEvent) { event.preventDefault(); await runAction('create-store', async () => { await api.platform.createStore(accountId, token, storeForm); setShowStoreForm(false); setStoreForm({ name: '', address: '', timezone: 'Asia/Tashkent', engine: 'GROCERY' }); await refresh(); }); }
  async function createMember(event: FormEvent) { event.preventDefault(); await runAction('create-member', async () => { await api.platform.createMember(accountId, token, { ...memberForm, storeId: memberForm.storeId || null }); setShowMemberForm(false); setMemberForm({ name: '', email: '', password: '', role: 'MANAGER', storeId: '' }); await refresh(); }); }
  async function addBilling(event: FormEvent) { event.preventDefault(); await runAction('billing', async () => { await api.platform.addBilling(accountId, token, { amount: Number(billingForm.amount), status: billingForm.status, note: billingForm.note }); setBillingForm({ amount: '', status: 'PAID', note: '' }); await refresh(); }); }

  const tabs: Array<[DetailTab, string]> = [['overview', 'Обзор'], ['stores', `Магазины · ${details.stores.length}`], ['members', `Сотрудники · ${details.members.length}`], ['billing', `Оплаты · ${details.billing.length}`]];
  return <div className="min-w-0 pr-1">
    <div className="mb-5 flex flex-wrap gap-2 border-b pb-3">{tabs.map(([value, label]) => <button key={value} onClick={() => setTab(value)} className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === value ? 'bg-indigo-50 text-indigo-700' : 'text-gray-500 hover:bg-gray-50'}`}>{label}</button>)}</div>
    {tab === 'overview' && <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6"><Info label="Выручка · 30 дней" value={`${money(details.metrics.revenue30Days)} сум`} /><Info label="Прибыль · 30 дней" value={`${money(details.metrics.profit30Days)} сум`} /><Info label="Продажи" value={String(details.metrics.checks30Days)} /><Info label="Товары" value={String(details.metrics.productCount)} /><Info label="Остаток" value={qty(details.metrics.inventoryQuantity)} /><Info label="Последняя продажа" value={details.metrics.lastSaleAt ? formatDate(details.metrics.lastSaleAt) : '—'} /></div>
      <form onSubmit={saveSubscription} className="grid gap-4 rounded-xl border p-4 sm:grid-cols-3"><h3 className="sm:col-span-3 font-semibold text-gray-900">Подписка</h3><Select label="Тариф" value={subscription.plan} onChange={event => setSubscription(value => ({ ...value, plan: event.target.value as Plan }))} options={[{ value: 'FREE', label: 'FREE' }, { value: 'PRO', label: 'PRO' }]} /><Input type="date" label="Оплачено до (включительно)" value={subscription.paidUntil} disabled={subscription.plan !== 'PRO'} onChange={event => setSubscription(value => ({ ...value, paidUntil: event.target.value }))} /><div className="flex items-end"><Button disabled={actionKey === 'subscription'}>Сохранить подписку</Button></div><p className="sm:col-span-3 text-xs text-gray-500">{subscription.plan === 'FREE' ? 'На тарифе FREE срок не хранится.' : subscription.paidUntil ? `После ${formatDateOnly(subscription.paidUntil)} аккаунт автоматически перейдёт на FREE. Магазины и сотрудники не удаляются — просто нельзя будет добавлять новые сверх лимита.` : 'Срок не указан — подписка бессрочная, автоматического понижения не будет.'}</p></form>
      <div className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-end sm:justify-between"><div><h3 className="font-semibold text-gray-900">Доступ к аккаунту</h3><p className="mt-1 text-xs text-gray-500">SUSPENDED мгновенно закрывает вход всем сотрудникам клиента, включая уже открытые сессии. Данные сохраняются.</p></div><div className="sm:w-56"><Select value={details.account.status} disabled={actionKey === 'account-status'} onChange={event => void changeStatus(event.target.value as AccountStatus)} options={[{ value: 'ACTIVE', label: 'ACTIVE' }, { value: 'SUSPENDED', label: 'SUSPENDED' }]} /></div></div>
      <form onSubmit={saveProfile} className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2"><h3 className="sm:col-span-2 font-semibold text-gray-900">Аккаунт и владелец</h3><Input required label="Название компании" value={profile.name} onChange={event => setProfile(value => ({ ...value, name: event.target.value }))} /><Input required label="Имя владельца" value={profile.ownerName} onChange={event => setProfile(value => ({ ...value, ownerName: event.target.value }))} /><Input required type="email" label="Email владельца" value={profile.ownerEmail} onChange={event => setProfile(value => ({ ...value, ownerEmail: event.target.value }))} /><Input label="Телефон владельца" value={profile.ownerPhone} onChange={event => setProfile(value => ({ ...value, ownerPhone: event.target.value }))} /><div className="sm:col-span-2"><Button disabled={actionKey === 'profile'}>Сохранить профиль</Button></div></form>
    </div>}
    {tab === 'stores' && <div className="space-y-4"><div className="flex justify-end"><Button size="sm" onClick={() => setShowStoreForm(value => !value)}>+ Создать магазин</Button></div>{showStoreForm && <form onSubmit={createStore} className="grid gap-3 rounded-xl border bg-gray-50 p-4 sm:grid-cols-2"><Input required label="Название" value={storeForm.name} onChange={event => setStoreForm(value => ({ ...value, name: event.target.value }))} /><Input label="Адрес" value={storeForm.address} onChange={event => setStoreForm(value => ({ ...value, address: event.target.value }))} /><Input required label="Часовой пояс" value={storeForm.timezone} onChange={event => setStoreForm(value => ({ ...value, timezone: event.target.value }))} /><Select label="Тип" value={storeForm.engine} onChange={event => setStoreForm(value => ({ ...value, engine: event.target.value as StoreEngine }))} options={ENGINE_OPTIONS} /><Button disabled={actionKey === 'create-store'}>Создать</Button></form>}{details.stores.map(store => <StoreAdminCard key={store.id} store={store} accountId={accountId} token={token} actionKey={actionKey} runAction={runAction} refresh={refresh} enterStore={enterStore} />)}</div>}
      {tab === 'members' && <div className="space-y-4"><div className="flex justify-end"><Button size="sm" onClick={() => setShowMemberForm(value => !value)}>+ Добавить сотрудника</Button></div>{showMemberForm && <form onSubmit={createMember} className="grid gap-3 rounded-xl border bg-gray-50 p-4 sm:grid-cols-2"><Input required label="Имя" value={memberForm.name} onChange={event => setMemberForm(value => ({ ...value, name: event.target.value }))} /><Input required type="email" label="Email" value={memberForm.email} onChange={event => setMemberForm(value => ({ ...value, email: event.target.value }))} /><Input type="password" label="Временный пароль (для нового пользователя)" value={memberForm.password} onChange={event => setMemberForm(value => ({ ...value, password: event.target.value }))} /><Select label="Роль" value={memberForm.role} onChange={event => setMemberForm(value => ({ ...value, role: event.target.value as UserRole }))} options={MEMBER_ROLE_OPTIONS} /><Select label="Магазин" value={memberForm.storeId} onChange={event => setMemberForm(value => ({ ...value, storeId: event.target.value }))} options={[{ value: '', label: 'Все магазины' }, ...details.stores.filter(store => store.status === 'ACTIVE').map(store => ({ value: store.id, label: store.nickname || store.name }))]} /><Button disabled={actionKey === 'create-member'}>Добавить</Button></form>}<div className="space-y-3">{details.members.map(member => <MemberAdminCard key={member.membershipId} member={member} stores={details.stores} accountId={accountId} token={token} runAction={runAction} refresh={refresh} />)}</div></div>}
    {tab === 'billing' && <div className="space-y-5"><form onSubmit={addBilling} className="grid gap-3 rounded-xl border bg-gray-50 p-4 sm:grid-cols-3"><Input required min="0" step="0.01" type="number" label="Сумма" value={billingForm.amount} onChange={event => setBillingForm(value => ({ ...value, amount: event.target.value }))} /><Select label="Статус" value={billingForm.status} onChange={event => setBillingForm(value => ({ ...value, status: event.target.value }))} options={['PAID', 'PENDING', 'FAILED', 'REFUNDED'].map(value => ({ value, label: value }))} /><Input label="Комментарий" value={billingForm.note} onChange={event => setBillingForm(value => ({ ...value, note: event.target.value }))} /><Button disabled={actionKey === 'billing'}>Добавить запись</Button></form><div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[650px] text-sm"><thead className="bg-gray-50"><tr><Th>Дата</Th><Th>Сумма</Th><Th>Статус</Th><Th>Комментарий</Th></tr></thead><tbody className="divide-y">{details.billing.map(record => <tr key={record.id}><Td>{formatDate(record.paidAt || record.createdAt)}</Td><Td>{money(record.amount)} {record.currency}</Td><Td><Badge>{record.status}</Badge></Td><Td>{record.note || '—'}</Td></tr>)}{details.billing.length === 0 && <tr><td colSpan={4} className="p-0"><EmptyState title="Записей об оплатах пока нет" hint="Добавьте первую через форму выше" /></td></tr>}</tbody></table></div></div>}
  </div>;
}

function StoreAdminCard({ store, accountId, token, actionKey, runAction, refresh, enterStore }: { store: PlatformStore; accountId: string; token: string; actionKey: string | null; runAction: (key: string, action: () => Promise<void>) => Promise<void>; refresh: () => Promise<void>; enterStore: (store: PlatformStore) => Promise<void> }) {
  const [nickname, setNickname] = useState(store.nickname || '');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: store.name, address: store.address || '', timezone: store.timezone, engine: store.engine, status: store.status });
  async function saveNickname() { await runAction(`nickname-${store.id}`, async () => { await api.platform.updateNickname(accountId, store.id, token, nickname); await refresh(); }); }
  async function saveStore(event: FormEvent) { event.preventDefault(); await runAction(`store-${store.id}`, async () => { await api.platform.updateStore(accountId, store.id, token, draft); setEditing(false); await refresh(); }); }
  return <div className="rounded-xl border p-4"><div className="flex flex-col gap-4 lg:flex-row lg:items-center"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-gray-900">{store.nickname || store.name}</span>{store.nickname && <span className="text-xs text-gray-400">официально: {store.name}</span>}<Badge variant={store.status === 'ACTIVE' ? 'success' : store.status === 'BLOCKED' ? 'danger' : 'default'}>{store.status}</Badge><Badge variant="blue">{store.engine}</Badge></div><div className="mt-1 text-xs text-gray-500">{store.address || 'Адрес не указан'} · {store.timezone}</div></div><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => setEditing(value => !value)}>Редактировать</Button><Button size="sm" disabled={actionKey === `enter-${store.id}`} onClick={() => void enterStore(store)}>Открыть кабинет</Button></div></div><div className="mt-4 flex gap-2"><div className="flex-1"><Input placeholder="Приватный никнейм — виден только вам" value={nickname} onChange={event => setNickname(event.target.value)} /></div><Button size="sm" variant="secondary" disabled={actionKey === `nickname-${store.id}`} onClick={() => void saveNickname()}>Сохранить никнейм</Button></div>{editing && <form onSubmit={saveStore} className="mt-4 grid gap-3 rounded-xl bg-gray-50 p-4 sm:grid-cols-2"><Input required label="Название" value={draft.name} onChange={event => setDraft(value => ({ ...value, name: event.target.value }))} /><Input label="Адрес" value={draft.address} onChange={event => setDraft(value => ({ ...value, address: event.target.value }))} /><Input required label="Часовой пояс" value={draft.timezone} onChange={event => setDraft(value => ({ ...value, timezone: event.target.value }))} /><Select label="Тип магазина" value={draft.engine} onChange={event => setDraft(value => ({ ...value, engine: event.target.value as StoreEngine }))} options={ENGINE_OPTIONS} /><Select label="Статус" value={draft.status} onChange={event => setDraft(value => ({ ...value, status: event.target.value as PlatformStore['status'] }))} options={STORE_STATUS_OPTIONS} /><div className="flex items-end"><Button disabled={actionKey === `store-${store.id}`}>Применить</Button></div></form>}</div>;
}

function MemberAdminCard({ member, stores, accountId, token, runAction, refresh }: { member: PlatformMember; stores: PlatformStore[]; accountId: string; token: string; runAction: (key: string, action: () => Promise<void>) => Promise<void>; refresh: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: member.name, email: member.email || '', phone: member.phone || '', role: member.role, storeId: member.storeId || '', active: member.active });
  async function save(event?: FormEvent) { event?.preventDefault(); await runAction(`member-${member.membershipId}`, async () => { await api.platform.updateMember(accountId, member.membershipId, token, { ...draft, storeId: draft.storeId || null }); setEditing(false); await refresh(); }); }
  async function remove() { if (!window.confirm('Удалить доступ этого пользователя к аккаунту?')) return; await runAction(`remove-${member.membershipId}`, async () => { await api.platform.removeMember(accountId, member.membershipId, token); await refresh(); }); }
  async function transfer() { if (!window.confirm('Передать этому пользователю права владельца аккаунта?')) return; await runAction(`owner-${member.membershipId}`, async () => { await api.platform.transferOwnership(accountId, member.membershipId, token); await refresh(); }); }
  async function reset() { await runAction(`reset-${member.membershipId}`, async () => { await api.platform.sendPasswordReset(accountId, member.membershipId, token); window.alert('Ссылка восстановления отправлена'); }); }
  return <div className="rounded-xl border p-4"><div className="flex flex-col gap-3 lg:flex-row lg:items-center"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{member.name}</span><Badge>{member.role}</Badge><Badge variant={member.active ? 'success' : 'danger'}>{member.active ? 'ACTIVE' : 'BLOCKED'}</Badge></div><div className="mt-1 text-xs text-gray-500">{member.email || member.phone || '—'} · {member.storeName || 'Все магазины'} · последний вход: {member.lastLoginAt ? formatDate(member.lastLoginAt) : '—'}</div></div><div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => setEditing(value => !value)}>Изменить</Button><Button size="sm" variant="secondary" onClick={() => void reset()}>Сброс пароля</Button>{member.role !== 'OWNER' && <><Button size="sm" variant="secondary" onClick={() => void transfer()}>Сделать владельцем</Button><Button size="sm" variant="danger" onClick={() => void remove()}>Удалить доступ</Button></>}</div></div>{editing && <form onSubmit={save} className="mt-4 grid gap-3 rounded-xl bg-gray-50 p-4 sm:grid-cols-3"><Input required label="Имя" value={draft.name} onChange={event => setDraft(value => ({ ...value, name: event.target.value }))} /><Input required type="email" label="Email" value={draft.email} onChange={event => setDraft(value => ({ ...value, email: event.target.value }))} /><Input label="Телефон" value={draft.phone} onChange={event => setDraft(value => ({ ...value, phone: event.target.value }))} /><Select label="Роль" value={draft.role} disabled={member.role === 'OWNER'} onChange={event => setDraft(value => ({ ...value, role: event.target.value as UserRole }))} options={member.role === 'OWNER' ? ROLE_OPTIONS : MEMBER_ROLE_OPTIONS} /><Select label="Доступ к магазину" value={draft.storeId} disabled={member.role === 'OWNER'} onChange={event => setDraft(value => ({ ...value, storeId: event.target.value }))} options={[{ value: '', label: 'Все магазины' }, ...stores.map(store => ({ value: store.id, label: store.nickname || store.name }))]} /><Select label="Доступ" value={draft.active ? 'ACTIVE' : 'BLOCKED'} onChange={event => setDraft(value => ({ ...value, active: event.target.value === 'ACTIVE' }))} options={[{ value: 'ACTIVE', label: 'ACTIVE' }, { value: 'BLOCKED', label: 'BLOCKED' }]} /><Button>Сохранить</Button></form>}</div>;
}

function AuditPanel({ loading, audit }: { loading: boolean; audit: PlatformAuditPage | null }) { if (loading) return <section className="overflow-hidden rounded-2xl border bg-white shadow-sm"><div className="border-b p-5"><Skeleton className="h-4 w-56" /></div><TableSkeleton rows={8} widths={['w-32', 'w-44', 'w-28', 'w-64', 'w-24']} /></section>; return <section className="overflow-hidden rounded-2xl border bg-white shadow-sm"><div className="border-b p-5"><h2 className="font-semibold text-gray-900">Действия platform admin</h2><p className="mt-1 text-sm text-gray-500">Входы в магазины и все изменения административных данных</p></div><div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead className="bg-gray-50"><tr><Th>Дата</Th><Th>Администратор</Th><Th>Действие</Th><Th>Описание</Th><Th>Account / Store</Th></tr></thead><tbody className="divide-y">{audit?.items.map(entry => <tr key={entry.id}><Td>{formatDate(entry.createdAt)}</Td><Td>{entry.actorEmail || '—'}</Td><Td><Badge variant="blue">{entry.action}</Badge></Td><Td>{entry.description}</Td><Td><span className="font-mono text-xs">{entry.accountId?.slice(0, 8) || '—'} / {entry.storeId?.slice(0, 8) || '—'}</span></Td></tr>)}{audit && audit.items.length === 0 && <tr><td colSpan={5} className="p-0"><EmptyState title="Действий пока не было" hint="Здесь появятся входы в магазины и все изменения администраторов" /></td></tr>}</tbody></table></div></section>; }

function SystemPanel({ loading, system }: { loading: boolean; system: PlatformSystemStatus | null }) { if (loading || !system) return <div className="space-y-6"><section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-16 rounded-xl" />)}</section><section className="overflow-hidden rounded-2xl border bg-white"><div className="border-b p-5"><Skeleton className="h-4 w-52" /></div><TableSkeleton rows={5} widths={['w-32', 'w-12', 'w-16', 'w-56', 'w-40']} /></section></div>; return <div className="space-y-6"><section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><Info label="Backend" value={`${system.application} · ${system.version}`} /><Info label="База данных" value={system.database} /><Info label="Размер базы" value={system.databaseBytes == null ? '—' : `${(system.databaseBytes / 1024 / 1024).toFixed(1)} MB`} /><Info label="Миграция" value={system.migrationVersion || '—'} /><Info label="HTTP 500 · 24 часа" value={String(system.errors24Hours)} /></section><section className="overflow-hidden rounded-2xl border bg-white"><div className="border-b p-5"><h2 className="font-semibold">Последние серверные ошибки</h2><p className="mt-1 text-sm text-gray-500">Backend запущен: {formatDate(system.startedAt)}</p></div><div className="overflow-x-auto"><table className="w-full min-w-[800px] text-sm"><thead className="bg-gray-50"><tr><Th>Дата</Th><Th>Код</Th><Th>Метод</Th><Th>Путь</Th><Th>Сообщение</Th></tr></thead><tbody className="divide-y">{system.recentErrors.map(error => <tr key={error.id}><Td>{formatDate(error.createdAt)}</Td><Td><Badge variant="danger">{error.status}</Badge></Td><Td>{error.method}</Td><Td><span className="font-mono text-xs">{error.path}</span></Td><Td>{error.message || '—'}</Td></tr>)}{system.recentErrors.length === 0 && <tr><td colSpan={5} className="p-0"><EmptyState title="Ошибок пока нет" hint="Сюда попадают все ответы 500 за последнее время" /></td></tr>}</tbody></table></div></section></div>; }

/**
 * Оплаченный срок с предупреждающим бейджем. Считаем от последнего оплаченного дня
 * включительно: 0 — истекает сегодня, отрицательное — уже истёк.
 */
type StatCardData = {
  label: string;
  value: number;
  /** Подпись под числом — только там, где в базе есть история (например «+3 · за 30 дней»). */
  hint?: string;
  /** Красная подсветка: в карточке что-то, требующее внимания сегодня. */
  alert?: boolean;
  selected?: boolean;
  onSelect?: () => void;
};

function StatCard({ card }: { card: StatCardData }) {
  const tone = card.alert
    ? 'border-red-300 bg-red-50'
    : card.selected ? 'border-indigo-400 bg-white ring-1 ring-indigo-200' : 'border-gray-200 bg-white';
  const body = <>
    <div className={`text-xs font-semibold uppercase tracking-wide ${card.alert ? 'text-red-700' : 'text-gray-500'}`}>{card.label}</div>
    <div className={`mt-2 text-3xl font-bold tabular-nums tracking-tight ${card.alert ? 'text-red-700' : 'text-gray-900'}`}>{card.value}</div>
    {card.hint && <div className="mt-1 text-xs font-medium text-emerald-600">{card.hint}</div>}
  </>;
  if (!card.onSelect) return <div className={`rounded-2xl border p-4 shadow-sm ${tone}`}>{body}</div>;
  return <button type="button" onClick={card.onSelect}
    className={`rounded-2xl border p-4 text-left shadow-sm transition hover:shadow-md ${tone} ${card.alert ? 'hover:border-red-400' : 'hover:border-indigo-300'}`}>
    {body}
  </button>;
}

function PaidUntil({ account, unlimitedLabel }: { account: PlatformAccount; unlimitedLabel: string }) {
  if (account.plan !== 'PRO') return <span className="text-gray-300">—</span>;
  if (!account.paidUntil) return <span className="text-xs text-gray-400">{unlimitedLabel}</span>;
  const left = daysUntil(account.paidUntil);
  return <div className="flex flex-col gap-1">
    <span className="text-gray-700">{formatDateOnly(account.paidUntil)}</span>
    {left < 0
      ? <Badge variant="danger">истёк</Badge>
      : left <= 7 && <Badge variant="warning">{left === 0 ? 'сегодня' : `${left} дн.`}</Badge>}
  </div>;
}

function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm"><div className="text-[11px] font-medium uppercase tracking-wider text-gray-400">{label}</div><div className="mt-1 font-semibold text-gray-800">{value}</div></div>; }
// Цвет аватарки выводится из id, а не из порядка в списке: одна и та же компания
// всегда одного цвета, иначе таблица «перекрашивается» при каждой перезагрузке.
const AVATAR_TONES = [
  'bg-indigo-100 text-indigo-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700', 'bg-sky-100 text-sky-700', 'bg-violet-100 text-violet-700',
];

function CompanyAvatar({ id, name }: { id: string; name: string }) {
  const tone = AVATAR_TONES[[...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % AVATAR_TONES.length];
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : name.trim().slice(0, 2)).toUpperCase();
  return <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${tone}`}>{initials}</span>;
}

function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`block animate-pulse rounded bg-gray-200 ${className}`} />;
}

/** Скелетон повторяет форму таблицы, чтобы при загрузке страница не «схлопывалась». */
function TableSkeleton({ rows = 6, widths }: { rows?: number; widths: string[] }) {
  return <div className="divide-y divide-gray-100">
    {Array.from({ length: rows }).map((_, row) => (
      <div key={row} className="flex items-center gap-4 px-5 py-4">
        {widths.map((width, cell) => <Skeleton key={cell} className={`h-3 ${width}`} />)}
      </div>
    ))}
  </div>;
}

function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: { label: string; onClick: () => void } }) {
  return <div className="flex flex-col items-center gap-3 p-12 text-center">
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.5" stroke="currentColor" className="h-9 w-9 text-gray-300">
      <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
    <div className="text-sm font-medium text-gray-600">{title}</div>
    {hint && <div className="-mt-1 text-xs text-gray-400">{hint}</div>}
    {action && <Button size="sm" variant="secondary" onClick={action.onClick}>{action.label}</Button>}
  </div>;
}

function Th({ children }: { children?: React.ReactNode }) { return <th className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">{children}</th>; }
function Td({ children }: { children: React.ReactNode }) { return <td className="px-5 py-3 text-gray-600">{children}</td>; }

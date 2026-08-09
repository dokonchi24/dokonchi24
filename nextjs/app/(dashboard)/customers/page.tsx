'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { Customer, Debt, DebtStatus, DebtSummary } from '@/lib/types';
import { money, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';

type DebtFilter = 'ALL' | DebtStatus;
type PayMethod = 'CASH' | 'CARD' | 'TRANSFER';

export default function CustomersPage() {
  const { session } = useAuth();
  const { lang } = useLang();
  const { show } = useNotice();

  const copy = {
    uz: {
      title: 'Mijozlar va qarzlar', subtitle: "Qarzlarni, muddatlarni va to'lovlarni nazorat qiling",
      debts: 'Qarzlar', customers: 'Mijozlar', newCustomer: "Mijoz qo'shish", search: 'Ism yoki telefon bo‘yicha qidirish',
      totalDebt: 'Jami qarz', active: 'Faol', dueSoon: 'Muddat yaqin', overdue: "Muddati o'tgan",
      all: 'Barchasi', paid: "To'langan", cancelled: 'Bekor qilingan', noDebts: "Qarzlar yo'q",
      client: 'Mijoz', debt: 'Qarz', due: 'Muddat', status: 'Holat', action: 'Amal', pay: "To'lov qabul qilish",
      principal: 'Boshlang‘ich summa', paidAmount: "To'langan", balance: 'Qoldiq', history: "To'lovlar tarixi",
      noCustomers: "Mijozlar yo'q", phone: 'Telefon', name: 'F.I.Sh.', notes: 'Izoh', smsConsent: 'SMS eslatmalariga rozilik',
      amount: 'Summa', method: "To'lov usuli", savePayment: "To'lovni saqlash", cash: 'Naqd', card: 'Karta', transfer: "O'tkazma",
      reminder: 'Eslatma', reminderText: "mijozning to'lov muddati yaqin yoki o'tgan.", created: 'Yaratilgan',
    },
    ru: {
      title: 'Клиенты и долги', subtitle: 'Контролируйте задолженности, сроки и частичные оплаты',
      debts: 'Долги', customers: 'Клиенты', newCustomer: 'Добавить клиента', search: 'Поиск по ФИО или телефону',
      totalDebt: 'Общий долг', active: 'Активных', dueSoon: 'Срок близко', overdue: 'Просрочено',
      all: 'Все', paid: 'Погашено', cancelled: 'Отменено', noDebts: 'Долгов пока нет',
      client: 'Клиент', debt: 'Задолженность', due: 'Срок', status: 'Статус', action: 'Действие', pay: 'Принять оплату',
      principal: 'Первоначальная сумма', paidAmount: 'Оплачено', balance: 'Остаток', history: 'История платежей',
      noCustomers: 'Клиентов пока нет', phone: 'Телефон', name: 'ФИО', notes: 'Комментарий', smsConsent: 'Согласие на SMS-напоминания',
      amount: 'Сумма', method: 'Способ оплаты', savePayment: 'Сохранить оплату', cash: 'Наличные', card: 'Карта', transfer: 'Перевод',
      reminder: 'Напоминание', reminderText: 'клиентов имеют близкий или просроченный срок оплаты.', created: 'Создан',
    },
    en: {
      title: 'Customers & debts', subtitle: 'Track receivables, due dates, and partial payments',
      debts: 'Debts', customers: 'Customers', newCustomer: 'Add customer', search: 'Search by name or phone',
      totalDebt: 'Total outstanding', active: 'Active', dueSoon: 'Due soon', overdue: 'Overdue',
      all: 'All', paid: 'Paid', cancelled: 'Cancelled', noDebts: 'No debts yet',
      client: 'Customer', debt: 'Debt', due: 'Due date', status: 'Status', action: 'Action', pay: 'Accept payment',
      principal: 'Original amount', paidAmount: 'Paid', balance: 'Outstanding', history: 'Payment history',
      noCustomers: 'No customers yet', phone: 'Phone', name: 'Full name', notes: 'Notes', smsConsent: 'Consent to SMS reminders',
      amount: 'Amount', method: 'Payment method', savePayment: 'Save payment', cash: 'Cash', card: 'Card', transfer: 'Transfer',
      reminder: 'Reminder', reminderText: 'customers have a due-soon or overdue payment.', created: 'Created',
    },
  }[lang];

  const [section, setSection] = useState<'debts' | 'customers'>('debts');
  const [filter, setFilter] = useState<DebtFilter>('ALL');
  const [debts, setDebts] = useState<Debt[]>([]);
  const [summary, setSummary] = useState<DebtSummary | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [customerModal, setCustomerModal] = useState(false);
  const [customerForm, setCustomerForm] = useState({ fullName: '', phone: '+998 ', notes: '', smsConsent: false });
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [paymentDebt, setPaymentDebt] = useState<Debt | null>(null);
  const [paymentForm, setPaymentForm] = useState<{ amount: string; paymentMethod: PayMethod }>({ amount: '', paymentMethod: 'CASH' });
  const [savingPayment, setSavingPayment] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const loadDebts = useCallback(async () => {
    if (!session?.accountId || !session.storeId) return;
    setLoading(true);
    try {
      const [items, totals] = await Promise.all([
        api.debts.list(session.accountId, session.storeId, session.token, filter),
        api.debts.summary(session.accountId, session.storeId, session.token),
      ]);
      setDebts(items);
      setSummary(totals);
    } catch (error) {
      show((error as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [filter, session, show]);

  const loadCustomers = useCallback(async () => {
    if (!session?.accountId || !session.storeId) return;
    try {
      setCustomers(await api.customers.list(session.accountId, session.storeId, session.token, query, 100));
    } catch (error) {
      show((error as Error).message, 'error');
    }
  }, [query, session, show]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadDebts(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadDebts]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadCustomers(); }, 220);
    return () => window.clearTimeout(timer);
  }, [loadCustomers]);

  async function createCustomer() {
    if (!session?.accountId || !session.storeId || !customerForm.fullName.trim() || !customerForm.phone.trim()) return;
    setSavingCustomer(true);
    try {
      await api.customers.create(session.accountId, session.storeId, session.token, {
        fullName: customerForm.fullName.trim(), phone: customerForm.phone,
        notes: customerForm.notes.trim(), smsConsent: customerForm.smsConsent,
      });
      setCustomerModal(false);
      setCustomerForm({ fullName: '', phone: '+998 ', notes: '', smsConsent: false });
      await loadCustomers();
      show(copy.newCustomer, 'success');
    } catch (error) {
      show((error as Error).message, 'error');
    } finally {
      setSavingCustomer(false);
    }
  }

  function openPayment(debt: Debt) {
    setPaymentDebt(debt);
    setPaymentForm({ amount: String(debt.outstandingAmount), paymentMethod: 'CASH' });
  }

  async function savePayment() {
    if (!session?.accountId || !session.storeId || !paymentDebt) return;
    const amount = Number(paymentForm.amount);
    if (!amount || amount <= 0 || amount > paymentDebt.outstandingAmount) return;
    setSavingPayment(true);
    try {
      await api.debts.addPayment(session.accountId, session.storeId, paymentDebt.id, session.token, {
        amount, paymentMethod: paymentForm.paymentMethod,
      });
      setPaymentDebt(null);
      await loadDebts();
      show(copy.savePayment, 'success');
    } catch (error) {
      show((error as Error).message, 'error');
    } finally {
      setSavingPayment(false);
    }
  }

  const filters: Array<{ value: DebtFilter; label: string }> = [
    { value: 'ALL', label: copy.all }, { value: 'ACTIVE', label: copy.active },
    { value: 'DUE_SOON', label: copy.dueSoon }, { value: 'OVERDUE', label: copy.overdue },
    { value: 'PAID', label: copy.paid }, { value: 'CANCELLED', label: copy.cancelled },
  ];

  function statusBadge(status: DebtStatus) {
    const labels: Record<DebtStatus, string> = {
      ACTIVE: copy.active, DUE_SOON: copy.dueSoon, OVERDUE: copy.overdue,
      PAID: copy.paid, CANCELLED: copy.cancelled,
    };
    const variants: Record<DebtStatus, 'default' | 'warning' | 'danger' | 'success'> = {
      ACTIVE: 'default', DUE_SOON: 'warning', OVERDUE: 'danger', PAID: 'success', CANCELLED: 'default',
    };
    return <Badge variant={variants[status]}>{labels[status]}</Badge>;
  }

  function dateOnly(value: string) {
    const [year, month, day] = value.split('-');
    return `${day}.${month}.${year}`;
  }

  const reminderCount = (summary?.dueSoonCount ?? 0) + (summary?.overdueCount ?? 0);

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{copy.title}</h1>
          <p className="mt-1 text-sm text-gray-500">{copy.subtitle}</p>
        </div>
        <Button onClick={() => setCustomerModal(true)}>{copy.newCustomer}</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label={copy.totalDebt} value={`${money(summary?.totalOutstanding ?? 0)}`} tone="indigo" />
        <SummaryCard label={copy.active} value={String(summary?.activeCount ?? 0)} tone="gray" />
        <SummaryCard label={copy.dueSoon} value={`${summary?.dueSoonCount ?? 0} · ${money(summary?.dueSoonAmount ?? 0)}`} tone="yellow" />
        <SummaryCard label={copy.overdue} value={`${summary?.overdueCount ?? 0} · ${money(summary?.overdueAmount ?? 0)}`} tone="red" />
      </div>

      {reminderCount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>{copy.reminder}:</strong> {reminderCount} {copy.reminderText}
        </div>
      )}

      <div className="flex gap-1 rounded-xl bg-gray-100 p-1 w-fit">
        <button onClick={() => setSection('debts')} className={`rounded-lg px-4 py-2 text-sm font-semibold ${section === 'debts' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500'}`}>{copy.debts}</button>
        <button onClick={() => setSection('customers')} className={`rounded-lg px-4 py-2 text-sm font-semibold ${section === 'customers' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500'}`}>{copy.customers}</button>
      </div>

      {section === 'debts' ? (
        <>
          <div className="flex flex-wrap gap-2">
            {filters.map(item => (
              <button key={item.value} onClick={() => setFilter(item.value)} className={`rounded-full border px-3 py-1.5 text-sm ${filter === item.value ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-gray-200 bg-white text-gray-600'}`}>{item.label}</button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            {loading ? <div className="p-10 text-center text-sm text-gray-400">...</div> : debts.length === 0 ? (
              <div className="p-10 text-center text-sm text-gray-400">{copy.noDebts}</div>
            ) : (
              <table className="w-full min-w-[850px] text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
                  <tr><th className="px-5 py-3">{copy.client}</th><th className="px-5 py-3">{copy.debt}</th><th className="px-5 py-3">{copy.due}</th><th className="px-5 py-3">{copy.status}</th><th className="px-5 py-3 text-right">{copy.action}</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {debts.map(debt => (
                    <DebtRows key={debt.id} debt={debt} expanded={expanded === debt.id} onToggle={() => setExpanded(current => current === debt.id ? null : debt.id)} onPay={() => openPayment(debt)} status={statusBadge(debt.status)} copy={copy} money={money} dateOnly={dateOnly} />
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <Input value={query} onChange={event => setQuery(event.target.value)} placeholder={copy.search} className="max-w-lg" />
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            {customers.length === 0 ? <div className="p-10 text-center text-sm text-gray-400">{copy.noCustomers}</div> : (
              <table className="w-full min-w-[600px] text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500"><tr><th className="px-5 py-3">{copy.name}</th><th className="px-5 py-3">{copy.phone}</th><th className="px-5 py-3">{copy.notes}</th><th className="px-5 py-3">{copy.created}</th></tr></thead>
                <tbody className="divide-y divide-gray-100">{customers.map(customer => <tr key={customer.id}><td className="px-5 py-4 font-medium text-gray-900">{customer.fullName}</td><td className="px-5 py-4 font-mono text-gray-600">{customer.phone}</td><td className="px-5 py-4 text-gray-500">{customer.notes || '—'}</td><td className="px-5 py-4 text-gray-500">{formatDate(customer.createdAt)}</td></tr>)}</tbody>
              </table>
            )}
          </div>
        </div>
      )}

      <Modal open={customerModal} onClose={() => setCustomerModal(false)} title={copy.newCustomer}>
        <div className="space-y-3">
          <Input label={copy.name} value={customerForm.fullName} onChange={event => setCustomerForm(form => ({ ...form, fullName: event.target.value }))} autoFocus />
          <Input label={copy.phone} value={customerForm.phone} onChange={event => setCustomerForm(form => ({ ...form, phone: event.target.value }))} />
          <Input label={copy.notes} value={customerForm.notes} onChange={event => setCustomerForm(form => ({ ...form, notes: event.target.value }))} />
          <label className="flex items-center gap-2 text-sm text-gray-600"><input type="checkbox" checked={customerForm.smsConsent} onChange={event => setCustomerForm(form => ({ ...form, smsConsent: event.target.checked }))} />{copy.smsConsent}</label>
          <div className="flex gap-3 pt-2"><Button onClick={createCustomer} disabled={savingCustomer} className="flex-1">{copy.newCustomer}</Button><Button variant="secondary" onClick={() => setCustomerModal(false)} className="flex-1">×</Button></div>
        </div>
      </Modal>

      <Modal open={paymentDebt !== null} onClose={() => setPaymentDebt(null)} title={copy.pay}>
        <div className="space-y-3">
          {paymentDebt && <div className="rounded-xl bg-gray-50 p-3 text-sm"><div className="font-medium text-gray-900">{paymentDebt.customerName}</div><div className="mt-1 text-gray-500">{copy.balance}: <strong className="text-red-600">{money(paymentDebt.outstandingAmount)}</strong></div></div>}
          <Input label={copy.amount} type="number" min="0.01" max={paymentDebt?.outstandingAmount} value={paymentForm.amount} onChange={event => setPaymentForm(form => ({ ...form, amount: event.target.value }))} autoFocus />
          <Select label={copy.method} value={paymentForm.paymentMethod} onChange={event => setPaymentForm(form => ({ ...form, paymentMethod: event.target.value as PayMethod }))} options={[{ value: 'CASH', label: copy.cash }, { value: 'CARD', label: copy.card }, { value: 'TRANSFER', label: copy.transfer }]} />
          <Button onClick={savePayment} disabled={savingPayment} className="w-full">{copy.savePayment}</Button>
        </div>
      </Modal>
    </div>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: string; tone: 'indigo' | 'gray' | 'yellow' | 'red' }) {
  const colors = { indigo: 'border-indigo-200 bg-indigo-50 text-indigo-700', gray: 'border-gray-200 bg-white text-gray-800', yellow: 'border-amber-200 bg-amber-50 text-amber-700', red: 'border-red-200 bg-red-50 text-red-700' };
  return <div className={`rounded-xl border p-4 ${colors[tone]}`}><div className="text-xs uppercase tracking-wider opacity-70">{label}</div><div className="mt-2 font-mono text-xl font-semibold">{value}</div></div>;
}

function DebtRows({ debt, expanded, onToggle, onPay, status, copy, money: formatMoney, dateOnly }: {
  debt: Debt; expanded: boolean; onToggle: () => void; onPay: () => void; status: React.ReactNode;
  copy: Record<string, string>; money: (value: number | string) => string; dateOnly: (value: string) => string;
}) {
  const canPay = debt.status === 'ACTIVE' || debt.status === 'DUE_SOON' || debt.status === 'OVERDUE';
  return <>
    <tr className="hover:bg-gray-50">
      <td className="px-5 py-4"><button onClick={onToggle} className="text-left"><div className="font-medium text-gray-900">{debt.customerName}</div><div className="font-mono text-xs text-gray-400">{debt.customerPhone}</div></button></td>
      <td className="px-5 py-4"><div className="font-mono font-semibold text-red-600">{formatMoney(debt.outstandingAmount)}</div><div className="text-xs text-gray-400">{copy.paidAmount}: {formatMoney(debt.paidAmount)} / {formatMoney(debt.principalAmount)}</div></td>
      <td className="px-5 py-4 font-mono text-gray-600">{dateOnly(debt.dueDate)}</td><td className="px-5 py-4">{status}</td>
      <td className="px-5 py-4 text-right">{canPay && <Button size="sm" variant="success" onClick={onPay}>{copy.pay}</Button>}</td>
    </tr>
    {expanded && <tr><td colSpan={5} className="bg-gray-50 px-5 py-4"><div className="grid gap-3 sm:grid-cols-3 text-sm"><div><span className="text-gray-400">{copy.principal}:</span> <b>{formatMoney(debt.principalAmount)}</b></div><div><span className="text-gray-400">{copy.paidAmount}:</span> <b>{formatMoney(debt.paidAmount)}</b></div><div><span className="text-gray-400">{copy.balance}:</span> <b>{formatMoney(debt.outstandingAmount)}</b></div></div>{debt.payments.length > 0 && <div className="mt-3"><div className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-400">{copy.history}</div>{debt.payments.map(payment => <div key={payment.id} className="flex justify-between border-t border-gray-200 py-2 text-sm"><span>{formatDate(payment.createdAt)} · {payment.paymentMethod}</span><b>{formatMoney(payment.amount)}</b></div>)}</div>}</td></tr>}
  </>;
}

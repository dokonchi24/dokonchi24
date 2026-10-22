import type { PaymentMethod } from '@/lib/types';
import type { TranslationKey } from '@/lib/i18n';

/**
 * Строки экрана кассы. Перенесены из app/(dashboard)/pos/page.tsx без изменений,
 * чтобы их видели и экран, и вынесенные из него компоненты.
 */
export const posCopy = {
  uz: {
    quickTitle: 'Tezkor tovarlar',
    quickHint: "Shtrixkodsiz yoki tez-tez sotiladigan tovarlar. Tovarlar bo'limida ⭐ bilan belgilang.",
    quickEmpty: "Tezkor tovarlar hali belgilanmagan.",
    quickAction: "Tovarlar bo'limida kerakli mahsulot yonidagi yulduzchani bosing.",
    openProducts: "Tovarlarni ochish",
    searchResults: 'Qidiruv natijalari',
    searching: 'Qidirilmoqda...',
    typeToSearch: "Nom yoki shtrixkod bo'yicha qidiring",
    debtSale: 'Qarzga sotish', debtTitle: 'Qarzga sotish', debtCustomer: 'Mijoz', selectCustomer: 'Mijozni tanlang',
    newCustomer: "Yangi mijoz", customerName: 'F.I.Sh.', phone: 'Telefon', dueDate: "To'lov muddati", paidNow: "Hozir to'landi",
    remaining: 'Qarz qoldig‘i', createAndSelect: "Yaratish va tanlash", noCustomers: "Mijozlar topilmadi", smsConsent: 'SMS eslatmasiga rozilik',
    confirmDebt: 'Qarzga sotuvni yakunlash', invalidDebt: 'Mijoz, muddat va qarz summasini tekshiring', searchCustomer: 'Ism yoki telefon',
  },
  ru: {
    quickTitle: 'Быстрые товары',
    quickHint: 'Товары без штрихкода и часто продаваемые позиции. Закрепляйте их звёздочкой в разделе «Товары».',
    quickEmpty: 'Быстрые товары пока не настроены.',
    quickAction: 'Откройте раздел «Товары» и нажмите звёздочку возле нужной позиции.',
    openProducts: 'Открыть товары',
    searchResults: 'Результаты поиска',
    searching: 'Ищем...',
    typeToSearch: 'Введите название или отсканируйте штрихкод',
    debtSale: 'Продать в долг', debtTitle: 'Продажа в долг', debtCustomer: 'Клиент', selectCustomer: 'Выберите клиента',
    newCustomer: 'Новый клиент', customerName: 'ФИО', phone: 'Телефон', dueDate: 'Срок оплаты', paidNow: 'Оплачено сейчас',
    remaining: 'Остаток долга', createAndSelect: 'Создать и выбрать', noCustomers: 'Клиенты не найдены', smsConsent: 'Согласие на SMS-напоминания',
    confirmDebt: 'Оформить продажу в долг', invalidDebt: 'Проверьте клиента, срок и сумму долга', searchCustomer: 'ФИО или телефон',
  },
  en: {
    quickTitle: 'Quick products',
    quickHint: 'Barcode-free and frequently sold items. Pin them with the star in Products.',
    quickEmpty: 'No quick products have been configured yet.',
    quickAction: 'Open Products and click the star next to an item.',
    openProducts: 'Open products',
    searchResults: 'Search results',
    searching: 'Searching...',
    typeToSearch: 'Enter a name or scan a barcode',
    debtSale: 'Sell on credit', debtTitle: 'Credit sale', debtCustomer: 'Customer', selectCustomer: 'Select a customer',
    newCustomer: 'New customer', customerName: 'Full name', phone: 'Phone', dueDate: 'Due date', paidNow: 'Paid now',
    remaining: 'Outstanding', createAndSelect: 'Create and select', noCustomers: 'No customers found', smsConsent: 'Consent to SMS reminders',
    confirmDebt: 'Complete credit sale', invalidDebt: 'Check customer, due date, and debt amount', searchCustomer: 'Name or phone',
  },
};

export type PosCopy = (typeof posCopy)['ru'];

/** Способы оплаты — тот же список, что был в PosPage. */
export function paymentOptions(t: (key: TranslationKey) => string): { value: PaymentMethod; label: string }[] {
  return [
    { value: 'CASH', label: t('pos.cash') },
    { value: 'CARD', label: t('pos.card') },
    { value: 'TRANSFER', label: t('pos.transfer') },
  ];
}

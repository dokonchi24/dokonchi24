import type { Lang } from '@/lib/i18n';

const copy = {
  uz: {
    nav: {
      features: 'Imkoniyatlar', directions: "Yo'nalishlar", demo: 'Demo', pricing: 'Narxlar',
      faq: 'FAQ', login: 'Kirish', start: 'Bepul boshlash',
    },
    hero: {
      badge: "O'zbekiston do'konlari uchun yaratilgan",
      line1: ['Savdo,', 'ombor,', 'foyda —'],
      line2Start: 'hammasi', accent: 'jonli', line2End: 'ekranda',
      subtitle: "Kassa, inventar, xodimlar, tahlil — bir joyda. Brauzerda ishlaydi, hech narsa o'rnatish shart emas. 5 daqiqada boshlang.",
      start: 'Bepul boshlash →', try: "Kassani sinab ko'rish",
      stats: ['faol do\'kon', 'uptime', "o'rnatish", 'boshlash'],
      receipt: { check: 'CHEK', total: 'JAMI', payment: "TO'LOV", thanks: 'RAHMAT', cash: 'Naqd', card: 'Karta', transfer: "O'tkazma", currency: "so'm" },
      receipts: [
        { store: "CHILONZOR DO'KONI", items: ['Non × 2', 'Sut 1L', 'Tuxum 10x'], payment: 'NAQD' },
        { store: "YUNUSOBOD DO'KONI", items: ['Coca-Cola 1L', 'Pechenye 0.5'], payment: 'KARTA' },
        { store: "SERGELI DO'KONI", items: ['Guruch 1kg', "Yog' 1L", 'Shakar 1kg'], payment: 'NAQD' },
      ],
    },
    tryKassa: {
      eyebrow: "Jonli demo — ro'yxatdan o'tish shart emas", title: "O'zingiz sinab ko'ring",
      lead: "Tovarga bosing — savatga tushadi. Keyin «To'lash»ni bosing va kassa qanday ishlashini his qiling.",
      today: 'Bugungi demo', checks: 'Cheklar', revenue: 'Tushum', cart: 'Savat',
      empty: "Savat bo'sh —", emptyHint: 'chapdagi tovarga bosing 👆', total: 'Jami', pay: "To'lash",
      paid: 'Qabul qilindi!', remove: "O'chirish", currency: "so'm",
      products: ['Coca-Cola 1L', 'Non', 'Sut 1L', 'Shakar 1kg', 'Guruch 1kg', "Go'sht 1kg"],
    },
    auto: {
      eyebrow: 'Avto-tur', title: 'Tizim qanday ishlaydi', lead: 'Haqiqiy ish jarayonini kuzating — kassa, tahlil, inventar',
      search: 'Tovar yoki shtrixkod...', cart: 'Savat', total: 'Jami', pay: "To'lash", paid: 'Qabul qilindi!',
      report: 'Bugungi hisobot', date: '25 iyun 2026', metrics: ['Tushum', 'Xarajat', 'Foyda'],
      weekly: 'Haftalik tushum dinamikasi', days: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'],
      inventory: 'Inventar', add: "+ Qo'shish", columns: ['Tovar', 'Qoldiq', 'Narx', 'Holat'],
      good: '✓ Yaxshi', low: '⚠ Kam', pieces: 'ta', tabs: ['Kassa', 'Tahlil', 'Inventar'], currency: "so'm",
      products: ['Coca-Cola 1L', "Go'sht 1kg", 'Non', 'Sut 1L', 'Shakar 1kg', 'Guruch 1kg'],
    },
    features: {
      eyebrow: 'Imkoniyatlar', title: "Kichik do'kondan tarmoqgacha", lead: "Savdoingizni boshqarish uchun kerak bo'lgan hamma narsa",
      items: [
        { title: 'Tez kassa', desc: "Shtrixkod yoki qidirish. Naqd, karta, o'tkazma. Chegirma va qaytarish — bir teginishda." },
        { title: 'Inventar', desc: 'Tovarlar, narxlar, shtrixkodlar. Excel orqali yuzlab mahsulotni bir zumda yuklang.' },
        { title: 'Tahlil va hisobot', desc: "30 kunlik grafik, tushum/foyda trendi, top tovarlar, to'lov usullari taqsimoti." },
        { title: 'Xodimlar', desc: "Egasi, admin, kassir, buxgalter — har biriga alohida ruxsat va ko'rish darajasi." },
        { title: "Ko'p filial", desc: "Bir akkaunt ostida cheksiz do'konlar. Har biri uchun alohida hisobot va inventar." },
        { title: 'Excel import/eksport', desc: "Tovarlarni Excel dan yuklang. Zakup ro'yxatini, hisobotni yuklab oling." },
      ],
    },
    engines: {
      eyebrow: 'Platforma', title: "Bitta tizim — 4 xil do'kon dvigateli",
      lead: "Har bir do'kon turi o'ziga xos ishlaydi. Shuning uchun har biriga alohida moslashtirilgan dvigatel qurmoqdamiz. Oziq-ovqat allaqachon ishlayapti — qolganlari yo'lda.",
      live: 'Ishlayapti', soon: 'Tez kunda', online: 'onlayn', developing: 'ishlab chiqilmoqda',
      items: [
        { title: "Oziq-ovqat do'koni", sub: 'Retail dvigatel', feats: ['Shtrixkod skaner va tez kassa', 'Vazn bilan sotish (kg, gr, litr)', 'Kam qoldiq ogohlantirishi'] },
        { title: 'Kofeynya', sub: 'HoReCa dvigatel', feats: ['Menyu va modifikatorlar', 'Shu yerda / olib ketish', 'Retsept kalkulyatsiyasi'] },
        { title: 'Avto-ehtiyot qismlar', sub: 'Auto dvigatel', feats: ['Artikul va kross-nomerlar', 'Mashina modeli bo\'yicha qidiruv', 'Katta katalog importi'] },
        { title: "Kitob do'koni", sub: 'Books dvigatel', feats: ['ISBN skaner', 'Muallif va janr katalogi', 'Buyurtma va rezerv'] },
      ],
    },
    testimonials: {
      eyebrow: 'Mijozlar fikri', title: 'Chekda yozilgan haqiqat', lead: "Har bir fikr — haqiqiy do'kondordan", receipt: 'Mijoz fikri · chek',
      items: [
        { text: "Avval har kuni Excel da hisoblab, vaqt yo'qotardim. Endi telefonda bir qarasam bo'ldi — bugungi tushum, foyda hammasi ko'rinadi.", name: 'Sardor Yusupov', store: 'Oziq-ovqat, Chilonzor' },
        { text: "Xodimlarim ham tez o'rgandi. Shtrixkod bilan sotish judayam qulay — xato kamaydi, kassadagi naqd pul ham to'g'ri chiqadi.", name: 'Malika Rahimova', store: "Kiyim do'koni, Yunusobod" },
        { text: "3 ta do'konim bor, hammasi bir akkauntda ko'rinadi. Qaysi filial yaxshi ishlayotganini taqqoslash — bu menga judayam kerak edi.", name: 'Jasur Toshmatov', store: 'Qurilish mollari, Sergeli' },
      ],
    },
    pricing: {
      eyebrow: 'Narxlar', title: 'Ikki chek — ikki tarif', lead: "Yashirin to'lovlar yo'q. Istalgan vaqt bekor qilish mumkin.",
      plan: 'Tarif', free: 'Bepul', pro: 'Pro', popular: 'Mashhur', perMonth: "so'm / oy",
      freeDesc: "Kichik do'kon yoki sinab ko'rish uchun", proDesc: "Faol do'kon va tarmoqlar uchun",
      freeItems: ["1 ta do'kon", '3 ta xodim', 'Cheksiz tovarlar', 'Kassa va sotuv tarixi', 'Tahlil va grafik', 'Xarajatlar hisobi'],
      proItems: ["Cheksiz do'kon va filiallar", 'Cheksiz xodimlar', 'Excel import va eksport', "Zakup ro'yxati", "Ustunlik qo'llab-quvvatlash", 'Barcha bepul imkoniyatlar'],
      freeCta: 'Bepul boshlash', proCta: 'Pro boshlash',
    },
    faq: {
      eyebrow: 'FAQ', title: "Ko'p so'raladigan savollar",
      items: [
        { q: 'Boshlash uchun kredit karta kerakmi?', a: "Yo'q. Bepul tarifni boshlash uchun hech qanday to'lov ma'lumoti kerak emas." },
        { q: "Nechta tovar kiritsa bo'ladi?", a: 'Cheksiz. Bepul tarifda ham tovarlar soni cheklanmagan. Excel orqali yuzlab tovarni bir zumda yuklash mumkin.' },
        { q: "Internet bo'lmasa dastur ishlaydi?", a: 'Hozircha internet kerak. Oflayn rejim keyingi versiyada rejalashtirilgan.' },
        { q: "Bir nechta qurilmada ishlatsa bo'ladimi?", a: 'Ha. Bitta akkaunt bilan bir vaqtda kassir kompyuterda, egasi telefonida ishlashi mumkin.' },
        { q: "Ma'lumotlarim xavfsizmi?", a: "Ha. Barcha ma'lumotlar shifrlangan holda saqlanadi. Har kuni avtomatik zaxira nusxasi olinadi." },
        { q: "Pro tarifga o'tmasam nima yo'qoladi?", a: "Bepul tarifda 1 ta do'kon va 3 ta xodim. Pro tarifda filiallar cheksiz, Excel eksport va zakup ro'yxati qo'shiladi." },
      ],
    },
    cta: { ticker: 'Bugun boshlang · bepul · kredit karta shart emas · ', title: 'Kassangiz 5 daqiqada tayyor', text: "Ro'yxatdan o'ting, tovarlarni yuklang — va birinchi chekni bosib chiqaring.", button: "Bepul ro'yxatdan o'tish →" },
    footer: { location: "TOSHKENT, O'ZBEKISTON", features: 'Imkoniyatlar', pricing: 'Narxlar', faq: 'FAQ', login: 'Kirish' },
    currency: "so'm",
  },
  ru: {
    nav: { features: 'Возможности', directions: 'Направления', demo: 'Демо', pricing: 'Тарифы', faq: 'FAQ', login: 'Войти', start: 'Начать бесплатно' },
    hero: {
      badge: 'Создано для магазинов Узбекистана', line1: ['Продажи,', 'склад,', 'прибыль —'], line2Start: 'всё', accent: 'вживую', line2End: 'на экране',
      subtitle: 'Касса, склад, сотрудники и аналитика — в одном месте. Работает в браузере, ничего устанавливать не нужно. Начните за 5 минут.',
      start: 'Начать бесплатно →', try: 'Попробовать кассу', stats: ['активных магазинов', 'доступность', 'настройка', 'для старта'],
      receipt: { check: 'ЧЕК', total: 'ИТОГО', payment: 'ОПЛАТА', thanks: 'СПАСИБО', cash: 'Наличные', card: 'Карта', transfer: 'Перевод', currency: 'сум' },
      receipts: [
        { store: 'МАГАЗИН ЧИЛАНЗАР', items: ['Хлеб × 2', 'Молоко 1л', 'Яйца 10шт'], payment: 'НАЛИЧНЫЕ' },
        { store: 'МАГАЗИН ЮНУСАБАД', items: ['Coca-Cola 1л', 'Печенье 0.5'], payment: 'КАРТА' },
        { store: 'МАГАЗИН СЕРГЕЛИ', items: ['Рис 1кг', 'Масло 1л', 'Сахар 1кг'], payment: 'НАЛИЧНЫЕ' },
      ],
    },
    tryKassa: {
      eyebrow: 'Живое демо — регистрация не нужна', title: 'Попробуйте сами', lead: 'Нажмите на товар — он попадёт в корзину. Затем нажмите «Оплатить» и посмотрите, как работает касса.',
      today: 'Демо сегодня', checks: 'Чеки', revenue: 'Выручка', cart: 'Корзина', empty: 'Корзина пуста —', emptyHint: 'нажмите на товар слева 👆', total: 'Итого', pay: 'Оплатить', paid: 'Оплачено!', remove: 'Удалить', currency: 'сум',
      products: ['Coca-Cola 1л', 'Хлеб', 'Молоко 1л', 'Сахар 1кг', 'Рис 1кг', 'Мясо 1кг'],
    },
    auto: {
      eyebrow: 'Авто-тур', title: 'Как работает система', lead: 'Посмотрите реальный рабочий процесс — касса, аналитика, склад', search: 'Товар или штрихкод...', cart: 'Корзина', total: 'Итого', pay: 'Оплатить', paid: 'Оплачено!',
      report: 'Отчёт за сегодня', date: '25 июня 2026', metrics: ['Выручка', 'Расходы', 'Прибыль'], weekly: 'Динамика выручки за неделю', days: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
      inventory: 'Склад', add: '+ Добавить', columns: ['Товар', 'Остаток', 'Цена', 'Статус'], good: '✓ В норме', low: '⚠ Мало', pieces: 'шт', tabs: ['Касса', 'Аналитика', 'Склад'], currency: 'сум',
      products: ['Coca-Cola 1л', 'Мясо 1кг', 'Хлеб', 'Молоко 1л', 'Сахар 1кг', 'Рис 1кг'],
    },
    features: {
      eyebrow: 'Возможности', title: 'От маленького магазина до сети', lead: 'Всё необходимое для управления продажами',
      items: [
        { title: 'Быстрая касса', desc: 'Штрихкод или поиск. Наличные, карта, перевод. Скидки и возвраты — в одно касание.' },
        { title: 'Склад', desc: 'Товары, цены и штрихкоды. Загружайте сотни позиций из Excel за один раз.' },
        { title: 'Аналитика и отчёты', desc: 'График за 30 дней, динамика выручки и прибыли, популярные товары и способы оплаты.' },
        { title: 'Сотрудники', desc: 'Владелец, администратор, кассир и бухгалтер — отдельные права доступа для каждой роли.' },
        { title: 'Несколько филиалов', desc: 'Неограниченное число магазинов в одном аккаунте. Отдельные отчёты и склад для каждого.' },
        { title: 'Импорт и экспорт Excel', desc: 'Загружайте товары из Excel. Выгружайте закупочный лист и отчёты.' },
      ],
    },
    engines: {
      eyebrow: 'Платформа', title: 'Одна система — 4 типа магазина', lead: 'У каждого бизнеса свои процессы, поэтому мы создаём специализированный режим для каждого направления. Продуктовые магазины уже работают, остальные — на подходе.',
      live: 'Работает', soon: 'Скоро', online: 'онлайн', developing: 'в разработке',
      items: [
        { title: 'Продуктовый магазин', sub: 'Retail-модуль', feats: ['Сканер штрихкодов и быстрая касса', 'Продажа на вес (кг, г, литр)', 'Уведомления о низком остатке'] },
        { title: 'Кофейня', sub: 'HoReCa-модуль', feats: ['Меню и модификаторы', 'В заведении / навынос', 'Расчёт по рецептам'] },
        { title: 'Автозапчасти', sub: 'Auto-модуль', feats: ['Артикулы и кросс-номера', 'Поиск по модели автомобиля', 'Импорт большого каталога'] },
        { title: 'Книжный магазин', sub: 'Books-модуль', feats: ['Сканер ISBN', 'Каталог авторов и жанров', 'Заказы и резерв'] },
      ],
    },
    testimonials: {
      eyebrow: 'Отзывы клиентов', title: 'Правда, напечатанная на чеке', lead: 'Каждый отзыв — от реального владельца магазина', receipt: 'Отзыв клиента · чек',
      items: [
        { text: 'Раньше я каждый день всё считал в Excel и терял время. Теперь достаточно посмотреть в телефон — сегодняшняя выручка и прибыль сразу видны.', name: 'Сардор Юсупов', store: 'Продукты, Чиланзар' },
        { text: 'Сотрудники быстро разобрались. Продавать по штрихкоду очень удобно — ошибок стало меньше, наличные в кассе сходятся.', name: 'Малика Рахимова', store: 'Одежда, Юнусабад' },
        { text: 'У меня три магазина, и все они видны в одном аккаунте. Теперь легко сравнить эффективность каждого филиала.', name: 'Жасур Тошматов', store: 'Стройматериалы, Сергели' },
      ],
    },
    pricing: {
      eyebrow: 'Тарифы', title: 'Два чека — два тарифа', lead: 'Без скрытых платежей. Отменить можно в любой момент.', plan: 'Тариф', free: 'Бесплатный', pro: 'Pro', popular: 'Популярный', perMonth: 'сум / месяц',
      freeDesc: 'Для маленького магазина или знакомства с системой', proDesc: 'Для активно работающих магазинов и сетей',
      freeItems: ['1 магазин', '3 сотрудника', 'Неограниченное число товаров', 'Касса и история продаж', 'Аналитика и графики', 'Учёт расходов'],
      proItems: ['Неограниченные магазины и филиалы', 'Неограниченные сотрудники', 'Импорт и экспорт Excel', 'Закупочный лист', 'Приоритетная поддержка', 'Все возможности бесплатного тарифа'],
      freeCta: 'Начать бесплатно', proCta: 'Подключить Pro',
    },
    faq: {
      eyebrow: 'FAQ', title: 'Частые вопросы',
      items: [
        { q: 'Нужна ли банковская карта для старта?', a: 'Нет. Для бесплатного тарифа платёжные данные не требуются.' },
        { q: 'Сколько товаров можно добавить?', a: 'Без ограничений, даже на бесплатном тарифе. Сотни товаров можно загрузить из Excel.' },
        { q: 'Работает ли система без интернета?', a: 'Пока требуется интернет. Офлайн-режим запланирован в одной из следующих версий.' },
        { q: 'Можно работать с нескольких устройств?', a: 'Да. Кассир может работать на компьютере, а владелец одновременно смотреть данные с телефона.' },
        { q: 'Мои данные в безопасности?', a: 'Да. Данные хранятся в зашифрованном виде, резервные копии создаются автоматически каждый день.' },
        { q: 'Что будет без тарифа Pro?', a: 'Бесплатный тариф включает 1 магазин и 3 сотрудников. Pro снимает ограничения на филиалы и добавляет экспорт Excel и закупочный лист.' },
      ],
    },
    cta: { ticker: 'Начните сегодня · бесплатно · без банковской карты · ', title: 'Ваша касса готова за 5 минут', text: 'Зарегистрируйтесь, загрузите товары и пробейте первый чек.', button: 'Зарегистрироваться бесплатно →' },
    footer: { location: 'ТАШКЕНТ, УЗБЕКИСТАН', features: 'Возможности', pricing: 'Тарифы', faq: 'FAQ', login: 'Войти' },
    currency: 'сум',
  },
  en: {
    nav: { features: 'Features', directions: 'Solutions', demo: 'Demo', pricing: 'Pricing', faq: 'FAQ', login: 'Sign in', start: 'Start free' },
    hero: {
      badge: 'Built for stores in Uzbekistan', line1: ['Sales,', 'inventory,', 'profit —'], line2Start: 'all', accent: 'live', line2End: 'on screen',
      subtitle: 'Checkout, inventory, employees and analytics in one place. Runs in your browser with nothing to install. Get started in 5 minutes.',
      start: 'Start free →', try: 'Try the checkout', stats: ['active stores', 'uptime', 'setup', 'to start'],
      receipt: { check: 'RECEIPT', total: 'TOTAL', payment: 'PAYMENT', thanks: 'THANK YOU', cash: 'Cash', card: 'Card', transfer: 'Transfer', currency: 'UZS' },
      receipts: [
        { store: 'CHILONZOR STORE', items: ['Bread × 2', 'Milk 1L', 'Eggs 10pcs'], payment: 'CASH' },
        { store: 'YUNUSOBOD STORE', items: ['Coca-Cola 1L', 'Cookies 0.5'], payment: 'CARD' },
        { store: 'SERGELI STORE', items: ['Rice 1kg', 'Oil 1L', 'Sugar 1kg'], payment: 'CASH' },
      ],
    },
    tryKassa: {
      eyebrow: 'Live demo — no registration required', title: 'Try it yourself', lead: 'Click a product to add it to the cart. Then click “Pay” and see how the checkout works.',
      today: "Today's demo", checks: 'Receipts', revenue: 'Revenue', cart: 'Cart', empty: 'Your cart is empty —', emptyHint: 'click a product on the left 👆', total: 'Total', pay: 'Pay', paid: 'Payment accepted!', remove: 'Remove', currency: 'UZS',
      products: ['Coca-Cola 1L', 'Bread', 'Milk 1L', 'Sugar 1kg', 'Rice 1kg', 'Meat 1kg'],
    },
    auto: {
      eyebrow: 'Auto tour', title: 'See how it works', lead: 'Watch a real workflow — checkout, analytics and inventory', search: 'Product or barcode...', cart: 'Cart', total: 'Total', pay: 'Pay', paid: 'Payment accepted!',
      report: "Today's report", date: 'June 25, 2026', metrics: ['Revenue', 'Expenses', 'Profit'], weekly: 'Weekly revenue', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      inventory: 'Inventory', add: '+ Add', columns: ['Product', 'Stock', 'Price', 'Status'], good: '✓ Good', low: '⚠ Low', pieces: 'pcs', tabs: ['Checkout', 'Analytics', 'Inventory'], currency: 'UZS',
      products: ['Coca-Cola 1L', 'Meat 1kg', 'Bread', 'Milk 1L', 'Sugar 1kg', 'Rice 1kg'],
    },
    features: {
      eyebrow: 'Features', title: 'From one store to an entire chain', lead: 'Everything you need to manage your sales',
      items: [
        { title: 'Fast checkout', desc: 'Barcode or search. Cash, card and bank transfer. Discounts and returns in one tap.' },
        { title: 'Inventory', desc: 'Products, prices and barcodes. Import hundreds of items from Excel in seconds.' },
        { title: 'Analytics and reports', desc: '30-day charts, revenue and profit trends, top products and payment breakdowns.' },
        { title: 'Employees', desc: 'Owner, administrator, cashier and accountant — separate permissions for every role.' },
        { title: 'Multiple locations', desc: 'Unlimited stores under one account, each with separate reports and inventory.' },
        { title: 'Excel import and export', desc: 'Import products from Excel. Export purchase lists and reports.' },
      ],
    },
    engines: {
      eyebrow: 'Platform', title: 'One system — 4 store engines', lead: 'Every store type has its own workflow, so we are building a dedicated engine for each. Grocery is live now, with more on the way.',
      live: 'Live', soon: 'Coming soon', online: 'online', developing: 'in development',
      items: [
        { title: 'Grocery store', sub: 'Retail engine', feats: ['Barcode scanner and fast checkout', 'Weighted sales (kg, g, litre)', 'Low-stock alerts'] },
        { title: 'Coffee shop', sub: 'HoReCa engine', feats: ['Menu and modifiers', 'Dine in / takeaway', 'Recipe costing'] },
        { title: 'Auto parts', sub: 'Auto engine', feats: ['Part and cross-reference numbers', 'Search by vehicle model', 'Large catalogue import'] },
        { title: 'Bookstore', sub: 'Books engine', feats: ['ISBN scanner', 'Author and genre catalogue', 'Orders and reservations'] },
      ],
    },
    testimonials: {
      eyebrow: 'Customer stories', title: 'The truth printed on a receipt', lead: 'Every story comes from a real store owner', receipt: 'Customer story · receipt',
      items: [
        { text: 'I used to spend time calculating everything in Excel every day. Now I can see today’s revenue and profit at a glance on my phone.', name: 'Sardor Yusupov', store: 'Grocery, Chilonzor' },
        { text: 'My employees learned it quickly. Barcode sales are easy, errors are down and the cash drawer balances correctly.', name: 'Malika Rahimova', store: 'Clothing, Yunusobod' },
        { text: 'I have three stores and can see them all in one account. Comparing each location is exactly what I needed.', name: 'Jasur Toshmatov', store: 'Building supplies, Sergeli' },
      ],
    },
    pricing: {
      eyebrow: 'Pricing', title: 'Two receipts — two plans', lead: 'No hidden fees. Cancel at any time.', plan: 'Plan', free: 'Free', pro: 'Pro', popular: 'Popular', perMonth: 'UZS / month',
      freeDesc: 'For a small store or to try the platform', proDesc: 'For active stores and retail chains',
      freeItems: ['1 store', '3 employees', 'Unlimited products', 'Checkout and sales history', 'Analytics and charts', 'Expense tracking'],
      proItems: ['Unlimited stores and locations', 'Unlimited employees', 'Excel import and export', 'Purchase list', 'Priority support', 'Everything in the Free plan'],
      freeCta: 'Start free', proCta: 'Start Pro',
    },
    faq: {
      eyebrow: 'FAQ', title: 'Frequently asked questions',
      items: [
        { q: 'Do I need a credit card to start?', a: 'No. The Free plan does not require any payment details.' },
        { q: 'How many products can I add?', a: 'Unlimited, even on the Free plan. You can import hundreds of products from Excel.' },
        { q: 'Does it work without internet?', a: 'An internet connection is currently required. Offline mode is planned for a future release.' },
        { q: 'Can I use multiple devices?', a: 'Yes. A cashier can work on a computer while the owner checks the business from a phone.' },
        { q: 'Is my data secure?', a: 'Yes. Data is stored securely and automatic backups are created every day.' },
        { q: 'What happens if I do not upgrade to Pro?', a: 'The Free plan includes 1 store and 3 employees. Pro removes location limits and adds Excel export and purchase lists.' },
      ],
    },
    cta: { ticker: 'Start today · free · no credit card required · ', title: 'Your checkout is ready in 5 minutes', text: 'Create an account, upload your products and print your first receipt.', button: 'Create a free account →' },
    footer: { location: 'TASHKENT, UZBEKISTAN', features: 'Features', pricing: 'Pricing', faq: 'FAQ', login: 'Sign in' },
    currency: 'UZS',
  },
} as const;

export function getLandingCopy(lang: Lang) {
  return copy[lang];
}

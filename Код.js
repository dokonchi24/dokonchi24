function onEdit(e) {
  if (!e || !e.range) return;

  const sheet = e.range.getSheet();
  if (sheet.getName() !== "Касса") return;

  const range = e.range;
  const editedRow = range.getRow();
  const editedColumn = range.getColumn();

  if (editedColumn === 2 && editedRow >= 5 && editedRow <= 20) {
    const qty = Number(range.getValue()) || 0;
    const price = Number(sheet.getRange(editedRow, 3).getValue()) || 0;
    sheet.getRange(editedRow, 4).setValue(qty * price);
    updateTotal();
    return;
  }

  // Реагируем только на ячейку B1
  if (editedRow !== 1 || editedColumn !== 2) return;

  const barcode = String(e.value || "").trim();
  if (!barcode) return;

  addProductToCart(barcode);

  // очищаем поле сканирования
  sheet.getRange("B1").clearContent();
}

function addProductToCart(barcode) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cashSheet = ss.getSheetByName("Касса");
  const productsSheet = ss.getSheetByName("Товары");
  const ui = SpreadsheetApp.getUi();

  const productsData = productsSheet.getDataRange().getValues();

  let foundProduct = null;

  // ищем товар по штрихкоду
  for (let i = 1; i < productsData.length; i++) {
    const row = productsData[i];
    const rowBarcode = String(row[1]).trim(); // колонка B
    const stock = Number(row[5]) || 0; // колонка F

    if (rowBarcode === barcode) {
      if (stock <= 0) {
        ui.alert("Товар найден, но остаток = 0");
        return;
      }

      if (stock <= 5) {
        ui.alert("⚠️ Товар заканчивается: " + row[2]);
      }

      foundProduct = {
        barcode: rowBarcode,
        name: row[2], // C
        purchasePrice: Number(row[3]) || 0, // D
        salePrice: Number(row[4]) || 0, // E
        productType: String(row[6] || "").trim().toLowerCase(), // G
        unit: String(row[7] || "").trim() // H
      };
      break;
    }
  }

  if (!foundProduct) {
    ui.alert("Товар со штрихкодом " + barcode + " не найден");
    return;
  }

  let qty = 1;

  if (foundProduct.productType === "весовой") {
    const unitSuffix = foundProduct.unit ? " (" + foundProduct.unit + ")" : "";
    const response = ui.prompt(
      "Весовой товар",
      "Введите вес для товара \"" + foundProduct.name + "\"" + unitSuffix + ":",
      ui.ButtonSet.OK_CANCEL
    );

    if (response.getSelectedButton() !== ui.Button.OK) {
      return;
    }

    qty = parseFloat(String(response.getResponseText() || "").replace(",", "."));
    if (isNaN(qty) || qty <= 0) {
      ui.alert("Некорректный вес");
      return;
    }
  }

  // корзина начинается с 5 строки
  const startRow = 5;
  const endRow = 20;
  const cartRange = cashSheet.getRange(startRow, 1, endRow - startRow + 1, 4);
  const cartData = cartRange.getValues();

  let existingIndex = -1;
  let targetIndex = -1;

  // ищем, есть ли уже такой товар в корзине
  for (let i = 0; i < cartData.length; i++) {
    if (cartData[i][0] === foundProduct.name) {
      existingIndex = i;
      break;
    }
  }

  if (existingIndex !== -1) {
    const currentQty = Number(cartData[existingIndex][1]) || 0;
    const newQty = currentQty + qty;

    cartData[existingIndex][1] = newQty;
    cartData[existingIndex][3] = newQty * foundProduct.salePrice;
    targetIndex = existingIndex;
  } else {
    for (let i = 0; i < cartData.length; i++) {
      if (cartData[i][0] === "") {
        targetIndex = i;
        break;
      }
    }

    if (targetIndex === -1) {
      ui.alert("Корзина заполнена");
      return;
    }

    cartData[targetIndex] = [
      foundProduct.name,
      qty,
      foundProduct.salePrice,
      qty * foundProduct.salePrice
    ];
  }

  if (foundProduct.productType !== "весовой" && targetIndex !== -1) {
    const qtyResponse = ui.prompt(
      "Количество для «" + foundProduct.name + "»:",
      "(пусто или Enter = 1)",
      ui.ButtonSet.OK_CANCEL
    );

    const responseText = String(qtyResponse.getResponseText() || "").trim();

    if (qtyResponse.getSelectedButton() === ui.Button.OK && responseText !== "") {
      const updatedQty = parseFloat(responseText.replace(",", "."));
      if (isNaN(updatedQty) || updatedQty <= 0) {
        ui.alert("Некорректное количество");
      } else {
        cartData[targetIndex][1] = updatedQty;
        cartData[targetIndex][3] = updatedQty * foundProduct.salePrice;
      }
    }
  }

  cartRange.setValues(cartData);
  updateTotal();
  cashSheet.getRange("B1").activate();
}

function updateTotal() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cashSheet = ss.getSheetByName("Касса");

  const startRow = 5;
  const endRow = 20;

  const sums = cashSheet.getRange(startRow, 4, endRow - startRow + 1, 1).getValues();

  let total = 0;
  for (let i = 0; i < sums.length; i++) {
    total += Number(sums[i][0]) || 0;
  }

  cashSheet.getRange("B2").setValue(total);
}

function clearCart() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cashSheet = ss.getSheetByName("Касса");

  const startRow = 5;
  const endRow = 20;

  cashSheet.getRange(startRow, 1, endRow - startRow + 1, 4).clearContent();
  cashSheet.getRange("B2").setValue(0);
  cashSheet.getRange("B1").clearContent();
}

function removeLastItem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cashSheet = ss.getSheetByName("Касса");

  const startRow = 5;
  const endRow = 20;
  const names = cashSheet.getRange(startRow, 1, endRow - startRow + 1, 1).getValues();

  for (let i = names.length - 1; i >= 0; i--) {
    if (names[i][0] !== "") {
      cashSheet.getRange(startRow + i, 1, 1, 4).clearContent();
      updateTotal();
      return;
    }
  }
}

function removeSelectedItem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cashSheet = ss.getSheetByName("Касса");

  if (!cashSheet) {
    SpreadsheetApp.getUi().alert("Ошибка: лист Касса не найден");
    return;
  }

  const activeRange = cashSheet.getActiveRange();
  if (!activeRange) {
    SpreadsheetApp.getUi().alert("Выберите товар в корзине");
    return;
  }

  const startRow = 5;
  const endRow = 20;
  const selectedRow = activeRange.getRow();

  if (selectedRow < startRow || selectedRow > endRow) {
    SpreadsheetApp.getUi().alert("Выберите товар в корзине");
    return;
  }

  const rowsCount = endRow - startRow + 1;
  const cartRange = cashSheet.getRange(startRow, 1, rowsCount, 4);
  const cartData = cartRange.getValues();
  const selectedIndex = selectedRow - startRow;
  const selectedName = String(cartData[selectedIndex][0] || "").trim();
  if (!selectedName) {
    SpreadsheetApp.getUi().alert("Строка пустая");
    return;
  }

  for (let i = selectedIndex; i < rowsCount - 1; i++) {
    cartData[i] = cartData[i + 1];
  }

  cartData[rowsCount - 1] = ["", "", "", ""];

  cartRange.setValues(cartData);
  updateTotal();
}

function completeSale() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cashSheet = ss.getSheetByName("Касса");
  const salesSheet = ss.getSheetByName("Продажи");
  const productsSheet = ss.getSheetByName("Товары");
  const ui = SpreadsheetApp.getUi();

  if (!cashSheet || !salesSheet || !productsSheet) {
    ui.alert("Ошибка: не найден один из листов");
    return;
  }

  const startRow = 5;
  const endRow = 20;
  const cartData = cashSheet.getRange(startRow, 1, endRow - startRow + 1, 4).getValues();

  const now = new Date();
  const saleId = new Date().getTime();

  const productsData = productsSheet.getDataRange().getValues();
  const productIndexByName = {};
  const preparedSales = [];
  const stockUpdates = [];
  const stockRange = productsData.length > 1 ? productsSheet.getRange(2, 6, productsData.length - 1, 1) : null;
  const stockValues = stockRange ? stockRange.getValues() : [];

  let hasItems = false;

  for (let i = 1; i < productsData.length; i++) {
    const productName = productsData[i][2];
    if (productName && productIndexByName[productName] === undefined) {
      productIndexByName[productName] = i;
    }
  }

  for (let i = 0; i < cartData.length; i++) {
    const name = cartData[i][0];
    const qty = Number(cartData[i][1]) || 0;
    const salePrice = Number(cartData[i][2]) || 0;
    const saleTotal = Number(cartData[i][3]) || 0;

    if (!name || qty <= 0) continue;

    hasItems = true;

    const productDataIndex = productIndexByName[name];
    const productRow = productDataIndex !== undefined ? productsData[productDataIndex] : null;
    const productRowIndex = productDataIndex !== undefined ? productDataIndex + 1 : -1;

    if (productRowIndex === -1) {
      ui.alert("Товар не найден: " + name);
      return;
    }

    const productBarcode = String(productRow[1] || "").trim();
    const purchasePrice = Number(productRow[3]) || 0;
    const currentStock = Number(productRow[5]) || 0;
    if (currentStock < qty) {
      ui.alert("Недостаточно остатка: " + name);
      return;
    }

    const costTotal = purchasePrice * qty;
    const profit = saleTotal - costTotal;

    preparedSales.push([
      now,
      productBarcode,
      name,
      qty,
      salePrice,
      purchasePrice,
      saleTotal,
      costTotal,
      profit,
      saleId
    ]);

    stockUpdates.push({
      rowIndex: productRowIndex,
      newStock: currentStock - qty
    });
  }

  if (!hasItems) {
    ui.alert("Корзина пустая");
    return;
  }

  const salesStartRow = salesSheet.getLastRow() + 1;
  salesSheet.getRange(salesStartRow, 1, preparedSales.length, 10).setValues(preparedSales);

  for (let i = 0; i < stockUpdates.length; i++) {
    const update = stockUpdates[i];
    stockValues[update.rowIndex - 2][0] = update.newStock;
  }

  if (stockRange && stockValues.length > 0) {
    stockRange.setValues(stockValues);
  }

  // Очищаем кассу
  cashSheet.getRange(startRow, 1, endRow - startRow + 1, 4).clearContent();
  cashSheet.getRange("B1").clearContent();
  cashSheet.getRange("B2").setValue(0);

  refreshAnalytics();

  ui.alert("Продажа завершена");
}

function returnSale() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cashSheet = ss.getSheetByName("Касса");
  const salesSheet = ss.getSheetByName("Продажи");
  const productsSheet = ss.getSheetByName("Товары");
  const ui = SpreadsheetApp.getUi();

  if (!cashSheet || !salesSheet || !productsSheet) {
    ui.alert("Ошибка: не найден один из листов");
    return;
  }

  const startRow = 5;
  const endRow = 20;
  const cartData = cashSheet.getRange(startRow, 1, endRow - startRow + 1, 4).getValues();

  const now = new Date();
  const saleId = "RETURN-" + new Date().getTime();

  const productsData = productsSheet.getDataRange().getValues();
  const productIndexByName = {};
  const preparedReturns = [];
  const stockUpdates = [];
  const stockRange = productsData.length > 1 ? productsSheet.getRange(2, 6, productsData.length - 1, 1) : null;
  const stockValues = stockRange ? stockRange.getValues() : [];

  let hasItems = false;

  for (let i = 1; i < productsData.length; i++) {
    const productName = productsData[i][2];
    if (productName && productIndexByName[productName] === undefined) {
      productIndexByName[productName] = i;
    }
  }

  for (let i = 0; i < cartData.length; i++) {
    const name = cartData[i][0];
    const qty = Number(cartData[i][1]) || 0;
    const salePrice = Number(cartData[i][2]) || 0;
    const saleTotal = Number(cartData[i][3]) || 0;

    if (!name || qty <= 0) continue;

    hasItems = true;

    const productDataIndex = productIndexByName[name];
    const productRow = productDataIndex !== undefined ? productsData[productDataIndex] : null;
    const productRowIndex = productDataIndex !== undefined ? productDataIndex + 1 : -1;

    if (productRowIndex === -1) {
      ui.alert("Товар не найден: " + name);
      return;
    }

    const productBarcode = String(productRow[1] || "").trim();
    const purchasePrice = Number(productRow[3]) || 0;
    const costTotal = purchasePrice * qty;
    const profit = saleTotal - costTotal;

    preparedReturns.push([
      now,
      productBarcode,
      name,
      -qty,
      salePrice,
      purchasePrice,
      -saleTotal,
      -costTotal,
      -profit,
      saleId
    ]);

    const currentStock = Number(productRow[5]) || 0;
    stockUpdates.push({
      rowIndex: productRowIndex,
      newStock: currentStock + qty
    });
  }

  if (!hasItems) {
    ui.alert("Корзина пустая");
    return;
  }

  const salesStartRow = salesSheet.getLastRow() + 1;
  salesSheet.getRange(salesStartRow, 1, preparedReturns.length, 10).setValues(preparedReturns);

  for (let i = 0; i < stockUpdates.length; i++) {
    const update = stockUpdates[i];
    stockValues[update.rowIndex - 2][0] = update.newStock;
  }

  if (stockRange && stockValues.length > 0) {
    stockRange.setValues(stockValues);
  }

  cashSheet.getRange(startRow, 1, endRow - startRow + 1, 4).clearContent();
  cashSheet.getRange("B1").clearContent();
  cashSheet.getRange("B2").setValue(0);

  refreshAnalytics();

  ui.alert("Возврат выполнен");
}

// -------------------------
// АНАЛИТИКА
// -------------------------

function refreshAnalytics() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const analyticsSheet = ss.getSheetByName("Аналитика");
  const salesSheet = ss.getSheetByName("Продажи");
  const expensesSheet = ss.getSheetByName("Расходы");
  const productsSheet = ss.getSheetByName("Товары");

  if (!analyticsSheet || !salesSheet || !expensesSheet || !productsSheet) {
    throw new Error("Не найден один из листов: Аналитика / Продажи / Расходы / Товары");
  }

  const salesData = salesSheet.getDataRange().getValues();
  const expensesData = expensesSheet.getDataRange().getValues();
  const productsData = productsSheet.getDataRange().getValues();

  const today = new Date();
  const todayStr = formatDateOnly(today);
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  let totalRevenue = 0;
  let totalCost = 0;

  let todayRevenue = 0;
  let todayCost = 0;

  let monthRevenue = 0;
  let monthCost = 0;

  const productStats = {};
  const stockRows = [];

  // Продажи
  // A дата | B штрихкод | C товар | D кол-во | E цена продажи | F закупочная цена
  // G сумма продажи | H себестоимость | I прибыль | J чек
  for (let i = 1; i < salesData.length; i++) {
    const row = salesData[i];
    const saleDate = row[0];
    const productName = row[2];
    const qty = Number(row[3]) || 0;
    const saleTotal = Number(row[6]) || 0;
    const costTotal = Number(row[7]) || 0;

    if (!saleDate || !productName || qty === 0) continue;

    totalRevenue += saleTotal;
    totalCost += costTotal;

    const saleDateObj = new Date(saleDate);
    const saleDateStr = formatDateOnly(saleDateObj);

    if (saleDateStr === todayStr) {
      todayRevenue += saleTotal;
      todayCost += costTotal;
    }

    if (
      saleDateObj.getMonth() === currentMonth &&
      saleDateObj.getFullYear() === currentYear
    ) {
      monthRevenue += saleTotal;
      monthCost += costTotal;

      if (!productStats[productName]) {
        productStats[productName] = 0;
      }
      productStats[productName] += qty;
    }
  }

  // Расходы
  // A дата | B описание | C сумма | D категория | E способ оплаты | F комментарий | G expenseId
  let totalExpenses = 0;
  for (let i = 1; i < expensesData.length; i++) {
    const row = expensesData[i];
    const amount = Number(row[2]) || 0;
    if (amount > 0) {
      totalExpenses += amount;
    }
  }

  const grossProfit = totalRevenue - totalCost;
  const netProfit = grossProfit - totalExpenses;

  const todayProfit = todayRevenue - todayCost;
  const monthProfit = monthRevenue - monthCost;

  // ===== ОСНОВНЫЕ БЛОКИ =====
  analyticsSheet.getRange("B1:B5").setValues([
    [totalRevenue],
    [totalCost],
    [grossProfit],
    [totalExpenses],
    [netProfit]
  ]);

  analyticsSheet.getRange("B8:B10").setValues([
    [todayRevenue],
    [todayCost],
    [todayProfit]
  ]);

  analyticsSheet.getRange("B13:B15").setValues([
    [monthRevenue],
    [monthCost],
    [monthProfit]
  ]);

  // ===== ЗАГОЛОВКИ =====
  analyticsSheet.getRange("A17:B17").merge().setValue("ТОП товары");
  analyticsSheet.getRange("A17:B17")
    .setHorizontalAlignment("center")
    .setFontWeight("bold");

  analyticsSheet.getRange("A18:B18").setValues([["Товар", "Кол-во продано"]]);

  // Правая часть (остатки)
  analyticsSheet.getRange("D17:H17").merge().setValue("Остаток ≤ 5");
  analyticsSheet.getRange("D17:H17")
    .setHorizontalAlignment("center")
    .setFontWeight("bold");

  analyticsSheet.getRange("D18:H18").setValues([[
    "Название товара",
    "Себестоимость",
    "Цена продажи",
    "Остаток",
    "Статус"
  ]]);

  // ===== ОЧИСТКА =====
  analyticsSheet.getRange("A19:B100").clearContent();
  analyticsSheet.getRange("D19:H100").clearContent();

  // ===== ЛЕВАЯ ТАБЛИЦА: ТОП ПРОДАННЫХ =====
  const topProducts = Object.entries(productStats)
    .filter(([_, qty]) => qty > 0)
    .sort((a, b) => b[1] - a[1]);

  if (topProducts.length > 0) {
    const topProductsData = topProducts.map(([name, qty]) => [name, qty]);
    analyticsSheet.getRange(19, 1, topProductsData.length, 2).setValues(topProductsData);
  }

  // ===== ПРАВАЯ ТАБЛИЦА: ТОЛЬКО ТОВАРЫ С ОСТАТКОМ <= 5 =====
  for (let i = 1; i < productsData.length; i++) {
    const row = productsData[i];

    const productName = row[2];
    const costPrice = Number(row[3]) || 0;
    const salePrice = Number(row[4]) || 0;
    const stock = Number(row[5]) || 0;

    if (!productName) continue;

    if (stock <= 5) {
      const status = stock <= 0 ? "Нет в наличии" : "Заканчивается";

      stockRows.push([
        productName,
        costPrice,
        salePrice,
        stock,
        status
      ]);
    }
  }

  // сначала нулевые, потом 1..5
  stockRows.sort((a, b) => a[3] - b[3]);

  if (stockRows.length > 0) {
    analyticsSheet.getRange(19, 4, stockRows.length, 5).setValues(stockRows);
  }
}

function formatDateOnly(date) {
  return Utilities.formatDate(new Date(date), Session.getScriptTimeZone(), "yyyy-MM-dd");
}

// -------------------------
// СТИЛИ КАССЫ
// -------------------------

function stylePOS() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Касса");

  sheet.clearFormats();

  sheet.getRange("A1").setValue("Штрихкод");
  sheet.getRange("A2").setValue("ИТОГ");

  sheet.getRange("A1:B2")
    .setFontSize(20)
    .setFontWeight("bold")
    .setHorizontalAlignment("center");

  // Поле сканера
  sheet.getRange("B1")
    .setBackground("#fff2cc")
    .setFontSize(22)
    .setBorder(true, true, true, true, true, true);

  // Итог
  sheet.getRange("B2")
    .setBackground("#d9ead3")
    .setFontSize(26)
    .setFontWeight("bold")
    .setBorder(true, true, true, true, true, true);

  // Таблица
  sheet.getRange("A4").setValue("Товар");
  sheet.getRange("B4").setValue("Кол-во");
  sheet.getRange("C4").setValue("Цена");
  sheet.getRange("D4").setValue("Сумма");

  sheet.getRange("A4:D4")
    .setFontSize(16)
    .setFontWeight("bold")
    .setBackground("#eeeeee")
    .setHorizontalAlignment("center");

  sheet.setColumnWidth(1, 280);
  sheet.setColumnWidth(2, 100);
  sheet.setColumnWidth(3, 120);
  sheet.setColumnWidth(4, 140);

  for (let i = 5; i <= 20; i++) {
    sheet.setRowHeight(i, 45);
  }

  sheet.getRange("A5:D20")
    .setFontSize(16)
    .setHorizontalAlignment("center");

  sheet.getRange("A5:A20")
    .setHorizontalAlignment("left");

  sheet.getRange("A4:D20")
    .setBorder(true, true, true, true, true, true);

  sheet.setFrozenRows(2);
}

function stylePOSV2() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Касса");

  sheet.clearFormats();
  sheet.getRange("A1:H20").breakApart();

  sheet.setColumnWidth(1, 180);
  sheet.setColumnWidth(2, 140);
  sheet.setColumnWidth(3, 140);
  sheet.setColumnWidth(4, 140);
  sheet.setColumnWidth(5, 40);
  sheet.setColumnWidth(6, 140);
  sheet.setColumnWidth(7, 140);
  sheet.setColumnWidth(8, 140);

  sheet.getRange("A1").setValue("СКАНИРОВАНИЕ");
  sheet.getRange("A2").setValue("ИТОГО");

  sheet.getRange("B1:D1").merge();
  sheet.getRange("B2:D2").merge();

  sheet.getRange("A1:A2")
    .setFontSize(18)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle");

  sheet.getRange("B1:D1")
    .setBackground("#fff2cc")
    .setFontSize(22)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true);

  sheet.getRange("B2:D2")
    .setBackground("#d9ead3")
    .setFontSize(28)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true);

  sheet.getRange("A1:A2")
    .setBackground("#f3f3f3")
    .setBorder(true, true, true, true, true, true);

  sheet.setRowHeight(1, 55);
  sheet.setRowHeight(2, 60);
  sheet.setRowHeight(3, 18);

  sheet.getRange("A4").setValue("Товар");
  sheet.getRange("B4").setValue("Кол-во");
  sheet.getRange("C4").setValue("Цена");
  sheet.getRange("D4").setValue("Сумма");

  sheet.getRange("A4:D4")
    .setFontSize(16)
    .setFontWeight("bold")
    .setBackground("#eaeaea")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true);

  for (let i = 5; i <= 20; i++) {
    sheet.setRowHeight(i, 42);
  }

  sheet.getRange("A5:D20")
    .setFontSize(15)
    .setVerticalAlignment("middle")
    .setHorizontalAlignment("center")
    .setBorder(true, true, true, true, true, true);

  sheet.getRange("A5:A20").setHorizontalAlignment("left");

  sheet.getRange("F1:H4")
    .setBackground("#fafafa")
    .setBorder(true, true, true, true, false, false);

  sheet.getRange("F1:H1").merge().setValue("ДЕЙСТВИЯ");
  sheet.getRange("F1:H1")
    .setFontSize(16)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBackground("#e8f0fe");

  sheet.setFrozenRows(4);
}

function stylePOSPro() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Касса");
  if (!sheet) return;
  const qtyValidation = SpreadsheetApp.newDataValidation()
    .requireNumberGreaterThan(0)
    .setAllowInvalid(false)
    .setHelpText("Введите количество больше 0")
    .build();

  sheet.getRange("A1:J25").breakApart();
  sheet.clearFormats();

  sheet.getRange("A1:J25").setBackground("#ffffff");
  sheet.getRange("A1:J25").setFontFamily("Arial");

  sheet.setColumnWidth(1, 190);
  sheet.setColumnWidth(2, 130);
  sheet.setColumnWidth(3, 130);
  sheet.setColumnWidth(4, 140);
  sheet.setColumnWidth(5, 30);
  sheet.setColumnWidth(6, 140);
  sheet.setColumnWidth(7, 140);
  sheet.setColumnWidth(8, 140);
  sheet.setColumnWidth(9, 120);
  sheet.setColumnWidth(10, 120);

  sheet.setRowHeight(1, 55);
  sheet.setRowHeight(2, 60);
  sheet.setRowHeight(3, 18);
  sheet.setRowHeight(4, 38);

  for (let i = 5; i <= 20; i++) {
    sheet.setRowHeight(i, 42);
  }

  sheet.getRange("A1").setValue("СКАНИРОВАНИЕ");
  sheet.getRange("A1").setNote("Сканируй штрихкод сюда. Фокус возвращается автоматически.");
  sheet.getRange("A2").setValue("ИТОГО");

  sheet.getRange("B1:D1").merge();
  sheet.getRange("B2:D2").merge();

  sheet.getRange("A1:A2")
    .setBackground("#f3f3f3")
    .setFontSize(18)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#d0d0d0", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.getRange("B1:D1")
    .setBackground("#fff2cc")
    .setFontSize(22)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#c9b458", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.getRange("B2:D2")
    .setBackground("#d9ead3")
    .setFontSize(28)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#93c47d", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.getRange("F1:H1").merge().setValue("ДЕЙСТВИЯ");
  sheet.getRange("F2:H3").merge().setValue("ЗДЕСЬ КНОПКА\nОПЛАТА");

  sheet.getRange("F1:H1")
    .setBackground("#e8f0fe")
    .setFontSize(16)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#9fc5e8", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.getRange("F2:H3")
    .setBackground("#fff2cc")
    .setFontSize(18)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#f1c232", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.getRange("F4:H4").merge().setValue("Перетащи сюда рисунок-кнопку ОПЛАТА");
  sheet.getRange("F4:H4")
    .setFontSize(10)
    .setFontColor("#666666")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle");

  sheet.getRange("A4").setValue("Товар");
  sheet.getRange("B4").setValue("Кол-во ✎");
  sheet.getRange("C4").setValue("Цена");
  sheet.getRange("D4").setValue("Сумма");

  sheet.getRange("A4:D4")
    .setBackground("#eaeaea")
    .setFontSize(16)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#b7b7b7", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.getRange("A5:D20")
    .setFontSize(15)
    .setVerticalAlignment("middle")
    .setHorizontalAlignment("center")
    .setBorder(true, true, true, true, true, true, "#d9d9d9", SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange("A5:A20").setHorizontalAlignment("left");
  sheet.getRange("A5:D20").setBackground("#ffffff");
  sheet.getRange("B5:B20")
    .setBackground("#fff9e6")
    .setFontWeight("bold")
    .setBorder(true, true, true, true, true, true, "#f1c232", SpreadsheetApp.BorderStyle.SOLID_MEDIUM)
    .setDataValidation(qtyValidation)
    .setNumberFormat("#,##0.##");
  sheet.getRange("D5:D20").setNumberFormat("#,##0");
  sheet.getRange("B2").setNumberFormat("#,##0");

  sheet.getRange("E1:E20").setBackground("#ffffff");

  sheet.getRange("F6:H8").merge().setValue("ОЧИСТИТЬ");
  sheet.getRange("F9:H11").merge().setValue("УДАЛИТЬ\nПОСЛЕДНЮЮ");

  sheet.getRange("F6:H8")
    .setBackground("#f4cccc")
    .setFontSize(16)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#e06666", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.getRange("F9:H11")
    .setBackground("#d9d2e9")
    .setFontSize(15)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#8e7cc3", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.setFrozenRows(4);
  setupProtection();
}

function compactPOSView() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Касса");
  if (!sheet) return;

  const maxCols = sheet.getMaxColumns();
  const maxRows = sheet.getMaxRows();

  if (maxCols > 8) {
    sheet.hideColumns(9, maxCols - 8);
  }

  if (maxRows > 25) {
    sheet.hideRows(26, maxRows - 25);
  }
}

// -------------------------
// СТИЛИ ДРУГИХ ЛИСТОВ
// -------------------------

function styleAllSheets() {
  styleProducts();
  styleSales();
  styleExpenses();
  styleAnalyticsCurrent();
}

function styleProducts() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Товары");
  if (!sheet) return;

  sheet.clearFormats();
  sheet.getRange("A1:H1000").setBackground("#ffffff").setFontFamily("Arial");

  sheet.getRange("G1").setValue("Тип");
  sheet.getRange("H1").setValue("Единица");

  sheet.getRange("A1:H1")
    .setFontSize(15)
    .setFontWeight("bold")
    .setFontColor("#ffffff")
    .setBackground("#3d5a80")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#2b3e56", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.setColumnWidth(1, 70);
  sheet.setColumnWidth(2, 190);
  sheet.setColumnWidth(3, 300);
  sheet.setColumnWidth(4, 130);
  sheet.setColumnWidth(5, 130);
  sheet.setColumnWidth(6, 110);
  sheet.setColumnWidth(7, 120);
  sheet.setColumnWidth(8, 90);

  sheet.setRowHeight(1, 34);

  sheet.getRange("A2:H1000")
    .setFontSize(12)
    .setVerticalAlignment("middle")
    .setHorizontalAlignment("center")
    .setBorder(true, true, true, true, true, true, "#d9dee7", SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange("A2:A1000")
    .setBackground("#f8fafc");

  sheet.getRange("B2:B1000")
    .setBackground("#f7fbff");

  sheet.getRange("C2:C1000")
    .setHorizontalAlignment("left")
    .setBackground("#fcfcfc");

  sheet.getRange("D2:E1000")
    .setBackground("#fff8e7");

  sheet.getRange("F2:F1000")
    .setBackground("#eef7ee")
    .setFontWeight("bold");

  sheet.getRange("G2:G1000")
    .setBackground("#f0f4ff");

  sheet.getRange("H2:H1000")
    .setBackground("#f7f7f7");

  const productTypeRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["штучный", "весовой"], true)
    .setAllowInvalid(false)
    .build();

  const unitRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["шт", "кг", "г", "л"], true)
    .setAllowInvalid(false)
    .build();

  sheet.getRange("G2:G1000").setDataValidation(productTypeRule);
  sheet.getRange("H2:H1000").setDataValidation(unitRule);

  const names = sheet.getRange("C2:C1000").getValues();
  const types = sheet.getRange("G2:G1000").getValues();
  const units = sheet.getRange("H2:H1000").getValues();

  for (let i = 0; i < names.length; i++) {
    if (String(names[i][0] || "").trim() !== "" && String(types[i][0] || "").trim() === "") {
      types[i][0] = "штучный";
      units[i][0] = "шт";
    }
  }

  sheet.getRange("G2:G1000").setValues(types);
  sheet.getRange("H2:H1000").setValues(units);

  for (let row = 2; row <= 1000; row++) {
    sheet.setRowHeight(row, 28);
  }

  sheet.setFrozenRows(1);
}

function styleSales() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Продажи");
  if (!sheet) return;

  sheet.clearFormats();
  sheet.getRange("A1:J1000").setBackground("#ffffff").setFontFamily("Arial");

  sheet.getRange("A1:J1")
    .setFontSize(15)
    .setFontWeight("bold")
    .setFontColor("#ffffff")
    .setBackground("#6c5b7b")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#4d4158", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.setColumnWidth(1, 180); // Дата
  sheet.setColumnWidth(2, 180); // Штрихкод
  sheet.setColumnWidth(3, 280); // Товар
  sheet.setColumnWidth(4, 95);  // Кол-во
  sheet.setColumnWidth(5, 130); // Цена продажи
  sheet.setColumnWidth(6, 140); // Закупочная цена
  sheet.setColumnWidth(7, 145); // Сумма продажи
  sheet.setColumnWidth(8, 145); // Себестоимость
  sheet.setColumnWidth(9, 130); // Прибыль
  sheet.setColumnWidth(10, 140); // Чек

  sheet.setRowHeight(1, 34);

  sheet.getRange("A2:J1000")
    .setFontSize(12)
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#ddd6e5", SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange("A2:A1000")
    .setBackground("#f8fafc");

  sheet.getRange("B2:B1000")
    .setBackground("#faf7fc");

  sheet.getRange("C2:C1000")
    .setHorizontalAlignment("left")
    .setBackground("#fcfcfc");

  sheet.getRange("D2:D1000")
    .setBackground("#f7f7f7")
    .setFontWeight("bold");

  sheet.getRange("E2:G1000")
    .setBackground("#fff7e8");

  sheet.getRange("H2:H1000")
    .setBackground("#fcefe8");

  sheet.getRange("I2:I1000")
    .setBackground("#eef7ee")
    .setFontWeight("bold");

  sheet.getRange("J2:J1000")
    .setBackground("#f4f1f8");

  for (let row = 2; row <= 1000; row++) {
    sheet.setRowHeight(row, 28);
  }

  sheet.setFrozenRows(1);
}

function styleExpenses() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Расходы");
  if (!sheet) return;

  sheet.clearFormats();
  sheet.getRange("A1:J1000").breakApart();
  sheet.getRange("A1:J1000").setBackground("#ffffff").setFontFamily("Arial");
  sheet.getRange("J2:J6").clearDataValidations();

  sheet.getRange("A1:G1")
    .setFontSize(15)
    .setFontWeight("bold")
    .setFontColor("#ffffff")
    .setBackground("#d97706")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#b45309", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.getRange("A1").setValue("Дата");
  sheet.getRange("B1").setValue("Описание");
  sheet.getRange("C1").setValue("Сумма");
  sheet.getRange("D1").setValue("Категория");
  sheet.getRange("E1").setValue("Оплата");
  sheet.getRange("F1").setValue("Комментарий");
  sheet.getRange("G1").setValue("ID");

  sheet.setColumnWidth(1, 150);
  sheet.setColumnWidth(2, 280);
  sheet.setColumnWidth(3, 120);
  sheet.setColumnWidth(4, 150);
  sheet.setColumnWidth(5, 130);
  sheet.setColumnWidth(6, 220);
  sheet.setColumnWidth(7, 170);
  sheet.setColumnWidth(8, 30);
  sheet.setColumnWidth(9, 130);
  sheet.setColumnWidth(10, 180);

  sheet.setRowHeight(1, 34);

  sheet.getRange("A2:G1000")
    .setFontSize(12)
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#eadfd3", SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange("A2:A1000")
    .setBackground("#fffaf5");

  sheet.getRange("B2:B1000")
    .setHorizontalAlignment("left")
    .setBackground("#fffdf9");

  sheet.getRange("C2:C1000")
    .setBackground("#fff7e8")
    .setFontWeight("bold");

  sheet.getRange("D2:E1000")
    .setBackground("#fff4e6");

  sheet.getRange("F2:F1000")
    .setHorizontalAlignment("left")
    .setBackground("#fcfcfc");

  sheet.getRange("G2:G1000")
    .setBackground("#f8f4ee");

  for (let row = 2; row <= 1000; row++) {
    sheet.setRowHeight(row, 28);
  }

  sheet.getRange("I1:J1").merge().setValue("НОВЫЙ РАСХОД");
  sheet.getRange("I1:J1")
    .setBackground("#7c2d12")
    .setFontColor("#ffffff")
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#7c2d12", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

  sheet.getRange("I2").setValue("Описание");
  sheet.getRange("I3").setValue("Сумма");
  sheet.getRange("I4").setValue("Категория");
  sheet.getRange("I5").setValue("Оплата");
  sheet.getRange("I6").setValue("Комментарий");
  sheet.getRange("I7:J7").clearContent().clearFormat().clearDataValidations();

  sheet.getRange("I2:I6")
    .setBackground("#fdebd3")
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#e5c9aa", SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange("J2:J6")
    .setBackground("#fffdf9")
    .setHorizontalAlignment("left")
    .setVerticalAlignment("middle")
    .setBorder(true, true, true, true, true, true, "#e5c9aa", SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange("C2:C1000").setNumberFormat("#,##0.00");
  sheet.getRange("J3").setNumberFormat("#,##0.00");

  const categoryRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["Аренда", "Закупка", "Доставка", "Зарплата", "Хозрасходы", "Реклама", "Электричество", "Газ", "Прочее"], true)
    .setAllowInvalid(false)
    .build();

  const paymentRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["Наличные", "Карта", "Перевод"], true)
    .setAllowInvalid(false)
    .build();

  sheet.getRange("J4").setDataValidation(categoryRule);
  sheet.getRange("J5").setDataValidation(paymentRule);
  sheet.getRange("I8:J9").breakApart().clearContent().clearFormat();

  sheet.setFrozenRows(1);
}

function addExpense() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Расходы");

  if (!sheet) {
    SpreadsheetApp.getUi().alert("Ошибка: лист Расходы не найден");
    return;
  }

  const description = String(sheet.getRange("J2").getValue() || "").trim();
  const amount = Number(sheet.getRange("J3").getValue()) || 0;
  const category = String(sheet.getRange("J4").getValue() || "").trim();
  const paymentMethod = String(sheet.getRange("J5").getValue() || "").trim();
  const comment = String(sheet.getRange("J6").getValue() || "").trim();
  const expenseDate = new Date();

  if (!description) {
    SpreadsheetApp.getUi().alert("Введите описание расхода");
    return;
  }

  if (amount <= 0) {
    SpreadsheetApp.getUi().alert("Введите корректную сумму");
    return;
  }

  if (!category) {
    SpreadsheetApp.getUi().alert("Выберите категорию");
    return;
  }

  if (!paymentMethod) {
    SpreadsheetApp.getUi().alert("Выберите способ оплаты");
    return;
  }

  const expenseId = "EXP-" + new Date().getTime();
  const dateColumnValues = sheet.getRange("A:A").getValues();
  let appendRow = 2;

  for (let i = dateColumnValues.length - 1; i >= 1; i--) {
    if (String(dateColumnValues[i][0] || "").trim() !== "") {
      appendRow = i + 2;
      break;
    }
  }

  sheet.getRange(appendRow, 1, 1, 7).setValues([[
    expenseDate,
    description,
    amount,
    category,
    paymentMethod,
    comment,
    expenseId
  ]]);

  sheet.getRange("J2:J6").clearContent();
  refreshAnalytics();

  SpreadsheetApp.getUi().alert("Расход добавлен");
}

// -------------------------
// СТИЛЬ АНАЛИТИКИ ПОД ТЕКУЩИЙ МАКЕТ
// -------------------------

function styleAnalyticsCurrent() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Аналитика");
  if (!sheet) return;

  sheet.clearFormats();
  sheet.getRange("A1:L40").breakApart();
  sheet.getRange("A1:L40").setFontFamily("Arial").setBackground("#ffffff");

  sheet.setColumnWidth(1, 230); // A
  sheet.setColumnWidth(2, 170); // B
  sheet.setColumnWidth(3, 40);  // C
  sheet.setColumnWidth(4, 230); // D
  sheet.setColumnWidth(5, 120); // E
  sheet.setColumnWidth(6, 120); // F
  sheet.setColumnWidth(7, 100); // G
  sheet.setColumnWidth(8, 150); // H

  // Верхний блок
  sheet.getRange("A1:B5")
    .setBorder(true, true, true, true, true, true)
    .setFontSize(14);

  sheet.getRange("A1:A5")
    .setBackground("#d9e7f7")
    .setFontWeight("bold");

  sheet.getRange("B1:B5")
    .setBackground("#f3f3f3")
    .setFontWeight("bold")
    .setFontSize(18)
    .setHorizontalAlignment("center");

  // За сегодня
  sheet.getRange("A7:B10")
    .setBorder(true, true, true, true, true, true)
    .setFontSize(14);

  sheet.getRange("A7")
    .setBackground("#fce5cd")
    .setFontWeight("bold");

  sheet.getRange("A8:A10")
    .setBackground("#f9f9f9")
    .setFontWeight("bold");

  sheet.getRange("B8:B10")
    .setBackground("#f3f3f3")
    .setFontWeight("bold")
    .setFontSize(16)
    .setHorizontalAlignment("center");

  // За месяц
  sheet.getRange("A12:B15")
    .setBorder(true, true, true, true, true, true)
    .setFontSize(14);

  sheet.getRange("A12")
    .setBackground("#d9ead3")
    .setFontWeight("bold");

  sheet.getRange("A13:A15")
    .setBackground("#f9f9f9")
    .setFontWeight("bold");

  sheet.getRange("B13:B15")
    .setBackground("#f3f3f3")
    .setFontWeight("bold")
    .setFontSize(16)
    .setHorizontalAlignment("center");

  // Левая таблица
  sheet.getRange("A17:B40")
    .setBorder(true, true, true, true, true, true)
    .setFontSize(12);

  sheet.getRange("A17:B17")
    .setBackground("#d9e1f2")
    .setFontWeight("bold")
    .setFontSize(13)
    .setHorizontalAlignment("center");

  sheet.getRange("A18:B18")
    .setBackground("#eeeeee")
    .setFontWeight("bold")
    .setHorizontalAlignment("center");

  sheet.getRange("A19:A40").setHorizontalAlignment("left");
  sheet.getRange("B19:B40").setHorizontalAlignment("center");

  // Правая таблица
  sheet.getRange("D17:H40")
    .setBorder(true, true, true, true, true, true)
    .setFontSize(12);

  sheet.getRange("D17:H17")
    .setBackground("#fce5cd")
    .setFontWeight("bold")
    .setFontSize(13)
    .setHorizontalAlignment("center");

  sheet.getRange("D18:H18")
    .setBackground("#eeeeee")
    .setFontWeight("bold")
    .setHorizontalAlignment("center");

  sheet.getRange("D19:D40").setHorizontalAlignment("left");
  sheet.getRange("E19:H40").setHorizontalAlignment("center");
}

function styleDashboard() {
  styleAnalyticsCurrent();
}

function createTriggers() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === "onSelectionChange") {
      ScriptApp.deleteTrigger(t);
    }
  });

  ScriptApp.newTrigger("onSelectionChange")
    .forSpreadsheet(ss)
    .onSelectionChange()
    .create();
}

function setupProtection() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Касса");

  sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE)
    .forEach(p => p.remove());
  sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET)
    .forEach(p => p.remove());

  const protection = sheet.protect().setDescription("POS защита");

  protection.setUnprotectedRanges([
    sheet.getRange("B1"),
    sheet.getRange("B5:B20"),
  ]);
}

function doGet(e) {
  const page = e && e.parameter && e.parameter.page
    ? String(e.parameter.page).toLowerCase()
    : "index";
  const allowedPages = {
    index: "index",
    pos: "pos",
    products: "products",
    sales: "sales",
    expenses: "expenses",
    analytics: "analytics"
  };
  const fileName = allowedPages[page] || "index";

  return HtmlService.createHtmlOutputFromFile(fileName)
    .setTitle('POS Касса')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function webGetPageHtml(page) {
  const allowedPages = {
    pos: "pos",
    products: "products",
    sales: "sales",
    expenses: "expenses",
    analytics: "analytics"
  };
  const fileName = allowedPages[String(page || "").toLowerCase()];
  if (!fileName) {
    throw new Error("Неизвестная страница: " + page);
  }

  return HtmlService.createHtmlOutputFromFile(fileName).getContent();
}

function webAddProduct(barcode, qty) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const cashSheet = ss.getSheetByName("Касса");
    const productsSheet = ss.getSheetByName("Товары");
    const normalizedBarcode = String(barcode || "").trim();
    const providedQty = Number(qty);

    if (!normalizedBarcode) {
      return buildWebResponse(false, null, "Пустой штрихкод");
    }

    const productsData = productsSheet.getDataRange().getValues();
    let foundProduct = null;

    for (let i = 1; i < productsData.length; i++) {
      const row = productsData[i];
      const rowBarcode = String(row[1] || "").trim();
      const stock = Number(row[5]) || 0;

      if (rowBarcode === normalizedBarcode) {
        if (stock <= 0) {
          return buildWebResponse(false, null, "Товар найден, но остаток = 0");
        }

        foundProduct = {
          barcode: rowBarcode,
          name: row[2],
          purchasePrice: Number(row[3]) || 0,
          salePrice: Number(row[4]) || 0,
          productType: String(row[6] || "").trim().toLowerCase(),
          unit: String(row[7] || "").trim(),
          lowStock: stock <= 5
        };
        break;
      }
    }

    if (!foundProduct) {
      return buildWebResponse(false, null, "Товар со штрихкодом " + normalizedBarcode + " не найден");
    }

    let targetQty = 1;
    if (!isNaN(providedQty) && providedQty > 0) {
      targetQty = providedQty;
    }

    const startRow = 5;
    const endRow = 20;
    const cartRange = cashSheet.getRange(startRow, 1, endRow - startRow + 1, 4);
    const cartData = cartRange.getValues();

    let existingIndex = -1;
    let targetIndex = -1;

    for (let i = 0; i < cartData.length; i++) {
      if (cartData[i][0] === foundProduct.name) {
        existingIndex = i;
        break;
      }
    }

    if (existingIndex !== -1) {
      const currentQty = Number(cartData[existingIndex][1]) || 0;
      const newQty = currentQty + targetQty;
      cartData[existingIndex][1] = newQty;
      cartData[existingIndex][2] = foundProduct.salePrice;
      cartData[existingIndex][3] = newQty * foundProduct.salePrice;
      targetIndex = existingIndex;
    } else {
      for (let i = 0; i < cartData.length; i++) {
        if (cartData[i][0] === "") {
          targetIndex = i;
          break;
        }
      }

      if (targetIndex === -1) {
        return buildWebResponse(false, null, "Корзина заполнена");
      }

      cartData[targetIndex] = [
        foundProduct.name,
        targetQty,
        foundProduct.salePrice,
        targetQty * foundProduct.salePrice
      ];
    }

    cartRange.setValues(cartData);
    const total = updateTotalWeb_();
    const cart = getCartSnapshot_(cashSheet, productsData, total);

    return buildWebResponse(true, {
      cart: cart,
      name: foundProduct.name,
      productType: foundProduct.productType === "весовой" ? "весовой" : "штучный",
      unit: foundProduct.unit || (foundProduct.productType === "весовой" ? "кг" : "шт"),
      rowIndex: startRow + targetIndex,
      warning: foundProduct.lowStock ? "Товар заканчивается: " + foundProduct.name : ""
    }, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webCompleteSale() {
  return processWebSale_(false);
}

function webReturnSale() {
  return processWebSale_(true);
}

function invalidateCache() {
  const cache = CacheService.getScriptCache();
  cache.removeAll(["products", "sales", "expenses", "analytics"]);
}

function paginateItems_(items, page, pageSize) {
  const safePage = Math.max(Number(page) || 1, 1);
  const safePageSize = Math.max(Number(pageSize) || 50, 1);
  const start = (safePage - 1) * safePageSize;

  return {
    items: items.slice(start, start + safePageSize),
    total: items.length,
    page: safePage,
    pageSize: safePageSize
  };
}

function webClearCart() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const cashSheet = ss.getSheetByName("Касса");
    const startRow = 5;
    const endRow = 20;

    cashSheet.getRange(startRow, 1, endRow - startRow + 1, 4).clearContent();
    cashSheet.getRange("B1").clearContent();
    cashSheet.getRange("B2").setValue(0);

    return buildWebResponse(true, {
      cart: getCartSnapshot_(cashSheet)
    }, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webRemoveItem(index) {
  try {
    const itemIndex = Number(index);
    if (isNaN(itemIndex) || itemIndex < 0) {
      return buildWebResponse(false, null, "Некорректный индекс товара");
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const cashSheet = ss.getSheetByName("Касса");
    const startRow = 5;
    const endRow = 20;
    const rowsCount = endRow - startRow + 1;
    const cartRange = cashSheet.getRange(startRow, 1, rowsCount, 4);
    const cartData = cartRange.getValues();

    if (itemIndex >= rowsCount || String(cartData[itemIndex][0] || "").trim() === "") {
      return buildWebResponse(false, null, "Товар не найден в корзине");
    }

    for (let i = itemIndex; i < rowsCount - 1; i++) {
      cartData[i] = cartData[i + 1];
    }

    cartData[rowsCount - 1] = ["", "", "", ""];
    cartRange.setValues(cartData);
    const total = updateTotalWeb_();

    return buildWebResponse(true, {
      cart: getCartSnapshot_(cashSheet, null, total)
    }, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webGetCart() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const cashSheet = ss.getSheetByName("Касса");
    return buildWebResponse(true, getCartSnapshot_(cashSheet), "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webGetTodayStats() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const salesSheet = ss.getSheetByName("Продажи");
    const salesData = salesSheet.getDataRange().getValues();
    const todayStr = formatDateOnly(new Date());
    const checks = {};
    let revenue = 0;

    for (let i = 1; i < salesData.length; i++) {
      const row = salesData[i];
      const saleDate = row[0];
      const saleId = row[9];
      const saleTotal = Number(row[6]) || 0;
      if (!saleDate || !saleId) continue;

      if (formatDateOnly(saleDate) === todayStr) {
        checks[saleId] = true;
        revenue += saleTotal;
      }
    }

    return buildWebResponse(true, {
      checks: Object.keys(checks).length,
      revenue: revenue
    }, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function buildWebResponse(success, data, error) {
  return {
    success: success,
    data: data || null,
    error: error || ""
  };
}

function updateTotalWeb_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cashSheet = ss.getSheetByName("Касса");
  const startRow = 5;
  const endRow = 20;
  const sums = cashSheet.getRange(startRow, 4, endRow - startRow + 1, 1).getValues();
  let total = 0;

  for (let i = 0; i < sums.length; i++) {
    total += Number(sums[i][0]) || 0;
  }

  cashSheet.getRange("B2").setValue(total);
  return total;
}

function getCartSnapshot_(cashSheet, productsData, knownTotal) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const targetCashSheet = cashSheet || ss.getSheetByName("Касса");
  const startRow = 5;
  const endRow = 20;
  const cartData = targetCashSheet.getRange(startRow, 1, endRow - startRow + 1, 4).getValues();
  const productRows = productsData || ss.getSheetByName("Товары").getDataRange().getValues();
  const productMetaByName = {};
  const items = [];

  for (let i = 1; i < productRows.length; i++) {
    const row = productRows[i];
    const name = row[2];
    if (name && !productMetaByName[name]) {
      productMetaByName[name] = {
        productType: String(row[6] || "").trim().toLowerCase(),
        unit: String(row[7] || "").trim()
      };
    }
  }

  let total = knownTotal;
  if (total === undefined || total === null) {
    total = 0;
  }

  for (let i = 0; i < cartData.length; i++) {
    const row = cartData[i];
    const name = String(row[0] || "").trim();
    if (!name) continue;

    const qty = Number(row[1]) || 0;
    const price = Number(row[2]) || 0;
    const sum = Number(row[3]) || 0;
    const meta = productMetaByName[name] || { productType: "штучный", unit: "шт" };

    if (knownTotal === undefined || knownTotal === null) {
      total += sum;
    }

    items.push({
      rowIndex: startRow + i,
      index: i,
      name: name,
      qty: qty,
      price: price,
      total: sum,
      sum: sum,
      productType: meta.productType,
      unit: meta.unit,
      subtitle: meta.productType === "весовой" ? qty + " " + (meta.unit || "кг") : ""
    });
  }

  return {
    items: items,
    grandTotal: total,
    total: total
  };
}

function processWebSale_(isReturn) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const cashSheet = ss.getSheetByName("Касса");
    const salesSheet = ss.getSheetByName("Продажи");
    const productsSheet = ss.getSheetByName("Товары");

    if (!cashSheet || !salesSheet || !productsSheet) {
      return buildWebResponse(false, null, "Ошибка: не найден один из листов");
    }

    const startRow = 5;
    const endRow = 20;
    const cartData = cashSheet.getRange(startRow, 1, endRow - startRow + 1, 4).getValues();
    const now = new Date();
    const saleId = isReturn ? "RETURN-" + new Date().getTime() : new Date().getTime();
    const productsData = productsSheet.getDataRange().getValues();
    const productIndexByName = {};
    const preparedRows = [];
    const stockRange = productsData.length > 1 ? productsSheet.getRange(2, 6, productsData.length - 1, 1) : null;
    const stockValues = stockRange ? stockRange.getValues() : [];
    let hasItems = false;

    for (let i = 1; i < productsData.length; i++) {
      const productName = productsData[i][2];
      if (productName && productIndexByName[productName] === undefined) {
        productIndexByName[productName] = i;
      }
    }

    for (let i = 0; i < cartData.length; i++) {
      const name = cartData[i][0];
      const qty = Number(cartData[i][1]) || 0;
      const salePrice = Number(cartData[i][2]) || 0;
      const saleTotal = Number(cartData[i][3]) || 0;

      if (!name || qty <= 0) continue;
      hasItems = true;

      const productDataIndex = productIndexByName[name];
      const productRow = productDataIndex !== undefined ? productsData[productDataIndex] : null;
      const productRowIndex = productDataIndex !== undefined ? productDataIndex + 1 : -1;

      if (productRowIndex === -1) {
        return buildWebResponse(false, null, "Товар не найден: " + name);
      }

      const productBarcode = String(productRow[1] || "").trim();
      const purchasePrice = Number(productRow[3]) || 0;
      const currentStock = Number(productRow[5]) || 0;

      if (!isReturn && currentStock < qty) {
        return buildWebResponse(false, null, "Недостаточно остатка: " + name);
      }

      const costTotal = purchasePrice * qty;
      const profit = saleTotal - costTotal;

      preparedRows.push([
        now,
        productBarcode,
        name,
        isReturn ? -qty : qty,
        salePrice,
        purchasePrice,
        isReturn ? -saleTotal : saleTotal,
        isReturn ? -costTotal : costTotal,
        isReturn ? -profit : profit,
        saleId
      ]);

      stockValues[productRowIndex - 2][0] = isReturn ? currentStock + qty : currentStock - qty;
    }

    if (!hasItems) {
      return buildWebResponse(false, null, "Корзина пустая");
    }

    const salesStartRow = salesSheet.getLastRow() + 1;
    salesSheet.getRange(salesStartRow, 1, preparedRows.length, 10).setValues(preparedRows);

    if (stockRange && stockValues.length > 0) {
      stockRange.setValues(stockValues);
    }

    cashSheet.getRange(startRow, 1, endRow - startRow + 1, 4).clearContent();
    cashSheet.getRange("B1").clearContent();
    cashSheet.getRange("B2").setValue(0);

    refreshAnalytics();
    invalidateCache();

    return buildWebResponse(true, {
      status: isReturn ? "Возврат выполнен" : "Продажа завершена",
      cart: getCartSnapshot_(cashSheet, productsData, 0)
    }, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webAuthenticate(password) {
  try {
    const passwords = getWebPasswords_();
    const normalizedPassword = String(password || "").trim();

    if (!normalizedPassword) {
      return buildWebResponse(false, null, "Введите пароль");
    }

    if (normalizedPassword === passwords.admin) {
      return buildWebResponse(true, {
        role: "admin",
        pages: ["pos", "products", "sales", "expenses", "analytics"]
      }, "");
    }

    if (normalizedPassword === passwords.cashier) {
      return buildWebResponse(true, {
        role: "cashier",
        pages: ["pos"]
      }, "");
    }

    return buildWebResponse(false, null, "Неверный пароль");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webGetProducts(page, pageSize) {
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get("products");
    let items;
    let fromCache = false;

    if (cached) {
      items = JSON.parse(cached);
      fromCache = true;
    } else {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sheet = ss.getSheetByName("Товары");
      const values = sheet.getDataRange().getValues();
      items = [];

      for (let i = 1; i < values.length; i++) {
        const row = values[i];
        const barcode = String(row[1] || "").trim();
        const name = String(row[2] || "").trim();
        if (!barcode && !name) continue;

        items.push({
          rowIndex: i + 1,
          barcode: barcode,
          name: name,
          purchasePrice: Number(row[3]) || 0,
          salePrice: Number(row[4]) || 0,
          stock: Number(row[5]) || 0,
          productType: String(row[6] || "").trim() || "штучный",
          unit: String(row[7] || "").trim() || "шт"
        });
      }

      cache.put("products", JSON.stringify(items), 60);
    }

    const paginated = paginateItems_(items, page, pageSize);
    return {
      success: true,
      data: paginated.items,
      total: paginated.total,
      page: paginated.page,
      pageSize: paginated.pageSize,
      fromCache: fromCache
    };
  } catch (err) {
    return { success: false, error: err.message || String(err) };
  }
}

function webAddProductItem(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName("Товары");
    const payload = normalizeProductPayload_(data);
    const appendRow = Math.max(sheet.getLastRow() + 1, 2);

    sheet.getRange(appendRow, 1, 1, 8).setValues([[
      "",
      payload.barcode,
      payload.name,
      payload.purchasePrice,
      payload.salePrice,
      payload.stock,
      payload.productType,
      payload.unit
    ]]);
    invalidateCache();

    return buildWebResponse(true, {
      rowIndex: appendRow
    }, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webUpdateProduct(rowIndex, data) {
  try {
    const targetRow = Number(rowIndex);
    if (isNaN(targetRow) || targetRow < 2) {
      return buildWebResponse(false, null, "Некорректная строка товара");
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName("Товары");
    const payload = normalizeProductPayload_(data);

    sheet.getRange(targetRow, 2, 1, 7).setValues([[
      payload.barcode,
      payload.name,
      payload.purchasePrice,
      payload.salePrice,
      payload.stock,
      payload.productType,
      payload.unit
    ]]);
    invalidateCache();

    return buildWebResponse(true, {
      rowIndex: targetRow
    }, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webDeleteProduct(rowIndex) {
  try {
    const targetRow = Number(rowIndex);
    if (isNaN(targetRow) || targetRow < 2) {
      return buildWebResponse(false, null, "Некорректная строка товара");
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName("Товары");
    sheet.deleteRow(targetRow);
    invalidateCache();

    return buildWebResponse(true, {
      rowIndex: targetRow
    }, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webGetSales(params) {
  try {
    const payload = (params && typeof params === "object" && !Array.isArray(params))
      ? params
      : { from: params, to: arguments[1] };
    const cache = CacheService.getScriptCache();
    const cached = cache.get("sales");
    let result;
    let fromCache = false;

    if (cached) {
      result = JSON.parse(cached);
      fromCache = true;
    } else {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sheet = ss.getSheetByName("Продажи");
      const data = sheet.getDataRange().getValues();
      result = [];

      for (let i = 1; i < data.length; i++) {
        const row = data[i];
        if (!row[2]) continue;

        result.push({
          rowIndex: i + 1,
          date: row[0] ? Utilities.formatDate(new Date(row[0]), Session.getScriptTimeZone(), "dd.MM.yyyy HH:mm") : "",
          rawDate: row[0] ? new Date(row[0]).getTime() : 0,
          barcode: row[1],
          name: row[2],
          qty: row[3],
          salePrice: row[4],
          purchasePrice: row[5],
          saleTotal: row[6],
          costTotal: row[7],
          profit: row[8],
          saleId: row[9]
        });
      }

      cache.put("sales", JSON.stringify(result), 60);
    }

    const dateFrom = payload && payload.from ? new Date(payload.from) : null;
    const dateTo = payload && payload.to ? new Date(payload.to) : null;
    if (dateTo) dateTo.setHours(23, 59, 59, 999);
    const filtered = result.filter(function(item) {
      const saleDate = item.rawDate ? new Date(item.rawDate) : null;
      if (!saleDate) return false;
      if (dateFrom && saleDate < dateFrom) return false;
      if (dateTo && saleDate > dateTo) return false;
      return true;
    }).map(function(item) {
      const copy = {};
      for (const key in item) copy[key] = item[key];
      delete copy.rawDate;
      return copy;
    });
    const paginated = paginateItems_(filtered, payload && payload.page, payload && payload.pageSize);

    return {
      success: true,
      data: paginated.items,
      total: paginated.total,
      page: paginated.page,
      pageSize: paginated.pageSize,
      fromCache: fromCache
    };
  } catch(e) {
    return { success: false, error: e.toString() };
  }
}

function webGetExpenses() {
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get("expenses");
    if (cached) {
      return { success: true, data: JSON.parse(cached), fromCache: true };
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName("Расходы");
    const data = sheet.getDataRange().getValues();
    const result = [];

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row[1]) continue;

      result.push({
        rowIndex: i + 1,
        date: row[0] ? Utilities.formatDate(new Date(row[0]), Session.getScriptTimeZone(), "dd.MM.yyyy") : "",
        description: row[1],
        amount: row[2],
        category: row[3],
        paymentMethod: row[4],
        comment: row[5],
        expenseId: row[6]
      });
    }

    cache.put("expenses", JSON.stringify(result), 60);
    return { success: true, data: result };
  } catch(e) {
    return { success: false, error: e.toString() };
  }
}

function webAddExpenseItem(data) {
  try {
    const payload = data || {};
    const description = String(payload.description || "").trim();
    const amount = Number(payload.amount) || 0;
    const category = String(payload.category || "").trim();
    const paymentMethod = String(payload.paymentMethod || "").trim();
    const comment = String(payload.comment || "").trim();

    if (!description) {
      return buildWebResponse(false, null, "Введите описание расхода");
    }

    if (amount <= 0) {
      return buildWebResponse(false, null, "Введите корректную сумму");
    }

    if (!category) {
      return buildWebResponse(false, null, "Выберите категорию");
    }

    if (!paymentMethod) {
      return buildWebResponse(false, null, "Выберите способ оплаты");
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName("Расходы");
    const expenseDate = new Date();
    const expenseId = "EXP-" + new Date().getTime();
    const appendRow = Math.max(sheet.getLastRow() + 1, 2);

    sheet.getRange(appendRow, 1, 1, 7).setValues([[
      expenseDate,
      description,
      amount,
      category,
      paymentMethod,
      comment,
      expenseId
    ]]);

    refreshAnalytics();
    invalidateCache();

    return buildWebResponse(true, {
      rowIndex: appendRow,
      expenseId: expenseId
    }, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webGetAnalytics() {
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get("analytics");
    if (cached) {
      return buildWebResponse(true, JSON.parse(cached), "");
    }

    refreshAnalytics();

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName("Аналитика");
    const values = sheet.getDataRange().getValues();
    const summaryValues = [];

    for (let i = 0; i < 15; i++) {
      summaryValues.push([values[i] && values[i][1]]);
    }

    const topProducts = readRowsUntilEmpty_(
      values.slice(18, 100).map(row => [row[0], row[1]]),
      0
    );
    const lowStock = readRowsUntilEmpty_(
      values.slice(18, 100).map(row => [row[3], row[4], row[5], row[6], row[7]]),
      0
    );

    const result = {
      totalRevenue: Number(summaryValues[0][0]) || 0,
      totalCost: Number(summaryValues[1][0]) || 0,
      grossProfit: Number(summaryValues[2][0]) || 0,
      totalExpenses: Number(summaryValues[3][0]) || 0,
      netProfit: Number(summaryValues[4][0]) || 0,
      todayRevenue: Number(summaryValues[7][0]) || 0,
      todayCost: Number(summaryValues[8][0]) || 0,
      todayProfit: Number(summaryValues[9][0]) || 0,
      monthRevenue: Number(summaryValues[12][0]) || 0,
      monthCost: Number(summaryValues[13][0]) || 0,
      monthProfit: Number(summaryValues[14][0]) || 0,
      topProducts: topProducts.map(row => ({
        name: row[0],
        qty: Number(row[1]) || 0
      })),
      lowStock: lowStock.map(row => ({
        name: row[0],
        costPrice: Number(row[1]) || 0,
        salePrice: Number(row[2]) || 0,
        stock: Number(row[3]) || 0,
        status: String(row[4] || "")
      }))
    };

    cache.put("analytics", JSON.stringify(result), 60);
    return buildWebResponse(true, result, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function webGetAll() {
  try {
    const productsResponse = webGetProducts(1, 100000);
    const cartResponse = webGetCart();
    const analyticsResponse = webGetAnalytics();
    const salesResponse = webGetSales({ page: 1, pageSize: 100000 });
    const expensesResponse = webGetExpenses();
    const todayStatsResponse = webGetTodayStats();
    const responses = [
      productsResponse,
      cartResponse,
      analyticsResponse,
      salesResponse,
      expensesResponse,
      todayStatsResponse
    ];

    for (let i = 0; i < responses.length; i++) {
      if (!responses[i] || !responses[i].success) {
        return buildWebResponse(false, null, responses[i] && responses[i].error ? responses[i].error : "Ошибка загрузки данных");
      }
    }

    return buildWebResponse(true, {
      products: productsResponse.data || [],
      cart: cartResponse.data || { items: [], grandTotal: 0, total: 0 },
      analytics: analyticsResponse.data || {},
      sales: salesResponse.data || [],
      expenses: expensesResponse.data || [],
      todayStats: todayStatsResponse.data || {}
    }, "");
  } catch (err) {
    return buildWebResponse(false, null, err.message || String(err));
  }
}

function getWebPasswords_() {
  const props = PropertiesService.getScriptProperties();
  let adminPassword = props.getProperty("ADMIN_PASSWORD");
  let cashierPassword = props.getProperty("CASHIER_PASSWORD");

  if (!adminPassword) {
    adminPassword = "admin123";
    props.setProperty("ADMIN_PASSWORD", adminPassword);
  }

  if (!cashierPassword) {
    cashierPassword = "1234";
    props.setProperty("CASHIER_PASSWORD", cashierPassword);
  }

  return {
    admin: adminPassword,
    cashier: cashierPassword
  };
}

function normalizeProductPayload_(data) {
  const payload = data || {};
  const product = {
    barcode: String(payload.barcode || "").trim(),
    name: String(payload.name || "").trim(),
    purchasePrice: Number(payload.purchasePrice) || 0,
    salePrice: Number(payload.salePrice) || 0,
    stock: Number(payload.stock) || 0,
    productType: String(payload.productType || "штучный").trim() || "штучный",
    unit: String(payload.unit || "шт").trim() || "шт"
  };

  if (!product.barcode) {
    throw new Error("Введите штрихкод");
  }

  if (!product.name) {
    throw new Error("Введите название товара");
  }

  return product;
}

function parseDateParam_(value, endOfDay) {
  const normalized = String(value || "").trim();
  if (!normalized) return null;

  const date = new Date(normalized);
  if (isNaN(date.getTime())) return null;

  if (endOfDay) {
    date.setHours(23, 59, 59, 999);
  } else {
    date.setHours(0, 0, 0, 0);
  }

  return date;
}

function readRowsUntilEmpty_(rows, keyIndex) {
  const result = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (String(row[keyIndex] || "").trim() === "") continue;
    result.push(row);
  }

  return result;
}

/**
 * Family Stock Portfolio - Google Apps Script starter
 *
 * IMPORTANT:
 * This is a lightweight internal-use starter, not a secure multi-user
 * authentication system. Do not deploy an unrestricted write endpoint for
 * sensitive financial records. Review access controls before using real data.
 *
 * Create a Google Sheet with tabs:
 *   AppData (A1 contains the JSON document)
 *   StockPrices (A: ticker, B: GOOGLEFINANCE formula result)
 *
 * This script stores the app's shared state as JSON in AppData!A1.
 * The script refreshes the ticker list and GOOGLEFINANCE formulas from the
 * transaction list, then reads available numeric quotes into data.prices.
 */

const SPREADSHEET_ID = "PASTE_YOUR_GOOGLE_SHEET_ID_HERE";
const DATA_SHEET = "AppData";

function doGet(e) {
  const callback = (e && e.parameter && e.parameter.callback) || "";
  const result = { ok: true, data: readPortfolio_() };
  const output = callback
    ? ContentService.createTextOutput(callback + "(" + JSON.stringify(result) + ");")
    : ContentService.createTextOutput(JSON.stringify(result));
  return output.setMimeType(callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (body.action !== "write" || !body.data) throw new Error("Invalid request.");
    writePortfolio_(body.data);
    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err.message || err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function readPortfolio_() {
  const sheet = getDataSheet_();
  const raw = sheet.getRange("A1").getValue();
  if (!raw) {
    const initial = {
      members: [{ id: "m1", name: "Father" }, { id: "m2", name: "Mother" }, { id: "m3", name: "Me" }],
      transactions: [],
      prices: {},
      updatedAt: new Date().toISOString()
    };
    writePortfolio_(initial);
    return initial;
  }
  const data = JSON.parse(raw);
  try {
    data.prices = refreshGoogleFinancePrices_(data);
  } catch (err) {
    data.priceWarning = String(err.message || err);
  }
  return data;
}

function refreshGoogleFinancePrices_(data) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName("StockPrices");
  if (!sheet) sheet = ss.insertSheet("StockPrices");
  sheet.getRange(1, 1, 1, 2).setValues([["Ticker", "Current price"]]);
  const tickers = [...new Set((data.transactions || []).map(t => {
    const exchange = String(t.exchange || "NSE").toUpperCase();
    const symbol = String(t.symbol || "").trim().toUpperCase();
    if (!symbol) return "";
    return exchange === "BSE" ? "BOM:" + symbol : "NSE:" + symbol;
  }).filter(Boolean))];
  const oldRows = Math.max(sheet.getLastRow() - 1, 0);
  if (oldRows) sheet.getRange(2, 1, oldRows, 2).clearContent();
  if (!tickers.length) return {};
  const rows = tickers.map((ticker, index) => [ticker, `=IFERROR(GOOGLEFINANCE(A${index + 2}, "price"), "")`]);
  sheet.getRange(2, 1, rows.length, 2).setValues(rows);
  SpreadsheetApp.flush();
  Utilities.sleep(1500);
  const values = sheet.getRange(2, 1, tickers.length, 2).getValues();
  const prices = {};
  values.forEach(row => {
    const ticker = String(row[0]);
    const price = Number(row[1]);
    if (ticker && row[1] !== "" && isFinite(price) && price > 0) {
      const parts = ticker.split(":");
      const key = parts[0] === "BOM" ? "BSE:" + parts.slice(1).join(":") : ticker;
      prices[key] = price;
    }
  });
  return prices;
}

function writePortfolio_(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    getDataSheet_().getRange("A1").setValue(JSON.stringify(data));
  } finally {
    lock.releaseLock();
  }
}

function getDataSheet_() {
  if (SPREADSHEET_ID.indexOf("PASTE_") === 0) throw new Error("Set SPREADSHEET_ID in Code.gs first.");
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(DATA_SHEET);
  if (!sheet) sheet = ss.insertSheet(DATA_SHEET);
  return sheet;
}

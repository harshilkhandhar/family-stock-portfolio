const KEY = "family-stock-portfolio-v1";

const SCRIPT_URL = import.meta.env.VITE_GOOGLE_SCRIPT_URL?.trim();
const API_KEY = import.meta.env.VITE_GOOGLE_SCRIPT_API_KEY?.trim();

// Empty portfolio. No sample data.
export function getEmptyData() {
  return {
    members: [],
    transactions: [],
    prices: {},
    updatedAt: null,
  };
}

// Temporary local storage compatibility.
// We'll remove local storage dependency from App.jsx in the next step.
export function loadLocalData() {
  return getEmptyData();
}

export function saveLocalData(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

// JSONP request for reading Google Sheets.
function jsonp(url) {
  return new Promise((resolve, reject) => {
    const callback = `portfolioCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");

    const timer = setTimeout(
      () => cleanup(new Error("Google Sheets request timed out.")),
      15000,
    );

    function cleanup(error, result) {
      clearTimeout(timer);
      delete window[callback];
      script.remove();

      error ? reject(error) : resolve(result);
    }

    window[callback] = (result) => cleanup(null, result);

    const separator = url.includes("?") ? "&" : "?";

    script.src = `${url}${separator}key=${encodeURIComponent(API_KEY)}&callback=${callback}`;

    script.onerror = () =>
      cleanup(new Error("Could not reach Google Apps Script."));

    document.body.appendChild(script);
  });
}

// Read all shared data.
export async function readSharedData() {
  if (!SCRIPT_URL || !API_KEY) {
    throw new Error("Google Sheets URL or API key is not configured.");
  }

  const result = await jsonp(SCRIPT_URL);

  if (!result?.ok || !result?.data) {
    throw new Error(result?.error || "Could not read shared data.");
  }

  return result.data;
}

// Send a write operation to Apps Script.
// Since no-cors hides the POST response, read the spreadsheet again afterward.
async function sendWriteRequest(action, data) {
  if (!SCRIPT_URL || !API_KEY) {
    throw new Error("Google Sheets URL or API key is not configured.");
  }

  await fetch(SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify({
      action,
      key: API_KEY,
      data,
    }),
  });

  await new Promise((resolve) => setTimeout(resolve, 1500));

  return readSharedData();
}

// Family member operations.
export function addFamilyMember(member) {
  return sendWriteRequest("addMember", member);
}

export function updateFamilyMember(member) {
  return sendWriteRequest("updateMember", member);
}

export function deleteFamilyMember(id) {
  return sendWriteRequest("deleteMember", { id });
}

// Transaction operations.
export function addTransaction(transaction) {
  return sendWriteRequest("addTransaction", transaction);
}

export function updateTransaction(transaction) {
  return sendWriteRequest("updateTransaction", transaction);
}

export function deleteTransaction(id) {
  return sendWriteRequest("deleteTransaction", { id });
}

export function refreshStockPrices() {
  return sendWriteRequest("refreshPrices", {});
}

// Stock price operation.
export function updateStockPrice(symbol, price) {
  return sendWriteRequest("updatePrice", {
    symbol,
    price,
  });
}

export const isSharedConfigured = Boolean(SCRIPT_URL && API_KEY);

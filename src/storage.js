import { starterData } from "./data";

const KEY = "family-stock-portfolio-v1";
const SCRIPT_URL = import.meta.env.VITE_GOOGLE_SCRIPT_URL?.trim();

export function loadLocalData() {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? JSON.parse(saved) : structuredClone(starterData);
  } catch {
    return structuredClone(starterData);
  }
}

export function saveLocalData(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

// Optional Apps Script sync. Reads use JSONP to avoid browser CORS preflight.
// Writes use a simple text/plain POST; the browser cannot read its response in
// no-cors mode, so the app re-reads the sheet after a short delay.
function jsonp(url) {
  return new Promise((resolve, reject) => {
    const callback = `portfolioCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");
    const timer = setTimeout(() => cleanup(new Error("Google Sheets request timed out.")), 15000);
    function cleanup(error, result) {
      clearTimeout(timer);
      delete window[callback];
      script.remove();
      error ? reject(error) : resolve(result);
    }
    window[callback] = (result) => cleanup(null, result);
    script.src = `${url}${url.includes("?") ? "&" : "?"}action=read&callback=${callback}`;
    script.onerror = () => cleanup(new Error("Could not reach Google Apps Script."));
    document.body.appendChild(script);
  });
}

export async function readSharedData() {
  if (!SCRIPT_URL) throw new Error("Google Apps Script URL is not configured.");
  const result = await jsonp(SCRIPT_URL);
  if (!result?.ok || !result?.data) throw new Error(result?.error || "Could not read shared data.");
  return result.data;
}

export async function writeSharedData(data) {
  if (!SCRIPT_URL) throw new Error("Google Apps Script URL is not configured.");
  await fetch(SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "write", data })
  });
  await new Promise((resolve) => setTimeout(resolve, 1200));
  return readSharedData();
}

export const isSharedConfigured = Boolean(SCRIPT_URL);

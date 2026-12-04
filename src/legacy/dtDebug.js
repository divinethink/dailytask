// dtDebug.js — অস্থায়ী ডিবাগ (রুট-কজ খোঁজার জন্য; কাজ শেষে মুছে ফেলা হবে)।
// চালু: অ্যাপের ঠিকানার শেষে ?debug=1 দিয়ে একবার খুলুন (চালু থাকে)। বন্ধ: ?debug=0।
// শুধু এই ফোনে থাকে, কোথাও কিছু পাঠায় না। চালু না থাকলে সব ফাংশন খালি (no-op)।
const KEY = "dt_debug";
let ON = false;
try {
  const q = new URLSearchParams(location.search).get("debug");
  if (q === "1") localStorage.setItem(KEY, "1");
  if (q === "0") localStorage.removeItem(KEY);
  ON = localStorage.getItem(KEY) === "1";
} catch (e) { /* ignore */ }

const T0 = typeof performance !== "undefined" ? performance.now() : 0;
const lines = [];
const seen = new Set();
const ms = () => Math.round(performance.now());

export const dtOn = () => ON;

export function dtLog(msg) {
  if (!ON) return;
  lines.push(ms() + "ms  " + msg);
  if (lines.length > 400) lines.shift();
  paint();
}
// প্রতিটা নাম শুধু প্রথমবার লেখা হয় (render বারবার হলেও লাইন বাড়ে না)।
export function dtMark(name) {
  if (!ON || seen.has(name)) return;
  seen.add(name);
  dtLog("● " + name);
}

let box = null;
let pre = null;
function paint() {
  if (!ON || typeof document === "undefined") return;
  if (!box) {
    if (!document.body) return;
    box = document.createElement("div");
    box.style.cssText = "position:fixed;left:0;right:0;bottom:0;max-height:45vh;z-index:99999;background:#000d;color:#9f9;font:10px/1.35 monospace;display:flex;flex-direction:column";
    const bar = document.createElement("div");
    bar.style.cssText = "display:flex;gap:6px;padding:4px";
    const mk = (t, fn) => { const b = document.createElement("button"); b.textContent = t; b.style.cssText = "font:11px sans-serif;padding:4px 8px"; b.onclick = fn; bar.appendChild(b); return b; };
    mk("কপি", () => { const t = report(); try { navigator.clipboard.writeText(t); } catch (e) { /* ignore */ } });
    mk("কুরআন পরীক্ষা", () => { quranCheck(); });
    mk("বুট-রিপোর্ট", () => { bootReport(); });
    mk("লুকান", () => { box.style.display = "none"; });
    pre = document.createElement("pre");
    pre.style.cssText = "margin:0;padding:4px;overflow:auto;white-space:pre-wrap;flex:1";
    box.appendChild(bar); box.appendChild(pre);
    document.body.appendChild(box);
  }
  pre.textContent = lines.join("\n");
  pre.scrollTop = pre.scrollHeight;
}
function report() {
  return "[Daily Task debug] " + new Date().toISOString() + "\n" + lines.join("\n");
}

// ── বুট-রিপোর্ট: ব্রাউজারের নিজস্ব সময়-তথ্য ──
function bootReport() {
  try {
    const nav = performance.getEntriesByType("navigation")[0];
    if (nav) {
      dtLog("নেভিগেশন: type=" + nav.type + " ttfb=" + Math.round(nav.responseStart) + " htmlEnd=" + Math.round(nav.responseEnd) + " domInteractive=" + Math.round(nav.domInteractive) + " dcl=" + Math.round(nav.domContentLoadedEventEnd) + " load=" + Math.round(nav.loadEventEnd));
    }
    performance.getEntriesByType("paint").forEach((p) => dtLog("paint " + p.name + " = " + Math.round(p.startTime)));
    const res = performance.getEntriesByType("resource").filter((r) => r.duration > 300 || r.transferSize === 0 && /\.js|\.css/.test(r.name) === false);
    performance.getEntriesByType("resource")
      .filter((r) => r.duration > 300)
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 12)
      .forEach((r) => dtLog("ধীর রিসোর্স " + Math.round(r.duration) + "ms (শুরু " + Math.round(r.startTime) + ") " + r.name.replace(location.origin, "").slice(0, 90) + (r.transferSize === 0 ? " [ক্যাশ?]" : "")));
    void res;
  } catch (e) { dtLog("বুট-রিপোর্ট ত্রুটি: " + e.message); }
}

// ── কুরআন ক্যাশ পরীক্ষা ──
async function quranCheck() {
  try {
    dtLog("— কুরআন পরীক্ষা শুরু —");
    dtLog("অনলাইন? " + navigator.onLine + " | SW নিয়ন্ত্রণে? " + !!(navigator.serviceWorker && navigator.serviceWorker.controller));
    let prefs = null;
    try { prefs = JSON.parse(localStorage.getItem("dt_quran_prefs") || "null"); } catch (e) { /* ignore */ }
    dtLog("পছন্দ: লেখা-ধরন=" + (prefs && prefs.arScript) + " ফন্ট=" + (prefs && prefs.arFont));
    dtLog("dt_quran_pack=" + localStorage.getItem("dt_quran_pack"));
    const names = await caches.keys();
    dtLog("ক্যাশ-তালিকা: " + names.join(", "));
    const c = await caches.open("quran-v1");
    const keys = (await c.keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search);
    dtLog("quran-v1 মোট ফাইল: " + keys.length);
    const groups = {};
    keys.forEach((k) => {
      const m = /\/quran\/v1\/([^/]+(?:\/[^/]+)?)\//.exec(k);
      const g = m ? (m[1].startsWith("tr/") || m[1].startsWith("tafsir/") ? m[1] : m[1].split("/")[0]) : "অন্য";
      groups[g] = (groups[g] || 0) + 1;
    });
    Object.keys(groups).sort().forEach((g) => dtLog("  " + g + " = " + groups[g]));
    const fonts = keys.filter((k) => k.includes("/fonts/")).length;
    dtLog("ফন্ট-ফাইল ক্যাশে: " + fonts);
    // এখন যে লেখা-ধরনে পড়ছেন, তার ১১৪টা সূরার মধ্যে কোনগুলো ক্যাশে নেই
    const dirMap = { simple: "ar", uthmani: "ar-uthmani", indopak: "ar-indopak-dk", nastaleeq: "ar-nastaleeq" };
    const sc = (prefs && prefs.arScript) || "simple";
    const dir = dirMap[sc] || "ar";
    const have = new Set(keys.filter((k) => k.includes("/" + dir + "/")).map((k) => /(\d{3})\.json/.exec(k)?.[1]));
    const missing = [];
    for (let i = 1; i <= 114; i++) { const n = String(i).padStart(3, "0"); if (!have.has(n)) missing.push(i); }
    dtLog("এখনকার লেখা '" + sc + "' (" + dir + "): ক্যাশে নেই " + missing.length + "/১১৪ সূরা" + (missing.length && missing.length < 114 ? " → " + missing.join(",") : ""));
    dtLog("— পরীক্ষা শেষ —");
  } catch (e) { dtLog("কুরআন পরীক্ষা ত্রুটি: " + e.message); }
}

// ── শুরুতেই চালু হওয়া পর্যবেক্ষণ ──
if (ON) {
  dtLog("ডিবাগ চালু | অনলাইন=" + (typeof navigator !== "undefined" && navigator.onLine) + " | SW নিয়ন্ত্রণে=" + !!(navigator.serviceWorker && navigator.serviceWorker.controller) + " | মডিউল শুরু=" + Math.round(T0) + "ms");
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => dtLog("paint " + e.name + " = " + Math.round(e.startTime)))).observe({ type: "paint", buffered: true });
  } catch (e) { /* ignore */ }
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => dtLog("⚠ লং-টাস্ক " + Math.round(e.duration) + "ms (শুরু " + Math.round(e.startTime) + ")"))).observe({ type: "longtask", buffered: true });
  } catch (e) { /* ignore */ }
  window.addEventListener("load", () => { dtMark("window load"); bootReport(); });
  window.addEventListener("offline", () => dtLog("নেটওয়ার্ক: অফলাইন"));
  window.addEventListener("online", () => dtLog("নেটওয়ার্ক: অনলাইন"));
  window.addEventListener("error", (e) => dtLog("JS ত্রুটি: " + e.message));
  window.addEventListener("unhandledrejection", (e) => dtLog("প্রমিস ত্রুটি: " + (e.reason && (e.reason.message || e.reason))));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paint); else paint();
}

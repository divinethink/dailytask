// publicToolsPrayerApi.js — "সময়সূচি" ট্যাব, Aladhan API wrapper+cache
// data/ layer(Dev Rule ২): external API call এই ফাইলেই সীমাবদ্ধ, component কখনো সরাসরি fetch() করে না।
//
// ১১ ডিসেম্বর ২০২৬: শেষ ভরসা এখন ফোনেই হিসাব (prayerCalc.js) — নেট/ক্যাশ কিছু না থাকলেও সময় সবসময় আসে।
// নির্ভরযোগ্যতা (১০ ডিসেম্বর ২০২৬): আগে এক দিনের একটাই cache-স্লট ছিল ও একবার fetch ব্যর্থ হলেই
// ইংরেজি "Failed to fetch" দেখাত। এখন:
//  ১) প্রতি request-এ ১০ সেকেন্ড timeout + সর্বোচ্চ ২ বার আবার চেষ্টা (নেট নেই জানা থাকলে সাথে সাথে cache)।
//  ২) দৈনিক fetch সফল হলে পুরো মাসের সময়সূচি পেছনে একবার নামিয়ে রাখা হয় (শেষ ৩ মাস cache)।
//     তাই নেট না থাকলেও পুরো মাস ঠিক সময় দেখায়।
//  ৩) cache-এর ক্রম: ঠিক একই জায়গার আজকের cache → মাসিক cache → কাছাকাছি (≈১৬ কিমি) জায়গার cache (আনুমানিক)।
//  ৪) সবই ব্যর্থ হলে বাংলা বার্তা।

import { computePrayerTimes } from "./prayerCalc.js";

const ALADHAN_BASE = "https://api.aladhan.com/v1";
const DAILY_CACHE_KEY = "dt_pt_prayer_cache";
const MONTHLY_CACHE_KEY = "dt_pt_prayer_cache_monthly";
// method=1 = University of Islamic Sciences, Karachi(Bangladesh default)
const METHOD = 1;
const TIMEOUT_MS = 10000;
const RETRY_DELAYS = [800, 2000];
const NEARBY_DEG = 0.15; // ≈১৬ কিমি; এর ভেতরে সময়ের ফারাক এক মিনিটের কম
const MONTH_SLOTS = 3;

const OFFLINE_MESSAGE = "ইন্টারনেট সংযোগে সমস্যা হচ্ছে — সময়সূচি আনা যায়নি। সংযোগ দেখে আবার চেষ্টা করুন।";

function friendlyError() {
  const e = new Error(OFFLINE_MESSAGE);
  e.code = "prayer-offline";
  return e;
}

function dateKeyFor(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function readCache(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCache(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

// Aladhan timing string("04:25 (+06)")-এর টাইমজোন-অংশ বাদ দিয়ে "HH:MM" বের করে।
function cleanTimeStr(raw) {
  if (typeof raw !== "string") return raw;
  return raw.split(" ")[0];
}

function cleanTimings(t) {
  const out = {};
  Object.keys(t || {}).forEach((k) => {
    out[k] = cleanTimeStr(t[k]);
  });
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------- ডায়াগনস্টিক লগ ----------------
// মাঝে মাঝে ব্যর্থ হওয়ার কারণ ধরতে: প্রতিটা চেষ্টার ফল শেষ ৪০টা এই ডিভাইসেই থাকে (কোথাও পাঠানো হয় না)।
// অবস্থান/স্থানাঙ্ক লেখা হয় না। দেখার পাতা: /prayer-debug.html
const DIAG_KEY = "dt_pt_diag";
const DIAG_MAX = 40;
function diag(entry) {
  try {
    const list = readCache(DIAG_KEY);
    const arr = Array.isArray(list) ? list : [];
    arr.push({ t: new Date().toISOString(), online: !isOffline(), ...entry });
    writeCache(DIAG_KEY, arr.slice(-DIAG_MAX));
  } catch {}
}

function isOffline() {
  try {
    return typeof navigator !== "undefined" && navigator.onLine === false;
  } catch {
    return false;
  }
}

// timeout + retry সহ JSON আনা। 4xx (429 বাদে) হলে আবার চেষ্টা নয়।
async function fetchJson(url, retryDelays, kind) {
  const delays = Array.isArray(retryDelays) ? retryDelays : RETRY_DELAYS;
  let lastErr = null;
  for (let i = 0; i <= delays.length; i++) {
    if (isOffline()) throw lastErr || new Error("offline");
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : null;
    const t0 = Date.now();
    try {
      const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (res.ok) {
        const body = await res.json();
        diag({ ev: "try", kind: kind || "?", n: i + 1, ok: true, status: res.status, ms: Date.now() - t0 });
        return body;
      }
      diag({ ev: "try", kind: kind || "?", n: i + 1, ok: false, status: res.status, ms: Date.now() - t0 });
      const err = new Error("http " + res.status);
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        err.fatal = true;
        throw err;
      }
      lastErr = err;
    } catch (e) {
      if (e && e.fatal) throw e;
      if (!(e && /^http /.test(e.message || ""))) diag({ ev: "try", kind: kind || "?", n: i + 1, ok: false, err: (e && e.name) + ": " + (e && e.message), ms: Date.now() - t0 });
      lastErr = e;
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (i < delays.length) await sleep(delays[i]);
  }
  throw lastErr || new Error("fetch failed");
}

const r2 = (n) => n.toFixed(2);
const near = (a, b) => Math.abs(a - b) <= NEARBY_DEG;

// ---------------- মাসিক cache (শেষ ৩ মাস) ----------------
function readMonthSlots() {
  const raw = readCache(MONTHLY_CACHE_KEY);
  if (!raw) return [];
  if (Array.isArray(raw.slots)) return raw.slots.filter((s) => s && s.id && Array.isArray(s.days));
  if (raw.id && Array.isArray(raw.days)) return [raw]; // পুরনো এক-স্লট রূপ
  return [];
}

function writeMonthSlot(slot) {
  const rest = readMonthSlots().filter((s) => s.id !== slot.id);
  const slots = [slot, ...rest].sort((a, b) => (b.fetchedAt || 0) - (a.fetchedAt || 0)).slice(0, MONTH_SLOTS);
  writeCache(MONTHLY_CACHE_KEY, { v: 2, slots });
}

function monthId(year, month, lat, lon, madhab) {
  return `${year}-${month}_${r2(lat)}_${r2(lon)}_${madhab}`;
}

function trimDays(data) {
  return data.map((d) => ({
    date: { gregorian: { day: d && d.date && d.date.gregorian ? d.date.gregorian.day : undefined } },
    timings: cleanTimings(d && d.timings),
  }));
}

// মাসের স্লট থেকে নির্দিষ্ট দিনের সময়; মিল না পেলে null
function dayFromSlot(slot, date) {
  const entry = slot.days[date.getDate() - 1];
  if (!entry || !entry.timings) return null;
  const g = entry.date && entry.date.gregorian ? Number(entry.date.gregorian.day) : date.getDate();
  if (g !== date.getDate()) return null;
  return cleanTimings(entry.timings);
}

function findMonthTimings(date, lat, lon, madhab) {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const exactId = monthId(y, m, lat, lon, madhab);
  const slots = readMonthSlots();
  const exact = slots.find((s) => s.id === exactId);
  if (exact) {
    const t = dayFromSlot(exact, date);
    if (t) return { timings: t, fetchedAt: exact.fetchedAt, nearby: false };
  }
  const nb = slots.find((s) => s.year === y && s.month === m && s.madhab === madhab && typeof s.lat === "number" && near(s.lat, lat) && near(s.lon, lon));
  if (nb) {
    const t = dayFromSlot(nb, date);
    if (t) return { timings: t, fetchedAt: nb.fetchedAt, nearby: true };
  }
  return null;
}

// ---------------- ফোনে হিসাব ----------------
// ডিভাইসের টাইমজোন ধরে (অ্যাপ বাকি সব জায়গায় সময় ডিভাইসের তারিখে বসায়, তাই একই ধারণা)।
function computedDailyTimings({ lat, lon, madhab, date }) {
  const tz = -date.getTimezoneOffset() / 60;
  const t = computePrayerTimes({ lat, lon, madhab, year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(), tz });
  if (!t) return null;
  return { id: `${dateKeyFor(date)}_${r2(lat)}_${r2(lon)}_${madhab}`, timings: t, fetchedAt: null, approximate: false, computed: true };
}

// ---------------- দৈনিক ----------------
function peekCachedDailyTimings({ lat, lon, madhab, date }) {
  const id = `${dateKeyFor(date)}_${r2(lat)}_${r2(lon)}_${madhab}`;
  const cache = readCache(DAILY_CACHE_KEY);
  if (cache && cache.id === id && cache.timings) return cache;
  const m = findMonthTimings(date, lat, lon, madhab);
  if (m && !m.nearby) return { id, timings: m.timings, fetchedAt: m.fetchedAt };
  return null;
}

// মাসিক সময়সূচি — মাসিক সূচি-পাতা ও দৈনিক cache-এর পেছনের ভরসা, দুটোই এই ফাংশন ব্যবহার করে।
async function fetchMonthlyPrayerTimes({ lat, lon, madhab, year, month, retryDelays }) {
  const cacheId = monthId(year, month, lat, lon, madhab);
  const slots = readMonthSlots();
  const url = `${ALADHAN_BASE}/calendar/${year}/${month}?latitude=${lat}&longitude=${lon}&method=${METHOD}&school=${madhab}`;
  try {
    const json = await fetchJson(url, retryDelays, "monthly");
    if (!json || !Array.isArray(json.data) || json.data.length === 0) throw new Error("malformed monthly response");
    const slot = { id: cacheId, year, month, lat, lon, madhab, days: trimDays(json.data), fetchedAt: Date.now() };
    writeMonthSlot(slot);
    return { id: cacheId, days: slot.days, fetchedAt: slot.fetchedAt, approximate: false };
  } catch (err) {
    const exact = slots.find((s) => s.id === cacheId);
    if (exact) return { id: exact.id, days: exact.days, fetchedAt: exact.fetchedAt, approximate: true };
    const nb = slots.find((s) => s.year === year && s.month === month && s.madhab === madhab && typeof s.lat === "number" && near(s.lat, lat) && near(s.lon, lon));
    if (nb) return { id: nb.id, days: nb.days, fetchedAt: nb.fetchedAt, approximate: true };
    throw friendlyError();
  }
}

// চলতি মাস (ও মাসের শেষ দিকে পরের মাস) পেছনে নামিয়ে রাখে — ব্যর্থ হলে চুপচাপ।
const warming = new Map();
function warmMonthCache({ lat, lon, madhab, date, retryDelays }) {
  const targets = [[date.getFullYear(), date.getMonth() + 1]];
  if (date.getDate() >= 26) {
    const n = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    targets.push([n.getFullYear(), n.getMonth() + 1]);
  }
  const jobs = targets.map(([year, month]) => {
    const id = monthId(year, month, lat, lon, madhab);
    if (readMonthSlots().some((s) => s.id === id)) return Promise.resolve();
    if (warming.has(id)) return warming.get(id);
    const p = fetchMonthlyPrayerTimes({ lat, lon, madhab, year, month, retryDelays })
      .catch(() => {})
      .finally(() => warming.delete(id));
    warming.set(id, p);
    return p;
  });
  return Promise.all(jobs).then(() => {});
}

// দৈনিক নামাজের সময়সূচি — cache-key date+lat/lon(২ দশমিক)+madhab-নির্ভর।
async function fetchDailyInner({ lat, lon, madhab, date, retryDelays }) {
  const dKey = dateKeyFor(date);
  const cacheId = `${dKey}_${r2(lat)}_${r2(lon)}_${madhab}`;
  const cache = readCache(DAILY_CACHE_KEY);
  const cached = cache && cache.id === cacheId && cache.timings ? cache : null;

  const timestamp = Math.floor(date.getTime() / 1000);
  const url = `${ALADHAN_BASE}/timings/${timestamp}?latitude=${lat}&longitude=${lon}&method=${METHOD}&school=${madhab}`;
  try {
    const json = await fetchJson(url, retryDelays, "daily");
    if (!json || !json.data || !json.data.timings) throw new Error("malformed prayer-time response");
    const result = { id: cacheId, dateKey: dKey, lat, lon, madhab, timings: cleanTimings(json.data.timings), fetchedAt: Date.now() };
    writeCache(DAILY_CACHE_KEY, result);
    diag({ ev: "daily", source: "network" });
    warmMonthCache({ lat, lon, madhab, date, retryDelays });
    return { ...result, approximate: false };
  } catch (err) {
    // ১) একই জায়গার আজকের cache  ২) একই জায়গার মাসিক cache — দুটোই সঠিক সময়, তাই "আনুমানিক" নয়
    const why = (err && err.name) + ": " + (err && err.message);
    if (cached) { diag({ ev: "daily", source: "daily-cache", why }); return { ...cached, approximate: false }; }
    const m = findMonthTimings(date, lat, lon, madhab);
    if (m && !m.nearby) { diag({ ev: "daily", source: "month-cache", why }); return { id: cacheId, timings: m.timings, fetchedAt: m.fetchedAt, approximate: false }; }
    // ৩) ফোনে হিসাব — ঠিক এই স্থানাঙ্কের জন্য, নেট লাগে না
    const c = computedDailyTimings({ lat, lon, madhab, date });
    if (c) {
      diag({ ev: "daily", source: "computed", why });
      return c;
    }
    diag({ ev: "daily", source: "FAILED-no-cache", why });
    throw friendlyError();
  }
}

// একই সময়ে একই অনুরোধ (সময়সূচি পাতা, চলমান-সালাত কার্ড ইত্যাদি) একটাই যায়
const inflightDaily = new Map();
function fetchDailyPrayerTimes(args) {
  const id = `${dateKeyFor(args.date)}_${r2(args.lat)}_${r2(args.lon)}_${args.madhab}`;
  if (inflightDaily.has(id)) return inflightDaily.get(id);
  const p = fetchDailyInner(args).finally(() => inflightDaily.delete(id));
  inflightDaily.set(id, p);
  return p;
}

export { fetchDailyPrayerTimes, fetchMonthlyPrayerTimes, peekCachedDailyTimings, computedDailyTimings, warmMonthCache, OFFLINE_MESSAGE };

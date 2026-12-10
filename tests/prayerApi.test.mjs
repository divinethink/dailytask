// চালান: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";

const store = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
const api = await import("../src/legacy/publicToolsPrayerApi.js");
const { fetchDailyPrayerTimes, fetchMonthlyPrayerTimes, peekCachedDailyTimings, warmMonthCache, OFFLINE_MESSAGE } = api;

const T = { Fajr: "05:10 (+06)", Sunrise: "06:30 (+06)", Dhuhr: "11:55 (+06)", Asr: "15:00 (+06)", Sunset: "17:07 (+06)", Maghrib: "17:07 (+06)", Isha: "18:25 (+06)" };
const monthJson = (n) => ({ data: Array.from({ length: n }, (_, i) => ({ date: { gregorian: { day: String(i + 1).padStart(2, "0") } }, timings: { ...T, Fajr: `05:${String(10 + i).padStart(2, "0")} (+06)` } })) });
let calls = [];
function stubFetch(handler) {
  globalThis.fetch = async (url) => { calls.push(String(url)); return handler(String(url)); };
}
const ok = (json) => ({ ok: true, status: 200, json: async () => json });
const bad = (status) => ({ ok: false, status, json: async () => ({}) });
const reset = () => { Object.keys(store).forEach((k) => delete store[k]); calls = []; };
const base = { lat: 23.7289, lon: 90.4084, madhab: 1, retryDelays: [0, 0] };
const D = (d) => new Date(2026, 11, d, 12, 0, 0);

test("নেট ব্যর্থ ও cache নেই → বাংলা বার্তা (ইংরেজি Failed to fetch নয়)", async () => {
  reset();
  stubFetch(() => { throw new TypeError("Failed to fetch"); });
  await assert.rejects(() => fetchDailyPrayerTimes({ ...base, date: D(10) }), (e) => e.message === OFFLINE_MESSAGE);
  assert.equal(calls.length, 3); // ১ + ২ বার আবার চেষ্টা
});

test("4xx হলে আবার চেষ্টা নয়", async () => {
  reset();
  stubFetch(() => bad(400));
  await assert.rejects(() => fetchDailyPrayerTimes({ ...base, date: D(10) }));
  assert.equal(calls.length, 1);
});

test("সাময়িক ব্যর্থতার পর সফল হলে সময় আসে", async () => {
  reset();
  let n = 0;
  stubFetch((u) => (u.includes("/timings/") ? (++n < 2 ? bad(503) : ok({ data: { timings: T } })) : ok(monthJson(31))));
  const r = await fetchDailyPrayerTimes({ ...base, date: D(10) });
  assert.equal(r.timings.Fajr, "05:10");
  assert.equal(r.approximate, false);
});

test("একদিন সফল হলে পরের দিনগুলো নেট ছাড়াই মাসিক cache থেকে আসে", async () => {
  reset();
  stubFetch((u) => (u.includes("/timings/") ? ok({ data: { timings: T } }) : ok(monthJson(31))));
  await fetchDailyPrayerTimes({ ...base, date: D(10) });
  await warmMonthCache({ ...base, date: D(10) });
  stubFetch(() => { throw new TypeError("Failed to fetch"); });
  const r = await fetchDailyPrayerTimes({ ...base, date: D(15) });
  assert.equal(r.timings.Fajr, "05:24"); // ১৫ তারিখ = সূচক ১৪ → 10+14
  assert.equal(r.approximate, false);
  const p = peekCachedDailyTimings({ ...base, date: D(20) });
  assert.equal(p.timings.Fajr, "05:29");
});

test("কাছাকাছি জায়গার cache হলে আনুমানিক চিহ্ন", async () => {
  reset();
  stubFetch((u) => (u.includes("/timings/") ? ok({ data: { timings: T } }) : ok(monthJson(31))));
  await fetchDailyPrayerTimes({ ...base, date: D(10) });
  await warmMonthCache({ ...base, date: D(10) });
  stubFetch(() => { throw new TypeError("Failed to fetch"); });
  const r = await fetchDailyPrayerTimes({ ...base, lat: base.lat + 0.08, date: D(12) });
  assert.equal(r.approximate, true);
  assert.ok(r.timings.Fajr);
  await assert.rejects(() => fetchDailyPrayerTimes({ ...base, lat: base.lat + 1, date: D(12) }));
});

test("মাসের শেষ দিকে পরের মাসও নামানো হয়; শেষ ৩ মাসই থাকে", async () => {
  reset();
  stubFetch((u) => (u.includes("/timings/") ? ok({ data: { timings: T } }) : ok(monthJson(31))));
  await fetchDailyPrayerTimes({ ...base, date: D(28) });
  await warmMonthCache({ ...base, date: D(28) });
  assert.ok(calls.some((u) => u.includes("/calendar/2026/12")));
  assert.ok(calls.some((u) => u.includes("/calendar/2027/1")));
  for (const m of [1, 2, 3]) await fetchMonthlyPrayerTimes({ ...base, year: 2027, month: m + 1 });
  const slots = JSON.parse(store["dt_pt_prayer_cache_monthly"]).slots;
  assert.equal(slots.length, 3);
});

test("পুরনো এক-স্লট মাসিক cache পড়া যায়", () => {
  reset();
  store["dt_pt_prayer_cache_monthly"] = JSON.stringify({ id: "2026-12_23.73_90.41_1", days: monthJson(31).data, fetchedAt: 1 });
  const p = peekCachedDailyTimings({ ...base, date: D(3) });
  assert.equal(p.timings.Fajr, "05:12");
});

test("ডায়াগনস্টিক লগ: ব্যর্থতা ও কোন উৎস থেকে সময় এল তা লেখা হয়; অবস্থান লেখা হয় না", async () => {
  reset();
  stubFetch((u) => (u.includes("/timings/") ? ok({ data: { timings: T } }) : ok(monthJson(31))));
  await fetchDailyPrayerTimes({ ...base, date: D(10) });
  await warmMonthCache({ ...base, date: D(10) });
  stubFetch(() => { throw new TypeError("Failed to fetch"); });
  await fetchDailyPrayerTimes({ ...base, date: D(11) });
  const log = JSON.parse(store["dt_pt_diag"]);
  const last = log[log.length - 1];
  assert.equal(last.source, "month-cache");
  assert.match(last.why, /Failed to fetch/);
  assert.ok(log.some((e) => e.ev === "try" && e.ok === false && /Failed to fetch/.test(e.err)));
  assert.ok(!store["dt_pt_diag"].includes("23.72"));
  assert.ok(log.length <= 40);
});

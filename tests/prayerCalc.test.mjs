// চালান: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { computePrayerTimes } from "../src/legacy/prayerCalc.js";

const mins = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
// অ্যাপের আসল স্ক্রিনশট (Aladhan, Karachi, হানাফী) — Owner-এর ফোন
const REAL = [
  ["১১ ডিসেম্বর মতিঝিল", { lat: 23.7286, lon: 90.4151, year: 2026, month: 12, day: 11 }, { Fajr: "05:10", Sunrise: "06:30", Dhuhr: "11:51", Asr: "15:37", Maghrib: "17:13", Isha: "18:33" }],
  ["১১ ডিসেম্বর রায়েরবাগ", { lat: 23.6998, lon: 90.4548, year: 2026, month: 12, day: 11 }, { Fajr: "05:10", Sunrise: "06:30", Dhuhr: "11:51", Asr: "15:37", Maghrib: "17:13", Isha: "18:33" }],
  ["৫ নভেম্বর", { lat: 23.6998, lon: 90.4548, year: 2026, month: 11, day: 5 }, { Fajr: "04:49", Sunrise: "06:06", Dhuhr: "11:42", Asr: "15:42", Maghrib: "17:17", Isha: "18:34" }],
  ["৩ নভেম্বর ঢাকা", { lat: 23.7289, lon: 90.4084, year: 2026, month: 11, day: 3 }, { Fajr: "04:48", Sunrise: "06:05", Dhuhr: "11:42", Asr: "15:42", Maghrib: "17:18", Isha: "18:35" }],
];

for (const [name, p, exp] of REAL) {
  test(`আসল অ্যাপ-সময়ের সাথে মিল (≤১ মিনিট): ${name}`, () => {
    const r = computePrayerTimes({ ...p, madhab: 1, tz: 6 });
    for (const k of Object.keys(exp)) assert.ok(Math.abs(mins(r[k]) - mins(exp[k])) <= 1, `${k}: ${r[k]} বনাম ${exp[k]}`);
    assert.equal(r.Sunset, r.Maghrib);
  });
}

test("হানাফী আসর শাফির চেয়ে পরে", () => {
  const p = { lat: 23.73, lon: 90.41, year: 2026, month: 12, day: 11, tz: 6 };
  assert.ok(mins(computePrayerTimes({ ...p, madhab: 1 }).Asr) > mins(computePrayerTimes({ ...p, madhab: 0 }).Asr));
});

test("ক্রম ঠিক: ফজর < সূর্যোদয় < যোহর < আসর < মাগরিব < ইশা; সারা বছর", () => {
  for (let m = 1; m <= 12; m++) {
    const r = computePrayerTimes({ lat: 23.73, lon: 90.41, year: 2026, month: m, day: 15, madhab: 1, tz: 6 });
    const v = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"].map((k) => mins(r[k]));
    assert.deepEqual(v, [...v].sort((a, b) => a - b), `মাস ${m}`);
  }
});

test("সীমান্ত: ভুল ইনপুট ও মেরু-অঞ্চলে null", () => {
  assert.equal(computePrayerTimes({ lat: NaN, lon: 90, year: 2026, month: 1, day: 1, madhab: 1, tz: 6 }), null);
  assert.equal(computePrayerTimes({ lat: 78, lon: 15, year: 2026, month: 6, day: 21, madhab: 1, tz: 2 }), null);
  assert.equal(computePrayerTimes({ lat: 23.7, lon: 90.4, year: 2026, month: 12, day: 11, madhab: 1 }), null);
});

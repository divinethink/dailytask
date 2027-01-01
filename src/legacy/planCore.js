// পরিকল্পনা পাতার হিসাব ও যাচাই (pure)
export const PLAN_SECTIONS = [["book","বই"],["quran","কুরআন"],["amol","আমল"],["study","শিক্ষা ও অর্জন"],["family","পরিবার"],["other","অন্যান্য"]];
export const ITEMS_MAX = 200, STAR_MAX = 3, CUSTOM_MAX = 12;
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
const text = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export function cleanItem(x) {
  if (!x || !/^[a-z0-9]{1,40}$/.test(x.id) || !(PLAN_SECTIONS.some((s) => s[0] === x.section) || /^c[a-z0-9]{1,39}$/.test(x.section)) || !text(x.title, 150)) return null;
  const target = int(x.target, 9999), count = int(x.count, 9999);
  return { id: x.id, section: x.section, title: text(x.title, 150), note: text(x.note, 500), quarter: int(x.quarter, 4),
    star: x.star === true, hold: x.hold === "paused" || x.hold === "dropped" ? x.hold : "", target, count, done: target ? count >= target : x.done === true };
}
export const cleanItems = (list) => (Array.isArray(list) ? list.map(cleanItem).filter(Boolean).slice(0, ITEMS_MAX) : []);

// সব লক্ষ্যের ওজন সমান; গোনার কিছু না থাকলে ০
export function planPercent(items) {
  items = items.filter((i) => !i.hold);
  if (!items.length) return 0;
  const sum = items.reduce((s, i) => s + (i.done ? 1 : i.target ? Math.min(1, i.count / i.target) : 0), 0);
  return Math.round((sum / items.length) * 100);
}
export const canStar = (items, id) => items.filter((i) => i.star && i.hold !== "dropped" && i.id !== id).length < STAR_MAX;

// op: {put: item} | {remove: id}; একই id আবার দিলে duplicate হয় না
export function applyOp(items, op) {
  if (op.remove) return items.filter((i) => i.id !== op.remove);
  const item = cleanItem(op.put);
  if (!item) throw new Error("invalid");
  if (items.some((i) => i.id === item.id)) return items.map((i) => (i.id === item.id ? item : i));
  if (items.length >= ITEMS_MAX) throw new Error("full");
  return [...items, item];
}

export const cleanCustom = (list) => (Array.isArray(list) ? list : [])
  .filter((s) => s && /^c[a-z0-9]{1,39}$/.test(s.id) && text(s.name, 40))
  .map((s) => ({ id: s.id, name: text(s.name, 40) })).slice(0, CUSTOM_MAX);

// ত্রৈমাসিক রিপোর্ট; স্থগিত ও বাদ লক্ষ্য হিসাবের বাইরে
export function buildReport(sections, items) {
  const live = items.filter((i) => !i.hold);
  return {
    percent: planPercent(live),
    sections: sections.flatMap(([id, name]) => {
      const own = live.filter((i) => i.section === id);
      return own.length ? [{ id, name, done: own.filter((i) => i.done).length, total: own.length, percent: planPercent(own), remaining: own.filter((i) => !i.done).map((i) => i.title) }] : [];
    }),
    done: live.filter((i) => i.done).map((i) => ({ id: i.id, title: i.title })),
  };
}
export const rating = (gain) => (gain >= 21 ? "খুবই সন্তোষজনক" : gain >= 16 ? "সন্তোষজনক" : gain >= 11 ? "মোটামুটি সন্তোষজনক" : gain >= 6 ? "সন্তোষজনক নয়" : "অসন্তোষজনক");
// ত্রৈমাসিকের শেষ দিন পার হলে সেভ করা যায় (ডিভাইসের তারিখ)
export const quarterEnded = (year, q, now = new Date()) => now >= new Date(year, q * 3, 1);

// পরের বছরে নেওয়ার মতো লক্ষ্য; একই id থাকলে আবার যোগ হয় না
export function carryList(items, next) {
  const there = new Set(next.map((i) => i.id));
  return items.filter((i) => !i.done && i.hold !== "dropped" && !there.has(i.id))
    .map((i) => ({ ...i, count: 0, done: false, star: false, hold: "", quarter: 0 }));
}

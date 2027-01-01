// পরিকল্পনা পাতার হিসাব ও যাচাই (pure)
export const PLAN_SECTIONS = [["book","বই"],["quran","কুরআন"],["amol","আমল"],["study","শিক্ষা ও অর্জন"],["family","পরিবার"],["other","অন্যান্য"]];
export const ITEMS_MAX = 200, STAR_MAX = 3, CUSTOM_MAX = 12;
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
const text = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export function cleanItem(x) {
  if (!x || !/^[a-z0-9]{1,40}$/.test(x.id) || !(PLAN_SECTIONS.some((s) => s[0] === x.section) || /^c[a-z0-9]{1,39}$/.test(x.section)) || !text(x.title, 150)) return null;
  const target = int(x.target, 9999), count = int(x.count, 9999);
  return { id: x.id, section: x.section, title: text(x.title, 150), note: text(x.note, 500), ...(text(x.author, 80) && { author: text(x.author, 80) }), quarter: int(x.quarter, 4),
    star: x.star === true, hold: x.hold === "paused" || x.hold === "dropped" ? x.hold : "", target, count, done: target ? count >= target : x.done === true };
}
// বছরের বইয়ের লক্ষ্যে টিক দেওয়া বই গোনা হয়
export function withBookCount(items) {
  const n = items.filter((i) => i.section === "book" && i.id !== "ybook" && i.done && i.hold !== "dropped").length;
  return items.map((i) => (i.id === "ybook" && i.target ? { ...i, count: n, done: n >= i.target } : i));
}
export const cleanItems = (list) => withBookCount(Array.isArray(list) ? list.map(cleanItem).filter(Boolean).slice(0, ITEMS_MAX) : []);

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
  if (op.remove) return withBookCount(items.filter((i) => i.id !== op.remove));
  const item = cleanItem(op.put);
  if (!item) throw new Error("invalid");
  if (items.some((i) => i.id === item.id)) return withBookCount(items.map((i) => (i.id === item.id ? item : i)));
  if (items.length >= ITEMS_MAX) throw new Error("full");
  return withBookCount([...items, item]);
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

const HIDEABLE = ["amol", "study", "family"];
export const cleanHidden = (l) => HIDEABLE.filter((id) => Array.isArray(l) && l.includes(id));
export const cleanNames = (m) => Object.fromEntries([...HIDEABLE, "other"].filter((id) => m && text(m[id], 40)).map((id) => [id, text(m[id], 40)]));
// kind: fixed | base (রিনেম/লুকানো) | other | custom
export function planSections(plan) {
  return [
    ...PLAN_SECTIONS.filter(([id]) => !plan.hidden.includes(id)).map(([id, name]) => ({ id, name: plan.names[id] || name, kind: HIDEABLE.includes(id) ? "base" : id === "other" ? "other" : "fixed" })),
    ...plan.custom.map((s) => ({ ...s, kind: "custom" })),
  ];
}
// লুকানো বা মোছার আগে লক্ষ্য "অন্যান্য"-তে যায়
export function applySectionOp(p, op) {
  const move = (id) => p.items.map((i) => (i.section === id ? { ...i, section: "other" } : i));
  if (op.rename) {
    const { id, name } = op.rename;
    if (!text(name, 40)) return p;
    if (p.custom.some((s) => s.id === id)) return { ...p, custom: p.custom.map((s) => (s.id === id ? { id, name: text(name, 40) } : s)) };
    return { ...p, names: cleanNames({ ...p.names, [id]: name }) };
  }
  if (op.hide && HIDEABLE.includes(op.hide)) return { ...p, items: move(op.hide), hidden: cleanHidden([...p.hidden, op.hide]) };
  if (op.restore) return { ...p, hidden: p.hidden.filter((id) => id !== op.restore) };
  if (op.dropSection) return { ...p, items: move(op.dropSection), custom: p.custom.filter((s) => s.id !== op.dropSection) };
  return p;
}

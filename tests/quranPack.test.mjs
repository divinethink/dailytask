// কুরআন অফলাইন-প্যাক: নির্বাচিত লেখা-ধরনের ফাইলও ক্যাশে না থাকলে "সম্পন্ন" ধরা হয় না।
import test from "node:test";
import assert from "node:assert/strict";

let keys = [];
globalThis.caches = { open: async () => ({ keys: async () => keys.map((p) => ({ url: "https://x.test" + p })) }) };
globalThis.window = { localStorage: { getItem: () => null, setItem() {} } };
const { packComplete } = await import("../src/legacy/quranData.js");

const pad = (n) => String(n).padStart(3, "0");
const files = (dir, n = 114) => Array.from({ length: n }, (_, i) => "/quran/v1/" + dir + "/" + pad(i + 1) + ".json" + (dir === "ar-indopak-dk" ? "?v=2" : ""));
// ক্যাশ-কী-তে query থাকলেও pathname দিয়ে মেলে
const base = [...files("ar"), ...files("tr/bn_khan")];

test("সরল লেখা: বেস ফাইল থাকলেই সম্পন্ন", async () => {
  keys = base;
  assert.equal(await packComplete(), true);
  assert.equal(await packComplete(undefined, "simple"), true);
});

test("উসমানি নির্বাচিত কিন্তু সেই ফাইল নেই → সম্পন্ন নয়", async () => {
  keys = base;
  assert.equal(await packComplete(undefined, "uthmani"), false);
});

test("উসমানির ফাইলও আছে → সম্পন্ন", async () => {
  keys = [...base, ...files("ar-uthmani")];
  assert.equal(await packComplete(undefined, "uthmani"), true);
});

test("আংশিক (১০০/১১৪) → সম্পন্ন নয়", async () => {
  keys = [...base, ...files("ar-uthmani", 100)];
  assert.equal(await packComplete(undefined, "uthmani"), false);
});

test("বেস অসম্পূর্ণ হলে কখনোই সম্পন্ন নয়", async () => {
  keys = [...files("ar", 50), ...files("tr/bn_khan", 50), ...files("ar-uthmani")];
  assert.equal(await packComplete(undefined, "uthmani"), false);
});

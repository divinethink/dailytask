import test from "node:test";
import assert from "node:assert/strict";
import { applyOp, cleanItems, planPercent, canStar, buildReport, carryList, quarterEnded, applySectionOp, planSections } from "../src/legacy/planCore.js";

const a = { id: "a1", section: "book", title: "বই" };
test("একই id দুবার দিলে একটাই থাকে, মোছা যায়", () => {
  const l = applyOp(applyOp([], { put: a }), { put: a });
  assert.equal(l.length, 1);
  assert.equal(applyOp(l, { remove: "a1" }).length, 0);
});
test("অবৈধ লক্ষ্য বাদ", () => {
  assert.equal(cleanItems([a, { ...a, section: "x" }, { ...a, title: " " }]).length, 1);
  assert.throws(() => applyOp([], { put: {} }));
});
test("অগ্রগতি ও তারকা-সীমা", () => {
  const l = cleanItems([{ ...a, target: 4, count: 2 }, { ...a, id: "b", done: true }]);
  assert.equal(planPercent(l), 75);
  assert.equal(planPercent([]), 0);
  assert.equal(canStar([1, 2, 3].map((id) => ({ id, star: true })), 4), false);
});

test("স্থগিত লক্ষ্য রিপোর্টের বাইরে; পরের বছরে একবারই যায়", () => {
  const l = cleanItems([a, { ...a, id: "b", done: true }, { ...a, id: "c", hold: "paused" }, { ...a, id: "d", hold: "dropped" }]);
  assert.equal(buildReport([["book", "বই"]], l).percent, 50);
  assert.deepEqual(carryList(l, []).map((i) => i.id), ["a1", "c"]);
  assert.equal(carryList(l, carryList(l, [])).length, 0);
  assert.equal(quarterEnded(2027, 1, new Date(2027, 2, 31)), false);
  assert.equal(quarterEnded(2027, 1, new Date(2027, 3, 1)), true);
});

test("খাত লুকালে লক্ষ্য অন্যান্য-তে যায়; বই লুকানো যায় না", () => {
  const p = { items: cleanItems([{ ...a, section: "amol" }]), custom: [], names: {}, hidden: [] };
  const h = applySectionOp(p, { hide: "amol" });
  assert.equal(h.items[0].section, "other");
  assert.ok(!planSections(h).some((s) => s.id === "amol"));
  assert.deepEqual(applySectionOp(p, { hide: "book" }).hidden, []);
  assert.equal(applySectionOp(p, { rename: { id: "other", name: "বাকি" } }).names.other, "বাকি");
});

test("টিক দেওয়া বই বছরের লক্ষ্যে গোনা হয়, লেখকের নাম থাকে", () => {
  const goal = { ...a, id: "ybook", target: 2, count: 9 };
  const l = cleanItems([goal, { ...a, done: true, author: " লেখক " }]);
  assert.equal(l[0].count, 1);
  assert.equal(l[1].author, "লেখক");
  assert.equal(applyOp(l, { remove: "a1" })[0].count, 0);
});

import test from "node:test";
import assert from "node:assert/strict";
import { pickCachedBoot, readMarker, writeMarker } from "../src/legacy/bootCacheCore.js";

const base = () => ({
  family: { migrationState: "v2", dataCollectionName: "data_a", familyCode: "a" },
  members: [{ id: "m1", googleUid: "u1" }, { id: "m2" }, { id: "old" }],
  marker: { uid: "u1", ids: ["m1", "m2"] },
  uid: "u1",
  familyCode: "a"
});

test("পুরো ক্যাশে শুধু নিশ্চিত-সদস্যরা আসে", () => {
  assert.deepEqual(pickCachedBoot(base()).members.map((m) => m.id), ["m1", "m2"]);
});

test("অসম্পূর্ণ বা অন্য অ্যাকাউন্টের ক্যাশে পুরনো পথ", () => {
  const bad = [
    { marker: null },
    { uid: "u2" },
    { members: [{ id: "m1", googleUid: "u1" }] },
    { members: [] },
    { family: null },
    { family: { migrationState: "legacy", dataCollectionName: "data_a" } },
    { family: { migrationState: "v2" } },
    { familyCode: "b" },
    { members: [{ id: "m1" }, { id: "m2" }] }
  ];
  for (const change of bad) assert.equal(pickCachedBoot({ ...base(), ...change }), null, JSON.stringify(change));
});

test("marker লেখা, পড়া ও মোছা", () => {
  const data = new Map();
  const store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  writeMarker(store, "f", "u1", ["m1"]);
  assert.deepEqual(readMarker(store, "f"), { uid: "u1", ids: ["m1"] });
  writeMarker(store, "f", "u1", []);
  assert.equal(readMarker(store, "f"), null);
});

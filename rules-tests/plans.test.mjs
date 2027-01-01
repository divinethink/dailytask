// পরিকল্পনা: users/{uid}/plans/{year} — শুধু নিজ uid
import test, { before, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc } from "firebase/firestore";

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-dailytask-plans", firestore: { rules: readFileSync("firestore.rules", "utf8") } });
});
after(async () => { await env.cleanup(); });

// প্রতি context-এ firestore() একবারই ডাকা যায়
const ref = (db, year = "2027") => doc(db, "users", "u1", "plans", year);
const good = { v: 1, items: [], updatedAt: 1 };

test("নিজের পরিকল্পনা লেখা ও পড়া যায়", async () => {
  const me = env.authenticatedContext("u1").firestore();
  await assertSucceeds(setDoc(ref(me), good));
  await assertSucceeds(getDoc(ref(me)));
});
test("অন্য কেউ পড়তে বা লিখতে পারে না", async () => {
  for (const ctx of [env.authenticatedContext("u2"), env.unauthenticatedContext()]) {
    const other = ctx.firestore();
    await assertFails(getDoc(ref(other)));
    await assertFails(setDoc(ref(other), good));
  }
});
test("ভুল বছর, বাড়তি ফিল্ড ও সীমার বেশি তালিকা আটকায়", async () => {
  const me = env.authenticatedContext("u1").firestore();
  await assertFails(setDoc(ref(me, "abc"), good));
  await assertFails(setDoc(ref(me), { ...good, x: 1 }));
  await assertFails(setDoc(ref(me), { ...good, items: Array(201).fill(0) }));
  await assertFails(setDoc(ref(me), { ...good, custom: Array(13).fill(0) }));
  await assertFails(setDoc(ref(me), { ...good, hiddenSections: ["a", "b", "c", "d"] }));
});

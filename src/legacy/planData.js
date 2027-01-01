// পরিকল্পনা (data-layer): users/{uid}/plans/{year}, শুধু নিজের
import { dbModular as db } from "./firebaseConfig.js";
import { doc, getDoc, runTransaction } from "firebase/firestore";
import { cleanItems, cleanCustom, applyOp, carryList, applySectionOp, cleanNames, cleanHidden, ITEMS_MAX, CUSTOM_MAX } from "./planCore.js";

const ref = (uid, year) => doc(db, "users", uid, "plans", String(year));

const parse = (snap) => {
  const d = snap.exists() ? snap.data() : {};
  return { items: cleanItems(d.items), custom: cleanCustom(d.custom), reviews: d.reviews || {}, names: cleanNames(d.sectionNames), hidden: cleanHidden(d.hiddenSections) };
};

export async function loadPlan(uid, year) {
  return parse(await getDoc(ref(uid, year)));
}

// খালি হলে নতুন ফিল্ড লেখা হয় না
const write = (tx, r, p) => tx.set(r, { v: 1, items: p.items, custom: p.custom, reviews: p.reviews, updatedAt: Date.now(),
  ...(Object.keys(p.names).length && { sectionNames: p.names }), ...(p.hidden.length && { hiddenSections: p.hidden }) });

// transaction: অন্য ডিভাইসের পরিবর্তন মুছে যায় না
export function savePlanOp(uid, year, op) {
  return runTransaction(db, async (tx) => {
    let p = parse(await tx.get(ref(uid, year)));
    if (op.put || op.remove) p.items = applyOp(p.items, op);
    if (op.section && !p.custom.some((s) => s.id === op.section.id)) {
      if (p.custom.length >= CUSTOM_MAX) throw new Error("full");
      p.custom = cleanCustom([...p.custom, op.section]);
    }
    p = applySectionOp(p, op);
    // প্রথমবার সেভ করা রিপোর্টই থাকে
    if (op.review && !p.reviews[op.review.key]) p.reviews = { ...p.reviews, [op.review.key]: op.review.data };
    write(tx, ref(uid, year), p);
    return p;
  });
}

// বাকি লক্ষ্য পরের বছরে কপি; পুরনো বছর অপরিবর্তিত
export function carryForward(uid, year) {
  return runTransaction(db, async (tx) => {
    const from = parse(await tx.get(ref(uid, year)));
    const to = parse(await tx.get(ref(uid, year + 1)));
    const add = carryList(from.items, to.items);
    if (to.items.length + add.length > ITEMS_MAX) throw new Error("full");
    to.items = [...to.items, ...add];
    to.custom = cleanCustom([...to.custom, ...from.custom.filter((s) => !to.custom.some((t) => t.id === s.id))]);
    write(tx, ref(uid, year + 1), to);
    return add.length;
  });
}

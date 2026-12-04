// শুধু ফোনের Firestore ক্যাশ থেকে পড়ে; সার্ভারে কিছু চায় না, কিছু লেখেও না।
import { collection, doc, getDocFromCache, getDocsFromCache } from "firebase/firestore";
import { dbModular as db, authModular as auth } from "./firebaseConfig.js";
import { pickCachedBoot, readMarker } from "./bootCacheCore.js";

export async function readBootCache() {
  try {
    const uid = auth.currentUser ? auth.currentUser.uid : null;
    const familyId = localStorage.getItem("family_id");
    const familyCode = localStorage.getItem("family_code");
    if (!uid || !familyId || !familyCode) return null;
    const marker = readMarker(localStorage, familyId);
    if (!marker || marker.uid !== uid) return null;
    const familyRef = doc(db, "families", familyId);
    const [famSnap, memSnap] = await Promise.all([
      getDocFromCache(familyRef),
      getDocsFromCache(collection(familyRef, "members"))
    ]);
    const picked = pickCachedBoot({
      family: famSnap.exists() ? famSnap.data() : null,
      members: memSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      marker,
      uid,
      familyCode
    });
    return picked ? { ...picked, familyId, familyCode, uid } : null;
  } catch {
    return null;
  }
}

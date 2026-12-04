// ক্যাশ-আগে বুটের নিয়ম (কোনো Firebase/DOM নেই, তাই test করা যায়)।
// "marker" = শেষবার সার্ভার থেকে নিশ্চিত হওয়া সদস্য-আইডির তালিকা, শুধু এই ফোনে (localStorage)।
export const markerKey = (familyId) => "dt_boot_members_" + familyId;

export function readMarker(store, familyId) {
  try {
    const m = JSON.parse(store.getItem(markerKey(familyId)));
    return m && typeof m.uid === "string" && Array.isArray(m.ids) && m.ids.length ? m : null;
  } catch {
    return null;
  }
}

export function writeMarker(store, familyId, uid, ids) {
  try {
    if (uid && ids.length) store.setItem(markerKey(familyId), JSON.stringify({ uid, ids }));
    else store.removeItem(markerKey(familyId));
  } catch { /* storage বন্ধ থাকলে পরের বার পুরনো পথ */ }
}

// ক্যাশের তথ্য পুরো ও এই অ্যাকাউন্টের হলে সদস্য-তালিকা, নইলে null (তখন পুরনো পথ)।
export function pickCachedBoot({ family, members, marker, uid, familyCode }) {
  if (!family || !marker || !uid || marker.uid !== uid) return null;
  if (family.migrationState !== "v2" || !family.dataCollectionName) return null;
  if (family.familyCode && family.familyCode !== familyCode) return null;
  const byId = new Map((members || []).map((m) => [m.id, m]));
  const list = marker.ids.map((id) => byId.get(id));
  if (list.some((m) => !m)) return null;
  if (!list.some((m) => m.googleUid === uid)) return null;
  return { members: list, dataCollectionName: family.dataCollectionName };
}

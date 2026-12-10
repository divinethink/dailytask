// prayerCalc.js — নামাজের সময় ফোনেই হিসাব (pure, নেট/Firebase/React ছাড়া)।
// পদ্ধতি: Karachi (ফজর ১৮°, ইশা ১৮°) — Aladhan method=1-এর মতোই; আসর: শাফি/অন্যান্য ছায়া ১×, হানাফী ২×।
// সূর্যোদয়/সূর্যাস্ত: সূর্য-কেন্দ্র ০.৮৩৩° (আলোকবক্রতা সহ)। যোহর = সূর্য মধ্যগগনে (দুপুর)।
// ব্যবহার: সার্ভার/ক্যাশ কিছুই না পেলে, অথবা নতুন জায়গায় সাথে সাথে দেখাতে। Aladhan-এর ফল পেলে সেটাই চূড়ান্ত।
// গণিত PrayTimes.org-এর প্রকাশিত সূত্র অনুযায়ী (সৌর অবস্থান ≈ ১ মিনিটের সঠিকতা)।

const D2R = Math.PI / 180;
const sin = (d) => Math.sin(d * D2R);
const cos = (d) => Math.cos(d * D2R);
const tan = (d) => Math.tan(d * D2R);
const asin = (x) => Math.asin(x) / D2R;
const acos = (x) => Math.acos(x) / D2R;
const atan = (x) => Math.atan(x) / D2R;
const atan2 = (y, x) => Math.atan2(y, x) / D2R;
const fix = (a, b) => {
  const r = a - b * Math.floor(a / b);
  return r < 0 ? r + b : r;
};

const FAJR_ANGLE = 18;
const ISHA_ANGLE = 18;
const SUN_ANGLE = 0.833;

function julian(y, m, d) {
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}

// (দিনের সৌর অবস্থান) jd-তে: declination ও equation of time (ঘণ্টা)
function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * D, 360);
  const q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = fix(atan2(cos(e) * sin(L), cos(L)) / 15, 24);
  return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - RA };
}

// ঘণ্টা (দশমিক) → "HH:MM" (নিকটতম মিনিট)
function fmt(hours) {
  if (typeof hours !== "number" || !isFinite(hours)) return null;
  const total = Math.round(fix(hours, 24) * 60) % 1440;
  return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
}

// ফেরত: Aladhan-এর মতো { Fajr, Sunrise, Dhuhr, Asr, Sunset, Maghrib, Isha } ("HH:MM"), না পারলে null।
// tz = ঘণ্টায় UTC-অফসেট (বাংলাদেশ = 6)।
function computePrayerTimes({ lat, lon, madhab, year, month, day, tz }) {
  if (![lat, lon, year, month, day, tz].every((n) => typeof n === "number" && isFinite(n))) return null;
  if (Math.abs(lat) > 66) return null; // মেরু-অঞ্চলে সূত্র অচল — বাইরের সোর্সই ভরসা
  const jd = julian(year, month, day) - lon / (15 * 24);
  const noonPos = sunPosition(jd + 0.5);
  const mid = fix(12 - noonPos.eqt, 24); // স্থানীয় সৌর সময়ে দুপুর
  const dhuhrUtc = mid + tz - lon / 15;
  const at = (angle, ccw, approxHour) => {
    // approxHour-এ সূর্যের declination নিয়ে hour-angle
    const pos = sunPosition(jd + approxHour / 24);
    const x = (-sin(angle) - sin(pos.decl) * sin(lat)) / (cos(pos.decl) * cos(lat));
    if (x < -1 || x > 1) return NaN;
    const mm = fix(12 - pos.eqt, 24);
    return mm + (ccw ? -1 : 1) * (acos(x) / 15) + tz - lon / 15;
  };
  const factor = madhab === 1 ? 2 : 1;
  const asrAngle = -(Math.atan(1 / (factor + tan(Math.abs(lat - noonPos.decl)))) / D2R);
  const fajr = at(FAJR_ANGLE, true, 5);
  const sunrise = at(SUN_ANGLE, true, 6);
  const asr = at(asrAngle, false, 15.5);
  const sunset = at(SUN_ANGLE, false, 18);
  const isha = at(ISHA_ANGLE, false, 19.5);
  const out = { Fajr: fmt(fajr), Sunrise: fmt(sunrise), Dhuhr: fmt(dhuhrUtc), Asr: fmt(asr), Sunset: fmt(sunset), Maghrib: fmt(sunset), Isha: fmt(isha) };
  return Object.values(out).every((v) => v) ? out : null;
}

export { computePrayerTimes };

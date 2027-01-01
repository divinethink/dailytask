import { buildReport, rating, quarterEnded } from "../legacy/planCore.js";
import { useBackLayer } from "../legacy/backNav.js";

const bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
const card = "bg-white rounded-2xl border border-slate-200 shadow-sm p-4";
const MONTHS = ["জানুয়ারি – মার্চ", "এপ্রিল – জুন", "জুলাই – সেপ্টেম্বর", "অক্টোবর – ডিসেম্বর"];

export default function PlanReview({ start, year, plan, sections, busy, msg, onSave, onClose }) {
  const now = new Date();
  const [q, setQ] = React.useState(start ?? (year === now.getFullYear() ? Math.floor(now.getMonth() / 3) + 1 : 1));
  useBackLayer(true, onClose);

  const saved = plan.reviews["q" + q];
  const r = saved || buildReport(sections, plan.items);
  const prev = q > 1 ? plan.reviews["q" + (q - 1)] : null;
  const gain = q === 1 ? r.percent : prev ? Math.max(0, r.percent - prev.percent) : null;
  const before = prev && new Set(prev.done.map((d) => d.id));
  const fresh = q <= 1 ? r.done : before ? r.done.filter((d) => !before.has(d.id)) : null;

  return (
    <div className="min-h-screen pb-24 px-3 pt-3 space-y-3 text-sm text-slate-800" style={{ background: "var(--theme-page, #F4F7F1)" }}>
      <button type="button" onClick={onClose} className="py-2 font-bold">‹ পরিকল্পনা পাতা</button>
      <h1 className="text-xl font-bold">{q ? "ত্রৈমাসিক পর্যালোচনা" : "বছর ফিরে দেখা"}</h1>
      <div className={q ? "grid grid-cols-4 gap-2" : "hidden"}>
        {["১ম", "২য়", "৩য়", "৪র্থ"].map((t, n) => (
          <button key={n} type="button" aria-pressed={q === n + 1} onClick={() => setQ(n + 1)} className="h-11 rounded-xl border border-slate-300 bg-white font-bold" style={q === n + 1 ? { background: "var(--theme-primary)", color: "#fff" } : undefined}>{t}</button>
        ))}
      </div>
      <div>{q ? MONTHS[q - 1] : "পুরো বছর"} {bn(year)}</div>
      {msg && <div role="alert" className="rounded-xl bg-amber-50 border border-amber-300 p-3">{msg}</div>}
      <div className={card}>
        <div className="flex justify-between font-bold"><span>{bn(year)}-এর পরিকল্পনার অগ্রগতি</span><span className="text-2xl">{bn(r.percent)}%</span></div>
        <div className={q ? "" : "hidden"}>{gain === null ? "আগের ত্রৈমাসিকের রিপোর্ট সেভ নেই, তাই মূল্যায়ন দেখানো যাচ্ছে না।" : <>এই ৩ মাসে {bn(gain)}%: <b>{rating(gain)}</b></>}</div>
      </div>
      {fresh && (
        <div className={card}>
          <b>{q ? "এই ৩ মাসে সম্পন্ন" : "এ বছরে সম্পন্ন"}</b>
          {fresh.length ? fresh.map((d) => <div key={d.id}>✓ {d.title}</div>) : <div>কোনো লক্ষ্য সম্পন্ন হয়নি।</div>}
        </div>
      )}
      {r.sections.map((s) => (
        <div key={s.id} className={card}>
          <div className="flex justify-between font-bold"><span>{s.name}</span><span>{bn(s.percent)}%</span></div>
          <div className="text-slate-500">{bn(s.total)}টি লক্ষ্যের {bn(s.done)}টি সম্পন্ন</div>
          {s.remaining.length > 0 && <><b>বাকি</b>{s.remaining.map((t, n) => <div key={n}>• {t}</div>)}</>}
        </div>
      ))}
      {saved ? <div>{new Date(saved.at).toLocaleDateString("bn-BD")} তারিখে সেভ করা রিপোর্ট</div>
        : !q ? null : !quarterEnded(year, q) ? <div>ত্রৈমাসিক শেষ হলে রিপোর্ট সেভ করা যাবে।</div>
        : <button type="button" disabled={busy || !plan.items.length} className="w-full h-11 rounded-full font-bold disabled:opacity-50" style={{ background: "var(--theme-primary)", color: "#fff" }} onClick={() => onSave({ key: "q" + q, data: { ...r, at: Date.now() } })}>রিপোর্ট সেভ করুন</button>}
    </div>
  );
}

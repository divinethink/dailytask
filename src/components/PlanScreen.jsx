import { PLAN_SECTIONS, planPercent, canStar, CUSTOM_MAX } from "../legacy/planCore.js";
import { loadPlan, savePlanOp, carryForward } from "../legacy/planData.js";
import PlanReview from "./PlanReview.jsx";
import { useBackLayer } from "../legacy/backNav.js";

const bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
const card = "bg-white rounded-2xl border border-slate-200 shadow-sm p-4";
const main = { background: "var(--theme-primary)", color: "#fff" };
const Bar = ({ p }) => (
  <div className="h-2 rounded-full bg-slate-200 mt-2"><div className="h-2 rounded-full" style={{ width: p + "%", background: "var(--theme-primary)" }} /></div>
);

export default function PlanScreen({ uid, onClose }) {
  const [year, setYear] = React.useState(new Date().getFullYear());
  const [plan, setPlan] = React.useState(null);
  const [review, setReview] = React.useState(false);
  const [name, setName] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [menu, setMenu] = React.useState("");
  const [q, setQ] = React.useState(0);
  const [sec, setSec] = React.useState("book");
  const [form, setForm] = React.useState(null);
  const [msg, setMsg] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const current = React.useRef(year);
  current.current = year;
  useBackLayer(true, onClose);

  React.useEffect(() => {
    let alive = true;
    setPlan(null); setSec("book"); setMsg(""); setForm(null);
    loadPlan(uid, year).then((data) => alive && setPlan(data))
      .catch(() => alive && setMsg("পরিকল্পনা আনা যায়নি। ইন্টারনেট দেখে আবার খুলুন।"));
    return () => { alive = false; };
  }, [uid, year]);

  async function save(op) {
    const y = year;
    setBusy(true); setMsg("");
    try {
      const data = await savePlanOp(uid, y, op);
      if (current.current === y) { setPlan(data); if (op.put) setForm(null); if (op.section) setName(""); }
    } catch (e) {
      setMsg("সেভ হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    }
    setBusy(false);
  }

  async function carry() {
    if (!window.confirm(`অসম্পূর্ণ লক্ষ্যগুলো ${bn(year + 1)} সালে নেবেন?`)) return;
    setBusy(true); setMsg("");
    try {
      const n = await carryForward(uid, year);
      setMsg(n ? `${bn(n)}টি লক্ষ্য ${bn(year + 1)} সালে যোগ হয়েছে।` : "নেওয়ার মতো নতুন কোনো লক্ষ্য নেই।");
    } catch (e) {
      setMsg("আনা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    }
    setBusy(false);
  }

  const items = plan && plan.items;
  const sections = plan ? [...PLAN_SECTIONS, ...plan.custom.map((s) => [s.id, s.name])] : PLAN_SECTIONS;
  const shown = (items || []).filter((i) => !q || i.quarter === q);
  const inSec = shown.filter((i) => i.section === sec).sort((a, b) => b.star - a.star);
  const pct = planPercent(shown);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const field = "w-full border border-slate-300 rounded-xl px-3 py-2 bg-white";

  if (review && plan) {
    return <PlanReview start={q} year={year} plan={plan} sections={sections} busy={busy} msg={msg} onSave={(r) => save({ review: r })} onClose={() => setReview(false)} />;
  }

  return (
    <div className="min-h-screen pb-24 px-3 pt-3 space-y-3 text-sm text-slate-800" style={{ background: "var(--theme-page, #F4F7F1)" }}>
      <button type="button" onClick={onClose} className="py-2 font-bold">‹ মেনু</button>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">পরিকল্পনা পাতা</h1>
        <div className={card + " !p-1 !rounded-full flex items-center"}>
          <button type="button" aria-label="আগের বছর" className="w-11 h-11" onClick={() => setYear(year - 1)}>‹</button>
          <b>{bn(year)}</b>
          <button type="button" aria-label="পরের বছর" className="w-11 h-11" onClick={() => setYear(year + 1)}>›</button>
        </div>
      </div>
      {msg && <div role="alert" className="rounded-xl bg-amber-50 border border-amber-300 p-3">{msg}</div>}
      {!items ? (!msg && <div className={card}>আনা হচ্ছে…</div>) : (
        <>
          <div className={card}>
            <div className="flex justify-between font-bold"><span>{q ? "ত্রৈমাসিকের" : "বছরের"} অগ্রগতি</span><span className="text-2xl">{bn(pct)}%</span></div>
            <div className="text-slate-500">{bn(shown.filter((i) => !i.hold).length)}টি লক্ষ্যের {bn(shown.filter((i) => i.done && !i.hold).length)}টি সম্পন্ন</div>
            <Bar p={pct} />
            <div className="grid grid-cols-5 gap-2 mt-3">
              {["মোট", "১ম", "২য়", "৩য়", "৪র্থ"].map((t, n) => (
                <button key={n} type="button" aria-pressed={q === n} onClick={() => setQ(n)} className="h-11 rounded-xl border border-slate-200 font-bold" style={q === n ? main : undefined}>{t}</button>
              ))}
            </div>
            <div className="text-center text-slate-500 mt-2">{q ? "বাছাই করা ত্রৈমাসিক" : "পুরো বছর"}</div>
          </div>
          <button type="button" className="w-full h-11 rounded-full border border-slate-300 bg-white font-bold" onClick={() => setReview(true)}>{["১ম", "২য়", "৩য়", "৪র্থ"][(q || Math.floor(new Date().getMonth() / 3) + 1) - 1]} ত্রৈমাসিকের পর্যালোচনা</button>
          <div className="flex items-center justify-between gap-2 pt-2">
            <h2 className="text-lg font-bold">পরিকল্পনাসমূহ</h2>
          <button type="button" className="px-5 h-11 rounded-full font-bold" style={main} onClick={() => setForm({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), section: sec, title: "", note: "", quarter: q, target: "" })}>+ লক্ষ্য যোগ করুন</button>
          </div>
          {form && (
            <div className={card + " space-y-2"}>
              <select aria-label="খাত" className={field} value={form.section} onChange={(e) => set("section", e.target.value)}>{sections.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
              <input autoFocus aria-label="লক্ষ্য" placeholder="লক্ষ্য লিখুন" maxLength={150} className={field} value={form.title} onChange={(e) => set("title", e.target.value)} />
              <input aria-label="সংখ্যার লক্ষ্য" placeholder="সংখ্যার লক্ষ্য (ঐচ্ছিক), যেমন 12" type="number" inputMode="numeric" className={field} value={form.target || ""} onChange={(e) => set("target", e.target.value)} />
              <select aria-label="ত্রৈমাসিক" className={field} value={form.quarter} onChange={(e) => set("quarter", Number(e.target.value))}>{["পুরো বছর", "১ম ত্রৈমাসিক", "২য় ত্রৈমাসিক", "৩য় ত্রৈমাসিক", "৪র্থ ত্রৈমাসিক"].map((t, n) => <option key={n} value={n}>{t}</option>)}</select>
              <textarea aria-label="নোট" placeholder="নোট (ঐচ্ছিক)" maxLength={500} className={field} value={form.note} onChange={(e) => set("note", e.target.value)} />
              <div className="flex gap-2">
                <button type="button" disabled={busy || !form.title.trim()} className="flex-1 h-11 rounded-xl font-bold disabled:opacity-50" style={main} onClick={() => save({ put: form })}>সেভ করুন</button>
                <button type="button" className="flex-1 h-11 rounded-xl border border-slate-300" onClick={() => setForm(null)}>বাতিল</button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            {sections.map(([id, name]) => {
              const l = shown.filter((i) => i.section === id);
              return (
                <button key={id} type="button" aria-pressed={sec === id} onClick={() => setSec(id)} className={card + " text-left"} style={sec === id ? { borderColor: "var(--theme-primary)", borderWidth: 2 } : undefined}>
                  <b>{name}</b><div className="text-slate-500">{l.length ? `${bn(l.filter((i) => i.done).length)} / ${bn(l.length)} সম্পন্ন` : "লক্ষ্য নেই"}</div>
                </button>
              );
            })}
          </div>
          {plan.custom.length < CUSTOM_MAX && (!adding ? (
            <button type="button" className="w-full h-12 rounded-2xl border-2 border-dashed border-slate-300 font-bold" onClick={() => setAdding(true)}>+ আরও পরিকল্পনা যুক্ত করুন</button>
          ) : (
            <div className="flex gap-2">
              <input aria-label="নতুন খাত" placeholder="নতুন খাতের নাম" maxLength={40} className={field} value={name} onChange={(e) => setName(e.target.value)} />
              <button type="button" disabled={busy || !name.trim()} className="px-4 min-h-[44px] rounded-xl border border-slate-300 bg-white disabled:opacity-50" onClick={() => save({ section: { id: "c" + Date.now().toString(36), name } })}>যোগ</button>
            </div>
          ))}
          <h2 className="text-lg font-bold pt-2">{(sections.find((x) => x[0] === sec) || sections[0])[1]}</h2>
          {sec === "book" && !items.some((i) => i.id === "ybook") && (
            <div className={card + " flex items-center justify-between gap-3"}>
              <div><b>বছরে বই পড়ার লক্ষ্য</b><div className="text-slate-500">সংখ্যার লক্ষ্য দেওয়া নেই</div></div>
              <button type="button" className="px-4 h-11 rounded-full border border-slate-300 font-bold" onClick={() => setForm({ id: "ybook", section: "book", title: "বছরে বই পড়ার লক্ষ্য", note: "", quarter: 0, target: "" })}>লক্ষ্য ঠিক করুন</button>
            </div>
          )}
          {plan.custom.some((s) => s.id === sec) && !items.some((i) => i.section === sec) && (
            <button type="button" className="py-2 text-red-600" disabled={busy} onClick={() => { save({ dropSection: sec }); setSec("book"); }}>খালি খাতটি মুছুন</button>
          )}
          {inSec.map((i) => (
            <div key={i.id} className={card}>
              <div className="flex items-start gap-3">
                <input type="checkbox" aria-label="সম্পন্ন" className="w-6 h-6 mt-1" checked={i.done} disabled={busy || i.target > 0} onChange={() => save({ put: { ...i, done: !i.done } })} />
                <div className="flex-1 min-w-0 break-words"><b>{i.title}</b>{i.note && <div className="text-slate-500">{i.note}</div>}</div>
                <button type="button" aria-label="আরও অপশন" aria-expanded={menu === i.id} className="order-last w-11 h-11 rounded-full border border-slate-200" onClick={() => setMenu(menu === i.id ? "" : i.id)}>⋯</button>
                <button type="button" aria-label="জরুরি চিহ্ন" aria-pressed={i.star} disabled={busy || (!i.star && !canStar(items, i.id))} className="w-11 h-11 text-xl disabled:opacity-30" onClick={() => save({ put: { ...i, star: !i.star } })}>{i.star ? "★" : "☆"}</button>
              </div>
              {i.target > 0 && (
                <div className="flex items-center gap-3 mt-2">
                  <button type="button" aria-label="কমান" disabled={busy || !i.count} className="w-11 h-11 rounded-xl border" onClick={() => save({ put: { ...i, count: i.count - 1 } })}>−</button>
                  <b>{bn(i.count)} / {bn(i.target)}</b>
                  <button type="button" aria-label="বাড়ান" disabled={busy} className="w-11 h-11 rounded-xl border" onClick={() => save({ put: { ...i, count: i.count + 1 } })}>+</button>
                </div>
              )}
              {menu === i.id && <div className="flex justify-end items-center gap-4 mt-1">
                <select aria-label="অবস্থা" className="mr-auto min-h-[44px] bg-white" disabled={busy} value={i.hold} onChange={(e) => save({ put: { ...i, hold: e.target.value } })}>
                  <option value="">চলমান</option><option value="paused">স্থগিত</option><option value="dropped">বাদ</option>
                </select>
                <button type="button" className="py-2" onClick={() => setForm(i)}>সম্পাদনা</button>
                <button type="button" className="py-2 text-red-600" disabled={busy} onClick={() => window.confirm("লক্ষ্যটি মুছে ফেলবেন?") && save({ remove: i.id })}>মুছুন</button>
              </div>}
            </div>
          ))}
          <button type="button" disabled={busy || !items.length} className="w-full h-11 rounded-full border border-slate-300 bg-white disabled:opacity-50" onClick={carry}>বাকি লক্ষ্য {bn(year + 1)} সালে নিন</button>
        </>
      )}
    </div>
  );
}

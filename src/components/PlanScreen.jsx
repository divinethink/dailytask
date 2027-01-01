import { planPercent, planSections, canStar, quarterEnded, CUSTOM_MAX } from "../legacy/planCore.js";
import { loadPlan, savePlanOp, carryForward } from "../legacy/planData.js";
import PlanReview from "./PlanReview.jsx";
import { useBackLayer } from "../legacy/backNav.js";

const bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
const ORD = ["১ম", "২য়", "৩য়", "৪র্থ"];
const box = "bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden";
const field = "w-full border border-slate-300 rounded-2xl px-4 py-3 bg-white";
const round = "w-11 h-11 shrink-0 rounded-full border border-slate-200 flex items-center justify-center";
const main = { background: "var(--theme-primary)", color: "#fff" };
const soft = { background: "var(--theme-soft, #E8F0EE)", color: "var(--theme-primary)" };
const ICONS = {
  book: "M5 4h14v16H7a2 2 0 0 1 0-4h12", quran: "M12 6c-2-2-6-2-9-1v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1zm0 0v14",
  amol: "M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.400 9.400l6-.8z", study: "M2 9l10-5 10 5-10 5zm4 2v5c3 3 9 3 12 0v-5",
  family: "M3 11l9-7 9 7M5 10v10h14V10", other: "M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z",
};
const Icon = ({ id }) => (
  <span className="w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center" style={soft}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[id] || ICONS.other} /></svg>
  </span>
);

function Sheet({ onClose, children }) {
  useBackLayer(true, onClose);
  return (
    <div className="fixed inset-0 z-50 flex items-end" style={{ background: "rgba(0,0,0,.4)" }} onClick={onClose}>
      <div role="dialog" aria-modal="true" className="w-full max-h-[85vh] overflow-y-auto bg-white rounded-t-3xl p-4 pb-8 space-y-3" onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

export default function PlanScreen({ uid, onClose }) {
  const [year, setYear] = React.useState(new Date().getFullYear());
  const [plan, setPlan] = React.useState(null);
  const [q, setQ] = React.useState(0);
  const [form, setForm] = React.useState(null);
  const [edit, setEdit] = React.useState(null);
  const [more, setMore] = React.useState(false);
  const [view, setView] = React.useState({});
  const [review, setReview] = React.useState(null);
  const [msg, setMsg] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const current = React.useRef(year);
  current.current = year;
  useBackLayer(true, onClose);

  React.useEffect(() => {
    let alive = true;
    setPlan(null); setMsg(""); setForm(null); setEdit(null); setView({});
    loadPlan(uid, year).then((d) => alive && setPlan(d))
      .catch(() => alive && setMsg("পরিকল্পনা আনা যায়নি। ইন্টারনেট দেখে আবার খুলুন।"));
    return () => { alive = false; };
  }, [uid, year]);

  async function run(job, done) {
    setBusy(true); setMsg("");
    try { done(await job()); } catch (e) { setMsg("সেভ হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।"); }
    setBusy(false);
  }
  const save = (op) => {
    const y = year;
    run(() => savePlanOp(uid, y, op), (d) => {
      if (current.current !== y) return;
      setPlan(d);
      if (!op.put || form) setForm(null);
      setEdit(null);
    });
  };
  const carry = () => window.confirm(`অসম্পূর্ণ লক্ষ্যগুলো ${bn(year + 1)} সালে নেবেন?`) &&
    run(() => carryForward(uid, year), (n) => setMsg(n ? `${bn(n)}টি লক্ষ্য ${bn(year + 1)} সালে যোগ হয়েছে।` : "নেওয়ার মতো নতুন কোনো লক্ষ্য নেই।"));

  const sections = plan ? planSections(plan) : [];
  if (review !== null && plan) {
    return <PlanReview start={review} year={year} plan={plan} sections={sections.map((s) => [s.id, s.name])} busy={busy} msg={msg} onSave={(r) => save({ review: r })} onClose={() => setReview(null)} />;
  }

  const items = plan ? plan.items : [];
  const shown = items.filter((i) => (!q || i.quarter === q) && !i.hold);
  const pct = planPercent(shown);
  const ended = [4, 3, 2, 1].find((n) => quarterEnded(year, n));
  const open = (f, extra) => { setMsg(""); setMore(!!extra); setForm(f); };
  const add = (section, x) => open({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), section, title: "", note: "", quarter: q, target: "", ...x });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const alertBox = msg && <div role="alert" className="rounded-2xl bg-amber-50 border border-amber-300 p-3">{msg}</div>;

  return (
    <div className="min-h-screen pb-28 px-4 pt-3 space-y-4 text-sm text-slate-800" style={{ background: "var(--theme-page, #F6F7F5)" }}>
      <button type="button" onClick={onClose} className="py-2 font-bold" style={{ color: "var(--theme-primary)" }}>‹ মেনু</button>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">পরিকল্পনা পাতা</h1>
        <div className="flex items-center bg-white rounded-full border border-slate-200">
          <button type="button" aria-label="আগের বছর" className="w-11 h-11" onClick={() => setYear(year - 1)}>‹</button>
          <b>{bn(year)}</b>
          <button type="button" aria-label="পরের বছর" className="w-11 h-11" onClick={() => setYear(year + 1)}>›</button>
        </div>
      </div>
      {alertBox}
      {!plan ? (!msg && <div className={box + " p-4"}>আনা হচ্ছে…</div>) : (
        <>
          <div className="rounded-3xl p-5 shadow-md" style={main}>
            <div className="flex justify-between items-start">
              <div><b className="text-base">{q ? ORD[q - 1] + " ত্রৈমাসিকের" : "বছরের"} অগ্রগতি</b><div className="opacity-80">{bn(shown.length)}টি লক্ষ্যের {bn(shown.filter((i) => i.done).length)}টি সম্পন্ন</div></div>
              <span className="text-4xl font-bold">{bn(pct)}%</span>
            </div>
            <div className="h-2 rounded-full mt-3" style={{ background: "rgba(255,255,255,.25)" }}><div className="h-2 rounded-full" style={{ width: pct + "%", background: "var(--color-accent, #C89B3C)" }} /></div>
            <div className="flex mt-4 p-1 rounded-full" style={{ background: "rgba(255,255,255,.15)" }}>
              {["মোট", ...ORD].map((t, n) => (
                <button key={n} type="button" aria-pressed={q === n} onClick={() => setQ(n)} className="flex-1 h-11 rounded-full font-bold" style={q === n ? { background: "#fff", color: "var(--theme-primary)" } : undefined}>{t}</button>
              ))}
            </div>
          </div>
          {ended && <button type="button" className="w-full h-11 rounded-full border border-slate-300 bg-white font-bold" onClick={() => setReview(ended)}>{ORD[ended - 1]} ত্রৈমাসিকের পর্যালোচনা</button>}
          <h2 className="text-lg font-bold">খাতসমূহ</h2>
          {sections.map((s) => {
            const yid = s.kind === "fixed" ? "y" + s.id : "";
            const yearItem = items.find((i) => i.id === yid && i.target > 0);
            const all = items.filter((i) => i.section === s.id && (!q || i.quarter === q) && i !== yearItem);
            const counted = shown.filter((i) => i.section === s.id);
            const v = view[s.id];
            const list = v === "all" ? all : all.filter((i) => !i.done && !i.hold).sort((a, b) => b.star - a.star).slice(0, 3);
            const label = s.id === "book" ? "বছরে বই পড়ার লক্ষ্য" : "বছরে কুরআন খতমের লক্ষ্য";
            return (
              <section key={s.id} className={box}>
                <div className="flex items-center gap-3 p-3">
                  <Icon id={s.id} />
                  <button type="button" aria-expanded={v !== "shut"} className="flex-1 min-w-0 text-left min-h-[44px]" onClick={() => setView({ ...view, [s.id]: v === "shut" ? "" : "shut" })}>
                    <b className="text-base">{s.name} <span className="text-slate-400">{v === "shut" ? "▸" : "▾"}</span></b>
                    <div className="text-slate-500">{counted.length ? `${bn(counted.filter((i) => i.done).length)} / ${bn(counted.length)} সম্পন্ন` : "লক্ষ্য নেই"}</div>
                  </button>
                  {s.kind !== "fixed" && <button type="button" aria-label={s.name + " খাতের অপশন"} className="w-9 h-11 text-slate-500" onClick={() => { setMsg(""); setEdit(s); }}>⋯</button>}
                  <button type="button" aria-label={s.name + " খাতে লক্ষ্য যোগ"} className={round + " text-xl"} style={soft} onClick={() => add(s.id)}>+</button>
                </div>
                {v !== "shut" && yid && !q && (
                  <div className="flex items-center gap-2 px-4 py-3 border-t border-slate-200 bg-slate-50">
                    <div className="flex-1"><b>{label}</b><div className="text-slate-500">{!yearItem ? "সংখ্যার লক্ষ্য দেওয়া নেই" : s.id === "book" ? `${bn(yearItem.target)}টির মধ্যে ${bn(yearItem.count)}টি পড়া হয়েছে · ${bn(items.filter((i) => i.section === "book" && i.id !== "ybook" && i.hold !== "dropped").length)}টির নাম দেওয়া হয়েছে` : `${bn(yearItem.target)}টির মধ্যে ${bn(yearItem.count)}টি হয়েছে`}</div></div>
                    {yearItem && s.id !== "book" && <button type="button" aria-label="এক বাড়ান" disabled={busy} className={round + " bg-white"} onClick={() => save({ put: { ...yearItem, count: yearItem.count + 1 } })}>+১</button>}
                    <button type="button" className="px-4 h-11 rounded-full border border-slate-300 bg-white font-bold" onClick={() => (yearItem ? open(yearItem, true) : add(s.id, { ...items.find((i) => i.id === yid), id: yid, title: label, quarter: 0 }), setMore(true))}>{yearItem ? "বদলান" : "ঠিক করুন"}</button>
                  </div>
                )}
                {v !== "shut" && list.map((i) => (
                  <div key={i.id} className="flex items-center gap-2 px-3 py-2 border-t border-slate-200">
                    <button type="button" role="checkbox" aria-checked={i.done} aria-label="সম্পন্ন" disabled={busy || i.target > 0} className="w-11 h-11 shrink-0 flex items-center justify-center" onClick={() => save({ put: { ...i, done: !i.done } })}>
                      <span className="w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs" style={i.done ? main : { borderColor: "var(--theme-primary)" }}>{i.done ? "✓" : ""}</span>
                    </button>
                    <button type="button" className="flex-1 min-w-0 text-left break-words min-h-[44px]" onClick={() => open(i)}>
                      <b style={{ opacity: i.done || i.hold ? 0.55 : 1 }}>{i.star ? "★ " : ""}{i.title}</b>
                      <div className="text-slate-500">{i.hold ? (i.hold === "paused" ? "স্থগিত" : "বাদ") : i.done ? "সম্পন্ন" : i.target ? `${bn(i.count)} / ${bn(i.target)}` : "বাকি"}{i.author ? " · " + i.author : ""}</div>
                    </button>
                    {i.target > 0 && <button type="button" aria-label="এক বাড়ান" disabled={busy} className={round} onClick={() => save({ put: { ...i, count: i.count + 1 } })}>+১</button>}
                  </div>
                ))}
                {v !== "shut" && (v === "all" || all.length > list.length) && (
                  <button type="button" className="w-full h-11 border-t border-slate-200 font-bold" style={{ color: "var(--theme-primary)" }} onClick={() => setView({ ...view, [s.id]: v === "all" ? "" : "all" })}>{v === "all" ? "কম দেখুন" : `সব দেখুন (${bn(all.length)})`}</button>
                )}
              </section>
            );
          })}
          {plan.custom.length < CUSTOM_MAX && <button type="button" className="w-full h-14 rounded-3xl border-2 border-dashed border-slate-300 font-bold" style={{ color: "var(--theme-primary)" }} onClick={() => setEdit({ id: "c" + Date.now().toString(36), name: "", kind: "new" })}>+ নতুন খাত যোগ করুন</button>}
          {plan.hidden.map((id) => <button key={id} type="button" className="mr-2 px-4 h-11 rounded-full border border-slate-300 bg-white" onClick={() => save({ restore: id })}>{{ amol: "আমল", study: "শিক্ষা ও অর্জন", family: "পরিবার" }[id]} ফিরিয়ে আনুন</button>)}
          <div className="flex justify-center gap-6 font-bold underline" style={{ color: "var(--theme-primary)" }}>
            <button type="button" className="h-11" onClick={() => setReview(0)}>বছর ফিরে দেখা</button>
            {items.length > 0 && <button type="button" disabled={busy} className="h-11" onClick={carry}>বাকি লক্ষ্য {bn(year + 1)}-এ নিন</button>}
          </div>
        </>
      )}

      {form && (
        <Sheet onClose={() => setForm(null)}>
          {alertBox}
          <b className="text-base">{items.some((i) => i.id === form.id) ? "লক্ষ্য সম্পাদনা" : "নতুন লক্ষ্য"}</b>
          <input autoFocus aria-label="লক্ষ্য" placeholder={form.section === "book" && form.id !== "ybook" ? "বইয়ের নাম" : "লক্ষ্য লিখুন"} maxLength={150} className={field} value={form.title} onChange={(e) => set("title", e.target.value)} />
          {form.section === "book" && form.id !== "ybook" && <input aria-label="লেখক" placeholder="লেখক (ঐচ্ছিক)" maxLength={80} className={field} value={form.author || ""} onChange={(e) => set("author", e.target.value)} />}
          {!more ? <button type="button" className="h-11 font-bold" onClick={() => setMore(true)}>আরও ▾</button> : (
            <>
              <input aria-label="সংখ্যার লক্ষ্য" placeholder="সংখ্যার লক্ষ্য, যেমন 12" type="number" inputMode="numeric" className={field} value={form.target || ""} onChange={(e) => set("target", e.target.value)} />
              {form.target > 0 && form.id !== "ybook" && <input aria-label="হয়েছে কয়টি" placeholder="হয়েছে কয়টি" type="number" inputMode="numeric" className={field} value={form.count || ""} onChange={(e) => set("count", e.target.value)} />}
              <select aria-label="ত্রৈমাসিক" className={field} value={form.quarter} onChange={(e) => set("quarter", Number(e.target.value))}>{["পুরো বছর", ...ORD.map((o) => o + " ত্রৈমাসিক")].map((t, n) => <option key={n} value={n}>{t}</option>)}</select>
              <select aria-label="অবস্থা" className={field} value={form.hold || ""} onChange={(e) => set("hold", e.target.value)}><option value="">চলমান</option><option value="paused">স্থগিত</option><option value="dropped">বাদ</option></select>
              <textarea aria-label="নোট" placeholder="নোট" maxLength={500} className={field} value={form.note} onChange={(e) => set("note", e.target.value)} />
              <label className="flex items-center gap-2 h-11"><input type="checkbox" checked={!!form.star} disabled={!form.star && !canStar(items, form.id)} onChange={(e) => set("star", e.target.checked)} />★ বেশি জরুরি (সর্বোচ্চ ৩টি)</label>
            </>
          )}
          <button type="button" disabled={busy || !form.title.trim()} className="w-full h-12 rounded-2xl font-bold disabled:opacity-50" style={main} onClick={() => save({ put: form })}>সেভ করুন</button>
          {items.some((i) => i.id === form.id) && <button type="button" disabled={busy} className="w-full h-11 text-red-600" onClick={() => window.confirm("লক্ষ্যটি মুছে ফেলবেন?") && save({ remove: form.id })}>মুছুন</button>}
        </Sheet>
      )}

      {edit && (
        <Sheet onClose={() => setEdit(null)}>
          {alertBox}
          <b className="text-base">{edit.kind === "new" ? "নতুন খাত" : "খাত সম্পাদনা"}</b>
          <input autoFocus aria-label="খাতের নাম" placeholder="খাতের নাম" maxLength={40} className={field} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
          <button type="button" disabled={busy || !edit.name.trim()} className="w-full h-12 rounded-2xl font-bold disabled:opacity-50" style={main} onClick={() => save(edit.kind === "new" ? { section: { id: edit.id, name: edit.name } } : { rename: { id: edit.id, name: edit.name } })}>সেভ করুন</button>
          {(edit.kind === "base" || edit.kind === "custom") && (
            <button type="button" disabled={busy} className="w-full h-11 text-red-600" onClick={() => window.confirm("এই খাতের লক্ষ্যগুলো “অন্যান্য”-তে যাবে। এগিয়ে যাবেন?") && save(edit.kind === "base" ? { hide: edit.id } : { dropSection: edit.id })}>{edit.kind === "base" ? "খাতটি লুকান" : "খাতটি মুছুন"}</button>
          )}
        </Sheet>
      )}
    </div>
  );
}

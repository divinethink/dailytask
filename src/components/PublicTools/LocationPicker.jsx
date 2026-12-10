// LocationPicker.jsx — "সময়সূচি" ট্যাবের অবস্থান-বাছাই (GPS / লিখে খোঁজা / জনপ্রিয় শহর / জেলা-উপজেলা)।
// শুধু উপস্থাপনা + নিজের খোঁজার state; location সেভ করা বাইরের কাজ (onSelect)।
// external call: publicToolsGeocode.js (data-layer)। জেলা-উপজেলা তালিকা তখনই লোড হয় যখন সেই অংশ খোলা হয়।
// React global(window.React, globals.js)।
import { searchBangladeshLocation } from "../../legacy/publicToolsGeocode.js";
import { MANUAL_LOCATIONS } from "../../legacy/publicToolsSettings.js";
import { ChevronDown, Loader2, X } from "../icons.jsx";

const { useState, useEffect, useRef, useMemo } = React;
const h = React.createElement;

const PRIMARY = "var(--theme-primary, #0E4B43)";
const INK = "var(--theme-ink, #16302B)";
const SOFT = "var(--theme-soft, #E8F0EE)";
const GOLD = "#C89B3C";

function Svg({ size, children, strokeWidth }) {
  return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: strokeWidth || 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }, children);
}
const SearchSvg = ({ size = 18 }) => h(Svg, { size }, h("circle", { cx: 11, cy: 11, r: 7 }), h("line", { x1: 21, y1: 21, x2: 16.5, y2: 16.5 }));
const PinSvg = ({ size = 16 }) => h(Svg, { size }, h("path", { d: "M12 22s7-7.5 7-12a7 7 0 1 0-14 0c0 4.5 7 12 7 12z" }), h("circle", { cx: 12, cy: 10, r: 2.5 }));
const GpsSvg = ({ size = 20 }) => h(Svg, { size }, h("circle", { cx: 12, cy: 12, r: 3 }), h("circle", { cx: 12, cy: 12, r: 7.5 }), h("line", { x1: 12, y1: 1.5, x2: 12, y2: 4 }), h("line", { x1: 12, y1: 20, x2: 12, y2: 22.5 }), h("line", { x1: 1.5, y1: 12, x2: 4, y2: 12 }), h("line", { x1: 20, y1: 12, x2: 22.5, y2: 12 }));

function splitName(name) {
  const p = (name || "").split(",");
  return { a: p[0].trim(), b: p.slice(1).join(",").trim() };
}

function Label({ children }) {
  return h("div", { className: "text-[12px] font-bold tracking-wide px-1 mb-1.5", style: { color: "#7A8A83" } }, children);
}

function ResultRow({ name, onClick, busy }) {
  const { a, b } = splitName(name);
  return h(
    "button",
    { type: "button", onClick, disabled: busy, className: "w-full min-h-[52px] flex items-center gap-3 px-3 py-2 text-left active:bg-slate-50 disabled:opacity-60 border-b border-slate-100 last:border-b-0" },
    h("span", { className: "w-9 h-9 rounded-full flex items-center justify-center shrink-0", style: { background: SOFT, color: PRIMARY } }, busy ? h(Loader2, { size: 15, className: "animate-spin" }) : h(PinSvg, { size: 16 })),
    h("span", { className: "min-w-0 flex-1 leading-tight" },
      h("span", { className: "block text-[15px] font-semibold text-slate-900 truncate" }, a),
      b && h("span", { className: "block text-[12px] text-slate-500 truncate mt-0.5" }, b))
  );
}

export function LocationPicker({ gpsBusy, onUseGps, onSelect, currentName }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [searched, setSearched] = useState(false);
  const reqRef = useRef(0);

  // লিখে খোঁজা — ৫০০ms থামলে (Nominatim-র নিয়ম মেনে অকারণ request নয়)
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      reqRef.current++;
      setResults([]);
      setFailed(false);
      setSearched(false);
      setLoading(false);
      return undefined;
    }
    const my = ++reqRef.current;
    setLoading(true);
    setFailed(false);
    const timer = setTimeout(() => {
      searchBangladeshLocation(term)
        .then((r) => {
          if (my !== reqRef.current) return;
          setResults(r);
          setSearched(true);
        })
        .catch(() => {
          if (my !== reqRef.current) return;
          setResults([]);
          setFailed(true);
          setSearched(true);
        })
        .finally(() => {
          if (my === reqRef.current) setLoading(false);
        });
    }, 500);
    return () => clearTimeout(timer);
  }, [q]);

  // জেলা → উপজেলা
  const [geoOpen, setGeoOpen] = useState(false);
  const [geo, setGeo] = useState(null);
  const [geoErr, setGeoErr] = useState(false);
  const [dq, setDq] = useState("");
  const [distId, setDistId] = useState("");
  const [busyId, setBusyId] = useState("");
  useEffect(() => {
    if (!geoOpen || geo) return;
    setGeoErr(false);
    import("../../legacy/bangladeshGeoData.js")
      .then((m) => setGeo({ d: m.BD_DISTRICTS, u: m.BD_UPAZILAS }))
      .catch(() => setGeoErr(true));
  }, [geoOpen, geo]);
  const districts = useMemo(() => (geo ? geo.d.filter((d) => d.name.includes(dq.trim())) : []), [geo, dq]);
  const district = geo && distId ? geo.d.find((d) => d.id === distId) : null;
  const upazilas = useMemo(() => (geo && distId ? geo.u.filter((u) => u.districtId === distId) : []), [geo, distId]);

  function pickDistrict() {
    if (district) onSelect({ lat: district.lat, lon: district.lon, name: district.name, source: "filter" });
  }
  function pickUpazila(u) {
    if (!district || busyId) return;
    const name = `${u.name}, ${district.name}`;
    const fallback = () => onSelect({ lat: district.lat, lon: district.lon, name, source: "filter" });
    setBusyId(u.id);
    searchBangladeshLocation(name)
      .then((r) => (r.length > 0 ? onSelect({ ...r[0], name }) : fallback()))
      .catch(fallback);
  }

  const term = q.trim();
  const chip = "min-h-[40px] px-3.5 rounded-full text-[14px] font-semibold border active:opacity-70";

  return h(
    "div",
    { className: "flex flex-col gap-5 w-full" },

    // ১) GPS
    h(
      "button",
      {
        type: "button",
        disabled: gpsBusy,
        onClick: onUseGps,
        className: "w-full min-h-[64px] rounded-2xl px-4 py-3 flex items-center gap-3 text-left text-white shadow-md active:opacity-90 disabled:opacity-70",
        style: { background: `linear-gradient(135deg, ${PRIMARY}, ${INK})`, border: `1px solid ${GOLD}` },
      },
      h("span", { className: "w-11 h-11 rounded-full flex items-center justify-center shrink-0", style: { background: "rgba(255,255,255,0.14)", color: "#F1D98F" } }, gpsBusy ? h(Loader2, { size: 20, className: "animate-spin" }) : h(GpsSvg, { size: 22 })),
      h("span", { className: "leading-tight" },
        h("span", { className: "block text-[16px] font-bold" }, gpsBusy ? "অবস্থান খোঁজা হচ্ছে…" : "বর্তমান অবস্থান নিন"),
        h("span", { className: "block text-[12px] opacity-80 mt-0.5" }, "ফোনের GPS থেকে সবচেয়ে সঠিক সময়"))
    ),

    // ২) খোঁজা
    h(
      "div",
      null,
      h(Label, null, "এলাকা খুঁজুন"),
      h(
        "div",
        { className: "relative" },
        h("span", { className: "absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" }, h(SearchSvg, { size: 18 })),
        h("input", {
          type: "text",
          value: q,
          onChange: (e) => setQ(e.target.value),
          placeholder: "এলাকা, উপজেলা বা জেলার নাম",
          autoComplete: "off",
          className: "w-full h-12 pl-11 pr-11 rounded-2xl text-[15px] text-slate-900 bg-slate-50 border border-slate-200 focus:outline-none focus:bg-white focus:border-emerald-700",
        }),
        q &&
          h("button", { type: "button", "aria-label": "মুছুন", onClick: () => setQ(""), className: "absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400" }, h(X, { size: 16 }))
      ),
      term.length >= 2 &&
        h(
          "div",
          { className: "mt-2 rounded-2xl border border-slate-200 bg-white overflow-hidden" },
          loading && results.length === 0
            ? [0, 1, 2].map((i) =>
                h("div", { key: i, className: "h-[52px] flex items-center gap-3 px-3 border-b border-slate-100 last:border-b-0 animate-pulse" },
                  h("span", { className: "w-9 h-9 rounded-full bg-slate-100" }),
                  h("span", { className: "flex-1 flex flex-col gap-1.5" }, h("span", { className: "h-3 w-2/5 rounded bg-slate-100" }), h("span", { className: "h-2.5 w-3/5 rounded bg-slate-100" }))))
            : results.length > 0
            ? results.map((r, i) => h(ResultRow, { key: i, name: r.name, onClick: () => onSelect(r) }))
            : failed
            ? h("div", { className: "px-4 py-4 text-[14px] text-red-700" }, "খোঁজা যায়নি — ইন্টারনেট বা সার্ভারে সমস্যা। একটু পরে আবার চেষ্টা করুন, অথবা নিচ থেকে জেলা বেছে নিন।")
            : searched
            ? h("div", { className: "px-4 py-4 text-[14px] text-slate-600" }, `"${term}" নামে কোনো এলাকা পাওয়া যায়নি। বানান বদলে দেখুন, অথবা নিচ থেকে জেলা বেছে নিন।`)
            : null
        )
    ),

    // ৩) জনপ্রিয় শহর
    h(
      "div",
      null,
      h(Label, null, "জনপ্রিয় শহর"),
      h(
        "div",
        { className: "flex flex-wrap gap-2" },
        MANUAL_LOCATIONS.map((loc) => {
          const on = (currentName || "").split(",")[0].trim() === loc.name;
          return h(
            "button",
            {
              key: loc.id,
              type: "button",
              onClick: () => onSelect({ lat: loc.lat, lon: loc.lon, name: loc.name, source: "manual" }),
              className: chip,
              style: on ? { background: PRIMARY, color: "#fff", borderColor: PRIMARY } : { background: "#fff", color: INK, borderColor: "#D9DFDA" },
            },
            loc.name
          );
        })
      )
    ),

    // ৪) জেলা → উপজেলা
    h(
      "div",
      { className: "rounded-2xl border border-slate-200 bg-white overflow-hidden" },
      h(
        "button",
        { type: "button", onClick: () => setGeoOpen((v) => !v), "aria-expanded": geoOpen, className: "w-full min-h-[52px] px-4 flex items-center justify-between text-left" },
        h("span", { className: "leading-tight" },
          h("span", { className: "block text-[15px] font-bold", style: { color: INK } }, "জেলা ও উপজেলা থেকে বাছুন"),
          h("span", { className: "block text-[12px] text-slate-500 mt-0.5" }, "৬৪ জেলা · সব উপজেলা")),
        h("span", { className: "text-slate-500 transition-transform", style: { transform: geoOpen ? "rotate(180deg)" : "none" } }, h(ChevronDown, { size: 18 }))
      ),
      geoOpen &&
        h(
          "div",
          { className: "px-3 pb-3 border-t border-slate-100 pt-3 flex flex-col gap-3" },
          !geo && !geoErr && h("div", { className: "text-[14px] text-slate-500 flex items-center gap-2 px-1" }, h(Loader2, { size: 14, className: "animate-spin" }), "জেলার তালিকা আনা হচ্ছে…"),
          geoErr && h("div", { className: "text-[14px] text-red-700 px-1" }, "তালিকা আনা যায়নি। আবার খুলে দেখুন।"),
          geo && !district &&
            h(
              "div",
              { className: "flex flex-col gap-2" },
              h("input", {
                type: "text",
                value: dq,
                onChange: (e) => setDq(e.target.value),
                placeholder: "জেলার নাম লিখে খুঁজুন",
                className: "w-full h-11 px-3.5 rounded-xl text-[15px] bg-slate-50 border border-slate-200 focus:outline-none focus:bg-white focus:border-emerald-700",
              }),
              h(
                "div",
                { className: "max-h-56 overflow-y-auto rounded-xl border border-slate-100" },
                districts.map((d) =>
                  h("button", { key: d.id, type: "button", onClick: () => { setDistId(d.id); setDq(""); }, className: "w-full min-h-[44px] px-3 flex items-center justify-between text-left text-[15px] text-slate-800 border-b border-slate-100 last:border-b-0 active:bg-slate-50" }, d.name, h("span", { className: "text-slate-300 text-lg leading-none" }, "›"))
                ),
                districts.length === 0 && h("div", { className: "px-3 py-3 text-[14px] text-slate-500" }, "কোনো জেলা পাওয়া যায়নি")
              )
            ),
          geo && district &&
            h(
              "div",
              { className: "flex flex-col gap-3" },
              h(
                "div",
                { className: "flex items-center justify-between gap-2" },
                h("span", { className: "text-[15px] font-bold", style: { color: INK } }, district.name),
                h("button", { type: "button", onClick: () => setDistId(""), className: "min-h-[36px] px-3 rounded-full text-[13px] font-semibold border border-slate-200 text-slate-600" }, "জেলা বদলান")
              ),
              h("button", { type: "button", onClick: pickDistrict, className: "w-full min-h-[46px] rounded-xl text-[15px] font-bold text-white active:opacity-90", style: { background: PRIMARY } }, `${district.name} জেলা কেন্দ্র ব্যবহার করুন`),
              upazilas.length > 0 &&
                h(
                  "div",
                  null,
                  h(Label, null, "অথবা উপজেলা বেছে নিন"),
                  h(
                    "div",
                    { className: "flex flex-wrap gap-2 max-h-48 overflow-y-auto" },
                    upazilas.map((u) =>
                      h("button", { key: u.id, type: "button", disabled: !!busyId, onClick: () => pickUpazila(u), className: chip + " flex items-center gap-1.5 disabled:opacity-60", style: { background: "#fff", color: INK, borderColor: "#D9DFDA" } },
                        busyId === u.id && h(Loader2, { size: 12, className: "animate-spin" }), u.name)
                    )
                  )
                )
            )
        )
    )
  );
}

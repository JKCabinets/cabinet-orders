"use client";

/**
 * ⚠ IMPORT 2020 DESIGN (2026-12-23, item 22; SESSION-HANDOFF-2026-11-06.md §6.46): the
 * Cabinet List's CSV chosen, what it would put in the estimate shown WITH 2020's OWN LINE
 * NUMBERS, what must be answered answered, then added. The server reads the file each time
 * and does every sum; this page shows what it answered and sends the answers back.
 *
 *   No charge     in the estimate at $0.00.
 *   Type a price  a LIST price; the usual pricing is applied to it.
 *   Leave out     not in the estimate, its quantities or anything the customer has; kept in
 *                 the import's record. ⚠ Its number is not given to another line.
 *   Remember      the same answer for that code in that catalog, while its price is $0.00.
 *
 * ⚠ A FILE WITH A BAD PRICE GROUP IS STOPPED for everyone: chosen in 2020, and exported again.
 * Cost and profit are shown when the server sends them: to an Estimates Manager.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, ChevronDown, FileUp, Info, X } from "lucide-react";
import { PILL, PILL_MAIN, PILL_SMALL, pillToggle } from "@/components/pill";
import { APPLIES_TO } from "@/lib/estimateMakers";
import { money, parseMoney } from "@/lib/estimateMath";
import { marginText } from "@/lib/design2020/price";
import { ratesText } from "@/lib/design2020/pricing";
import type { Preview, PreviewItem, PreviewPart, PreviewSection } from "@/lib/design2020/server";
import type { DesignInfo } from "@/lib/design2020/record";
import type { Question } from "@/lib/design2020/plan";
import type { Answer, Answers, Place, TypeAnswers } from "@/lib/design2020/types";
import type { EstimateDoc } from "@/lib/estimateDoc";
import { Combo, FIELD, LABEL, Modal } from "./ui";

const AMBER = "#e8b56a", GREEN = "#a0cc7a", RED = "#e89090";
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const COUNT_WORDS: [keyof PreviewSection["counts"], string, string][] = [["cabinet", "cabinet", "cabinets"], ["panel", "finished panel", "finished panels"], ["filler", "filler", "fillers"], ["door", "decorative door", "decorative doors"], ["trim", "trim piece", "trim pieces"], ["hardware", "hardware piece", "hardware pieces"], ["accessory", "accessory", "accessories"]];
export const countsText = (c: PreviewSection["counts"]): string => COUNT_WORDS.flatMap(([k, one, many]) => (c[k] ? [count(c[k]!, one, many)] : [])).join(", ");
const TYPES: [TypeAnswers[string], string][] = [["cabinet", "Cabinet"], ["panel", "Panel"], ["filler", "Filler"], ["trim", "Trim"], ["door", "Door"], ["accessory", "Accessory"], ["hardware", "Hardware"]];

export type Imported = { version: number; saved_at: string; doc: EstimateDoc; designs: DesignInfo[] };
type File1 = { name: string; text: string };

export function ImportDesign({ path, refText, version, replaces, rooms, onClose, onDone, onRefused }: {
  path: string; refText: string; version: () => number | null; replaces: { id: string; file_name: string } | null; rooms: string[];
  onClose: () => void; onDone: (r: Imported, words: string) => void; onRefused: () => void;
}) {
  const [file, setFile] = useState<File1 | null>(null), [view, setView] = useState<Preview | null>(null);
  const [answers, setAnswers] = useState<Answers>({}), [types, setTypes] = useState<TypeAnswers>({}), [remember, setRemember] = useState<Set<string>>(new Set()), [places, setPlaces] = useState<Place[] | null>(null), [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState<string | null>(null), [missing, setMissing] = useState(false);
  const asked = useRef(0), input = useRef<HTMLInputElement>(null), top = useRef<HTMLDivElement>(null);

  const send = useCallback(async (action: "preview" | "apply", x: { file: File1; answers: Answers; types: TypeAnswers; places: Place[] | null; remember: Set<string>; keep: boolean }) => {
    try {
      const res = await fetch(`/api/estimates/${path}/import`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, file_name: x.file.name, text: x.file.text, answers: x.answers, types: x.types, places: x.places,
        remember: [...x.remember], replaces: replaces?.id ?? null, keep_prices: x.keep, base_version: version() }) });
      return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) };
    } catch { return { ok: false, status: 0, body: { message: "The connection failed, so nothing was imported. Try again." } }; }
  }, [path, replaces, version]);

  /** The file read again with the answers so far: the newest ask wins. */
  const look = useCallback(async (x: { file: File1; answers: Answers; types: TypeAnswers; places: Place[] | null }) => {
    const n = ++asked.current;
    setBusy(true);
    const r = await send("preview", { ...x, remember: new Set(), keep: true });
    if (n !== asked.current) return;
    setBusy(false);
    if (!r.ok) { setError(r.body?.message ?? `The file could not be read (${r.status}).`); if (!x.places) { setView(null); setFile(null); } return; }
    setError(null);
    const v = r.body as Preview;
    setView(v);
    setPlaces((p) => p ?? v.places);
  }, [send]);

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setError(null); setMissing(false);
    if (f.size > 1_000_000) { setError("That file is too large to be a Cabinet List."); return; }
    const chosen = { name: f.name, text: await f.text() };
    setFile(chosen); setView(null); setAnswers({}); setTypes({}); setRemember(new Set()); setPlaces(null);
    await look({ file: chosen, answers: {}, types: {}, places: null });
  };
  const answer = (q: Question, a: Answer | null) => {
    if (!file) return;
    const next = { ...answers };
    for (const l of q.lines) { if (a) next[String(l)] = a; else delete next[String(l)]; }
    setAnswers(next);
    void look({ file, answers: next, types, places });
  };
  const typed = (q: Question, t: TypeAnswers[string]) => { if (!file) return; const next = { ...types, [q.code]: t }; setTypes(next); void look({ file, answers, types: next, places }); };
  const place = (i: number, p: Partial<Place>) => setPlaces((all) => (all ?? view?.places ?? []).map((x, n) => (n === i ? { ...x, ...p } : x)));

  // What each place still needs, by the same rule the server holds it to.
  const needs = useMemo((): { section: number; field: keyof Place }[] => {
    if (!view || !places || view.stops.length) return [];
    const used = view.sections.filter((s) => s.items.some((i) => !i.left_out)), room = (i: number) => places[i]?.room.trim().toLowerCase() ?? "";
    return used.flatMap((s): { section: number; field: keyof Place }[] => (!room(s.index) ? [{ section: s.index, field: "room" }] : !places[s.index].applies_to.trim() && used.some((x) => x !== s && room(x.index) === room(s.index)) ? [{ section: s.index, field: "applies_to" }] : []));
  }, [view, places]);
  const ready = !!view && view.ready && needs.length === 0;

  const add = async () => {
    if (!file || !view) return;
    if (!ready) { setMissing(true); top.current?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    setSaving(true); setError(null);
    const r = await send("apply", { file, answers, types, places, remember, keep });
    setSaving(false);
    if (r.ok) {
      const b = r.body as Imported, n = view.sections.reduce((t, s) => t + (s.counts.cabinet ?? 0), 0);
      onDone(b, replaces ? `The 2020 lines are replaced with ${file.name}.` : `${file.name} is in the estimate: ${count(n, "cabinet")} and everything with ${n === 1 ? "it" : "them"}.`);
      return;
    }
    if (r.body?.preview) setView(r.body.preview as Preview);
    setError(r.body?.message ?? `Not imported (${r.status}).`);
    if (["conflict", "lease", "not_draft"].includes(String(r.body?.error))) onRefused();
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const stopped = !!view && view.stops.length > 0;
  /** Closed: at once, or -- with answers given -- once that is sure. */
  const leave = () => { if (saving) return; if (Object.keys(answers).length + Object.keys(types).length > 0 && !window.confirm("Leave this import? Your answers are not kept.")) return; onClose(); };
  const title = !view ? (replaces ? "Import a revised design" : "Import 2020 design") : stopped ? "This file cannot be imported" : view.open ? `${count(view.open, "question")} left` : needs.length ? "Say where it goes" : replaces ? "Replace the 2020 lines?" : "Ready to add";
  return (
    <Modal wide pinned title={title} kicker={file ? `${replaces ? "Revised design" : "Import 2020 design"}, from ${file.name}` : refText} onClose={leave} footer={
      <>
        {busy && <span className="text-[12.5px] text-cream/65 mr-auto" role="status">Reading…</span>}
        <button type="button" className={PILL} disabled={saving} onClick={leave}>Cancel</button>
        {view && <button type="button" className={stopped ? PILL_MAIN : PILL} disabled={saving} data-action="another-file" onClick={() => input.current?.click()}>Choose another file</button>}
        {view && !stopped && <button type="button" className={PILL_MAIN} disabled={saving} data-action="add-design" onClick={() => void add()}><Check className="w-3.5 h-3.5" />{saving ? "Adding…" : replaces ? "Replace the 2020 lines" : "Add to estimate"}</button>}
      </>
    }>
      <input ref={input} type="file" accept=".csv,text/csv,text/plain" className="sr-only" aria-label="The CSV 2020 exported" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void choose(f); }} />
      <div ref={top} className="flex flex-col gap-3.5" data-import={stopped ? "stopped" : view ? "preview" : "choose"}>
        {error && <p className="rounded-lg px-3 py-2 text-[13.5px] bg-black/20" role="alert" style={{ color: RED }} data-import-error>{error}</p>}
        {!view && (
          <div className="rounded-xl border border-dashed border-white/25 px-5 py-9 flex flex-col items-center gap-3 text-center" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void choose(e.dataTransfer.files?.[0]); }}>
            <FileUp className="w-7 h-7 text-cream/70" aria-hidden="true" />
            <p className="text-[14.5px] text-cream/90">{busy ? "Reading the file…" : replaces ? `Choose the new export of ${replaces.file_name}.` : "Choose the Cabinet List that 2020 exported."}</p>
            <button type="button" className={PILL_MAIN} disabled={busy} data-action="choose-file" onClick={() => input.current?.click()}>Choose file</button>
            <p className="text-[12.5px] text-cream/65 max-w-md">In 2020: Presentation, Reports, Cabinet List, View, Export, CSV. Choose the price group before you export.</p>
          </div>
        )}
        {view && stopped && <Stops view={view} />}
        {view && !stopped && (
          <>
            {missing && !ready && <p className="rounded-lg px-3 py-2 text-[13.5px] bg-black/20 flex items-start gap-2" role="alert" style={{ color: AMBER }} data-import-missing><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />{view.open ? `Answer the ${view.open === 1 ? "question" : `${view.open} questions`} below first.` : needs.some((n) => n.field === "room") ? "Name the room for each catalog first." : "Two catalogs go in the same room. Say what each one is for, such as Island."}</p>}
            {view.compare && <Compare view={view} keep={keep} setKeep={setKeep} />}
            <Questions view={view} answers={answers} remember={remember} setRemember={setRemember} onAnswer={answer} onType={typed} />
            {view.notes.map((n) => <p key={n} className="rounded-lg px-3 py-2 text-[13px] text-cream/85 bg-black/15 flex items-start gap-2" data-import-note><Info className="w-4 h-4 mt-0.5 shrink-0" style={{ color: AMBER }} />{n}</p>)}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_270px] gap-3.5 items-start">
              <div className="flex flex-col gap-3.5 min-w-0">
                {view.sections.map((s) => <SectionCard key={s.index} s={s} p={places?.[s.index] ?? view.places[s.index]} rooms={rooms} set={(p) => place(s.index, p)} need={missing ? needs.filter((n) => n.section === s.index).map((n) => n.field) : []} manager={view.manager} several={view.sections.length > 1} />)}
              </div>
              <div className="flex flex-col gap-3.5 lg:sticky lg:top-0"><Totals view={view} /><ReadCard view={view} /></div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

const Box = ({ title, right, children, testid }: { title: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; testid?: string }) => (
  <section className="rounded-xl border border-white/14 bg-black/15 px-4 py-3" data-import-box={testid}>
    <div className="flex items-baseline justify-between gap-3 mb-1.5"><h3 className="font-display text-[19px] text-cream leading-tight">{title}</h3>{right}</div>{children}
  </section>
);

function Stops({ view }: { view: Preview }) {
  return (
    <div className="flex flex-col gap-3" data-stops>
      {view.stops.map((s, i) => (
        <section key={i} className="rounded-xl border px-4 py-3.5" style={{ borderColor: `${AMBER}66`, background: "rgba(0,0,0,0.16)" }} data-stop={s.kind}>
          <h3 className="text-[15.5px] font-semibold text-cream flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" style={{ color: AMBER }} />{s.title}</h3>
          <p className="text-[14px] text-cream/90 mt-1.5">{s.text}</p>
        </section>
      ))}
      <p className="text-[13px] text-cream/70">Nothing was added to the estimate.</p>
    </div>
  );
}

function Compare({ view, keep, setKeep }: { view: Preview; keep: boolean; setKeep: (v: boolean) => void }) {
  const c = view.compare!, now = keep ? c.now_kept : c.now_design, by = now - c.was;
  const rows = (label: string, list: typeof c.added, sign: string) => list.map((d, i) => (
    <li key={`${label}${i}`} className="flex flex-wrap items-baseline gap-x-3 py-1.5 border-t border-white/8 text-[13.5px]" data-diff={label}>
      <span className="text-cream/70 w-[70px]">{label}</span><span className="tabular-nums text-cream/60 w-[36px]">{d.no}</span><span className="text-cream font-medium">{d.code}</span><span className="text-cream/70 flex-1 min-w-[120px]">{d.words}</span>
      <span className="tabular-nums text-cream">{d.was !== null && d.now !== null ? `${money(d.was)} to ${money(d.now)}` : `${sign}${money(d.now ?? d.was ?? 0)}`}</span>
    </li>
  ));
  return (
    <Box title="What changes" testid="compare" right={<span className="text-[13.5px] text-cream tabular-nums" data-compare-total>{money(c.was)} to <strong className="font-semibold">{money(now)}</strong>{by !== 0 && ` (${by > 0 ? "+" : "−"}${money(Math.abs(by))})`}</span>}>
      <ul className="max-h-[260px] overflow-y-auto">{rows("Added", c.added, "+")}{rows("Removed", c.removed, "−")}{rows("Changed", c.changed, "")}</ul>
      <p className="text-[13px] text-cream/75 pt-1.5 border-t border-white/8">{count(c.same, "line")} the same. Lines added by hand stay where they are.</p>
      {c.managers.length > 0 && (
        <div className="mt-2 pt-2 border-t border-white/10" data-managers-prices>
          <p className="text-[13.5px] text-cream/90 mb-1.5">A Manager changed the price of {c.managers.length === 1 ? `${c.managers[0].no} ${c.managers[0].code}: ${money(c.managers[0].theirs)}, not ${money(c.managers[0].design)}` : count(c.managers.length, "line")}. Which should it have now?</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Which price"><button type="button" aria-pressed={keep} className={pillToggle(keep)} onClick={() => setKeep(true)}>Keep the Manager’s</button><button type="button" aria-pressed={!keep} className={pillToggle(!keep)} onClick={() => setKeep(false)}>Use the design’s</button></div>
        </div>
      )}
    </Box>
  );
}

// ── The questions ──────────────────────────────────────────────────────────
const ABOUT: Record<Question["kind"], { title: string; text: (maker: string) => string }> = {
  zero: { title: "These lines are $0.00 in the file", text: (m) => `${m || "A manufacturer"} includes some items at no charge. Answer each code once. “Remember” gives the same answer in later imports from this catalog while the price is $0.00.` },
  unavailable: { title: "Not offered in this price group", text: () => "2020 prints $99,999.00 for an item its manufacturer does not offer this way. Confirm it is available, and its list price, or leave it out." },
  unread: { title: "These lines could not be read", text: () => "Shown as 2020 printed them. Type each one again, or leave it out." },
  quantity: { title: "These lines have no quantity", text: () => "Correct each one, or leave it out." },
  credit: { title: "A credit on its own", text: () => "This line is below $0.00 and is under no cabinet. Type its list price, or leave it out." },
  orphan: { title: "A part without its cabinet", text: () => "The item it is numbered under is not in the file. Keep it as an item of its own, or leave it out." },
  type: { title: "New to the OMS", text: () => "Say what each code is, so it is counted right. It is asked once." },
};
function Questions({ view, answers, remember, setRemember, onAnswer, onType }: {
  view: Preview; answers: Answers; remember: Set<string>; setRemember: (s: Set<string>) => void; onAnswer: (q: Question, a: Answer | null) => void; onType: (q: Question, t: TypeAnswers[string]) => void;
}) {
  const [before, setBefore] = useState(false);
  const auto = view.questions.filter((q) => q.remembered && !q.lines.some((l) => answers[String(l)])), mine = view.questions.filter((q) => !auto.includes(q));
  const kinds = [...new Set(mine.map((q) => q.kind))];
  const tick = (id: string, on: boolean) => { const n = new Set(remember); if (on) n.add(id); else n.delete(id); setRemember(n); };
  const row = (q: Question) => <QuestionRow key={q.id} q={q} given={answers[String(q.lines[0])] ?? null} remembered={remember.has(q.id)} onRemember={(on) => tick(q.id, on)} onAnswer={(a) => onAnswer(q, a)} onType={(t) => onType(q, t)} />;
  return (
    <>
      {kinds.map((k) => (
        <Box key={k} title={ABOUT[k].title} testid={`questions-${k}`}>
          <p className="text-[13px] text-cream/75 mb-1">{ABOUT[k].text(view.sections[mine.find((q) => q.kind === k)!.section].maker.replace(/ (Cabinetry|Kitchens)$/, ""))}</p>
          {mine.filter((q) => q.kind === k).map(row)}
        </Box>
      ))}
      {auto.length > 0 && (
        <section className="rounded-xl border border-white/14 bg-black/15 px-4 py-2.5" data-import-box="remembered">
          <button type="button" className="w-full flex items-center gap-2 text-left text-[13.5px] text-cream/90" aria-expanded={before} onClick={() => setBefore(!before)}>
            <Check className="w-4 h-4" style={{ color: GREEN }} /><span className="flex-1">{count(auto.length, "code")} answered as remembered</span><ChevronDown className={`w-4 h-4 transition-transform ${before ? "rotate-180" : ""}`} /></button>
          {before && auto.map(row)}
        </section>
      )}
    </>
  );
}

function QuestionRow({ q, given, remembered, onRemember, onAnswer, onType }: { q: Question; given: Answer | null; remembered: boolean; onRemember: (on: boolean) => void; onAnswer: (a: Answer | null) => void; onType: (t: TypeAnswers[string]) => void }) {
  const [open, setOpen] = useState<"price" | "correct" | null>(null);
  const kind = q.answered?.kind ?? null, choices: [Answer["kind"], string][] = q.kind === "zero" ? [["no_charge", "No charge"], ["price", "Type a price"], ["leave_out", "Leave out"]]
    : q.kind === "unavailable" || q.kind === "credit" ? [["price", "Type a price"], ["leave_out", "Leave out"]] : q.kind === "orphan" ? [["own", "Keep it"], ["leave_out", "Leave out"]] : [["correct", "Correct it"], ["leave_out", "Leave out"]];
  const press = (k: Answer["kind"]) => {
    if (k === "price" || k === "correct") { setOpen(open === k ? null : k); return; }
    setOpen(null);
    onAnswer(kind === k && given ? null : { kind: k } as Answer);
  };
  const where = [q.nos.length > 6 ? `${q.nos.length} lines: ${q.nos.slice(0, 5).join(", ")}…` : `Line${q.nos.length === 1 ? "" : "s"} ${q.nos.join(", ")}`, q.under.length ? `under ${q.under.slice(0, 3).join(", ")}${q.under.length > 3 ? ` and ${q.under.length - 3} more` : ""}` : ""].filter(Boolean).join(", ");
  const canKeep = q.kind === "zero" && !q.remembered && (kind === "no_charge" || kind === "leave_out");
  return (
    <div className="border-t border-white/10 py-2.5" data-question={q.kind} data-code={q.code} data-answered={kind ?? "no"}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {kind ? <Check className="w-4 h-4 shrink-0" style={{ color: GREEN }} aria-label="Answered" /> : <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: AMBER }} aria-label="Not answered" />}
        <div className="flex-1 min-w-[210px]">
          <p className="text-[14px]"><span className="font-semibold text-cream break-all">{q.code === "?" ? "This line" : q.code}</span> <span className="text-cream/75">{q.words}</span></p>
          <p className="text-[12.5px] text-cream/65">{where}</p>
          {q.printed && <p className={`text-[12.5px] text-cream/80 ${q.kind === "unread" ? "break-all" : "break-words"}`}>{q.kind === "unread" ? q.printed : `2020 note: ${q.printed}`}</p>}
          {kind === "price" && given?.kind === "price" && <p className="text-[12.5px]" style={{ color: GREEN }}>List price {money(given.list_cents)}{q.qty > 1 ? ` for all ${q.qty}` : ""}</p>}
        </div>
        {q.kind === "type" ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={`What ${q.code} is`}>{TYPES.map(([k, w]) => { const on = q.answered?.kind === "type" && q.answered.as === k; return <button key={k} type="button" aria-pressed={on} className={pillToggle(on)} onClick={() => onType(k)}>{w}</button>; })}</div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`The answer for ${q.code}`}>
            {choices.map(([k, w]) => <button key={k} type="button" aria-pressed={kind === k} aria-expanded={k === "price" || k === "correct" ? open === k : undefined} className={pillToggle(kind === k || open === k)} onClick={() => press(k)}>{w}{!kind && q.suggest === k ? " (likely)" : ""}</button>)}
            {canKeep && <label className="flex items-center gap-1.5 text-[12.5px] text-cream/85 ml-1"><input type="checkbox" className="w-4 h-4 accent-[#86c873]" checked={remembered} onChange={(e) => onRemember(e.target.checked)} />Remember</label>}
          </div>
        )}
      </div>
      {open && <TypeIt key={open} q={q} how={open} onDone={(a) => { setOpen(null); onAnswer(a); }} />}
    </div>
  );
}

/** ⚠ A LIST PRICE, for the whole line -- said so where a line is more than one. An item not offered is confirmed first. */
function TypeIt({ q, how, onDone }: { q: Question; how: "price" | "correct"; onDone: (a: Answer) => void }) {
  const [code, setCode] = useState(q.kind === "quantity" ? q.code : ""), [qty, setQty] = useState(q.qty > 0 ? String(q.qty) : ""), [price, setPrice] = useState(""), [sure, setSure] = useState(false), [error, setError] = useState<string | null>(null);
  const take = () => {
    const cents = parseMoney(price), n = Number(qty);
    if (how === "correct" && !code.trim()) { setError("Type the item’s code."); return; }
    if (how === "correct" && (!Number.isInteger(n) || n < 1 || n > 1000)) { setError("Type a whole quantity, 1 to 1,000."); return; }
    if (cents === null || (how === "price" && cents <= 0)) { setError("Type the list price, such as 254.00."); return; }
    if (q.kind === "unavailable" && !sure) { setError("Confirm that it is available at this price first."); return; }
    onDone(how === "price" ? { kind: "price", list_cents: cents, ...(q.kind === "unavailable" ? { confirmed: true } : {}) } : { kind: "correct", code: code.trim(), qty: n, list_cents: cents });
  };
  return (
    <form className="mt-2.5 ml-8 flex flex-wrap items-end gap-2.5" onSubmit={(e) => { e.preventDefault(); take(); }} data-type-it>
      {how === "correct" && <><label><span className={LABEL}>Code</span><input className={`${FIELD} w-[170px]`} value={code} maxLength={120} aria-label="Code" onChange={(e) => setCode(e.target.value)} /></label>
        <label><span className={LABEL}>Quantity</span><input className={`${FIELD} w-[80px] text-right`} inputMode="numeric" value={qty} aria-label="Quantity" onChange={(e) => setQty(e.target.value)} /></label></>}
      <label><span className={LABEL}>List price{(how === "price" && q.qty > 1) || how === "correct" ? `, for ${how === "price" ? `all ${q.qty}` : "the whole line"}` : ""}</span><input autoFocus className={`${FIELD} w-[150px] text-right`} inputMode="decimal" value={price} placeholder="0.00" aria-label="List price" onChange={(e) => { setPrice(e.target.value); setError(null); }} /></label>
      {q.kind === "unavailable" && <label className="flex items-center gap-1.5 text-[13px] text-cream/90 pb-1.5"><input type="checkbox" className="w-4 h-4 accent-[#86c873]" checked={sure} onChange={(e) => { setSure(e.target.checked); setError(null); }} />I confirmed it is available at this list price</label>}
      <button type="submit" className={PILL_SMALL}>Use it</button>
      {error && <p className="w-full text-[12.5px]" role="alert" style={{ color: RED }}>{error}</p>}
    </form>
  );
}

// ── One catalog ────────────────────────────────────────────────────────────
function SectionCard({ s, p, rooms, set, need, manager, several }: { s: PreviewSection; p: Place; rooms: string[]; set: (p: Partial<Place>) => void; need: (keyof Place)[]; manager: boolean; several: boolean }) {
  const [open, setOpen] = useState(!several), [closed, setClosed] = useState<Set<string>>(new Set());
  const withParts = s.items.filter((i) => i.parts.length > 0), allClosed = withParts.length > 0 && withParts.every((i) => closed.has(i.no));
  const flip = (no: string) => setClosed((c) => { const n = new Set(c); if (n.has(no)) n.delete(no); else n.add(no); return n; });
  const choices = [...new Set([...rooms.filter((r) => r.trim()), "Kitchen", "Laundry Room", "Bathroom", "Pantry", "Office"])];
  const field = (k: keyof Place, label: string, node: React.ReactNode) => <div className={need.includes(k) ? "rounded-lg outline outline-1 outline-offset-2" : ""} style={need.includes(k) ? { outlineColor: AMBER } : undefined} data-place={k}><span className={LABEL}>{label}</span>{node}</div>;
  return (
    <Box title={`${s.maker}${s.name && !/^all\b/i.test(s.name) ? `, ${s.name}` : ""}`} testid={`section-${s.index}`} right={<span className="text-[15px] font-semibold text-cream tabular-nums">{money(s.price)}</span>}>
      <p className="text-[12.5px] text-cream/70 mb-2.5">Catalog {s.catalog}, price group {s.group}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {field("room", "Room", <Combo label="Room" value={p.room} choices={choices} placeholder="Choose the room" onChange={(v) => set({ room: v.slice(0, 120) })} />)}
        {field("applies_to", "Applies to", <Combo label="Applies to" value={p.applies_to} choices={APPLIES_TO} placeholder="Choose" onChange={(v) => set({ applies_to: v.slice(0, 120) })} />)}
        {field("door_style", "Door style", <input className={`${FIELD} w-full`} value={p.door_style} maxLength={120} placeholder="Not in the file" aria-label="Door style" onChange={(e) => set({ door_style: e.target.value })} />)}
        {field("finish", "Finish", <input className={`${FIELD} w-full`} value={p.finish} maxLength={120} placeholder="Not in the file" aria-label="Finish" onChange={(e) => set({ finish: e.target.value })} />)}
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-3">
        <button type="button" className="flex items-center gap-1.5 text-[13.5px] text-cream/90 text-left" aria-expanded={open} data-action="toggle-lines" onClick={() => setOpen(!open)}><ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />{countsText(s.counts)}{s.parts ? ` · ${count(s.parts, "add-on")}` : ""}</button>
        <span className="flex-1" />
        {open && withParts.length > 0 && <button type="button" className={PILL_SMALL} data-action="fold-parts" onClick={() => setClosed(allClosed ? new Set() : new Set(withParts.map((i) => i.no)))}>{allClosed ? "Expand all" : "Collapse all"}</button>}
      </div>
      {open && (
        <div className="overflow-x-auto mt-1.5">
          <table className="w-full min-w-[620px] text-[13px] tabular-nums" data-lines>
            <thead><tr className="text-[11.5px] text-cream/60 border-b border-white/12"><th className="text-left font-medium py-1.5 w-[58px]">#</th><th className="text-left font-medium py-1.5">Item</th><th className="text-left font-medium py-1.5 px-2">Size</th><th className="text-right font-medium py-1.5 px-2">Qty</th>
              <th className="text-right font-medium py-1.5 px-2">List</th>{manager && <th className="text-right font-medium py-1.5 px-2">Cost</th>}<th className="text-right font-medium py-1.5 pl-2">Customer</th></tr></thead>
            <tbody>{s.items.map((i) => <Lines key={i.line} i={i} manager={manager} closed={closed.has(i.no)} onFlip={() => flip(i.no)} />)}</tbody>
          </table>
        </div>
      )}
    </Box>
  );
}

function Lines({ i, manager, closed, onFlip }: { i: PreviewItem; manager: boolean; closed: boolean; onFlip: () => void }) {
  const row = (p: PreviewPart, part: boolean) => {
    const out = p.answer === "left_out", wait = p.answer === null;
    return (
      <tr key={p.line} className={`border-b border-white/6 align-top ${out ? "text-cream/45" : "text-cream/90"}`} data-row={p.no} data-out={out || undefined}>
        <td className="py-1.5 whitespace-nowrap text-cream/65"><span className={part ? "pl-3" : ""}>{p.no}</span></td>
        <td className="py-1.5 pr-2">
          <div className={`flex items-start gap-1 ${part ? "pl-4" : ""}`}>
            {part && <span className="text-cream/50" aria-hidden="true">↳</span>}
            <span className={out ? "line-through" : ""}><span className={`font-medium break-all ${out ? "" : "text-cream"}`}>{p.code}</span> <span className={out ? "" : "text-cream/75"}>{p.words}</span></span>
            {!part && i.parts.length > 0 && <button type="button" className="ml-1 text-cream/60 hover:text-cream inline-flex items-center gap-0.5 text-[11.5px] whitespace-nowrap" aria-expanded={!closed} aria-label={`${closed ? "Show" : "Hide"} what is under ${p.no}`} onClick={onFlip}>{closed ? `${i.parts.length} under it` : ""}<ChevronDown className={`w-3.5 h-3.5 transition-transform ${closed ? "" : "rotate-180"}`} /></button>}
          </div>
          {p.note && <p className="text-[11.5px] text-cream/60 pl-1">2020 note: {p.note}</p>}
        </td>
        <td className="py-1.5 px-2 text-cream/65 whitespace-nowrap">{part ? "" : p.size}</td>
        <td className="py-1.5 px-2 text-right">{p.qty}</td>
        <td className="py-1.5 px-2 text-right">{out ? "Left out" : wait || p.list === null ? <span style={{ color: AMBER }}>To answer</span> : money(p.list)}</td>
        {manager && <td className="py-1.5 px-2 text-right">{p.cost === null ? "" : money(p.cost)}</td>}
        <td className="py-1.5 pl-2 text-right font-medium">{p.price === null ? "" : p.price < 0 ? `−${money(-p.price)}` : money(p.price)}</td>
      </tr>
    );
  };
  return <>{row(i, false)}{!closed && i.parts.map((p) => row(p, true))}</>;
}

function Totals({ view }: { view: Preview }) {
  const line = (k: string, v: string, strong = false) => <div key={k} className={`flex justify-between gap-3 py-0.5 text-[13.5px] ${strong ? "text-cream font-semibold" : "text-cream/85"}`} data-import-total={k}><span>{k}</span><span className="tabular-nums">{v}</span></div>;
  const rates = [...new Set(view.sections.flatMap((s) => (s.rates ? [ratesText(s.rates)] : [])))];
  return (
    <Box title="Totals" testid="totals" right={view.manager ? <span className="text-[11px] px-2 py-0.5 rounded-full border" style={{ borderColor: "#e0b39c88", color: "#f0cdb9" }}>Managers only</span> : undefined}>
      {line("List price", money(view.list))}{view.cost !== null && line("Dealer cost", money(view.cost))}{line("Customer price", money(view.price), true)}
      {view.cost !== null && <>{line("Gross profit", money(view.price - view.cost))}{line("Gross margin", marginText(view.price, view.cost))}</>}
      {rates.map((r) => <p key={r} className="text-[12px] text-cream/65 mt-1.5">{r}</p>)}
      {view.open > 0 && <p className="text-[12px] text-cream/65 mt-1.5">These change with your answers.</p>}
    </Box>
  );
}
function ReadCard({ view }: { view: Preview }) {
  const read = view.sections.reduce((t, s) => t + s.read, 0), counted = view.sections.reduce((t, s) => t + (s.count ?? 0), 0), parts = view.sections.reduce((t, s) => t + s.parts, 0), out = view.sections.reduce((t, s) => t + s.left_out, 0);
  const counts = view.sections.reduce<PreviewSection["counts"]>((c, s) => { for (const [k, n] of Object.entries(s.counts) as [keyof PreviewSection["counts"], number][]) c[k] = (c[k] ?? 0) + n; return c; }, {});
  const ok = (t: string) => <li key={t} className="flex items-start gap-2 py-0.5 text-[13.5px] text-cream/90"><Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: GREEN }} />{t}</li>;
  return (
    <Box title="What was read" testid="read">
      <ul>
        {ok(`${read} of ${counted} lines${view.sections.length > 1 ? `, from ${view.sections.length} catalogs` : ""}`)}
        {countsText(counts).split(", ").filter(Boolean).map((t) => ok(t))}
        {parts > 0 && ok(`${count(parts, "add-on")}, each in its item’s price`)}
        {out > 0 && <li className="flex items-start gap-2 py-0.5 text-[13.5px] text-cream/90"><X className="w-4 h-4 mt-0.5 shrink-0 text-cream/60" />{count(out, "line")} left out</li>}
      </ul>
    </Box>
  );
}

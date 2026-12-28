"use client";

/**
 * ⚠ IMPORT 2020 DESIGN (2026-12-23, item 22; SESSION-HANDOFF-2026-11-06.md §6.46 and §6.47):
 * the CSV of 2020's Quote chosen (its Cabinet List too, with a word of warning: it has only what
 * was drawn), what it would put in the estimate shown WITH 2020's OWN LINE NUMBERS, what must
 * be answered answered, then added. ⚠ A Quote with nothing to ask is chosen, looked over and
 * added: every other box here shows only when there is something in it. The server reads the
 * file each time and does every sum; this page shows what it answered and sends the answers back.
 *
 * ⚠ WHICH OF THE FILE'S CATALOGS ARE WANTED IS CHOSEN FIRST (Garrett, 2026-12-28, §6.48): "this
 * would be Waypoint A, Waypoint B and Blanco". Nothing of one left out is asked, priced or
 * added, and nothing wrong in it stops the others; on a revised design its lines stay as they
 * are. A file with one catalog goes straight on.
 *
 * ⚠ A QUESTION SAYS WHAT IT IS ABOUT: the line as 2020 printed it, where it is, its catalog. And
 * a Quote that does not add up shows the lines of the total that is off (§6.48).
 *
 *   No charge     in the estimate at $0.00.
 *   Type a price  a LIST price; the usual pricing is applied to it. ⚠ For another product (a
 *                 sink) it is what the CUSTOMER pays: no multiplier, no markup.
 *   Leave out     not in the estimate, its quantities or anything the customer has; kept in
 *                 the import's record. ⚠ Its number is not given to another line.
 *   Remember      the same answer for that code in that catalog, while its price is $0.00.
 *
 * ⚠ A FILE THAT DOES NOT ADD UP, OR HAS A BAD PRICE GROUP, IS STOPPED for everyone: put right
 * in 2020, and exported again. Cost and profit are shown when the server sends them: to an
 * Estimates Manager.
 *
 * ⚠ WHAT IS LEFT IS COUNTED, ALL OF IT, AND THE BUTTON SAYS SO (Garrett, 2026-12-23): questions
 * and the places still to choose are one number; while anything is left, or an answer makes a
 * percentage of 2020's wrong, Add looks as it is -- not ready -- with what is left beside it.
 * Pressed, it goes to the first of them.
 *
 * `check`: a design on the estimate held against a Quote of it. Nothing is changed.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronRight, FileUp, Info, ListChecks, Lock, X, XCircle } from "lucide-react";
import { PILL, PILL_MAIN, PILL_MAIN_HELD, PILL_SMALL, pillToggle } from "@/components/pill";
import { APPLIES_TO } from "@/lib/estimateMakers";
import { money, parseMoney } from "@/lib/estimateMath";
import { marginText } from "@/lib/design2020/price";
import { ratesText } from "@/lib/design2020/pricing";
import type { Preview, PreviewItem, PreviewPart, PreviewSection } from "@/lib/design2020/server";
import type { DesignInfo } from "@/lib/design2020/record";
import type { Hold, Question } from "@/lib/design2020/plan";
import type { Answer, Answers, Double, Doubles, Overrides, Place, TypeAnswers } from "@/lib/design2020/types";
import type { EstimateDoc } from "@/lib/estimateDoc";
import { Combo, FIELD, LABEL, Modal } from "./ui";

const AMBER = "#e8b56a", GREEN = "#a0cc7a", RED = "#e89090";
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const COUNT_WORDS: [keyof PreviewSection["counts"], string, string][] = [["cabinet", "cabinet", "cabinets"], ["panel", "finished panel", "finished panels"], ["filler", "filler", "fillers"], ["door", "decorative door", "decorative doors"], ["trim", "trim piece", "trim pieces"], ["hardware", "hardware piece", "hardware pieces"], ["accessory", "accessory", "accessories"]];
export const countsText = (c: PreviewSection["counts"]): string => COUNT_WORDS.flatMap(([k, one, many]) => (c[k] ? [count(c[k]!, one, many)] : [])).join(", ");
const TYPES: [TypeAnswers[string], string][] = [["cabinet", "Cabinet"], ["panel", "Panel"], ["filler", "Filler"], ["trim", "Trim"], ["door", "Door"], ["accessory", "Accessory"], ["hardware", "Hardware"]];

export type Imported = { version: number; saved_at: string; doc: EstimateDoc; designs: DesignInfo[] };
type File1 = { name: string; text: string };

const HOW = "In 2020: Presentation, Reports, Quote, View, Export, CSV. Choose the price group before you export.";
/** ⚠ The catalogs of a design already here that were left out on purpose, now that some of it is on the estimate. (A Quote over a Cabinet List has a sink nobody left out: that is one design taking the other's place.) */
const leftOut = (v: Preview, fresh: boolean): PreviewSection[] => {
  const no = fresh && v.same_design && v.sections.some((s) => s.on) ? v.sections.filter((s) => !s.on) : [], d = v.same_design;
  return no.length > 0 && no.every((s) => d!.skipped.includes(s.catalog)) ? no : [];
};
type Sent = { file: File1; answers: Answers; types: TypeAnswers; places: Place[] | null; doubles: Doubles; overrides: Overrides; second: boolean; replaces: string | null; catalogs: number[] | null };

/** `check`: hold it against a Quote, changing nothing; `canImport`: it is a draft, so that Quote may then take its place. */
export function ImportDesign({ path, refText, version, replaces: from, check, canImport, rooms, onClose, onDone, onRefused }: {
  path: string; refText: string; version: () => number | null; replaces: { id: string; file_name: string } | null; check: boolean; canImport: boolean; rooms: string[];
  onClose: () => void; onDone: (r: Imported, words: string) => void; onRefused: () => void;
}) {
  const [file, setFile] = useState<File1 | null>(null), [view, setView] = useState<Preview | null>(null);
  const [answers, setAnswers] = useState<Answers>({}), [types, setTypes] = useState<TypeAnswers>({}), [remember, setRemember] = useState<Set<string>>(new Set()), [places, setPlaces] = useState<Place[] | null>(null);
  const [doubles, setDoubles] = useState<Doubles>({}), [overrides, setOverrides] = useState<Overrides>({}), [second, setSecond] = useState(false), [replaces, setReplaces] = useState(from), [checking, setChecking] = useState(check);
  /** Every catalog of the file, as it was first read; those ticked; and those chosen -- null until Continue is pressed. */
  const [all, setAll] = useState<PreviewSection[]>([]), [ticks, setTicks] = useState<ReadonlySet<number>>(new Set()), [catalogs, setCatalogs] = useState<number[] | null>(null), [choosing, setChoosing] = useState(false);
  /** The catalogs whose room nobody has said yet: the first one named is theirs too. */
  const follow = useRef<Set<number>>(new Set());
  const [busy, setBusy] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState<string | null>(null);
  const asked = useRef(0), input = useRef<HTMLInputElement>(null), top = useRef<HTMLDivElement>(null);

  const send = useCallback(async (action: "preview" | "check" | "apply", x: Sent, keep: Set<string> = new Set()) => {
    try {
      const res = await fetch(`/api/estimates/${path}/import`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, file_name: x.file.name, text: x.file.text, answers: x.answers, types: x.types, places: x.places,
        doubles: x.doubles, overrides: x.overrides, second: x.second, catalogs: x.catalogs, remember: [...keep], replaces: x.replaces, base_version: version() }) });
      return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) };
    } catch { return { ok: false, status: 0, body: { message: "The connection failed, so nothing was imported. Try again." } }; }
  }, [path, version]);

  /** The file read again with the answers so far: the newest ask wins. */
  const look = useCallback(async (x: Sent, how: "preview" | "check" = "preview") => {
    const n = ++asked.current;
    setBusy(true);
    const r = await send(how, x);
    if (n !== asked.current) return;
    setBusy(false);
    if (!r.ok) { setError(r.body?.message ?? `The file could not be read (${r.status}).`); if (!x.places) { setView(null); setFile(null); } return; }
    setError(null);
    const v = r.body as Preview;
    setView(v);
    setPlaces((p) => (x.places ? p ?? v.places : v.places));
    if (!x.places) follow.current = new Set(v.places.flatMap((p, i) => (p.room.trim() ? [] : [i])));
    return v;
  }, [send]);

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    if (f.size > 1_000_000) { setError("That file is too large to be a 2020 Quote."); return; }
    const chosen = { name: f.name, text: await f.text() };
    setFile(chosen); setView(null); setAnswers({}); setTypes({}); setRemember(new Set()); setPlaces(null); setDoubles({}); setOverrides({}); setSecond(false); setReplaces(from); setAll([]); setCatalogs(null); setChoosing(false);
    const v = await look({ file: chosen, answers: {}, types: {}, places: null, doubles: {}, overrides: {}, second: false, replaces: from?.id ?? null, catalogs: null }, checking ? "check" : "preview");
    if (!v) return;
    setAll(v.sections); 
    // ⚠ The same design again, with a catalog not on the estimate yet (the sink, left out before): that one alone, so nothing is added twice.
    const rest = leftOut(v, !from);
    setTicks(new Set((rest.length > 0 ? rest : v.sections.filter((s) => !s.last_skipped)).map((s) => s.index))); setChoosing(v.sections.length > 1);
  };
  /** The catalogs ticked are the ones: the file read again with those alone. */
  const goOn = () => {
    if (!file || ticks.size === 0) return;
    const picked = all.map((s) => s.index).filter((i) => ticks.has(i)), first = catalogs === null;
    setCatalogs(picked); setChoosing(false);
    if (first) setPlaces(null);
    void look({ file, answers, types, places: first ? null : places, doubles, overrides, second, replaces: replaces?.id ?? null, catalogs: picked }, checking ? "check" : "preview");
  };
  /** Everything answered so far, with one thing changed. */
  const again = (p: Partial<Sent>) => { if (file) void look({ file, answers, types, places, doubles, overrides, second, replaces: replaces?.id ?? null, catalogs, ...p }); };
  const answer = (q: Question, a: Answer | null) => {
    if (!file) return;
    const next = { ...answers };
    for (const l of q.lines) { if (a) next[String(l)] = a; else delete next[String(l)]; }
    setAnswers(next);
    again({ answers: next });
  };
  const twice = (d: Double, v: Doubles[string]) => { const next = { ...doubles, [String(d.line)]: v }; setDoubles(next); again({ doubles: next }); };
  const priced = (line: number, v: Overrides[string]) => { const next = { ...overrides, [String(line)]: v }; setOverrides(next); again({ overrides: next }); };
  /** The same design is there already: this file takes its place, or is a second one. (Where its lines go is that one's, so it is asked again.) */
  const sameAs = (v: { id: string; file_name: string } | "second") => {
    if (v === "second") { setSecond(true); again({ second: true }); return; }
    setReplaces(v); setPlaces(null); again({ replaces: v.id, places: null });
  };
  const typed = (q: Question, t: TypeAnswers[string]) => { if (!file) return; const next = { ...types, [q.code]: t }; setTypes(next); again({ types: next }); };
  const place = (i: number, p: Partial<Place>) => {
    // The room said for one catalog is every other's that had none, until theirs is said.
    if (p.room !== undefined) follow.current.delete(i);
    const too = new Set(follow.current);
    setPlaces((list) => (list ?? view?.places ?? []).map((x, n) => (n === i ? { ...x, ...p } : p.room !== undefined && too.has(n) ? { ...x, room: p.room } : x)));
  };

  // What each place still needs, by the same rule the server holds it to.
  const needs = useMemo((): { section: number; field: keyof Place }[] => {
    if (!view || !places || view.stops.length) return [];
    if (checking) return [];
    const used = view.sections.filter((s) => s.items.some((i) => !i.left_out)), room = (i: number) => places[i]?.room.trim().toLowerCase() ?? "";
    return used.flatMap((s): { section: number; field: keyof Place }[] => (!room(s.index) ? [{ section: s.index, field: "room" }] : !s.product && !places[s.index].applies_to.trim() && used.some((x) => x !== s && !x.product && room(x.index) === room(s.index)) ? [{ section: s.index, field: "applies_to" }] : []));
  }, [view, places, checking]);
  const ready = !!view && view.ready && needs.length === 0;
  /** Everything still to answer or choose, as one number; and each, named, for beside the button. */
  const left = (view?.open ?? 0) + needs.length;
  const todo = useMemo((): string[] => {
    if (!view || view.stops.length || checking) return [];
    const asks = view.compare?.managers.filter((m) => m.ask).map((m) => m.code) ?? [];
    const answer = [...view.questions.filter((q) => !q.answered).map((q) => (q.kind === "unread" || q.code === "?" ? (q.nos[0] === "?" ? `the line ${q.near.split(",")[0] || "that could not be read"}` : `line ${q.nos[0]}`) : q.code)), ...view.doubles.filter((d) => !d.answered).map((d) => d.code), ...asks], names = [...new Set(answer)];
    const place = (f: keyof Place) => needs.filter((n) => n.field === f).map((n) => view.sections[n.section].catalog);
    return [names.length ? `answer ${names.slice(0, 2).join(" and ")}${names.length > 2 ? ` and ${names.length - 2} more` : ""}` : "",
      place("room").length ? `choose the room for ${listed(place("room"))}` : "", place("applies_to").length ? `choose what ${listed(place("applies_to"))} appl${place("applies_to").length === 1 ? "ies" : "y"} to` : "",
      view.holds.length ? `correct ${view.holds.map((h) => h.code).slice(0, 2).join(" and ")}${view.holds.length > 2 ? ` and ${view.holds.length - 2} more` : ""} in 2020` : ""].filter(Boolean);
  }, [view, needs, checking]);
  const held = useMemo(() => new Map((view?.holds ?? []).map((h) => [h.line, h])), [view]);

  const add = async () => {
    if (!file || !view) return;
    if (!ready) { (top.current?.querySelector("[data-todo]") ?? top.current)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    setSaving(true); setError(null);
    const r = await send("apply", { file, answers, types, places, doubles, overrides, second, replaces: replaces?.id ?? null, catalogs }, remember);
    setSaving(false);
    if (r.ok) {
      const b = r.body as Imported, n = view.sections.reduce((t, s) => t + (s.counts.cabinet ?? 0), 0);
      onDone(b, replaces ? `The 2020 lines are replaced with ${file.name}.` : n > 0 ? `${file.name} is in the estimate: ${count(n, "cabinet")} and everything with ${n === 1 ? "it" : "them"}.` : `${file.name} is in the estimate, from ${listed(shown.map((s) => s.catalog))}.`);
      return;
    }
    if (r.body?.preview) setView(r.body.preview as Preview);
    setError(r.body?.message ?? `Not imported (${r.status}).`);
    if (["conflict", "lease", "not_draft"].includes(String(r.body?.error))) onRefused();
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const stopped = !!view && !choosing && view.stops.length > 0;
  // ⚠ The same design again: that is settled first, before anything else is asked.
  const again1 = !!view && !choosing && !stopped && !checking && !!view.same_design;
  const shown = view?.sections.filter((s) => !s.skipped) ?? [];
  /** Closed: at once, or -- with answers given -- once that is sure. */
  const leave = () => { if (saving) return; if (!checking && Object.keys(answers).length + Object.keys(types).length + Object.keys(doubles).length + Object.keys(overrides).length > 0 && !window.confirm("Leave this import? Your answers are not kept.")) return; onClose(); };
  const title = choosing ? (checking ? "Which catalogs should be checked?" : "Which catalogs should be imported?") : checking ? (stopped ? "This file cannot be used" : "Check against a Quote") : !view ? (replaces ? "Import a revised design" : "Import 2020 design") : stopped ? "This file cannot be imported" : again1 ? "Import it again?" : left && view.holds.length ? `${count(left, "question")} left, and ${view.holds.length} to correct in 2020` : left ? `${count(left, "question")} left` : view.holds.length ? "Correct this in 2020" : replaces ? "Replace the 2020 lines?" : "Ready to add";
  return (
    <Modal wide pinned title={title} kicker={checking ? `${from?.file_name ?? refText}${file ? `, against ${file.name}` : ""}` : file ? `${replaces ? "Revised design" : "Import 2020 design"}, from ${file.name}` : refText} onClose={leave} footer={
      <>
        {busy ? <span className="text-[12.5px] text-cream/65 mr-auto" role="status">Reading…</span>
          : choosing ? ticks.size === 0 && <span className="text-[12.5px] mr-auto flex items-center gap-1.5" style={{ color: AMBER }} role="status" data-import-missing><AlertTriangle className="w-4 h-4 shrink-0" />Choose at least one catalog.</span>
          : todo.length > 0 && !again1 && <span className="text-[12.5px] mr-auto flex items-start gap-1.5 min-w-0" style={{ color: view!.holds.length ? RED : AMBER }} role="status" data-import-missing>{view!.holds.length ? <XCircle className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}<span>Not ready yet: {todo.join("; ")}.</span></span>}
        <button type="button" className={PILL} disabled={saving} onClick={leave}>{checking ? "Close" : "Cancel"}</button>
        {view && <button type="button" className={stopped ? PILL_MAIN : PILL} disabled={saving} data-action="another-file" onClick={() => input.current?.click()}>Choose another file</button>}
        {view && !choosing && all.length > 1 && <button type="button" className={PILL} disabled={saving || busy} data-action="catalogs" onClick={() => setChoosing(true)}><ListChecks className="w-3.5 h-3.5" />Catalogs: {shown.length} of {all.length}</button>}
        {choosing && <button type="button" className={ticks.size ? PILL_MAIN : PILL_MAIN_HELD} disabled={busy} aria-disabled={ticks.size === 0} data-action="use-catalogs" onClick={goOn}>Continue<ChevronRight className="w-3.5 h-3.5" /></button>}
        {view && !choosing && !stopped && checking && canImport && <button type="button" className={PILL} data-action="use-quote" onClick={() => { setChecking(false); again({}); }}>Replace it with this Quote…</button>}
        {view && !choosing && !stopped && !checking && !again1 && <button type="button" className={ready ? PILL_MAIN : PILL_MAIN_HELD} disabled={saving || busy} aria-disabled={!ready} title={ready ? undefined : `Not ready yet: ${todo.join("; ")}.`} data-action="add-design" onClick={() => void add()}>{ready ? <Check className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}{saving ? "Adding…" : replaces ? "Replace the 2020 lines" : "Add to estimate"}</button>}
      </>
    }>
      <input ref={input} type="file" accept=".csv,text/csv,text/plain" className="sr-only" aria-label="The CSV 2020 exported" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void choose(f); }} />
      <div ref={top} className="flex flex-col gap-3.5" data-import={choosing ? "catalogs" : stopped ? "stopped" : view ? "preview" : "choose"}>
        {error && <p className="rounded-lg px-3 py-2 text-[13.5px] bg-black/20" role="alert" style={{ color: RED }} data-import-error>{error}</p>}
        {!view && (
          <div className="rounded-xl border border-dashed border-white/25 px-5 py-9 flex flex-col items-center gap-3 text-center" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void choose(e.dataTransfer.files?.[0]); }}>
            <FileUp className="w-7 h-7 text-cream/70" aria-hidden="true" />
            <p className="text-[14.5px] text-cream/90">{busy ? "Reading the file…" : checking ? "Choose the Quote of the same design. Nothing on the estimate changes." : replaces ? `Choose the Quote of the revised design.` : "Choose the Quote that 2020 exported."}</p>
            <button type="button" className={PILL_MAIN} disabled={busy} data-action="choose-file" onClick={() => input.current?.click()}>Choose file</button>
            <p className="text-[12.5px] text-cream/65 max-w-md">{HOW}</p>
          </div>
        )}
        {view && choosing && <Catalogs again={!replaces && !checking && !!view.same_design && leftOut({ ...view, sections: all }, true).length > 0} list={all} ticks={ticks} report={view.report} checking={checking} replacing={!!replaces} onTick={(i, on) => setTicks((t) => { const n = new Set(t); if (on) n.add(i); else n.delete(i); return n; })} />}
        {view && stopped && <Stops view={view} />}
        {view && !choosing && !stopped && (
          <>
            {view.report === "cabinet_list" && <p className="rounded-lg px-3 py-2 text-[13.5px] text-cream/90 bg-black/20 flex items-start gap-2" data-list-warning><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: AMBER }} /><span>This is a Cabinet List: it has only what was drawn. Items added by hand in 2020, such as touch-up kits, scribe molding and all plywood, may be missing. The Quote has everything.</span></p>}
            {again1 && <Same view={view} onPick={sameAs} />}
            {!again1 && <>
            {view.compare && <Compare view={view} checking={checking} overrides={overrides} onPrice={priced} />}
            {!checking && view.doubles.length > 0 && <Twice list={view.doubles} onPick={twice} />}
            {!checking && <Questions view={view} held={held} answers={answers} remember={remember} setRemember={setRemember} onAnswer={answer} onType={typed} />}
            {view.notes.map((n) => <p key={n} className="rounded-lg px-3 py-2 text-[13px] text-cream/85 bg-black/15 flex items-start gap-2" data-import-note><Info className="w-4 h-4 mt-0.5 shrink-0" style={{ color: AMBER }} />{n}</p>)}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_270px] gap-3.5 items-start">
              <div className="flex flex-col gap-3.5 min-w-0">
                {[...shown].sort((x, y) => Number(x.product) - Number(y.product)).map((s) => <SectionCard key={s.index} s={s} p={places?.[s.index] ?? view.places[s.index]} rooms={rooms} set={(p) => place(s.index, p)} checking={checking} held={held} need={needs.filter((n) => n.section === s.index).map((n) => n.field)} manager={view.manager} several={shown.length > 1} />)}
              </div>
              <div className="flex flex-col gap-3.5 lg:sticky lg:top-0"><Totals view={view} checking={checking} /><ReadCard view={view} /></div>
            </div>
            </>}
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

/** ⚠ THE FILE'S CATALOGS, AND WHICH OF THEM ARE WANTED (§6.48): asked before anything else, all ticked. */
function Catalogs({ list, ticks, report, checking, replacing, again, onTick }: { again: boolean; list: PreviewSection[]; ticks: ReadonlySet<number>; report: Preview["report"]; checking: boolean; replacing: boolean; onTick: (i: number, on: boolean) => void }) {
  return (
    <div className="flex flex-col gap-2.5" data-catalogs>
      <p className="text-[14px] text-cream/90">This {report === "quote" ? "Quote" : "Cabinet List"} has {list.length} catalogs. {again ? "Those already on this estimate are unticked, so nothing is added twice. If the design has changed, tick them to replace them." : `Untick any you do not want ${checking ? "checked" : "on this estimate"}.`}{replacing && !checking ? " Lines on the estimate from a catalog you untick stay as they are." : ""}</p>
      {[...list].sort((x, y) => Number(x.product) - Number(y.product)).map((s) => {
        const on = ticks.has(s.index), door = [s.door, s.finish].filter(Boolean).join(" "), what = s.product && s.items.length > 0 && s.items.length <= 3 ? s.items.map((i) => i.words || i.code).join("; ") : [countsText(s.counts) || count(s.items.length, "item"), s.parts ? count(s.parts, "add-on") : ""].filter(Boolean).join(" · ");
        return (
          <label key={s.index} className={`flex items-start gap-3.5 rounded-xl border px-4 py-3 cursor-pointer ${on ? "border-[#86c873]/55 bg-[#86c873]/8" : "border-white/14 bg-black/15"}`} data-catalog={s.catalog} data-on={on || undefined}>
            <input type="checkbox" className="w-5 h-5 mt-0.5 shrink-0 accent-[#86c873]" checked={on} aria-label={`${checking ? "Check" : "Import"} ${s.catalog}`} onChange={(e) => onTick(s.index, e.target.checked)} />
            <span className="flex-1 min-w-0">
              <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className={`font-display text-[19px] leading-tight ${on ? "text-cream" : "text-cream/75"}`}>{s.maker}{door ? `, ${door}` : ""}</span>
                <span className={`text-[14px] tabular-nums ${on ? "text-cream" : "text-cream/65"}`}>{money(s.exported)} <span className="text-cream/65">{s.product ? "in 2020" : "list"}</span></span>
              </span>
              <span className="block text-[13.5px] text-cream/85 mt-0.5">{what}</span>
              <span className="block text-[12.5px] text-cream/65">Catalog {s.catalog}{s.group ? `, price group ${s.group}` : ""}{s.product ? `. Not a cabinet catalog: ${s.name ? "priced by its own rule" : "its price is typed"}` : ""}{s.on ? ". On the estimate now" : ""}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

type StopRow = NonNullable<Preview["stops"][number]["rows"]>[number];
/** The lines to hold against 2020: of a total and a wider one over the same lines (a subtotal, its catalog's net), the narrower. */
function toLookAt(rows: StopRow[] = []): StopRow[] {
  const has = rows.filter((r) => r.of && r.of.length > 0), key = (l: NonNullable<StopRow["of"]>[number]) => `${l.no} ${l.code}`;
  const catalogOf = (r: StopRow) => r.where.split(",")[0];
  return has.filter((r) => !has.some((x) => x !== r && catalogOf(x) === catalogOf(r) && x.of!.length < r.of!.length && x.of!.every((l) => r.of!.some((y) => key(y) === key(l)))));
}

function Stops({ view }: { view: Preview }) {
  return (
    <div className="flex flex-col gap-3" data-stops>
      {view.stops.map((s, i) => (
        <section key={i} className="rounded-xl border px-4 py-3.5" style={{ borderColor: `${AMBER}66`, background: "rgba(0,0,0,0.16)" }} data-stop={s.kind}>
          <h3 className="text-[15.5px] font-semibold text-cream flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" style={{ color: AMBER }} />{s.title}</h3>
          <p className="text-[14px] text-cream/90 mt-1.5">{s.text}</p>
          {s.rows && s.rows.length > 0 && (
            <div className="overflow-x-auto mt-2.5"><table className="w-full min-w-[520px] text-[13.5px] tabular-nums" data-mismatches>
              <thead><tr className="text-[11.5px] text-cream/60 border-b border-white/12"><th className="text-left font-medium py-1.5">Where</th><th className="text-right font-medium py-1.5 px-2">{s.kind === "discount" ? "Total" : "Expected, in 2020"}</th><th className="text-right font-medium py-1.5 px-2">{s.kind === "discount" ? "Net total" : "Imported"}</th><th className="text-right font-medium py-1.5 pl-2">Difference</th></tr></thead>
              <tbody>{s.rows.map((r) => <tr key={r.where} className="border-b border-white/8 last:border-b-0 text-cream/90" data-mismatch={r.where}><td className="py-1.5 pr-2 text-cream">{r.where}</td><td className="py-1.5 px-2 text-right">{money(r.expected)}</td><td className="py-1.5 px-2 text-right">{money(r.imported)}</td><td className="py-1.5 pl-2 text-right font-semibold" style={{ color: AMBER }}>{signed(r.imported - r.expected)}</td></tr>)}</tbody>
            </table></div>
          )}
          {toLookAt(s.rows).map((r, _, all) => (r.of ? (
            <details key={`of ${r.where}`} open={all.length === 1} className="mt-3" data-stop-of={r.where}>
              <summary className="text-[13.5px] text-cream/90 cursor-pointer">The {count(r.of.length, "line")} read for {r.where.replace(/, lines? [\d.]+( to [\d.]+)?$/, "")}</summary>
              <div className="overflow-auto max-h-[330px] mt-1.5 rounded-lg border border-white/12"><table className="w-full min-w-[520px] text-[13px] tabular-nums">
                <thead><tr className="text-[11.5px] text-cream/60 border-b border-white/12"><th className="text-left font-medium py-1.5 pl-3 w-[60px]">#</th><th className="text-left font-medium py-1.5">Item</th><th className="text-right font-medium py-1.5 px-2">Qty</th><th className="text-right font-medium py-1.5 pr-3">Price read</th></tr></thead>
                <tbody>{r.of.map((l, n) => <tr key={n} className="border-b border-white/6 align-top text-cream/85" data-stop-row={l.no}><td className="py-1 pl-3 text-cream/65">{l.no}</td><td className="py-1 pr-2"><span className="font-medium text-cream break-all">{l.code}</span> {l.words}</td><td className="py-1 px-2 text-right">{l.qty}</td><td className="py-1 pr-3 text-right">{l.cents < 0 ? `−${money(-l.cents)}` : money(l.cents)}</td></tr>)}</tbody>
              </table></div>
            </details>
          ) : null))}
          {s.lines && s.lines.length > 0 && <div className="mt-2.5"><p className="text-[12.5px] text-cream/70">{s.kind === "discount" ? "2020 printed:" : "Could not be read:"}</p>{s.lines.map((l) => <p key={l} className="text-[13px] text-cream break-all" data-stop-line>{l}</p>)}</div>}
        </section>
      ))}
      <p className="text-[13px] text-cream/70">Nothing was added to the estimate.</p>
    </div>
  );
}

/** "A", "A and B", "A, B and C". */
const listed = (a: string[]) => (a.length < 3 ? a.join(" and ") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const signed = (c: number) => (c === 0 ? money(0) : `${c > 0 ? "+" : "−"}${money(Math.abs(c))}`);
const day = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Phoenix" });

/** ⚠ The same design is there already: asked before anything can be charged twice. */
function Same({ view, onPick }: { view: Preview; onPick: (v: { id: string; file_name: string } | "second") => void }) {
  const d = view.same_design!;
  return (
    <Box title="This design is on the estimate already" testid="same-design">
      <p className="text-[13.5px] text-cream/90">{d.exact ? "This same file was imported" : `${d.same} of its ${d.of} items were imported from ${d.file_name}`} on {day(d.at)} by {d.by_name}{!d.exact && d.report === "cabinet_list" && view.report === "quote" ? ", as a Cabinet List with other numbers" : ""}.</p>
      <div className="flex flex-wrap gap-1.5 mt-2" role="group" aria-label="The same design">
        <button type="button" className={PILL_MAIN} data-action="replace-same" onClick={() => onPick({ id: d.id, file_name: d.file_name })}>Replace the earlier import</button>
        <button type="button" className={PILL} data-action="add-second" onClick={() => onPick("second")}>Add it as a second design</button>
      </div>
    </Box>
  );
}
/** ⚠ Items someone had typed already, each beside the file's. */
function Twice({ list, onPick }: { list: Double[]; onPick: (d: Double, v: Doubles[string]) => void }) {
  return (
    <Box title={list.length === 1 ? "One item is on the estimate already" : "These items are on the estimate already"} testid="doubles">
      <p className="text-[13px] text-cream/75 mb-1">Someone typed {list.length === 1 ? "it" : "them"} by hand. Say which stays, so nothing is charged twice. The 2020 item keeps a description that was typed.</p>
      {list.map((d) => {
        const pick = (v: Doubles[string], w: string) => <button key={v} type="button" aria-pressed={d.answered === v} className={pillToggle(d.answered === v)} onClick={() => onPick(d, v)}>{w}</button>;
        return (
          <div key={d.line} className="border-t border-white/10 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2" data-double={d.code} data-answered={d.answered ?? "no"} data-todo={d.answered ? undefined : ""}>
            {d.answered ? <Check className="w-4 h-4 shrink-0" style={{ color: GREEN }} aria-label="Answered" /> : <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: AMBER }} aria-label="Not answered" />}
            <div className="flex-1 min-w-[230px] text-[13.5px]">
              <p><span className="text-cream/60">In 2020: </span><span className="tabular-nums text-cream/70">{d.no}</span> <span className="font-semibold text-cream break-all">{d.code}</span> <span className="text-cream/75">{d.words}</span></p>
              <p><span className="text-cream/60">Typed here: </span><span className="font-semibold text-cream break-all">{d.mine.item}</span> <span className="text-cream/75">{[d.mine.description, `${money(d.mine.amount)}${d.mine.qty_h !== 100 ? ` for ${d.mine.qty_h / 100}` : ""}`, d.mine.room].filter(Boolean).join(", ")}</span></p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Which ${d.code}`}>{pick("file", "Use the Quote’s")}{pick("mine", "Keep mine")}{pick("both", "Keep both")}</div>
          </div>
        );
      })}
    </Box>
  );
}

function Compare({ view, checking, overrides, onPrice }: { view: Preview; checking: boolean; overrides: Overrides; onPrice: (line: number, v: Overrides[string]) => void }) {
  const c = view.compare!, by = c.now - c.was, manager = view.manager;
  const rows = (label: string, list: typeof c.added, sign: string) => list.map((d, i) => (
    <li key={`${label}${i}`} className="flex flex-wrap items-baseline gap-x-3 py-1.5 border-t border-white/8 text-[13.5px]" data-diff={label}>
      <span className="text-cream/70 w-[70px]">{label}</span><span className="tabular-nums text-cream/60 w-[36px]">{d.no}</span><span className="text-cream font-medium">{d.code}</span><span className="text-cream/70 flex-1 min-w-[120px]">{d.words}</span>
      <span className="tabular-nums text-cream">{d.was !== null && d.now !== null ? `${money(d.was)} to ${money(d.now)}` : d.now === 0 && view.questions.some((q) => q.kind === "product" && !q.answered && q.nos.includes(d.no)) ? "Price to type" : `${sign}${money(d.now ?? d.was ?? 0)}`}</span>
    </li>
  ));
  const causes = ([[checking ? "Items missing or different" : "Design changes", c.causes.design], ["List price changes", c.causes.list], ["Prices typed by hand", c.causes.typed], ["A Manager’s prices", c.causes.managers], ["Rounding adjustment", c.causes.rounding]] as const).filter(([, v]) => v !== 0);
  const reviews = c.managers.filter((m) => m.review && m.design !== null).length;
  const none = c.added.length + c.removed.length + c.changed.length === 0;
  return (
    <Box title={checking ? "What the Quote says" : "What changes"} testid="compare" right={<span className="text-[13.5px] text-cream tabular-nums" data-compare-total>{money(c.was)} to <strong className="font-semibold">{money(c.now)}</strong>{by !== 0 && ` (${signed(by)})`}</span>}>
      {none ? <p className="text-[13.5px] text-cream/85 pb-1.5">Every item is the same.</p> : <ul className="max-h-[260px] overflow-y-auto">{rows(checking ? "Missing" : "Added", c.added, "+")}{rows(checking ? "Not in it" : "Removed", c.removed, "−")}{rows(checking ? "Differs" : "Changed", c.changed, "")}</ul>}
      <p className="text-[13px] text-cream/75 pt-1.5 border-t border-white/8">{count(c.same, "line")} the same. Lines added by hand {checking ? "are not compared" : "stay where they are"}.</p>
      {causes.length > 0 && (
        <div className="mt-2 pt-2 border-t border-white/10 max-w-[420px] text-[13.5px]" data-causes>
          <div className="flex justify-between gap-3 text-cream py-0.5" data-bridge="was"><span>{checking ? "Saved on the estimate" : "On the estimate now"}</span><span className="tabular-nums">{money(c.was)}</span></div>
          {causes.map(([k, v]) => <div key={k} className="flex justify-between gap-3 text-cream/85 py-0.5" data-cause={k}><span>{k}</span><span className="tabular-nums">{signed(v)}</span></div>)}
          <div className="flex justify-between gap-3 text-cream font-semibold py-0.5 border-t border-white/10 mt-0.5 pt-1" data-bridge="now"><span>{checking ? "With this Quote" : "With this design"}</span><span className="tabular-nums">{money(c.now)}</span></div>
        </div>
      )}
      {c.causes.rounding !== 0 && <p className="text-[12.5px] text-cream/70 mt-1" data-rounding>This estimate was saved with each piece and each modification rounded up. A complete line is now rounded once, to the nearest cent: that is the {signed(c.causes.rounding)}.{checking ? " The saved estimate keeps its prices." : ""}</p>}
      {reviews > 0 && <p className="text-[12.5px] mt-1" style={{ color: AMBER }} data-provisional-total>{money(c.now)} is provisional until a Manager reviews {reviews === 1 ? "1 price" : `${reviews} prices`}.</p>}
      {view.pricing_moved && <p className="text-[12.5px] text-cream/70 mt-2" data-own-rates>Priced at this estimate’s own multiplier and markup. Cabinet Pricing has changed since: Recalculate prices brings it up to date.</p>}
      {!checking && c.managers.length > 0 && (
        <div className="mt-2 pt-2 border-t border-white/10" data-managers-prices>
          <p className="text-[13.5px] text-cream/90 mb-0.5">{c.managers.length === 1 ? "A Manager approved this price." : "A Manager approved these prices."}{manager ? "" : " Only a Manager can change one."}</p>
          {c.managers.map((m) => {
            const said = m.line === null ? undefined : overrides[String(m.line)], pick = (v: Overrides[string], w: string, on: boolean) => <button key={v} type="button" aria-pressed={on} className={pillToggle(on)} onClick={() => onPrice(m.line!, v)}>{w}</button>;
            return (
              <div key={`${m.no}${m.code}`} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-2 border-t border-white/8 text-[13.5px]" data-manager-price={m.no} data-asks={m.ask || undefined} data-todo={m.ask ? "" : undefined}>
                <div className="flex-1 min-w-[260px]"><p><span className="tabular-nums text-cream/60">{m.no}</span> <span className="font-semibold text-cream">{m.code}</span> <span className="text-cream/75">{m.words}. Approved at {money(m.theirs)}{m.design === null ? "; it is not in this file" : `; the revised design is ${money(m.design)}`}.</span></p>
                  {!manager && m.line !== null && !m.changed && (m.ask || said) && <p className="text-[13.5px] text-cream mt-0.5 flex items-start gap-1.5" data-size-question>{m.ask && <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: AMBER }} />}Has this cabinet remained the same size as the previous design?</p>}
                  {m.review ? <p className="text-[12.5px] mt-0.5" style={{ color: AMBER }} data-provisional>{m.design === null ? "A Manager reviews this before the estimate can be sent." : `${m.changed ? "This cabinet changed. " : ""}${money(m.design)} is provisional: a Manager reviews it before the estimate can be sent.`}</p>
                    : !manager && said === "same" ? <p className="text-[12.5px] text-cream/75 mt-0.5">The approved {money(m.theirs)} stays.</p> : null}</div>
                {m.line !== null && (manager ? <div className="flex flex-wrap gap-1.5" role="group" aria-label={`The price of ${m.code}`}>{pick("keep", `Keep ${money(m.theirs)}`, m.keep)}{pick("use", `Use ${money(m.design!)}`, said === "use")}</div>
                  : !m.changed && (m.ask || said) ? <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Has ${m.code} remained the same size as the previous design?`}>{pick("same", "Yes — Keep approved pricing", said === "same")}{pick("unsure", "No or unsure — Require Manager review", said === "unsure")}</div> : null)}
              </div>
            );
          })}
        </div>
      )}
    </Box>
  );
}

// ── The questions ──────────────────────────────────────────────────────────
const ABOUT: Record<Question["kind"], { title: string; text: (maker: string) => string }> = {
  zero: { title: "These lines are $0.00 in the file", text: (m) => `${m || "A manufacturer"} includes some items at no charge. Answer each code once. “Remember” gives the same answer in later imports from this catalog while the price is $0.00.` },
  unavailable: { title: "Not offered in this price group", text: () => "2020 prints $99,999.00 for an item its manufacturer does not offer this way. Confirm it is available, and its list price, or leave it out." },
  unread: { title: "These lines could not be read", text: () => "Each is shown as 2020 printed it, with where it is. If it is an item, type it again. If it is not, leave it out." },
  quantity: { title: "These lines have no quantity", text: () => "Correct each one, or leave it out." },
  credit: { title: "A credit on its own", text: () => "This line is below $0.00 and is under no cabinet. Type its list price, or leave it out." },
  orphan: { title: "A part without its cabinet", text: () => "The item it is numbered under is not in the file. Keep it as an item of its own, or leave it out." },
  product: { title: "Other products", text: () => "These are not from the cabinet manufacturer, so its multiplier and markup are never used on them. Type what the customer pays, or leave them out." },
  type: { title: "New to the OMS", text: () => "Say what each code is, so it is counted right. It is asked once." },
};
function Questions({ view, held, answers, remember, setRemember, onAnswer, onType }: {
  view: Preview; held: ReadonlyMap<number, Hold>; answers: Answers; remember: Set<string>; setRemember: (s: Set<string>) => void; onAnswer: (q: Question, a: Answer | null) => void; onType: (q: Question, t: TypeAnswers[string]) => void;
}) {
  const [before, setBefore] = useState(false);
  // Answered already: as remembered, as last time, or -- another product -- by its own maker's rule.
  const auto = view.questions.filter((q) => (q.remembered || q.prior || q.answered?.kind === "rule") && !q.lines.some((l) => answers[String(l)])), mine = view.questions.filter((q) => !auto.includes(q));
  const kinds = [...new Set(mine.map((q) => q.kind))];
  const tick = (id: string, on: boolean) => { const n = new Set(remember); if (on) n.add(id); else n.delete(id); setRemember(n); };
  const row = (q: Question) => <QuestionRow key={q.id} q={q} at={view.sections.filter((s) => !s.skipped).length > 1 ? view.sections[q.section].catalog : ""} hold={q.lines.map((l) => held.get(l)).find((h) => !!h) ?? null} given={answers[String(q.lines[0])] ?? null} remembered={remember.has(q.id)} onRemember={(on) => tick(q.id, on)} onAnswer={(a) => onAnswer(q, a)} onType={(t) => onType(q, t)} />;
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
            <Check className="w-4 h-4" style={{ color: GREEN }} /><span className="flex-1">{auto.every((q) => q.answered?.kind === "rule") ? `${count(auto.length, "other product")} priced by ${auto.length === 1 ? "its" : "their"} own rule` : `${count(auto.length, "item")} answered already, ${auto.some((q) => q.prior) ? "as in the last import" : "as remembered"}`}</span><ChevronDown className={`w-4 h-4 transition-transform ${before ? "rotate-180" : ""}`} /></button>
          {before && auto.map(row)}
        </section>
      )}
    </>
  );
}

/** `hold`: ⚠ this answer makes a percentage of 2020's wrong, so the line is marked as the problem it is, never as answered. */
function QuestionRow({ q, at, hold, given, remembered, onRemember, onAnswer, onType }: { q: Question; at: string; hold: Hold | null; given: Answer | null; remembered: boolean; onRemember: (on: boolean) => void; onAnswer: (a: Answer | null) => void; onType: (t: TypeAnswers[string]) => void }) {
  const [open, setOpen] = useState<"price" | "correct" | "selling" | null>(null);
  const kind = q.answered?.kind ?? null, choices: [Answer["kind"], string][] = q.kind === "product" ? [...(q.rule ? [["rule", `Use ${q.rule}`] as [Answer["kind"], string]] : []), ["selling", "Type the customer’s price"], ["leave_out", "Leave out"]] : q.kind === "zero" ? [["no_charge", "No charge"], ["price", "Type a price"], ["leave_out", "Leave out"]]
    : q.kind === "unavailable" || q.kind === "credit" ? [["price", "Type a price"], ["leave_out", "Leave out"]] : q.kind === "orphan" ? [["own", "Keep it"], ["leave_out", "Leave out"]] : [["correct", "Correct it"], ["leave_out", "Leave out"]];
  const press = (k: Answer["kind"]) => {
    if (k === "price" || k === "correct" || k === "selling") { setOpen(open === k ? null : k); return; }
    setOpen(null);
    onAnswer(kind === k && given ? null : { kind: k } as Answer);
  };
  // ⚠ Never "Line ?": a line with no number is said by what is over it.
  const raw = q.kind === "unread", where = [q.nos[0] === "?" ? (q.near ? `In the file ${q.near}` : "At the end of the file") : q.nos.length > 6 ? `${q.nos.length} lines: ${q.nos.slice(0, 5).join(", ")}…` : `Line${q.nos.length === 1 ? "" : "s"} ${q.nos.join(", ")}`, q.under.length ? `under ${q.under.slice(0, 3).join(", ")}${q.under.length > 3 ? ` and ${q.under.length - 3} more` : ""}` : "", at].filter(Boolean).join(", ");
  const canKeep = q.kind === "zero" && !q.remembered && (kind === "no_charge" || kind === "leave_out");
  return (
    <div className={`border-t py-2.5 ${hold ? "border-transparent rounded-lg px-2.5 -mx-2.5 outline outline-1" : "border-white/10"}`} style={hold ? { outlineColor: `${RED}99`, background: "rgba(232,144,144,0.07)" } : undefined} data-question={q.kind} data-code={q.code} data-answered={kind ?? "no"} data-held={hold ? "" : undefined} data-todo={!kind || hold ? "" : undefined}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {hold ? <XCircle className="w-4 h-4 shrink-0" style={{ color: RED }} aria-label="This cannot be imported" /> : kind ? <Check className="w-4 h-4 shrink-0" style={{ color: GREEN }} aria-label="Answered" /> : <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: AMBER }} aria-label="Not answered" />}
        <div className="flex-1 min-w-[210px]">
          <p className="text-[14px]"><span className="font-semibold text-cream break-words">{raw ? q.printed || "An empty line" : q.code}</span> <span className="text-cream/75">{raw ? "" : q.words}</span></p>
          <p className="text-[12.5px] text-cream/65">{where}</p>
          {q.printed && !raw && <p className="text-[12.5px] text-cream/80 break-words">2020 note: {q.printed}</p>}
          {q.kind === "product" && q.exported !== null && <p className="text-[12.5px] text-cream/65">In the Quote: {money(q.exported)}{q.qty > 1 ? ` for all ${q.qty}` : ""}{kind === "selling" && q.answered?.kind === "selling" ? <span style={{ color: GREEN }}> · The customer pays {money(q.answered.price_cents)}{q.qty > 1 ? " for all of them" : ""}</span> : ""}</p>}
          {kind === "price" && given?.kind === "price" && <p className="text-[12.5px]" style={{ color: GREEN }}>List price {money(given.list_cents)}{q.qty > 1 ? ` for all ${q.qty}` : ""}</p>}
          {hold && <p className="text-[13px] mt-1" role="alert" style={{ color: RED }} data-hold={hold.no}>{hold.text}</p>}
        </div>
        {q.kind === "type" ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={`What ${q.code} is`}>{TYPES.map(([k, w]) => { const on = q.answered?.kind === "type" && q.answered.as === k; return <button key={k} type="button" aria-pressed={on} className={pillToggle(on)} onClick={() => onType(k)}>{w}</button>; })}</div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`The answer for ${q.code}`}>
            {choices.map(([k, w]) => <button key={k} type="button" aria-pressed={kind === k} aria-expanded={k === "price" || k === "correct" || k === "selling" ? open === k : undefined} className={pillToggle(kind === k || open === k)} onClick={() => press(k)}>{w}{!kind && q.suggest === k && q.kind !== "product" ? " (likely)" : ""}</button>)}
            {canKeep && <label className="flex items-center gap-1.5 text-[12.5px] text-cream/85 ml-1"><input type="checkbox" className="w-4 h-4 accent-[#86c873]" checked={remembered} onChange={(e) => onRemember(e.target.checked)} />Remember</label>}
          </div>
        )}
      </div>
      {open && <TypeIt key={open} q={q} how={open} onDone={(a) => { setOpen(null); onAnswer(a); }} />}
    </div>
  );
}

/** ⚠ A LIST PRICE, for the whole line -- said so where a line is more than one. An item not offered is confirmed first. */
function TypeIt({ q, how, onDone }: { q: Question; how: "price" | "correct" | "selling"; onDone: (a: Answer) => void }) {
  const [code, setCode] = useState(q.kind === "quantity" ? q.code : ""), [qty, setQty] = useState(q.qty > 0 ? String(q.qty) : ""), [price, setPrice] = useState(how === "selling" ? ((c) => (c === null ? "" : (c / 100).toFixed(2)))(q.answered?.kind === "selling" ? q.answered.price_cents : q.offer) : ""), [sure, setSure] = useState(false), [error, setError] = useState<string | null>(null);
  const take = () => {
    const cents = parseMoney(price), n = Number(qty);
    if (how === "correct" && !code.trim()) { setError("Type the item’s code."); return; }
    if (how === "correct" && (!Number.isInteger(n) || n < 1 || n > 1000)) { setError("Type a whole quantity, 1 to 1,000."); return; }
    if (cents === null || (how !== "correct" && cents <= 0)) { setError(how === "selling" ? "Type what the customer pays, such as 1,299.00." : "Type the list price, such as 254.00."); return; }
    if (how === "selling") { onDone({ kind: "selling", price_cents: cents }); return; }
    if (q.kind === "unavailable" && !sure) { setError("Confirm that it is available at this price first."); return; }
    onDone(how === "price" ? { kind: "price", list_cents: cents, ...(q.kind === "unavailable" ? { confirmed: true } : {}) } : { kind: "correct", code: code.trim(), qty: n, list_cents: cents });
  };
  return (
    <form className="mt-2.5 ml-8 flex flex-wrap items-end gap-2.5" onSubmit={(e) => { e.preventDefault(); take(); }} data-type-it>
      {how === "correct" && <><label><span className={LABEL}>Code</span><input className={`${FIELD} w-[170px]`} value={code} maxLength={120} aria-label="Code" onChange={(e) => setCode(e.target.value)} /></label>
        <label><span className={LABEL}>Quantity</span><input className={`${FIELD} w-[80px] text-right`} inputMode="numeric" value={qty} aria-label="Quantity" onChange={(e) => setQty(e.target.value)} /></label></>}
      <label><span className={LABEL}>{how === "selling" ? "Customer’s price" : "List price"}{(how !== "correct" && q.qty > 1) || how === "correct" ? `, for ${how === "correct" ? "the whole line" : `all ${q.qty}`}` : ""}</span><input autoFocus className={`${FIELD} w-[150px] text-right`} inputMode="decimal" value={price} placeholder="0.00" aria-label={how === "selling" ? "Customer’s price" : "List price"} onChange={(e) => { setPrice(e.target.value); setError(null); }} /></label>
      {q.kind === "unavailable" && <label className="flex items-center gap-1.5 text-[13px] text-cream/90 pb-1.5"><input type="checkbox" className="w-4 h-4 accent-[#86c873]" checked={sure} onChange={(e) => { setSure(e.target.checked); setError(null); }} />I confirmed it is available at this list price</label>}
      <button type="submit" className={PILL_SMALL}>Use it</button>
      {how === "selling" && q.offer !== null && q.answered?.kind !== "selling" && <p className="w-full text-[12.5px] text-cream/70">{money(q.offer)} is what was typed for it on this estimate.</p>}
      {error && <p className="w-full text-[12.5px]" role="alert" style={{ color: RED }}>{error}</p>}
    </form>
  );
}

// ── One catalog ────────────────────────────────────────────────────────────
function SectionCard({ s, p, rooms, set, need, held, manager, several, checking }: { s: PreviewSection; held: ReadonlyMap<number, Hold>; p: Place; rooms: string[]; set: (p: Partial<Place>) => void; need: (keyof Place)[]; manager: boolean; several: boolean; checking: boolean }) {
  const [open, setOpen] = useState(!several), [closed, setClosed] = useState<Set<string>>(new Set());
  // A $0.00 charge that says only how the cabinets are made is the history's, not a line here.
  const says = s.items.filter((i) => i.answer === "history"), rows = s.items.filter((i) => i.answer !== "history");
  const waits = s.product && s.items.some((i) => i.pending), sized = s.items.some((i) => i.size !== "");
  // Nothing of it goes on the estimate: it says so, rather than $0.00, and asks for no room.
  const none = rows.length > 0 && rows.every((i) => i.answer === "left_out" || i.answer === "kept_own"), mine = none && rows.some((i) => i.answer === "kept_own");
  const withParts = s.items.filter((i) => i.parts.length > 0), allClosed = withParts.length > 0 && withParts.every((i) => closed.has(i.no));
  const flip = (no: string) => setClosed((c) => { const n = new Set(c); if (n.has(no)) n.delete(no); else n.add(no); return n; });
  const choices = [...new Set([...rooms.filter((r) => r.trim()), "Kitchen", "Laundry Room", "Bathroom", "Pantry", "Office"])];
  const field = (k: keyof Place, label: string, node: React.ReactNode) => { const open_ = need.includes(k); return (
    <div data-place={k} data-needed={open_ ? "" : undefined} data-todo={open_ ? "" : undefined}><span className={LABEL}>{label}{open_ && <span style={{ color: AMBER }}> · needed</span>}</span><div className={open_ ? "rounded-lg outline outline-1 outline-offset-1" : ""} style={open_ ? { outlineColor: AMBER } : undefined}>{node}</div></div>); };
  return (
    <Box title={`${s.maker}${s.name && !/^all\b/i.test(s.name) ? `, ${s.name}` : ""}`} testid={`section-${s.index}`} right={waits ? <span className="text-[13.5px]" style={{ color: AMBER }}>Price to type</span> : none ? <span className="text-[13.5px] text-cream/75" data-none>{mine ? "Yours is kept" : "Left out"}</span> : <span className="text-[15px] font-semibold text-cream tabular-nums">{money(s.price)}</span>}>
      <p className="text-[12.5px] text-cream/70 mb-2.5">Catalog {s.catalog}{s.group ? `, price group ${s.group}` : ""}</p>
      {!checking && !none && <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {field("room", "Room", <Combo label="Room" value={p.room} choices={choices} placeholder="Choose the room" onChange={(v) => set({ room: v.slice(0, 120) })} />)}
        {!s.product && <>{field("applies_to", "Applies to", <Combo label="Applies to" value={p.applies_to} choices={APPLIES_TO} placeholder="Choose" onChange={(v) => set({ applies_to: v.slice(0, 120) })} />)}
        {field("door_style", "Door style", <input className={`${FIELD} w-full`} value={p.door_style} maxLength={120} placeholder="Not in the file" aria-label="Door style" onChange={(e) => set({ door_style: e.target.value })} />)}
        {field("finish", "Finish", <input className={`${FIELD} w-full`} value={p.finish} maxLength={120} placeholder="Not in the file" aria-label="Finish" onChange={(e) => set({ finish: e.target.value })} />)}</>}
      </div>}
      <div className="flex flex-wrap items-center gap-2 mt-3">
        <button type="button" className="flex items-center gap-1.5 text-[13.5px] text-cream/90 text-left" aria-expanded={open} data-action="toggle-lines" onClick={() => setOpen(!open)}><ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />{countsText(s.counts) || count(rows.length, "item")}{s.parts ? ` · ${count(s.parts, "add-on")}` : ""}</button>
        <span className="flex-1" />
        {open && withParts.length > 0 && <button type="button" className={PILL_SMALL} data-action="fold-parts" onClick={() => setClosed(allClosed ? new Set() : new Set(withParts.map((i) => i.no)))}>{allClosed ? "Expand all" : "Collapse all"}</button>}
      </div>
      {open && (
        <div className="overflow-x-auto mt-1.5">
          <table className="w-full min-w-[620px] text-[13px] tabular-nums" data-lines>
            <thead><tr className="text-[11.5px] text-cream/60 border-b border-white/12"><th className="text-left font-medium py-1.5 w-[58px]">#</th><th className="text-left font-medium py-1.5">Item</th>{sized && <th className="text-left font-medium py-1.5 px-2">Size</th>}<th className="text-right font-medium py-1.5 px-2">Qty</th>
              <th className="text-right font-medium py-1.5 px-2">List</th>{manager && <th className="text-right font-medium py-1.5 px-2">Cost</th>}<th className="text-right font-medium py-1.5 pl-2">Customer</th></tr></thead>
            <tbody>{rows.map((i) => <Lines key={i.line} i={i} held={held} sized={sized} manager={manager} closed={closed.has(i.no)} onFlip={() => flip(i.no)} />)}</tbody>
          </table>
          {says.length > 0 && <p className="text-[12.5px] text-cream/65 pt-2" data-history-lines>{says.map((i) => i.no).join(", ")}: {says.length === 1 ? "a $0.00 line that says" : "$0.00 lines that say"} how the cabinets are made ({says.map((i) => i.words || i.code).join("; ")}). Kept in the import history, not on the estimate.</p>}
        </div>
      )}
    </Box>
  );
}

function Lines({ i, held, sized, manager, closed, onFlip }: { i: PreviewItem; held: ReadonlyMap<number, Hold>; sized: boolean; manager: boolean; closed: boolean; onFlip: () => void }) {
  const row = (p: PreviewPart, part: boolean) => {
    const out = p.answer === "left_out" || p.answer === "kept_own", wait = p.answer === null;
    return (
      <tr key={p.line} className={`border-b border-white/6 align-top ${out ? "text-cream/45" : "text-cream/90"}`} data-row={p.no} data-out={out || undefined}>
        <td className="py-1.5 whitespace-nowrap text-cream/65"><span className={`inline-flex items-center gap-1 ${part ? "pl-3" : ""}`}>{held.has(p.line) && <XCircle className="w-3.5 h-3.5" style={{ color: RED }} aria-label="Correct this in 2020" />}{p.no}</span></td>
        <td className="py-1.5 pr-2">
          <div className={`flex items-start gap-1 ${part ? "pl-4" : ""}`}>
            {part && <span className="text-cream/50" aria-hidden="true">↳</span>}
            <span className={out ? "line-through" : ""}><span className={`font-medium break-all ${out ? "" : "text-cream"}`}>{p.code}</span> <span className={out ? "" : "text-cream/75"}>{p.words}</span></span>
            {!part && i.parts.length > 0 && <button type="button" className="ml-1 text-cream/60 hover:text-cream inline-flex items-center gap-0.5 text-[11.5px] whitespace-nowrap" aria-expanded={!closed} aria-label={`${closed ? "Show" : "Hide"} what is under ${p.no}`} onClick={onFlip}>{closed ? `${i.parts.length} under it` : ""}<ChevronDown className={`w-3.5 h-3.5 transition-transform ${closed ? "" : "rotate-180"}`} /></button>}
          </div>
          {p.note && <p className="text-[11.5px] text-cream/60 pl-1">2020 note: {p.note}</p>}
        </td>
        {sized && <td className="py-1.5 px-2 text-cream/65 whitespace-nowrap">{part ? "" : p.size}</td>}
        <td className="py-1.5 px-2 text-right">{p.qty}</td>
        <td className="py-1.5 px-2 text-right">{p.answer === "kept_own" ? "Yours stays" : out ? held.has(p.line) ? <span style={{ color: RED }}>Cannot be left out</span> : "Left out" : wait || p.list === null ? <span style={{ color: AMBER }}>To answer</span> : money(p.list)}</td>
        {manager && <td className="py-1.5 px-2 text-right">{p.cost === null ? "" : money(p.cost)}</td>}
        <td className="py-1.5 pl-2 text-right font-medium">{p.price === null ? "" : p.price < 0 ? `−${money(-p.price)}` : money(p.price)}</td>
      </tr>
    );
  };
  return <>{row(i, false)}{!closed && i.parts.map((p) => row(p, true))}</>;
}

function Totals({ view, checking }: { view: Preview; checking: boolean }) {
  const line = (k: string, v: string, strong = false) => <div key={k} className={`flex justify-between gap-3 py-0.5 text-[13.5px] ${strong ? "text-cream font-semibold" : "text-cream/85"}`} data-import-total={k}><span>{k}</span><span className="tabular-nums">{v}</span></div>;
  // ⚠ A typed price has no cost yet: neither is in the profit. ⚠ And with a Manager's price kept, the estimate's lines are not the design's.
  const rates = [...new Set(view.sections.flatMap((s) => (s.rates ? [ratesText(s.rates)] : [])))], sold = view.compare ? view.compare.now : view.price, known = view.price - view.selling, t = view.totals;
  return (
    <Box title="Totals" testid="totals" right={view.manager ? <span className="text-[11px] px-2 py-0.5 rounded-full border" style={{ borderColor: "#e0b39c88", color: "#f0cdb9" }}>Managers only</span> : undefined}>
      {line("List price", money(view.list))}{line("Customer price", money(sold), true)}
      {view.cost !== null && sold === view.price && <>{view.selling > 0 && <>{line("Sales awaiting cost", money(view.selling))}{line("Sales included in profitability", money(known))}</>}{line("Dealer cost", money(view.cost))}{line(view.selling > 0 ? "Gross profit on costed items" : "Gross profit", money(known - view.cost))}{line(view.selling > 0 ? "Gross margin on costed items" : "Gross margin", marginText(known, view.cost))}</>}
      {view.cost !== null && sold !== view.price && line("Dealer cost", money(view.cost))}
      {view.cost !== null && sold !== view.price && <p className="text-[12px] text-cream/65 mt-1">With the Managers’ prices as chosen. The design alone is {money(view.price)}. Profit is on the estimate once it is added.</p>}
      {rates.map((r) => <p key={r} className="text-[12px] text-cream/65 mt-1.5">{r}</p>)}
      {view.open > 0 && !checking && <p className="text-[12px] text-cream/65 mt-1.5">These change with your answers.</p>}
      {!checking && (view.compare?.managers.some((m) => m.review && m.design !== null) ?? false) && <p className="text-[12px] mt-1.5" style={{ color: AMBER }}>Provisional until a Manager reviews it.</p>}
      {t && <div className="mt-2 pt-2 border-t border-white/10">{line(checking ? "Estimate total now" : "Estimate total, with tax", checking || t.was !== 0 ? money(t.was) : "None yet")}{line(checking ? "With this Quote" : "Becomes", money(t.now), true)}</div>}
      {checking && view.questions.some((q) => q.kind === "product" && !q.answered) && <p className="text-[12px] text-cream/65 mt-1.5">Without {view.questions.filter((q) => q.kind === "product" && !q.answered).map((q) => q.words || q.code).join(", ")}: its price is typed when the Quote is imported.</p>}
    </Box>
  );
}
function ReadCard({ view }: { view: Preview }) {
  const used = view.sections.filter((s) => !s.skipped), not = view.sections.filter((s) => s.skipped);
  const read = used.reduce((t, s) => t + s.read, 0), counted = used.reduce((t, s) => t + (s.count ?? 0), 0), parts = used.reduce((t, s) => t + s.parts, 0), out = used.reduce((t, s) => t + s.left_out, 0);
  const counts = used.reduce<PreviewSection["counts"]>((c, s) => { for (const [k, n] of Object.entries(s.counts) as [keyof PreviewSection["counts"], number][]) c[k] = (c[k] ?? 0) + n; return c; }, {});
  const ok = (t: string) => <li key={t} className="flex items-start gap-2 py-0.5 text-[13.5px] text-cream/90"><Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: GREEN }} />{t}</li>;
  return (
    <Box title="What was read" testid="read">
      <ul>
        {ok(`${read}${counted ? ` of ${counted}` : ""} lines${not.length ? `, from ${used.length} of ${view.sections.length} catalogs` : used.length > 1 ? `, from ${used.length} catalogs` : ""}`)}
        {countsText(counts).split(", ").filter(Boolean).map((t) => ok(t))}
        {parts > 0 && ok(`${count(parts, "add-on")}, each in its item’s price`)}
        {view.report === "quote" && ok(view.rounded ? "Every total matches" : "Every subtotal and total matches")}
        {out > 0 && <li className="flex items-start gap-2 py-0.5 text-[13.5px] text-cream/90"><X className="w-4 h-4 mt-0.5 shrink-0 text-cream/60" />{count(out, "line")} left out</li>}
        {not.map((s) => <li key={s.index} className="flex items-start gap-2 py-0.5 text-[13.5px] text-cream/90" data-not-chosen={s.catalog}><X className="w-4 h-4 mt-0.5 shrink-0 text-cream/60" />{s.catalog} not chosen</li>)}
      </ul>
      {view.accounts && (view.accounts.selling + view.accounts.mine + view.accounts.out + view.accounts.open + view.accounts.skipped > 0) && (
        <div className="mt-2 pt-2 border-t border-white/10 text-[13px] text-cream/85" data-accounts>
          <p className="text-[12px] text-cream/60 mb-0.5">The Quote’s own total, all of it</p>
          {([["Priced from the list", view.accounts.priced], ["At a typed price", view.accounts.selling], ["On the estimate already", view.accounts.mine], ["Left out", view.accounts.out], ["Catalogs not chosen", view.accounts.skipped], ["To answer", view.accounts.open]] as const).filter(([, v]) => v !== 0).map(([k, v]) => <div key={k} className="flex justify-between gap-3" data-account={k}><span>{k}</span><span className="tabular-nums">{money(v)}</span></div>)}
          <div className="flex justify-between gap-3 text-cream font-semibold" data-account="Total"><span>Quote total</span><span className="tabular-nums">{money(view.accounts.total)}</span></div>
        </div>
      )}
    </Box>
  );
}

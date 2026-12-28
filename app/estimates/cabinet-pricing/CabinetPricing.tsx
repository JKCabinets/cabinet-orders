"use client";

/**
 * Cabinet Pricing (2026-12-23, item 22; SESSION-HANDOFF-2026-11-06.md §6.46): each cabinet
 * line's 2020 catalogs, dealer cost multiplier and selling markup; a calculator that shows
 * what a change does before it is saved; every past change; and the answers an import
 * remembers. ⚠ Estimates Managers only. A change is used by the next import and by nothing
 * already made.
 */
import { useCallback, useEffect, useState } from "react";
import { Check, History, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { PILL, PILL_ICON, PILL_MAIN, PILL_STOP } from "@/components/pill";
import { lineChange, multiplierText, percentOf, rateDoubts, readGroups, readMultiplier, readPercent, readStarts, RATE_LIMITS, type CabinetLine, type LineVersion } from "@/lib/design2020/pricing";
import { costOf, lineAmount, marginText } from "@/lib/design2020/price";
import { money } from "@/lib/estimateMath";
import { MoneyInput } from "../inputs";
import { Card, FIELD, LABEL, Modal } from "../ui";

type Maker = { key: string; label: string; active: boolean };
type Kept = { id: number; kind: "zero" | "type"; manufacturer: string; catalog: string; code: string; answer: string; saved_by_name: string; saved_at: string };
type All = { manufacturers: Maker[]; lines: CabinetLine[]; versions: LineVersion[]; remembered: Kept[] };
type Draft = { id: number | null; version: number; manufacturer: string; name: string; catalogs: string; groups: string; multiplier: string; markup: string; active: boolean };

const RED = "#e89090", GREEN = "#a0cc7a";
const when = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" });
const COUNTS: Record<string, string> = { cabinet: "a cabinet", panel: "a finished panel", filler: "a filler", door: "a decorative door", trim: "trim", hardware: "hardware", accessory: "an accessory" };
const draftOf = (l: CabinetLine): Draft => ({ id: l.id, version: l.version, manufacturer: l.manufacturer, name: l.name, catalogs: l.catalogs.join(", "), groups: l.groups.join(", "),
  multiplier: l.multiplier_e4 === null ? "" : multiplierText(l.multiplier_e4), markup: l.markup_bp === null ? "" : percentOf(l.markup_bp), active: l.active });
const URL = "/api/estimates/cabinet-pricing";

async function ask(method: string, body?: unknown): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
  try {
    const res = await fetch(URL, { method, cache: "no-store", ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
    return { ok: res.ok, status: res.status, body: (await res.json().catch(() => null)) ?? {} };
  } catch { return { ok: false, status: 0, body: { message: "The connection failed. Check it and try again." } }; }
}

export function CabinetPricing() {
  const [all, setAll] = useState<All | null>(null), [refused, setRefused] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [done, setDone] = useState(false);
  const [doubts, setDoubts] = useState<string[] | null>(null), [past, setPast] = useState(false), [adding, setAdding] = useState(false), [list, setList] = useState(100_000), [forget, setForget] = useState<Kept | null>(null);

  const load = useCallback(async (open?: number) => {
    const r = await ask("GET");
    if (!r.ok) { setRefused(String(r.body.message ?? `Cabinet Pricing could not be read (${r.status}).`)); return; }
    const a = r.body as unknown as All;
    setAll(a);
    const l = a.lines.find((x) => x.id === open) ?? a.lines[0];
    setDraft(l ? draftOf(l) : null);
  }, []);
  useEffect(() => { let live = true; void Promise.resolve().then(() => { if (live) return load(); }); return () => { live = false; }; }, [load]);

  if (refused) return (<><PageHeader eyebrow="Estimates" title="Cabinet Pricing" /><div className="px-6 lg:px-8"><p className="glass rounded-brand p-4 text-[13.5px] text-cream/85 max-w-xl" data-refused>{refused}</p></div></>);
  if (!all) return <div className="px-6 lg:px-8 pt-8 text-[13px] text-cream/60">Loading Cabinet Pricing…</div>;

  const label = (key: string) => all.manufacturers.find((m) => m.key === key)?.label ?? key;
  const saved = draft?.id ? all.lines.find((l) => l.id === draft.id) ?? null : null;
  const mult = draft && draft.multiplier.trim() ? readMultiplier(draft.multiplier) : null, mark = draft && draft.markup.trim() ? readPercent(draft.markup, RATE_LIMITS.markup_bp) : null;
  const typed = mult !== null && mark !== null ? { multiplier_e4: mult, markup_bp: mark } : null, was = saved && saved.multiplier_e4 !== null && saved.markup_bp !== null ? { multiplier_e4: saved.multiplier_e4, markup_bp: saved.markup_bp } : null;
  const changed = !!draft && (!saved || JSON.stringify(draftOf(saved)) !== JSON.stringify(draft));
  const set = (p: Partial<Draft>) => { setDraft((d) => (d ? { ...d, ...p } : d)); setError(null); setDone(false); };
  const pick = (d: Draft | null) => { if (changed && !window.confirm("What you typed is not saved. Leave it?")) return; setDraft(d); setError(null); setDone(false); };

  const save = async (confirmed: boolean) => {
    if (!draft) return;
    const starts = readStarts(draft.catalogs);
    if (!draft.name.trim()) { setError("Name the cabinet line, such as All series."); return; }
    if ("problem" in starts) { setError(starts.problem); return; }
    if (draft.multiplier.trim() && mult === null) { setError("Enter the multiplier as a number: 0.40 is 40% of the list price."); return; }
    if (draft.markup.trim() && mark === null) { setError("Enter the markup as a percent: 45."); return; }
    if ((mult === null) !== (mark === null)) { setError(mult === null ? "Enter the multiplier too." : "Enter the markup too."); return; }
    if (draft.active && !typed) { setError("An active line needs a multiplier and a markup. Enter them, or make it inactive."); return; }
    const d = typed ? rateDoubts(typed) : [];
    if (d.length && !confirmed) { setDoubts(d); return; }
    setDoubts(null); setBusy(true); setError(null);
    const r = await ask("PUT", { confirmed, line: { id: draft.id, version: draft.version, manufacturer: draft.manufacturer, name: draft.name, catalogs: starts.starts, groups: readGroups(draft.groups), multiplier_e4: mult, markup_bp: mark, active: draft.active } });
    setBusy(false);
    if (!r.ok) { setError(String(r.body.message ?? "Not saved. Try again.")); return; }
    await load(Number(r.body.id)); setDone(true);
  };
  const calc = (r: { multiplier_e4: number; markup_bp: number } | null) => { if (!r) return null; const cost = costOf(list, r), price = lineAmount(list, r); return { cost, price, profit: price - cost, margin: marginText(price, cost) }; };
  const a = calc(was), b = calc(typed), both = !!was && changed && !!typed;
  const history = draft?.id ? all.versions.filter((v) => Number(v.line_id) === draft.id) : [];

  return (
    <>
      <PageHeader eyebrow="Estimates" title="Cabinet" accent="Pricing" right={
        <button type="button" className={PILL_MAIN} data-action="add-line" onClick={() => pick({ id: null, version: 0, manufacturer: all.manufacturers.find((m) => m.active)?.key ?? "", name: "", catalogs: "", groups: "", multiplier: "", markup: "", active: true })}><Plus className="w-3.5 h-3.5" />Add a cabinet line</button>
      } />
      <div className="px-6 lg:px-8 pb-12 flex flex-col gap-3 max-w-[1240px]">
        <Card testid="lines" className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13.5px]" data-lines>
            <thead><tr className="text-left text-[11.5px] text-cream/60 border-b border-white/10">
              <th className="font-medium py-1.5 pr-3">Manufacturer</th><th className="font-medium py-1.5 px-3">Cabinet line</th><th className="font-medium py-1.5 px-3">2020 catalogs</th>
              <th className="font-medium py-1.5 px-3 text-right">Multiplier</th><th className="font-medium py-1.5 px-3 text-right">Markup</th><th className="font-medium py-1.5 pl-3 text-right">Status</th>
            </tr></thead>
            <tbody>
              {all.lines.map((l) => {
                const on = l.id === draft?.id;
                return (
                  <tr key={l.id} className={`border-b border-white/6 last:border-b-0 cursor-pointer ${on ? "bg-white/8" : "hover:bg-white/4"}`} data-line={l.name} onClick={() => { if (!on) pick(draftOf(l)); }}>
                    <td className="py-2.5 pr-3 pl-2"><button type="button" className="text-cream font-medium text-left" aria-pressed={on}>{label(l.manufacturer)}</button></td>
                    <td className="py-2.5 px-3 text-cream/85">{l.name}{l.groups.length > 0 && <span className="block text-[11.5px] text-cream/55">Only {l.groups.join(", ")}</span>}</td>
                    <td className="py-2.5 px-3 text-cream/85">{l.catalogs.join(", ")}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-cream">{l.multiplier_e4 === null ? "Not set" : multiplierText(l.multiplier_e4)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-cream">{l.markup_bp === null ? "Not set" : `${percentOf(l.markup_bp)}%`}</td>
                    <td className="py-2.5 pl-3 pr-2 text-right"><span className="inline-block px-2.5 py-0.5 rounded-full text-[11.5px] border" style={{ borderColor: l.active ? `${GREEN}88` : "rgba(240,236,228,0.3)", color: l.active ? GREEN : "rgba(240,236,228,0.7)" }}>{l.active ? "Active" : "Inactive"}</span></td>
                  </tr>
                );
              })}
              {all.lines.length === 0 && <tr><td colSpan={6} className="py-4 text-cream/70">No cabinet line yet. Add one to import 2020 designs.</td></tr>}
            </tbody>
          </table>
        </Card>

        {draft && (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3 items-start">
            <Card testid="line">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <h2 className="font-display text-[22px] text-cream leading-tight flex-1 min-w-[180px]">{draft.id ? `${label(draft.manufacturer)}, ${saved?.name ?? draft.name}` : "A new cabinet line"}</h2>
                {history.length > 0 && <button type="button" className={PILL} onClick={() => setPast(true)}><History className="w-3.5 h-3.5" />Past changes</button>}
                <button type="button" className={PILL_MAIN} disabled={busy || !changed} data-action="save-line" onClick={() => void save(false)}><Check className="w-3.5 h-3.5" />{busy ? "Saving…" : "Save"}</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label><span className={LABEL}>Manufacturer</span>
                  <select className={`${FIELD} w-full`} value={draft.manufacturer} aria-label="Manufacturer" onChange={(e) => { if (e.target.value === "+") setAdding(true); else set({ manufacturer: e.target.value }); }}>
                    {all.manufacturers.filter((m) => m.active || m.key === draft.manufacturer).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}<option value="+">Add a manufacturer…</option>
                  </select></label>
                <label><span className={LABEL}>Cabinet line</span><input className={`${FIELD} w-full`} value={draft.name} maxLength={80} placeholder="All series" aria-label="Cabinet line" onChange={(e) => set({ name: e.target.value })} /></label>
                <label className="sm:col-span-2"><span className={LABEL}>2020 catalogs that start with</span><input className={`${FIELD} w-full`} value={draft.catalogs} placeholder="WPT" aria-label="2020 catalogs that start with" onChange={(e) => set({ catalogs: e.target.value })} />
                  <span className="text-[12px] text-cream/60">WPT matches WPT1025A, WPT926B and later releases. Separate several with commas. For a sink or hardware brand, use how its catalog starts, such as BLANCO.</span></label>
                <label className="sm:col-span-2"><span className={LABEL}>Only these door styles or price groups (optional)</span><input className={`${FIELD} w-full`} value={draft.groups} placeholder="All of them" aria-label="Only these door styles or price groups" onChange={(e) => set({ groups: e.target.value })} />
                  <span className="text-[12px] text-cream/60">For a line with its own multiplier in the same catalog, as 2020 writes them: 650F, G14.</span></label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                <label><span className={LABEL}>Dealer cost multiplier</span><input className={`${FIELD} w-full text-right tabular-nums`} inputMode="decimal" value={draft.multiplier} placeholder="0.40" aria-label="Dealer cost multiplier" onChange={(e) => set({ multiplier: e.target.value })} /></label>
                <label><span className={LABEL}>Selling markup, %</span><input className={`${FIELD} w-full text-right tabular-nums`} inputMode="decimal" value={draft.markup} placeholder="45" aria-label="Selling markup" onChange={(e) => set({ markup: e.target.value })} /></label>
                <label><span className={LABEL}>Status</span><select className={`${FIELD} w-full`} value={draft.active ? "on" : "off"} aria-label="Status" onChange={(e) => set({ active: e.target.value === "on" })}><option value="on">Active</option><option value="off">Inactive</option></select></label>
              </div>
              {error && <p className="text-[13px] mt-3" role="alert" style={{ color: RED }}>{error}</p>}
              {done && !changed && <p className="text-[13px] mt-3" role="status" style={{ color: GREEN }}>Saved.</p>}
              <p className="text-[12.5px] text-cream/65 mt-3">A change is used by the next import. Estimates already made keep their prices.</p>
            </Card>

            <Card title="Pricing calculator" testid="calculator">
              <label className="block max-w-[200px] mb-3"><span className={LABEL}>List price</span><MoneyInput value={list} aria-label="List price" className="w-full" onChange={(v) => setList(v ?? 0)} /></label>
              <table className="w-full text-[13.5px] tabular-nums" data-calculator>
                <thead><tr className="text-[11.5px] text-cream/60 border-b border-white/10"><th className="text-left font-medium py-1.5">For one item</th>{both && <th className="text-right font-medium py-1.5 px-2">Saved</th>}<th className="text-right font-medium py-1.5 pl-2">{both ? "With this change" : ""}</th></tr></thead>
                <tbody>
                  {([["List price", (x: typeof a) => (x ? money(list) : "–")], ["Dealer cost", (x: typeof a) => (x ? money(x.cost) : "–")], ["Customer price", (x: typeof a) => (x ? money(x.price) : "–")], ["Gross profit", (x: typeof a) => (x ? money(x.profit) : "–")], ["Gross margin", (x: typeof a) => (x ? x.margin : "–")]] as const).map(([k, v]) => (
                    <tr key={k} className={`border-b border-white/6 last:border-b-0 ${k === "Customer price" ? "text-cream font-semibold" : "text-cream/85"}`} data-calc={k}>
                      <th scope="row" className="text-left font-[inherit] py-2">{k}</th>{both && <td className="text-right py-2 px-2 text-cream/70">{v(a)}</td>}<td className="text-right py-2 pl-2">{v(b)}</td></tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[12.5px] text-cream/65 mt-2.5">A complete line, with its modifications, rounds once to the nearest cent. The total is the sum of the printed lines.</p>
            </Card>
          </div>
        )}

        <Card title="Remembered answers" testid="remembered" right={<span className="text-[12.5px] text-cream/60">{all.remembered.length}</span>}>
          <p className="text-[12.5px] text-cream/70 -mt-1 mb-2">Answered once in an import, and answered the same way since. A price in a later export is always used instead. Remove one, and the next import asks again.</p>
          {all.remembered.length === 0 ? <p className="text-[13px] text-cream/60">None yet.</p> : (
            <ul className="flex flex-col">
              {all.remembered.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2 border-t border-white/8 text-[13px]" data-remembered={k.code}>
                  <span className="text-cream font-medium">{k.code}</span>
                  <span className="text-cream/85 flex-1 min-w-[200px]">{k.kind === "type" ? `counts as ${COUNTS[k.answer] ?? k.answer}` : k.answer === "leave_out" ? "left out when it is $0.00" : "no charge when it is $0.00"}</span>
                  <span className="text-[12px] text-cream/60">{label(k.manufacturer)}{k.catalog ? `, catalog ${k.catalog}` : ""} · {k.saved_by_name}, {when(k.saved_at)}</span>
                  <button type="button" className={PILL_ICON} aria-label={`Remove the answer for ${k.code}`} onClick={() => setForget(k)}><Trash2 className="w-3.5 h-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {doubts && (
        <Modal title="Is this right?" kicker="Cabinet Pricing" onClose={() => setDoubts(null)} footer={<><button type="button" className={PILL} onClick={() => setDoubts(null)}>Go back</button><button type="button" className={PILL_MAIN} onClick={() => void save(true)}>Save it as typed</button></>}>
          <div className="flex flex-col gap-2 text-[14px] text-cream/90">{doubts.map((d) => <p key={d}>{d}</p>)}</div>
        </Modal>
      )}
      {forget && (
        <Modal title={`Remove the answer for ${forget.code}?`} kicker="Remembered answers" onClose={() => setForget(null)} footer={<><button type="button" className={PILL} onClick={() => setForget(null)}>Keep it</button>
          <button type="button" className={PILL_STOP} data-action="forget" onClick={() => { const k = forget; setForget(null); void ask("DELETE", { answer: k.id }).then(async (r) => { if (!r.ok) setError(String(r.body.message ?? "Not removed.")); await load(draft?.id ?? undefined); }); }}>Remove it</button></>}>
          <p className="text-[13.5px] text-cream/85">The next {label(forget.manufacturer)} import with {forget.code} asks again. Estimates already made do not change.</p>
        </Modal>
      )}
      {past && (
        <Modal title="Past changes" kicker={draft ? `${label(draft.manufacturer)}, ${draft.name}` : ""} onClose={() => setPast(false)} footer={<button type="button" className={PILL} onClick={() => setPast(false)}>Close</button>}>
          <ul className="flex flex-col divide-y divide-white/10" data-past>
            {history.map((v, i) => <li key={v.version} className="py-2 text-[13.5px]"><p className="text-cream">{lineChange(history[i + 1] ?? null, v)}</p><p className="text-[12px] text-cream/60">{v.saved_by_name || "The OMS"}, {when(v.saved_at)}</p></li>)}
          </ul>
        </Modal>
      )}
      {adding && <AddMaker onClose={() => setAdding(false)} onAdded={async (key) => { setAdding(false); const keep = draft; await load(draft?.id ?? undefined); setDraft(keep ? { ...keep, manufacturer: key } : keep); }} />}
    </>
  );
}

function AddMaker({ onClose, onAdded }: { onClose: () => void; onAdded: (key: string) => Promise<void> }) {
  const [name, setName] = useState(""), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const add = async () => { setBusy(true); setError(null); const r = await ask("POST", { manufacturer: name }); setBusy(false); if (!r.ok) { setError(String(r.body.message ?? "Not added. Try again.")); return; } await onAdded(String(r.body.key)); };
  return (
    <Modal title="Add a manufacturer" kicker="Cabinet Pricing" onClose={onClose} footer={<><button type="button" className={PILL} onClick={onClose}>Cancel</button><button type="button" className={PILL_MAIN} disabled={busy} onClick={() => void add()}><Plus className="w-3.5 h-3.5" />Add</button></>}>
      <label><span className={LABEL}>Its name, as customers read it</span><input autoFocus className={`${FIELD} w-full`} value={name} maxLength={80} aria-label="Manufacturer’s name" onChange={(e) => { setName(e.target.value); setError(null); }} onKeyDown={(e) => { if (e.key === "Enter") void add(); }} /></label>
      {error && <p className="text-[13px] mt-2" role="alert" style={{ color: RED }}>{error}</p>}
      <p className="text-[12.5px] text-cream/65 mt-2">It is also added to every estimate’s Manufacturer list and to the offers’ choices.</p>
    </Modal>
  );
}

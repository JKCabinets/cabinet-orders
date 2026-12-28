import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { databaseRefusal, loadEstimate, prepareDoc } from "@/lib/estimateServer";
import { designsOf, parseEstimateRef, type EstimateDoc } from "@/lib/estimateDoc";
import { lineCents } from "@/lib/estimateMath";
import { layDesign, linesOf, repriceDesign } from "@/lib/design2020/lay";
import { costOf, costTogether, type Rates } from "@/lib/design2020/price";
import { forBrowser, keepOf, planFor, pricedLines, readAsked, recordOf } from "@/lib/design2020/server";
import { designsFor, importsOf, type ImportRow } from "@/lib/design2020/record";

/**
 * /api/estimates/JK-EST-1042[-R1]/import (2026-12-23, item 22; SESSION-HANDOFF-2026-11-06.md
 * §6.46 and §6.47): 2020 Design's Quote (or its Cabinet List) into a DRAFT.
 *
 * POST { action: "preview", file_name, text, catalogs?, answers?, types?, places?, doubles?, overrides?, replaces?, second? }
 *        what the file would put in, what stops it and what is to be answered. Writes nothing.
 *        ⚠ `catalogs`: which of the file's are wanted, chosen first (§6.48); without it, all.
 *      { action: "check", file_name, text, catalogs?, replaces }
 *        ⚠ a design already on the estimate held against a Quote of it: what is missing, what
 *        is priced otherwise, and the totals. Any estimate, sent or accepted too: NOTHING is
 *        ever written.
 *      { action: "apply", ...as preview, remember?, base_version }
 *        ⚠ all of it worked out again here, then the draft and the import's record saved
 *        together (estimate_design_save). Refused while anything stops it or is unanswered.
 *      { action: "reprice", import_id, base_version, confirm? }
 *        a draft's lines of one design at Cabinet Pricing's multiplier and markup of now:
 *        without `confirm`, what it would change.
 * GET    every design read into this estimate, with the lines left out and each answer.
 *
 * ⚠ Cost, multiplier, markup, profit and margin are answered to an Estimates Manager alone.
 * A sent, accepted or canceled estimate is refused as every save of one is.
 */
type Ctx = { params: Promise<{ ref: string }> };
const say = (status: number, error: string, message: string, extra: Record<string, unknown> = {}) => NextResponse.json({ error, message, ...extra }, { status, headers: { "Cache-Control": "private, no-store" } });
const notFound = () => say(404, "not_found", "That estimate is not there.");

export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 90, 60_000, "estimates:import");
  if (limited) return limited;
  const ref = parseEstimateRef(decodeURIComponent((await ctx.params).ref));
  if (!ref) return notFound();
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return say(400, "bad_json", "That could not be read. Try again."); }
  const action = body.action, manager = auth.me.access === "manager";
  if (action !== "preview" && action !== "check" && action !== "apply" && action !== "reprice") return say(422, "action", "That is not something an import does.");

  const got = await loadEstimate(ref.number, ref.revision ?? "newest");
  if (got && "error" in got) return say(500, "unavailable", "The estimate could not be read, so nothing was imported. Try again.");
  if (!got || !got.rev || got.estimate.deleted_at) return notFound();
  const rev = got.rev;
  if (rev.status !== "draft" && action !== "check") return databaseRefusal("not_draft", { status: rev.status });
  const writes = action === "apply" || body.confirm === true;
  if (writes) {
    if (typeof body.base_version !== "number" || !Number.isInteger(body.base_version) || body.base_version < 1) return say(422, "base_version", "Reload the page and try again.");
    if (rev.version !== body.base_version) return databaseRefusal("conflict", { version: rev.version, saved_by_name: rev.saved_by_name, saved_at: rev.saved_at, doc: rev.doc });
  }
  const save = async (doc: EstimateDoc, record: Record<string, unknown>, lines: unknown[], keep: unknown[]) => {
    const ready = await prepareDoc(doc, rev.doc, auth.me, ref.number, false, true);
    if (ready instanceof NextResponse) return ready;
    const { data, error } = await supabase.rpc("estimate_design_save", { p_number: ref.number, p_revision: rev.revision, p_base_version: rev.version, p_doc: ready.doc, p_totals: ready.stored,
      p_by: auth.me.id, p_by_name: auth.me.name, p_import: record, p_lines: lines, p_keep: keep });
    if (error) return say(500, "not_imported", `Nothing was changed: ${error.message}. Try again.`);
    const r = data as { ok: boolean; reason?: string; version?: number; saved_at?: string } & Record<string, unknown>;
    if (!r.ok) return databaseRefusal(r.reason ?? "refused", r);
    const rows = await importsOf(designsOf(ready.doc));
    return NextResponse.json({ ok: true, version: r.version, saved_at: r.saved_at, doc: ready.doc, totals: ready.totals, designs: "error" in rows ? [] : designsFor(rows, manager) }, { headers: { "Cache-Control": "private, no-store" } });
  };

  if (action === "reprice") return reprice();

  const asked = readAsked(body);
  if (asked instanceof NextResponse) return asked;
  if (action === "check" && !asked.replaces) return say(422, "replaces", "Reload the page and try again.");
  const x = await planFor(asked, rev.doc, manager);
  if (x instanceof NextResponse) return x;
  const shown = forBrowser(asked, x, manager);
  if (action === "preview" || action === "check") return NextResponse.json(shown, { headers: { "Cache-Control": "private, no-store" } });
  if (!x.plan.ready) {
    return say(422, x.plan.stops.length ? "stopped" : "unanswered", x.plan.stops.length ? x.plan.stops[0].text : `${x.plan.open} question${x.plan.open === 1 ? " is" : "s are"} still to be answered.`, { preview: shown });
  }
  // ⚠ Nothing twice by accident (§6.47): the same design again is replaced, or added a second time on purpose.
  if (shown.same_design) return say(409, "same_design", `This design is on the estimate already, from ${shown.same_design.file_name}. Replace it, or add it as a second design.`, { preview: shown });
  if (x.compare?.open) return say(422, "unanswered", "Say whether each cabinet with a Manager’s price is still the same size.", { preview: shown });
  if (shown.needs.length) return say(422, "place", shown.needs[0].text, { preview: shown });
  if (x.plan.sections.every((s) => s.items.every((i) => i.left_out))) return say(422, "empty", "Every line is left out, so there is nothing to add.", { preview: shown });
  const id = crypto.randomUUID();
  const laid = layDesign(rev.doc, x.plan, x.places, id, { ...x.choosing, old: x.old });
  if ("problem" in laid) return say(422, "does_not_fit", laid.problem, { preview: shown });
  const { record, lines } = recordOf(x.plan, x.places, asked, id, laid.ids, auth.me.name, { kind: asked.replaces ? "revised" : "imported", replaces: asked.replaces, was_cents: x.compare?.was ?? null });
  // (`now_cents`: what the lines come to in the estimate, a Manager's kept prices counted. The record's own price is the design's.)
  return save(laid.doc, { ...record, now_cents: linesOf(laid.doc, id).reduce((t, l) => t + lineCents(l.line), 0) }, lines, keepOf(x.plan, asked));

  /** A draft's lines of one design at today's pricing (§6.46): asked for, never done by itself. */
  async function reprice(): Promise<NextResponse> {
    const from = String(body.import_id ?? "");
    const rows = /^[0-9a-f-]{36}$/.test(from) ? await importsOf([from]) : [];
    if ("error" in rows) return say(500, "unavailable", "The design’s record could not be read, so nothing was changed. Try again.");
    const old: ImportRow | undefined = rows[0];
    if (!old || linesOf(rev.doc, from).length === 0) return say(409, "not_there", "The lines of that design are not in the estimate any more.");
    const lines = await pricedLines();
    if ("error" in lines) return say(500, "pricing_unavailable", "Cabinet Pricing could not be read, so nothing was changed. Try again.");
    const rates = new Map<number, Rates>(), sections = [];
    for (const s of old.sections) {
      // Another product at typed prices: no rule is behind it, so there is nothing to work out again.
      if (s.line_id === null) { sections.push(s); continue; }
      const l = lines.find((x) => x.id === s.line_id);
      if (!l || !l.active || l.multiplier_e4 === null || l.markup_bp === null) return say(409, "inactive", `${s.manufacturer_label}, ${s.line_name}, is not in use on Cabinet Pricing, so these prices stay as they are.`);
      rates.set(s.index, { multiplier_e4: l.multiplier_e4, markup_bp: l.markup_bp });
      sections.push({ ...s, line_version: l.version, multiplier_e4: l.multiplier_e4, markup_bp: l.markup_bp });
    }
    const same = old.sections.every((s) => { const r = rates.get(s.index); return !r || r.multiplier_e4 === s.multiplier_e4 && r.markup_bp === s.markup_bp; });
    const id2 = crypto.randomUUID(), done = repriceDesign(rev.doc, from, { id: id2, rates });
    if (body.confirm !== true || same) {
      // (`same`: asked again after someone else's change was undone -- said, not saved.)
      return NextResponse.json({ same, file_name: old.file_name, was: done.was, now: done.now, kept: done.kept,
        ...(manager ? { sections: old.sections.filter((s) => rates.has(s.index)).map((s) => ({ index: s.index, catalog: s.catalog, name: `${s.manufacturer_label}, ${s.line_name}`, was: { multiplier_e4: s.multiplier_e4, markup_bp: s.markup_bp }, now: rates.get(s.index)! })) } : {}) }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const kept = await supabase.from("estimate_import_lines").select("seq, section, no, parent_no, code, description, counts_as, qty, width, height, depth, hinge, note, exported_cents, as_printed, list_cents, price_cents, amount_cents, answer, answered_by_name, remembered, estimate_line").eq("import_id", from).order("seq").limit(2000);
    const text = await supabase.from("estimate_imports").select("file_text, file_sha256").eq("id", from).maybeSingle();
    if (kept.error || text.error || !text.data) return say(500, "unavailable", "The design’s record could not be read, so nothing was changed. Try again.");
    type Kept = { section: number; no: string; parent_no: string | null; list_cents: number | null; price_cents: number | null; amount_cents: number | null; answer: string; estimate_line: string | null };
    const there = new Set(linesOf(done.doc, id2).map((l) => l.line.id));
    const again = (kept.data as Kept[]).map((l) => { const p = done.prices.get(l.parent_no ?? l.no);
      return { ...l, price_cents: l.price_cents === null ? null : p?.each.get(l.no) ?? l.price_cents, amount_cents: l.parent_no === null && p ? p.amount : l.amount_cents, estimate_line: l.answer === "kept_own" || (l.estimate_line && there.has(l.estimate_line)) ? l.estimate_line : null }; });
    const priced = sections.map((s) => { const list = (kept.data as Kept[]).filter((l) => l.section === s.index && l.estimate_line && there.has(l.estimate_line) && rates.has(s.index) && l.answer !== "selling").reduce((t, l) => t + Number(l.list_cents ?? 0), 0);
      return { ...s, list_cents: list, cost_cents: rates.has(s.index) ? costOf(list, rates.get(s.index)!) : 0, price_cents: linesOf(done.doc, id2).filter((l) => l.line.source.section === s.index).reduce((t, l) => t + lineCents(l.line), 0) }; });
    const sum = (k: "list_cents" | "price_cents") => priced.reduce((t, s) => t + s[k], 0);
    return save(done.doc, { id: id2, kind: "recalculated", report: old.report, replaces: from, was_cents: done.was, file_name: old.file_name, file_sha256: text.data.file_sha256, file_text: text.data.file_text, design: old.design,
      sections: priced, list_cents: sum("list_cents"), cost_cents: costTogether(priced.flatMap((s) => { const r = rates.get(s.index); return r ? [{ list: s.list_cents, multiplier_e4: r.multiplier_e4 }] : []; })), price_cents: sum("price_cents") }, again, []);
  }
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 60, 60_000, "estimates:imports");
  if (limited) return limited;
  const ref = parseEstimateRef(decodeURIComponent((await ctx.params).ref));
  if (!ref) return notFound();
  const got = await loadEstimate(ref.number, ref.revision ?? "newest");
  if (got && "error" in got) return say(500, "unavailable", "The estimate could not be read. Try again.");
  if (!got || !got.rev) return notFound();
  // This number's own, and any its lines came with from another (a copy, or a draft that took this number).
  const own = await supabase.from("estimate_imports").select("id").eq("number", ref.number).order("at", { ascending: false }).limit(50);
  if (own.error) return say(500, "unavailable", "The imports could not be read. Try again.");
  const now = designsOf(got.rev.doc), rows = await importsOf([...new Set([...(own.data ?? []).map((x) => String(x.id)), ...now])]);
  if ("error" in rows) return say(500, "unavailable", "The imports could not be read. Try again.");
  rows.sort((a, b) => (a.at < b.at ? 1 : -1));
  const told = [];
  for (const d of designsFor(rows, auth.me.access === "manager")) {
    // (A catalog that was not chosen is said by its name, not by each of its lines.)
    let asked = supabase.from("estimate_import_lines").select("seq, no, parent_no, code, description, qty, exported_cents, as_printed, list_cents, amount_cents, answer, answered_by_name, remembered, note").eq("import_id", d.id).neq("answer", "as_exported").neq("answer", "history");
    for (const s of rows.find((r) => r.id === d.id)?.sections ?? []) if (s.skipped) asked = asked.neq("section", s.index);
    const l = await asked.order("seq").limit(500);
    if (l.error) return say(500, "unavailable", "The imports could not be read. Try again.");
    const h = await supabase.from("estimate_import_lines").select("seq, no, code, description, qty").eq("import_id", d.id).eq("answer", "history").order("seq").limit(200);
    if (h.error) return say(500, "unavailable", "The imports could not be read. Try again.");
    told.push({ ...d, in_use: now.includes(d.id), answered: l.data ?? [], history: h.data ?? [] });
  }
  return NextResponse.json({ imports: told }, { headers: { "Cache-Control": "private, no-store" } });
}

/**
 * ⚠ THE CUSTOMER'S ESTIMATE, AS A PDF -- ONE MODULE (2026-12-17, item 18 part 1b;
 * SESSION-HANDOFF-2026-11-06.md §6.28 point 8). The builder's preview, Download,
 * Print, the PDF kept when a revision is marked sent, and 1c's attachment are
 * all this file's output, from the SAVED document: what the customer reads is
 * what the OMS shows. Laid out as the samples Garrett approved (2026-12-17:
 * "proceed, all looks good") -- the mockup's page 8.
 *
 * ⚠ The figures are lib/estimateMath's estimateTotals, the same function the
 * builder and the server use; every view (Category summary, Room totals,
 * Itemized) closes with the same totals block, so the three always agree.
 *
 * ⚠ WHAT A CUSTOMER READS: Waypoint is printed "Select Cabinets"
 * (customerMakerName); typed text saying Waypoint is held by the checklist
 * before sending, never rewritten here. Nothing internal is printed: not the
 * internal notes, the trade account's company, the tax-exempt reason, a cost,
 * or who prepared it.
 *
 * Server only: React PDF (`@react-pdf/renderer`, next.config's
 * serverExternalPackages) and the brand's fonts from public/estimate-pdf/.
 */
import path from "path";
import { Document, Page, View, Text, Svg, G, Path, Font, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { ESTIMATE_LOGO } from "@/lib/estimateLogo";
import { customerMakerName } from "@/lib/estimateMakers";
import {
  CATEGORY_KINDS, categoryName, estimateRef,
  type CategoryKind, type EstimateCategory, type EstimateDoc, type EstimateRoom,
} from "@/lib/estimateDoc";
import {
  categoryCents, estimateTotals, lineCents, longDate, minus, money, percentText, qtyText, rateText, roomCents,
} from "@/lib/estimateMath";

// ── The brand's own fonts (Brand Guide › Fonts; SIL Open Font License, beside them) ──
const FONT_DIR = path.join(process.cwd(), "public", "estimate-pdf");
const F = (f: string) => path.join(FONT_DIR, f);
let fontsReady = false;
function registerFonts(): void {
  if (fontsReady) return;
  Font.register({ family: "Cormorant", fonts: [
    { src: F("CormorantGaramond-Medium.ttf"), fontWeight: 500 },
    { src: F("CormorantGaramond-Italic.ttf"), fontWeight: 400, fontStyle: "italic" },
  ] });
  Font.register({ family: "CormorantLF", fonts: [
    { src: F("CormorantGaramondLF-Medium.ttf"), fontWeight: 500 },
    { src: F("CormorantGaramondLF-SemiBold.ttf"), fontWeight: 600 },
  ] });
  Font.register({ family: "DMSans", fonts: [
    { src: F("DMSans-Regular.ttf"), fontWeight: 400 },
    { src: F("DMSans-Medium.ttf"), fontWeight: 500 },
  ] });
  Font.registerHyphenationCallback((w) => [w]);
  fontsReady = true;
}

const C = {
  green: "#3A4239", copper: "#B8826A", cream: "#F0ECE4", sage: "#F3F5F2", paper: "#F6F3EE",
  ink: "#4A4F49", moss: "#576257", stone: "#C9C4B8", hair: "#E3E1DA",
};
const M = 43.2;
const CW = 612 - 2 * M;               // 525.6 pt
const HALF = (CW - 18) / 2;
const KICK = { fontFamily: "DMSans", fontWeight: 500, fontSize: 7.5, letterSpacing: 1.5, color: C.copper } as const;

const s = StyleSheet.create({
  page: { paddingTop: 38, paddingBottom: 60, paddingHorizontal: M, fontFamily: "DMSans", fontSize: 9, color: C.ink },
  row: { flexDirection: "row" },
  between: { flexDirection: "row", justifyContent: "space-between" },
  right: { textAlign: "right" },
  title: { fontFamily: "Cormorant", fontWeight: 500, fontSize: 31, color: C.green, textAlign: "right" },
  number: { fontWeight: 500, fontSize: 10.5, color: C.green, textAlign: "right", marginTop: 4, letterSpacing: 0.4 },
  copperRule: { height: 1, backgroundColor: C.copper },
  strong: { fontWeight: 500, fontSize: 10, color: C.green },
  body: { fontSize: 9, lineHeight: "13pt", color: C.ink },
  h2: { fontFamily: "Cormorant", fontWeight: 500, fontSize: 18, color: C.green },
  th: { fontWeight: 500, fontSize: 8, color: C.green },
  tHead: { flexDirection: "row", backgroundColor: C.sage, paddingVertical: 6, paddingHorizontal: 6 },
  tRow: { flexDirection: "row", paddingVertical: 6, paddingHorizontal: 6, borderBottomWidth: 0.75, borderBottomColor: C.hair },
  td: { fontSize: 9 },
  tLine: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4.2 },
  band: { backgroundColor: C.green, flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 11, paddingVertical: 9, marginTop: 6 },
  bandLabel: { fontWeight: 500, fontSize: 10, color: C.cream },
  total: { fontFamily: "CormorantLF", fontWeight: 600, fontSize: 20, color: C.cream },
  next: { backgroundColor: C.paper, paddingHorizontal: 13, paddingTop: 10, paddingBottom: 12, marginTop: 16 },
  footer: { position: "absolute", left: M, right: M, bottom: 28 },
  footText: { fontSize: 7.5, color: C.moss },
});

function Logo({ height }: { height: number }) {
  const [, , vw, vh] = ESTIMATE_LOGO.viewBox.split(" ").map(Number);
  return (
    <Svg viewBox={ESTIMATE_LOGO.viewBox} style={{ height, width: (height * vw) / vh }}>
      {ESTIMATE_LOGO.items.map((it, i) => <G key={i} transform={it.t}><Path d={it.d} fill={it.f} /></G>)}
    </Svg>
  );
}

/** The Category summary's column heads: short, as the mockup ("Trim"). */
const COLUMN: Record<CategoryKind, string> = { cabinets: "Cabinets", hardware: "Hardware", molding: "Trim", panels: "Panels", accessories: "Accessories", other: "Other" };
const VIEW = { summary: "Category summary", rooms: "Room totals", itemized: "Itemized" } as const;

/** A room as printed: its name, or "Room 2" while a draft has none (sending needs every room named). */
type PRoom = EstimateRoom & { label: string };
const kindCents = (r: EstimateRoom, k: CategoryKind) => r.categories.filter((c) => c.kind === k).reduce((t, c) => t + categoryCents(c), 0);
/** A room with nothing priced is left off the page (a $0.00 room is never printed). */
const priced = (d: EstimateDoc): PRoom[] =>
  d.rooms.map((r, i) => ({ ...r, label: r.name.trim() || `Room ${i + 1}` })).filter((r) => roomCents(r) !== 0);

/** Scope's words: "Includes cabinets, hardware and trim." -- lower case unless the first word is a name (J&K, HCI). */
const lead = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
const sentence = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);

/** Cabinet selections: each manufacturer once (as a customer reads it), its door style and finish combinations, and where. */
function selections(d: EstimateDoc): { maker: string; combos: { text: string; where: string }[] }[] {
  const out: { maker: string; combos: { text: string; where: string[] }[] }[] = [];
  for (const r of priced(d)) for (const f of r.finishes) {
    const maker = customerMakerName(f.maker, f.maker_other);
    const text = [f.door_style.trim(), f.finish.trim()].filter(Boolean).join(" · ");
    if (!maker && !text) continue;
    let g = out.find((x) => x.maker === maker);
    if (!g) out.push(g = { maker, combos: [] });
    let c = g.combos.find((x) => x.text === text);
    if (!c) g.combos.push(c = { text, where: [] });
    const part = f.applies_to.trim().toLowerCase();
    const w = r.finishes.length > 1 && part ? `${r.label} ${part}` : r.label;
    if (!c.where.includes(w)) c.where.push(w);
  }
  const several = out.reduce((n, g) => n + g.combos.length, 0) > 1;
  return out.map((g) => ({ maker: g.maker, combos: g.combos.map((c) => ({ text: c.text, where: several ? c.where.join(", ") : "" })) }));
}

type Ctx = { doc: EstimateDoc; ref: string; draft: boolean };

function Header({ x }: { x: Ctx }) {
  const d = x.doc;
  const sel = selections(d);
  return (
    <View>
      <View style={[s.between, { alignItems: "flex-end" }]}>
        <View>
          <Logo height={52} />
          <Text style={{ fontSize: 8.5, color: C.moss, marginTop: 7 }}>jkcabinets2you.com  ·  480-219-9580</Text>
        </View>
        <View>
          {x.draft && <Text style={[KICK, { textAlign: "right", marginBottom: 2 }]}>DRAFT · NOT YET SENT</Text>}
          <Text style={s.title}>Estimate</Text>
          <Text style={s.number}>{x.ref}</Text>
        </View>
      </View>
      <View style={[s.copperRule, { marginTop: 10, marginBottom: 14 }]} />
      <View style={s.row}>
        <View style={{ width: HALF, marginRight: 18 }}>
          <Text style={KICK}>PREPARED FOR</Text>
          <Text style={[s.strong, { marginTop: 6 }]}>{d.customer.name}</Text>
          {[d.customer.address, d.customer.email, d.customer.phone].map((t) => t.trim()).filter(Boolean).map((t) => (
            <Text key={t} style={[s.body, { width: HALF }]}>{t}</Text>
          ))}
        </View>
        <View style={{ width: HALF }}>
          <Text style={KICK}>CABINET SELECTIONS</Text>
          {sel.map((g, i) => (
            <View key={g.maker + i} style={{ marginTop: i ? 4 : 6 }}>
              {g.maker ? <Text style={s.strong}>{g.maker}</Text> : null}
              {g.combos.filter((c) => c.text || c.where).map((c) => (
                <Text key={c.text + c.where} style={[s.body, { width: HALF }]}>
                  {c.text}{c.where ? <Text style={{ color: C.moss }}>{`${c.text ? "  —  " : ""}${c.where}`}</Text> : null}
                </Text>
              ))}
            </View>
          ))}
          {d.measuring.measured_by
            ? <Text style={[s.body, { marginTop: 2 }]}>{d.measuring.measured_by === "jk" ? "Measured by JK Cabinets 2 You" : "Measured by the customer"}</Text>
            : null}
        </View>
      </View>
    </View>
  );
}

// ── The three views ────────────────────────────────────────────────────────
function SummaryTable({ d }: { d: EstimateDoc }) {
  const rooms = priced(d);
  const kinds = CATEGORY_KINDS.filter((k) => rooms.some((r) => r.categories.some((c) => c.kind === k && categoryCents(c) !== 0)));
  const ROOM_W = 128, TOTAL_W = 82;
  const colW = (CW - 12 - ROOM_W - TOTAL_W) / Math.max(kinds.length, 1);
  return (
    <View style={{ marginTop: 9 }}>
      <View style={s.tHead}>
        <Text style={[s.th, { width: ROOM_W }]}>Room</Text>
        {kinds.map((k) => <Text key={k} style={[s.th, s.right, { width: colW }]}>{COLUMN[k]}</Text>)}
        <Text style={[s.th, s.right, { width: TOTAL_W }]}>Total</Text>
      </View>
      {rooms.map((r) => (
        <View key={r.id} style={s.tRow} wrap={false}>
          <Text style={[s.td, { width: ROOM_W, color: C.green }]}>{r.label}</Text>
          {kinds.map((k) => <Text key={k} style={[s.td, s.right, { width: colW }]}>{money(kindCents(r, k))}</Text>)}
          <Text style={[s.td, s.right, { width: TOTAL_W, fontWeight: 500, color: C.green }]}>{money(roomCents(r))}</Text>
        </View>
      ))}
    </View>
  );
}

function RoomsTable({ d }: { d: EstimateDoc }) {
  return (
    <View style={{ marginTop: 9 }}>
      <View style={s.tHead}>
        <Text style={[s.th, { width: CW - 12 - 110 }]}>Room</Text>
        <Text style={[s.th, s.right, { width: 110 }]}>Total</Text>
      </View>
      {priced(d).map((r) => (
        <View key={r.id} style={s.tRow} wrap={false}>
          <Text style={[s.td, { width: CW - 12 - 110, color: C.green }]}>{r.label}</Text>
          <Text style={[s.td, s.right, { width: 110, fontWeight: 500, color: C.green }]}>{money(roomCents(r))}</Text>
        </View>
      ))}
    </View>
  );
}

const W = { sku: 70, qty: 34, unit: 70, amount: 74 };
const DESC_W = CW - 12 - W.sku - W.qty - W.unit - W.amount;
function ItemHead() {
  return (
    <View style={s.tHead}>
      <Text style={[s.th, { width: W.sku }]}>SKU</Text>
      <Text style={[s.th, { width: DESC_W }]}>Description</Text>
      <Text style={[s.th, s.right, { width: W.qty }]}>Qty</Text>
      <Text style={[s.th, s.right, { width: W.unit }]}>Unit</Text>
      <Text style={[s.th, s.right, { width: W.amount }]}>Amount</Text>
    </View>
  );
}
function ItemRow({ item, description, qtyH, unitCents, cents }: { item: string; description: string; qtyH: number; unitCents: number; cents: number }) {
  return (
    <View style={[s.tRow, { paddingVertical: 4.4 }]} wrap={false}>
      <Text style={[s.td, { width: W.sku, color: C.moss }]}>{item}</Text>
      <Text style={[s.td, { width: DESC_W }]}>{description}</Text>
      <Text style={[s.td, s.right, { width: W.qty }]}>{qtyText(qtyH)}</Text>
      <Text style={[s.td, s.right, { width: W.unit }]}>{money(unitCents)}</Text>
      <Text style={[s.td, s.right, { width: W.amount, color: C.green }]}>{money(cents)}</Text>
    </View>
  );
}
// A room is kept whole only when it fits a fresh page (the 1a samples' lesson);
// a longer one runs on, its headings repeated on each page.
const BODY_H = 792 - 38 - 70;
const roomHeight = (r: EstimateRoom) => 56 + r.categories.reduce((h, c) => h + 20 + 19 * (c.method === "lines" ? c.lines.length : 1), 0);
function CategoryRows({ c }: { c: EstimateCategory }) {
  if (c.method === "amount") {
    return <ItemRow item="—" description={`${categoryName(c)}, one amount`} qtyH={100} unitCents={c.amount_cents} cents={c.amount_cents} />;
  }
  return (
    <>
      {c.lines.filter((l) => lineCents(l) !== 0).map((l) => (
        <ItemRow key={l.id} item={l.item} description={l.description} qtyH={l.qty_h} unitCents={l.unit_cents} cents={lineCents(l)} />
      ))}
    </>
  );
}
function ItemizedRoom({ r }: { r: PRoom }) {
  return (
    <View wrap={roomHeight(r) > BODY_H - 60} style={{ marginTop: 12 }}>
      <View style={[s.between, { alignItems: "flex-end", paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: C.green }]} minPresenceAhead={60}>
        <Text style={{ fontFamily: "Cormorant", fontWeight: 500, fontSize: 14.5, color: C.green }}>{r.label}</Text>
        <Text style={{ fontWeight: 500, fontSize: 10, color: C.green }}>{money(roomCents(r))}</Text>
      </View>
      <View fixed><ItemHead /></View>
      {r.categories.filter((c) => categoryCents(c) !== 0).map((c) => (
        <View key={c.id}>
          <View style={[s.between, { paddingTop: 7, paddingBottom: 2.5, paddingHorizontal: 6 }]} minPresenceAhead={28}>
            <Text style={KICK}>{categoryName(c).toUpperCase()}</Text>
            <Text style={[KICK, { letterSpacing: 0.3 }]}>{money(categoryCents(c))}</Text>
          </View>
          <CategoryRows c={c} />
        </View>
      ))}
    </View>
  );
}

/** Valid through's reason, as printed under it: "When the measuring credit ends." */
function validReason(note: string): string {
  const m = /^Valid through [^,]+, \d{4}, (.+)$/.exec(note.trim());
  const why = (m ? m[1] : note).trim();
  return why ? sentence(why[0].toUpperCase() + why.slice(1)) : "";
}

// ── The close: the same in every view ──────────────────────────────────────
function Close({ d }: { d: EstimateDoc }) {
  const t = estimateTotals(d);
  const pending = d.delivery.mode === "pending";
  const line = (label: string, value: string) => (
    <View key={label} style={s.tLine}><Text>{label}</Text><Text style={{ fontWeight: 500, color: C.green }}>{value}</Text></View>
  );
  const offers = t.offers.filter((o) => o.applies && o.cents > 0);
  const manualCents = t.discount - offers.reduce((n, o) => n + o.cents, 0);
  const manual = d.discounts.manual;
  const LEFT = 236, RIGHT = CW - LEFT - 24;
  const inc = d.included.trim().replace(/[.]$/, ""), exc = d.not_included.trim().replace(/[.]$/, "");
  const scope = [inc && `Includes ${lead(inc)}.`, exc && `Excludes ${lead(exc)}.`].filter(Boolean).join(" ");
  const note = d.customer_notes.trim();
  const why = d.valid_note ? validReason(d.valid_note) : "";
  return (
    <View wrap={false} style={{ marginTop: 16 }}>
      <View style={s.row}>
        <View style={{ width: LEFT, marginRight: 24 }}>
          {scope ? (<View><Text style={KICK}>SCOPE</Text><Text style={[s.body, { width: LEFT, marginTop: 5 }]}>{scope}</Text></View>) : null}
          {note ? (<View style={{ marginTop: scope ? 13 : 0 }}><Text style={KICK}>CUSTOMER NOTE</Text><Text style={[s.body, { width: LEFT, marginTop: 5 }]}>{sentence(note)}</Text></View>) : null}
        </View>
        <View style={{ width: RIGHT }}>
          {line("Rooms subtotal", money(t.subtotal))}
          {offers.map((o) => line(`${o.label} · ${percentText(o.percent_bp)}`, minus(o.cents)))}
          {manual && manualCents > 0 ? line(`${manual.label.trim() || "Discount"} · ${percentText(manual.percent_bp)}`, minus(manualCents)) : null}
          {line("Delivery", d.delivery.mode === "priced" ? money(t.delivery) : d.delivery.mode === "included" ? "Included" : "Pending")}
          {d.tax.exempt ? line("Estimated tax", "Tax exempt") : line(`Estimated tax · ${rateText(d.tax.rate_milli)}`, money(t.tax))}
          {t.credit > 0 ? line("Measuring credit", minus(t.credit)) : null}
          <View style={s.band}>
            <Text style={s.bandLabel}>{pending ? "Total before delivery" : "Estimate total"}</Text>
            <Text style={s.total}>{money(t.total)}</Text>
          </View>
          {pending ? <Text style={{ fontSize: 8, color: C.moss, marginTop: 5, width: RIGHT }}>Delivery pending — an additional charge may apply.</Text> : null}
        </View>
      </View>
      {d.next_step.trim() ? (
        <View style={s.next}>
          <Text style={{ fontWeight: 500, fontSize: 10.5, color: C.green }}>Your next step</Text>
          <Text style={[s.body, { width: CW - 26, marginTop: 4, color: C.green }]}>{d.next_step.trim()}</Text>
        </View>
      ) : null}
      <View style={[s.between, { marginTop: 16, paddingBottom: 6, borderBottomWidth: 0.75, borderBottomColor: C.stone }]}>
        <View>
          <Text style={{ fontWeight: 500, fontSize: 9.5, color: C.green }}>{`Valid through ${longDate(d.valid_until)}`}</Text>
          {why ? <Text style={{ fontSize: 8, color: C.moss, marginTop: 2 }}>{why}</Text> : null}
        </View>
        <Text style={{ fontSize: 9, color: C.moss }}>{`Issued ${longDate(d.date)}`}</Text>
      </View>
    </View>
  );
}

function EstimatePdf({ x }: { x: Ctx }) {
  const d = x.doc;
  return (
    <Document title={x.ref} author="JK Cabinets 2 You" creator="JK Cabinets 2 You" producer="JK Cabinets 2 You">
      <Page size="LETTER" style={s.page}>
        <View fixed style={{ position: "absolute", top: 20, left: M, right: M }}
          render={({ pageNumber }) => pageNumber > 1 ? (
            <View style={[s.between, { borderBottomWidth: 0.75, borderBottomColor: C.stone, paddingBottom: 3 }]}>
              <Text style={{ fontSize: 7.5, color: C.moss }}>{`${x.ref}  ·  ${d.customer.name}`}</Text>
              <Text style={{ fontSize: 7.5, color: C.moss }}>{`Valid through ${longDate(d.valid_until)}`}</Text>
            </View>
          ) : null} />
        <Header x={x} />
        <View style={[s.between, { alignItems: "flex-end", marginTop: 18 }]} minPresenceAhead={90}>
          <Text style={s.h2}>Estimate by room</Text>
          <Text style={{ fontSize: 8, color: C.moss }}>{VIEW[d.view]}</Text>
        </View>
        {d.view === "summary" ? <SummaryTable d={d} /> : d.view === "rooms" ? <RoomsTable d={d} />
          : priced(d).map((r) => <ItemizedRoom key={r.id} r={r} />)}
        <Close d={d} />
        <View fixed style={s.footer}>
          <View style={s.between}>
            <Text style={s.footText}>Final tax will be reflected on your purchase order or contract.</Text>
            <Text style={s.footText} render={({ pageNumber, totalPages }) => `${pageNumber} of ${totalPages}`} />
          </View>
        </View>
      </Page>
    </Document>
  );
}

/**
 * The PDF of one revision: `draft` marks it "Draft · not yet sent". `view`
 * overrides the document's own print view (the builder's Preview shows all
 * three; the PDF sent is the document's).
 */
export async function renderEstimatePdf(input: { doc: EstimateDoc; number: number; revision: number; draft: boolean; view?: EstimateDoc["view"] }): Promise<Buffer> {
  registerFonts();
  const doc = input.view ? { ...input.doc, view: input.view } : input.doc;
  return renderToBuffer(<EstimatePdf x={{ doc, ref: estimateRef(input.number, input.revision), draft: input.draft }} />);
}

/**
 * ⚠ THE CUSTOMER'S ESTIMATE, AS A PDF -- ONE MODULE (2026-12-17, item 18 part 1b;
 * SESSION-HANDOFF-2026-11-06.md §6.28 point 8). The builder's preview, Download,
 * Print, the PDF kept when a revision is marked sent, and 1c's attachment are
 * all this file's output, from the SAVED document: what the customer reads is
 * what the OMS shows. Laid out as the samples Garrett approved (2026-12-17:
 * "proceed, all looks good") -- the mockup's page 8.
 *
 * ⚠ IT DRAWS lib/estimateView's MODEL AND NOTHING ELSE (2026-12-22, part 1d,
 * §6.36 point 1): every word and figure on it is made there, once, for this file
 * and the customer's page alike -- the totals lib/estimateMath's, the same function
 * the builder and the server use. Every view (Category summary, Room totals,
 * Itemized) closes with the same totals block, so the three always agree.
 *
 * ⚠ "PREPARED FOR GARRETT B." (§6.36 point 4; Garrett, 2026-12-21): never the full
 * name, the address, the email or the phone -- the model holds none of them. The
 * ONE exception is an estimate SENT before Deploy 2, drawn again for staff's other
 * views: it keeps the block it was sent with (`legacy`, passed beside the model).
 *
 * ⚠ WHAT A CUSTOMER READS: each manufacturer AS CHOSEN (2026-12-19, part 1c,
 * §6.33 point 1) -- Waypoint prints "Waypoint Cabinetry", Select "Select
 * Cabinets"; a revision already sent keeps its kept PDF. Nothing internal is printed: not the
 * internal notes, the trade account's company, the tax-exempt reason, a cost,
 * or who prepared it.
 *
 * ⚠ ONE FILE, EXACTLY WHAT THE CUSTOMER RECEIVES (2026-12-18, §6.31; Garrett:
 * "I want the preview to be an exact representation of what the customer
 * receives"): no Draft mark on any PDF -- the OMS's header shows the status.
 * Each room's selections under its name, in every view. A ONE-AMOUNT category
 * prints its items (SKU, description, quantity) and its one amount only -- no
 * item's price in any view; a LINES category's prices print in Itemized.
 *
 * ⚠ A LINE FROM 2020 (2026-12-23, §6.46): a room with one has a "#" column of 2020's own
 * numbers, and under each item what it was priced with, "Included". A room without one is
 * drawn as it always was, to the byte.
 *
 * ⚠ THE NAME ON IT IS lib/brand's (2026-12-31, the rebrand): Sagewood & Brass on
 * everything drawn from launch day on. A revision sent before keeps its KEPT PDF, a
 * file, exactly as it was issued.
 *
 * Server only: React PDF (`@react-pdf/renderer`, next.config's
 * serverExternalPackages) and the brand's fonts from public/estimate-pdf/.
 */
import path from "path";
import { Document, Page, View, Text, Svg, G, Path, Font, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { BRAND } from "@/lib/brand";
import { BRAND_LOGO } from "@/lib/brandLogo";
import type { EstimateDoc } from "@/lib/estimateDoc";
import { INCLUDED, estimateView, type EstimateView, type ViewGroup, type ViewItem, type ViewMod, type ViewRoom } from "@/lib/estimateView";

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
  sel: { fontSize: 7.8, lineHeight: "10.5pt", color: C.moss },
});

function Logo({ height }: { height: number }) {
  return (
    <Svg viewBox={BRAND_LOGO.viewBox} style={{ height, width: (height * BRAND_LOGO.width) / BRAND_LOGO.height }}>
      {BRAND_LOGO.items.map((it, i) => <G key={i} transform={it.t}><Path d={it.d} fill={it.f} /></G>)}
    </Svg>
  );
}

/** Under a room's name: its selections, how many of what, and its groups' discounts. */
function Selections({ r, width }: { r: ViewRoom; width: number }) {
  const rows = [...r.selections, ...(r.quantities.length ? [r.quantities.join("  ·  ")] : []), ...r.discounts];
  if (!rows.length) return null;
  return <View style={{ marginTop: 2 }}>{rows.map((t, i) => <Text key={`${i}${t}`} style={[s.sel, { width }]}>{t}</Text>)}</View>;
}

/** The model -- and, for an estimate sent before Deploy 2 only, the Prepared for block it was sent with. */
type Ctx = { v: EstimateView; legacy: { name: string; lines: string[] } | null };
const preparedFor = (x: Ctx) => x.legacy?.name ?? x.v.preparedFor;

function Header({ x }: { x: Ctx }) {
  const { v } = x;
  return (
    <View>
      <View style={[s.between, { alignItems: "flex-end" }]}>
        <View>
          <Logo height={48} />
          <Text style={{ fontSize: 8.5, color: C.moss, marginTop: 7 }}>{`${BRAND.site}  ·  ${BRAND.phone}`}</Text>
        </View>
        <View>
          <Text style={s.title}>Estimate</Text>
          <Text style={s.number}>{v.ref}</Text>
        </View>
      </View>
      <View style={[s.copperRule, { marginTop: 10, marginBottom: 14 }]} />
      <View style={s.row}>
        <View style={{ width: HALF, marginRight: 18 }}>
          <Text style={KICK}>PREPARED FOR</Text>
          <Text style={[s.strong, { marginTop: 6 }]}>{preparedFor(x)}</Text>
          {(x.legacy?.lines ?? []).map((t) => (
            <Text key={t} style={[s.body, { width: HALF }]}>{t}</Text>
          ))}
        </View>
        <View style={{ width: HALF }}>
          <Text style={KICK}>CABINET SELECTIONS</Text>
          {v.makers.map((g, i) => (
            <View key={g.maker + i} style={{ marginTop: i ? 4 : 6 }}>
              {g.maker ? <Text style={s.strong}>{g.maker}</Text> : null}
              {g.combos.filter((c) => c.text || c.where).map((c) => (
                <Text key={c.text + c.where} style={[s.body, { width: HALF }]}>
                  {c.text}{c.where ? <Text style={{ color: C.moss }}>{`${c.text ? "  —  " : ""}${c.where}`}</Text> : null}
                </Text>
              ))}
            </View>
          ))}
          {v.measuredBy ? <Text style={[s.body, { marginTop: 2 }]}>{v.measuredBy}</Text> : null}
        </View>
      </View>
    </View>
  );
}

// ── The three views ────────────────────────────────────────────────────────
function SummaryTable({ v }: { v: EstimateView }) {
  const ROOM_W = 128, TOTAL_W = 82;
  const colW = (CW - 12 - ROOM_W - TOTAL_W) / Math.max(v.columns.length, 1);
  return (
    <View style={{ marginTop: 9 }}>
      <View style={s.tHead}>
        <Text style={[s.th, { width: ROOM_W }]}>Room</Text>
        {v.columns.map((k) => <Text key={k.key} style={[s.th, s.right, { width: colW }]}>{k.head}</Text>)}
        <Text style={[s.th, s.right, { width: TOTAL_W }]}>Total</Text>
      </View>
      {v.rooms.map((r) => (
        <View key={r.id} style={[s.tRow, { flexDirection: "column" }]} wrap={false}>
          <View style={s.row}>
            <Text style={[s.td, { width: ROOM_W, color: C.green }]}>{r.name}</Text>
            {r.cells.map((c, i) => <Text key={v.columns[i].key} style={[s.td, s.right, { width: colW }]}>{c}</Text>)}
            <Text style={[s.td, s.right, { width: TOTAL_W, fontWeight: 500, color: C.green }]}>{r.total}</Text>
          </View>
          <Selections r={r} width={CW - 12 - TOTAL_W} />
        </View>
      ))}
    </View>
  );
}

function RoomsTable({ v }: { v: EstimateView }) {
  return (
    <View style={{ marginTop: 9 }}>
      <View style={s.tHead}>
        <Text style={[s.th, { width: CW - 12 - 110 }]}>Room</Text>
        <Text style={[s.th, s.right, { width: 110 }]}>Total</Text>
      </View>
      {v.rooms.map((r) => (
        <View key={r.id} style={[s.tRow, { flexDirection: "column" }]} wrap={false}>
          <View style={s.row}>
            <Text style={[s.td, { width: CW - 12 - 110, color: C.green }]}>{r.name}</Text>
            <Text style={[s.td, s.right, { width: 110, fontWeight: 500, color: C.green }]}>{r.total}</Text>
          </View>
          <Selections r={r} width={CW - 12 - 110} />
        </View>
      ))}
    </View>
  );
}

const W = { sku: 70, qty: 34, unit: 70, amount: 74 };
const DESC_W = CW - 12 - W.sku - W.qty - W.unit - W.amount;
/** The "#" of a room with lines from 2020, and its SKUs' own width ("P-WVALSTR36T-LH"): out of the description's. */
const NO_W = 30, SKU_W = 98;
const widths = (numbered: boolean) => (numbered ? { sku: SKU_W, desc: DESC_W - NO_W - (SKU_W - W.sku) } : { sku: W.sku, desc: DESC_W });
function ItemHead({ numbered }: { numbered: boolean }) {
  const w = widths(numbered);
  return (
    <View style={s.tHead}>
      {numbered ? <Text style={[s.th, { width: NO_W }]}>#</Text> : null}
      <Text style={[s.th, { width: w.sku }]}>SKU</Text>
      <Text style={[s.th, { width: w.desc }]}>Description</Text>
      <Text style={[s.th, s.right, { width: W.qty }]}>Qty</Text>
      <Text style={[s.th, s.right, { width: W.unit }]}>Unit</Text>
      <Text style={[s.th, s.right, { width: W.amount }]}>Amount</Text>
    </View>
  );
}
/** One row. `unit` and `amount` null: no price printed (a one-amount category's item, §6.31 point 2). */
function ItemRow({ i, numbered }: { i: ViewItem; numbered: boolean }) {
  const w = widths(numbered), under = i.mods.length > 0;
  const row = (
    <View style={[s.tRow, { paddingVertical: 4.4 }, ...(under ? [{ borderBottomWidth: 0, paddingBottom: 2 }] : [])]} wrap={false} {...(under ? { minPresenceAhead: 16 } : {})}>
      {numbered ? <Text style={[s.td, { width: NO_W, color: C.moss }]}>{i.no}</Text> : null}
      <Text style={[s.td, { width: w.sku, color: C.moss, ...(i.sku.length > 17 ? { paddingRight: 6 } : {}) }]}>{i.sku}</Text>
      <View style={{ width: w.desc }}>
        <Text style={s.td}>{i.description}</Text>
        {i.note ? <Text style={[s.sel, { marginTop: 1 }]}>{i.note}</Text> : null}
      </View>
      <Text style={[s.td, s.right, { width: W.qty }]}>{i.qty}</Text>
      <Text style={[s.td, s.right, { width: W.unit }]}>{i.unit ?? ""}</Text>
      <Text style={[s.td, s.right, { width: W.amount, color: C.green }]}>{i.amount ?? ""}</Text>
    </View>
  );
  return under ? <>{row}{i.mods.map((m, n) => <ModRow key={m.no || n} m={m} last={n === i.mods.length - 1} w={w} />)}</> : row;
}
/** What an item was priced with, under it: ⚠ "Included", never a price -- the item's one price holds it. */
function ModRow({ m, last, w }: { m: ViewMod; last: boolean; w: { sku: number; desc: number } }) {
  const small = { fontSize: 8, color: C.moss };
  return (
    <View style={{ flexDirection: "row", paddingHorizontal: 6, paddingTop: 1.2, paddingBottom: last ? 4.4 : 1.2, ...(last ? { borderBottomWidth: 0.75, borderBottomColor: C.hair } : {}) }} wrap={false}>
      <Text style={[small, { width: NO_W }]}>{m.no}</Text>
      <View style={{ width: w.sku, flexDirection: "row" }}>
        <View style={{ width: 5, height: 5.5, marginLeft: 2, marginRight: 4, borderLeftWidth: 0.75, borderBottomWidth: 0.75, borderColor: C.moss }} />
        <Text style={[small, { width: w.sku - 13 }]}>{m.sku}</Text>
      </View>
      <Text style={[small, { width: w.desc, paddingLeft: 9, paddingRight: 4 }]}>{m.description}</Text>
      <Text style={[small, s.right, { width: W.qty }]}>{m.qty}</Text>
      <Text style={[small, s.right, { width: W.unit + W.amount }]}>{INCLUDED}</Text>
    </View>
  );
}
// A room is kept whole only when it fits a fresh page (the 1a samples' lesson);
// a longer one runs on, its headings repeated on each page.
const BODY_H = 792 - 38 - 70;
const roomHeight = (r: ViewRoom) => 56 + 11 * (r.selections.length + (r.quantities.length ? 1 : 0))
  + r.groups.reduce((h, g) => h + 20 + 11 * g.discounts.length + 19 * Math.max(1, g.items.length) + 13 * g.items.reduce((n, i) => n + i.mods.length, 0), 0);
function Group({ g, numbered }: { g: ViewGroup; numbered: boolean }) {
  return (
    <View>
      <View style={[s.between, { paddingTop: 7, paddingBottom: 2.5, paddingHorizontal: 6 }]} minPresenceAhead={28}>
        <Text style={KICK}>{g.name.toUpperCase()}{g.under ? `  ·  ${g.under.toUpperCase()}` : ""}</Text>
        <Text style={[KICK, { letterSpacing: 0.3 }]}>{g.amount}</Text>
      </View>
      {g.discounts.map((t) => <Text key={t} style={[s.sel, { width: CW - 12, marginLeft: 6, marginBottom: 2 }]}>{t}</Text>)}
      {g.items.map((i, n) => <ItemRow key={n} i={i} numbered={numbered} />)}
    </View>
  );
}
/** `runsOn`: the first room, under the header -- pushed whole to a page of its own, it left the first page empty (2026-12-22). */
function ItemizedRoom({ r, runsOn }: { r: ViewRoom; runsOn: boolean }) {
  const numbered = r.groups.some((g) => g.items.some((i) => i.no !== ""));
  return (
    <View wrap={runsOn || roomHeight(r) > BODY_H - 60} style={{ marginTop: 12 }}>
      <View style={[s.between, { alignItems: "flex-end", paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: C.green }]} minPresenceAhead={60}>
        <Text style={{ fontFamily: "Cormorant", fontWeight: 500, fontSize: 14.5, color: C.green }}>{r.name}</Text>
        <Text style={{ fontWeight: 500, fontSize: 10, color: C.green }}>{r.total}</Text>
      </View>
      <View style={{ paddingTop: 1, paddingBottom: 4 }}><Selections r={r} width={CW} /></View>
      <View fixed><ItemHead numbered={numbered} /></View>
      {r.groups.map((g) => <Group key={g.id} g={g} numbered={numbered} />)}
    </View>
  );
}

// ── The close: the same in every view ──────────────────────────────────────
function Close({ v }: { v: EstimateView }) {
  const line = (label: string, value: string) => (
    <View key={label} style={s.tLine}><Text>{label}</Text><Text style={{ fontWeight: 500, color: C.green }}>{value}</Text></View>
  );
  const LEFT = 236, RIGHT = CW - LEFT - 24;
  return (
    <View wrap={false} style={{ marginTop: 16 }}>
      <View style={s.row}>
        <View style={{ width: LEFT, marginRight: 24 }}>
          {v.scope ? (<View><Text style={KICK}>SCOPE</Text><Text style={[s.body, { width: LEFT, marginTop: 5 }]}>{v.scope}</Text></View>) : null}
          {v.note ? (<View style={{ marginTop: v.scope ? 13 : 0 }}><Text style={KICK}>CUSTOMER NOTE</Text><Text style={[s.body, { width: LEFT, marginTop: 5 }]}>{v.note}</Text></View>) : null}
        </View>
        <View style={{ width: RIGHT }}>
          {v.lines.map((x) => line(x.label, x.value))}
          <View style={s.band}>
            <Text style={s.bandLabel}>{v.totalLabel}</Text>
            <Text style={s.total}>{v.total}</Text>
          </View>
          {v.pendingNote ? <Text style={{ fontSize: 8, color: C.moss, marginTop: 5, width: RIGHT }}>{v.pendingNote}</Text> : null}
        </View>
      </View>
      {v.nextStep ? (
        <View style={s.next}>
          <Text style={{ fontWeight: 500, fontSize: 10.5, color: C.green }}>Your next step</Text>
          <Text style={[s.body, { width: CW - 26, marginTop: 4, color: C.green }]}>{v.nextStep}</Text>
        </View>
      ) : null}
      <View style={[s.between, { marginTop: 16, paddingBottom: 6, borderBottomWidth: 0.75, borderBottomColor: C.stone }]}>
        <View>
          <Text style={{ fontWeight: 500, fontSize: 9.5, color: C.green }}>{`Valid through ${v.validThrough}`}</Text>
          {v.validWhy ? <Text style={{ fontSize: 8, color: C.moss, marginTop: 2 }}>{v.validWhy}</Text> : null}
        </View>
        <Text style={{ fontSize: 9, color: C.moss }}>{`Issued ${v.issued}`}</Text>
      </View>
    </View>
  );
}

function EstimatePdf({ x }: { x: Ctx }) {
  const { v } = x;
  return (
    <Document title={v.ref} author={BRAND.name} creator={BRAND.name} producer={BRAND.name}>
      <Page size="LETTER" style={s.page}>
        <View fixed style={{ position: "absolute", top: 20, left: M, right: M }}
          render={({ pageNumber }) => pageNumber > 1 ? (
            <View style={[s.between, { borderBottomWidth: 0.75, borderBottomColor: C.stone, paddingBottom: 3 }]}>
              <Text style={{ fontSize: 7.5, color: C.moss }}>{`${v.ref}  ·  ${preparedFor(x)}`}</Text>
              <Text style={{ fontSize: 7.5, color: C.moss }}>{`Valid through ${v.validThrough}`}</Text>
            </View>
          ) : null} />
        <Header x={x} />
        <View style={[s.between, { alignItems: "flex-end", marginTop: 18 }]} minPresenceAhead={90}>
          <Text style={s.h2}>Estimate by room</Text>
          <Text style={{ fontSize: 8, color: C.moss }}>{v.formatLabel}</Text>
        </View>
        {v.format === "summary" ? <SummaryTable v={v} /> : v.format === "rooms" ? <RoomsTable v={v} />
          : v.rooms.map((r, i) => <ItemizedRoom key={r.id} r={r} runsOn={i === 0 && !x.legacy} />)}
        <Close v={v} />
        <View fixed style={s.footer}>
          <View style={s.between}>
            <Text style={s.footText}>{v.taxNote}</Text>
            <Text style={s.footText} render={({ pageNumber, totalPages }) => `${pageNumber} of ${totalPages}`} />
          </View>
        </View>
      </Page>
    </Document>
  );
}

/**
 * The PDF of one revision -- a draft's the same as a sent one's: nothing marks
 * it a draft (§6.31 point 4). `view` overrides the document's own print view
 * (the builder's Preview shows all three; the PDF sent is the document's).
 * `legacy`: a revision SENT before Deploy 2 (its document stored at version 3 or
 * earlier), in one of its other views: drawn as it was sent (§6.38 point 6) --
 * its Prepared for block whole, no quantities. A draft is never legacy.
 */
export async function renderEstimatePdf(input: { doc: EstimateDoc; number: number; revision: number; view?: EstimateDoc["view"]; legacy?: boolean }): Promise<Buffer> {
  registerFonts();
  const { doc, number, revision, view, legacy = false } = input, c = doc.customer;
  const v = estimateView(doc, { number, revision, format: view, legacy });
  return renderToBuffer(<EstimatePdf x={{ v, legacy: legacy ? { name: c.name, lines: [c.address, c.email, c.phone].map((t) => t.trim()).filter(Boolean) } : null }} />);
}

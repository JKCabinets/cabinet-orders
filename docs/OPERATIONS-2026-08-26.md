# Sagewood & Brass (JK Cabinets & Design Inc.) — Operations & Systems Reference

**As of 2026-09-15, amended through 2026-12-31 (the dated entries below) · supersedes OPERATIONS-2026-08-18.md**

⚠ **AMENDED 2026-12-31 (LAUNCH DAY: JK Cabinets 2 You is Sagewood & Brass).** §1: the name, and
estimates numbered SB-EST-2001 on; "JK Line" to customers. §4: links go out on
`estimates.sagewoodandbrass.com`; both estimates addresses stay for good; a roll-back. §5:
`ESTIMATES_URL`. **The name, phone and addresses are written in one place in the code:
`lib/brand.ts`.** Older entries below say JK where they tell what was true then.

⚠ **AMENDED 2026-12-31 (the rebrand's first deploy).** §1: our own stock's vendor, by either
name. §4: `estimates.sagewoodandbrass.com`, a second name for the customers' pages; its DNS
record; what a roll-back does to it.

⚠ **AMENDED 2026-12-28 (item 22, the catalogs chosen).** §1: choosing a Quote's
catalogs, and adding one later.

⚠ **AMENDED 2026-12-28 (item 22, the 2020 Quote).** §1: the Quote is the report to
export; sinks and other products; prices a Manager reviews; dealer costs.

⚠ **AMENDED 2026-12-23 (item 22, Cabinet Pricing).** §1: each cabinet line's multiplier
and markup; an estimate filled in from a 2020 design; a revised design; prices
recalculated. The price books are paused.

⚠ **AMENDED 2026-12-22, night (item 22, Import A).** §1: a manufacturer's multiplier,
markup and price book; adding a manufacturer. §11: the spec books' files are in no
backup, like every stored file.

⚠ **AMENDED 2026-12-22, later (item 18, after the second deploy).** §1: one estimate
number for each custom quote, and Replace; making or linking a custom quote from an
estimate; a discount in one of three fields.

⚠ **AMENDED 2026-12-22 (item 18, estimates part 1d, its second deploy).** §1:
sending, accepting, canceling and revising an estimate as they are now; a discount
on one group; a link sent to the wrong person. §5: the GHCR token renewed. §10:
estimates decided for 1d.

⚠ **AMENDED 2026-12-21 (item 18, estimates part 1d, its first deploy).** §1: a
draft revision beside the estimate the customer has; an accepted estimate
protected, and who may undo an acceptance.

⚠ **AMENDED 2026-12-19 (item 18, estimates part 1c).** §1: Send estimate, the
customer's page, a custom job's estimate status. §4: the name
`estimates.jkcabinets2you.com` (an A record to the box) and why it is its own.
§5: ⚠ rotating `NEXTAUTH_SECRET` now also ends every estimate link ever
emailed; `ESTIMATES_URL`. §6, §7: `helpscout-sync` also sends estimate emails,
the customers' answers and the hides of earlier emails. §10: estimates decided
for 1c (Waypoint printed as chosen; offers by manufacturer).

⚠ **AMENDED 2026-12-18 (item 18, estimates part 1b).** §8: the app holds
`read_markets` too since 2026-12-17 (the Dev Dashboard's version 8): an
estimate tells a trade account and its tier from Shopify. §11: the kept
estimate PDFs (bucket `estimate-pdfs`) are in no backup, like every stored file.

⚠ **AMENDED 2026-12-17, later (item 18).** §8: the app holds `read_customers`
since 2026-12-17 (the Dev Dashboard's version 7). §10: estimates revised to
Garrett's notes and mockup for parts 1b and 1c (`SESSION-HANDOFF-2026-11-06.md`
§6.28).

⚠ **AMENDED 2026-12-17 (item 18, estimates part 1a).** §1: estimates — who
may, how one is made and saved, the offer, the measuring credit; Waypoint may
be shown on an estimate. §8: the credit needs the app's `read_customers`
permission. §10: the decisions.

⚠ **AMENDED 2026-12-16 (item 19, measuring bookings).** §1: the vendor
`JK Cabinets 2 You Services`; a measuring visit booked in Shopify is a booking,
on the Measuring page, not an order. §2: the public lookup's answer for one.
§10: the decision.

⚠ **AMENDED 2026-11-30 (item 13).** §1: a screen that could not check
acknowledgments and receipts says so, with Try again.

⚠ **AMENDED 2026-11-30 (item 7b, the fraud hold).** §1: an order Shopify rates
medium or high risk, or has not rated yet, is held until someone acknowledges
it — its vendor PDF too; one rule for both holds. §6 and §7: `webhook-health`
asks Shopify for the verdicts still waiting, red after two hours. §8: a sixth
subscription, `orders/risk_assessment_changed`. §10: the decision. §13: the
verdict is evidence.

⚠ **AMENDED 2026-11-24 (item 7a, quote requests into Help Scout).** §10: every
website quote request becomes a Help Scout conversation, tagged
`quote-request`; §6 and §7: `helpscout-sync` sends them and alarms on one
stuck, and the health row reads "Claims and quotes to Help Scout"; §5: Help
Scout's credentials now hold quote requests too.

⚠ **AMENDED 2026-11-23, later (item 6 bundle 2).** §6: `cron.log` no longer
holds any check's ping id — `run-cron.sh` logs a ping it could not send by its
kind, never its address, and the 33 ids already logged were overwritten in
place.

⚠ **AMENDED 2026-11-23 (item 11, recovery checked in part).** §11 and §12:
both backups exist and run daily, point-in-time recovery is off, the laptop
holds the only copy of the box's secrets off the box (refreshed; it was six
months stale), there is no password manager, and a restore is still untested.
§5: re-copy `.env.kamal` to the laptop after renewing the GHCR token.

⚠ **AMENDED 2026-11-17.** §6: the catalogue sync's first red — a slow read,
nothing written — and what to do; the ingestion check's 0 and 0 with every
test order deleted; `cron.log` holds four checks' ping ids.

⚠ **AMENDED 2026-11-10.** §2 and §10: the "delivered" and "delivery date
changed" emails go per cabinet line (Garrett). §6: the `sync-shopify-catalog`
check's two integrations confirmed.

⚠ **AMENDED 2026-11-09 (the website team).** §8: Shopify has no on/off switch
for the shipping confirmation; the app's webhook version is set in the Dev
Dashboard.

⚠ **AMENDED 2026-11-06 (item 5, 4c).** §8: the webhooks deliver in `2026-10`.

⚠ **AMENDED 2026-11-05 (item 5 part 4, one API version).** §6: a refused Shopify
answer turns `jk-webhook-health` red. §8: where the webhooks' payload version
is set — the app's own setting, not the code.

⚠ **AMENDED 2026-11-04 (item 5 part 2, the catalogue from Shopify's own answer).**
§6: an eighth check, `sync-shopify-catalog`, in the "Catalog sync" row; three
stale lines corrected. §7: the full catalogue sync, daily at 10:00 UTC. §8: the
product webhook reads the product from Shopify; Shopify's delivery rules. §10:
the decision.

⚠ **AMENDED 2026-11-03 (feature 10, cabinet lines, deployed).** §1/§2: each
cabinet line of an order has its own acknowledgment (HCI's and J&K's received
on upload), dates and signed receipt; Shopify shows each line's dates
("Select (Waypoint) Cabinetry" for Waypoint); the work queue names the line.

⚠ **AMENDED 2026-11-02 (feature 9 phase 1, live from its deploy).** §2: the
promise is kept by the cabinet fulfilment run. §6: a seventh check,
`cabinet-fulfilment`, and its health row. §7: the run at 15:00 daily; the cron
scripts are in the repo (`scripts/cron/`, item 65). §8: the run needs Shopify's
fulfilment write scope.

⚠ **AMENDED 2026-10-29.** §2: how the unkept promise will be kept, and the
notifications decided — superseding the August plan. §8: Graph is not the
channel; Shopify's shipping confirmation corrected (it read "TURNED OFF");
Shopify's sender stays `info@`. §1: "Select Cabinetry" is what customers see;
the acknowledgment's PO check and kept files; Entered vendor by vendor. §5:
what three credentials' failure now means; five cron routes. §6–§7: deletions
ARE reconciled (since 2026-10-19); the planned fulfilment run. §10: this
period's decisions. §11–§12: the cron scripts exist only on the box; three
items overtaken.

⚠ **AMENDED 2026-10-13.** Every statement the 2026-09-30 note listed as wrong
is corrected in place: §2's public lookup, §3's and §6's check count (six of
thirteen), §5's Graph secret, §7's missing jobs, §9's NO ACTION edge, §12's
intake question. §10 records this session's decisions; §13 what a website
order now carries for a dispute; "estimated finish" reads "ship from factory".

⚠ **AMENDED 2026-10-21.** §5's Graph client secret expiry is recorded —
**17 August 2028** — with the app's name and client ID; §12's item to record
it is done.

⚠ **AMENDED 2026-10-05.** §5 records the Help Scout app's credentials; §6 the
fifth check, `helpscout-sync`; §10 that every website claim becomes a Help
Scout conversation.

⚠ **AMENDED 2026-10-01.** §2's stage words now match `lib/customerFacing.ts`,
which they had not; §5 records both Turnstile secrets and corrects
`QUOTE_WEBHOOK_SECRET`, which it called deliberately empty; §10 records that
Help Scout handles every customer reply.

⚠ **AMENDED 2026-09-30.** §10 records why a custom job's specifications save
one room at a time; §12 adds `order_attachments` to the tables with no creating
migration. ⚠ **Several statements in this document were found wrong that day** —
corrected 2026-10-13 (the 2026-09-15 session handoff, Open item 26). §2 now records
the second read policy Realtime needed.

⚠ **AMENDED 2026-09-15.** The `override_ack` inconsistency in §10 is closed,
the warranty-vs-custom question in §12 is decided, §9 carries two new
incidents, and archiving has a stated rule, now enforced. Corrections are
inline.

⚠ **AMENDED 2026-08-26.** Corrections are marked inline. The largest are: the
customer-facing stage table is now keyed on `(type, stage)`; a checkout splits
into groups so "a sample is an order whose every line is the sample vendor" no
longer holds; and the public lookup contract has moved here, because it is a
promise to a customer rather than an implementation detail.

**This document is shared with every team and is the master for anything
customer-facing.** The rest of the document set, and what each part owns, is in
the table below.

Everything that is **not** about writing code: what the business does, which
services it runs on, what it costs, what it has promised customers, which
credentials expire, and why decisions were made.

**⚠ The document set — one home per fact. This table is the only copy of the
split.** Every other document points here rather than restating it. Three
descriptions of the same split, in three documents, with three different row
counts, is the failure the split exists to prevent — and it is how the website
handoff and the System Map fell out of the set entirely.

| Document | Owns |
|---|---|
| `docs/OMS-STATE-*.md` (repo, living) | what the system IS — data model, pipelines, gates, monitoring |
| **The session handoff** (passed forward) | what changed, what remains, how to work on it safely |
| **This document** (shared with every team) | the business, services, credentials, customer commitments, the stage translation, the public lookup contract |
| `HANDOFF-*-BUILD.md` | implementation history — superseded for the data model, which now lives in `OMS-STATE` |
| `HANDOFF-WEBSITE-TEAM-2026-08-20.md` | the storefront side |
| **The System Map** | external services, the box, and flows that cross a system boundary — the wiring nothing else draws. ⚠ Redrawn 2026-08-27 and DELIBERATELY NARROWED: it used to draw the data model, the pipelines, the SLA table and a failure register, and those copies had drifted two weeks in a fortnight. It is not a description of the system; it is a description of what the system is plugged into. |

---

# 1. The business, briefly

**Sagewood & Brass** — the trade name of JK Cabinets & Design Inc. since 2026-12-31;
"JK Cabinets 2 You" before — sells kitchen cabinetry through a Shopify storefront
(`www.sagewoodandbrass.com`; `jkcabinets2you.com` redirects to it) and manages every order after checkout in a custom
order-management system (`ordersjkcabinets2you.com`) — the OMS.

Small internal team. Admin user: Garrett. Queen Creek, Arizona;
`America/Phoenix` throughout. **The storefront is not yet live.**

## Vendors and who does what

⚠ **The "Shopify vendor" column is the EXACT string on the product**, verified
from the Shopify product dropdown on 2026-08-27. Grouping is by line-item vendor
and `isUnknownVendor` compares exactly, so a space or a missing word routes a
line to the wrong queue or floods the unknown-vendor log. Two of these were
wrong in `lib/categories.ts` until 2026-08-27.

| Vendor | Shopify vendor string | Ships how | Who contacts the customer |
|---|---|---|---|
| **Waypoint** | `Waypoint Cabinetry` | Manufacturer → local delivery agent | The agent arranges the appointment |
| **HCI** | `HCI Cabinetry` | Direct | The manufacturer contacts the customer |
| **J&K** | `J&K Cabinetry` | Direct | The manufacturer contacts the customer |
| **Our own stock** | `Sagewood & Brass`; `JK Cabinets 2 You` before 2026-12-31 | Direct from JK | Samples — no delivery appointment. ⚠ BOTH NAMES are taken, for good (2026-12-31, `lib/data` `SAMPLE_VENDORS`): "Sagewood and Brass", or any other spelling, would be a Cabinet order |
| **Our own services** (2026-12-16) | `Sagewood & Brass Services`; `JK Cabinets 2 You Services` before 2026-12-31 | — a visit | The in-home measuring visit and its arrival window: booked and paid online, recognised as a BOOKING by product or SKU, never grouped (OMS-STATE, "Measuring bookings") |
| **Hardware** | ⚠ **UNKNOWN** | Manufacturer, direct | — |

⚠ **"Select Cabinetry" is a STOREFRONT ALIAS ONLY.** It does not appear in
Shopify's vendor list — the product vendor is `Waypoint Cabinetry`. It is
accepted by the code in case a line ever carries it, and it should not be
treated as a vendor anyone will see on an order.

⚠ **BUT CUSTOMERS DO SEE IT** (website team, 2026-10-29): the storefront and the
order email call Waypoint's lines "Select Cabinetry", and feature 9's emails
name them the same way. Not a Shopify vendor STRING — that stays true.

⚠ **IN SHOPIFY'S ADDITIONAL DETAILS: "SELECT (WAYPOINT) CABINETRY"** (Garrett,
2026-11-03: "As long as a customer can't see it, it should be Waypoint or
Select-(Waypoint)"). A mixed cabinet order's lines each get "<line>
Production" (start → ship date) and "<line> Delivery Target" there; staff see
Waypoint, and a customer would see Select if a template ever showed them. The
order's own "Production Start Date" (the earliest line's) and "Est. Production
Finish" (the latest) stay beside them — the website may read those by name
(OMS-STATE, "Ship from factory").

⚠ **ON AN ESTIMATE, WAYPOINT MAY BE SHOWN** (Garrett, 2026-12-16: "Waypoint is
allowed to be shown on custom estimate forms"). A finish's manufacturer is
written as recorded. Everywhere else customer-facing, the rule above stands.

⚠ **No hardware vendor is known.** `lib/categories.ts` carries
`HARDWARE_VENDORS = ["Top Knobs", "Blum"]`, taken from a mockup and never seen
in a real payload. **Create one test product carrying the intended string and
ingest a real order before hardware goes live** — a hardware line whose vendor
does not match ingests as cabinets and inherits the acknowledgment gate,
production dates and the signed-receipt gate, none of which it can satisfy.

**Commercially the lines are not equivalent, and it matters.** HCI and J&K are
RTA, stocked, and can be cancelled or returned at any time. **Waypoint is locked
in and non-refundable once in production** — which is why its acknowledgment
gate is the one that has been built, and why an order advancing to Entered on a
stale confirmation is a real financial exposure rather than a tidiness problem.
Both HCI and J&K may be retired entirely during 2027.

⚠ **SUPERSEDED by the project model.** It used to be: only an order whose
every line is "JK Cabinets 2 You" counts as a sample, and mixed orders are
standard.

A checkout is now a **project**, and its lines split into one `orders` row per
category by vendor. A mixed order produces a cabinets group AND a samples group,
each with its own stage and SLA clock. Classification is per LINE, in
`lib/categories.ts`. See `docs/OMS-STATE-2026-08-26.md` §2.

⚠ **The two sample products have EMPTY skus** in `shopify_products`
(ids `51966355210540`, `51875356508460`). Classification works from the
payload's per-line vendor rather than the SKU, so this is fine — but SKU
decoding does nothing useful for them, and **a new sample product must carry
the vendor string exactly** or its orders ingest as standard.

## How a cabinet order is placed and confirmed

The process the acknowledgment gate exists to protect, recorded 2026-08-27
because it lived nowhere:

1. The designer pulls the **PDF order** out of the OMS. Since 2026-10-07 it
   shows every line's door style and colour codes (what Waypoint orders by),
   and flags in amber what would stop the order: a missing customer name (the
   PO then has no last name), ship-to address, ZIP, phone or email.
2. They enter it into the **manufacturer's own ordering system**.
3. The manufacturer returns an **Excel acknowledgment** of what was ordered.
4. That `.xlsx` is uploaded to the OMS, which **reconciles it against the
   order** and either gives a green light or lists every line that is off.
   Since 2026-10-07 each discrepancy shows on its own line — on the order's
   **Full Order** tab (the Overview's **View discrepancies** opens it) and on
   the vendor PDF. **A wrong phone on the acknowledgment turns it red**
   (2026-10-07): the delivery company calls that number, and an order can sit
   waiting on one nobody answers.
   **The PO is checked too** (2026-10-28): it must contain the order number.
   **Every acknowledgment is kept** as a file in the order's "Acknowledgments"
   group, the one in use marked ✓ In use (⚠ Out of date once the order
   changes; ✕ Didn't match on a failure).

**An order flagged "No terms consent"** (2026-10-07) reached us without the
customer ticking the policies box — every website checkout requires it, so
this should be rare. Get their agreement in writing before production starts,
by email through Help Scout, so the conversation is the record. Send them the
wording shown under **Record consent** (on the order's Full Order tab, beside
"Missing"); once they reply agreeing, press it, paste the conversation's link
and the time their reply arrived. The flag clears, and the order shows who
recorded it and the conversation. (Since 2026-10-13.)

**An order on hold — refund or fraud** (2026-11-30, item 7b). Shopify rates every
order's fraud risk; the OMS holds one Shopify recommends investigating (medium
risk) or cancelling (high), and every new order until Shopify has answered —
usually within minutes, and it clears itself. A held order shows a red banner
on its Overview, "Fraud check required" in the work queue, no vendor PDF, and
moves no further forward — the refund hold the same. Open the order's Fraud
analysis in Shopify, contact the customer if need be, then type what you found
under the banner and press **Acknowledge**: it goes in the activity against
your name, and the order can go ahead. Only whoever holds the order, or an
admin, can acknowledge a fraud check — claim it first. A verdict Shopify later
raises holds it again. Moving an order BACK is never held.

**"Couldn't check"** (2026-11-30, item 13). An order's next-action band, the
work queue, the dashboard and the projects page each check acknowledgments and
signed receipts with the server. If that check fails, they say so — "Couldn't
check — reopen the order." on the band, "Couldn't check acknowledgments and
receipts, so those reasons may be missing." above the lists — with **Try
again**. Press it; until it answers, an acknowledgment or a receipt may be
missing from what the screen says needs doing, and an order waiting on one
cannot be moved from the band. If it keeps failing, the server cannot read the
acknowledgments or the attachments: the request's own answer says which (the
browser's network tab, `POST /api/orders/enrichment`, a 500).

**A measuring visit booked in Shopify** (2026-12-16, item 19). A customer books
an in-home measuring visit on the website and pays in Shopify; it reaches the
OMS as a BOOKING, not an order — on the **Measuring** page (the sidebar, under
Shopify), never on the projects page or a queue, and with no fraud hold. Each
shows the appointment (Arizona time), the customer, the rooms and whether design
was added, the fee, the visit's address and phone, the order number, and its
$149 credit — unused, or the order that used MEASURE149. After the visit, press
**Mark measured** (Undo if pressed by mistake). To cancel a visit, cancel the
order in Shopify: the booking moves to Cancelled and is kept. Booked together
with products, the products arrive as a usual order and the visit as a booking.

**Estimates** (2026-12-17, item 18, part 1a). In the sidebar under Offline /
service, for those an admin has given access on the Team page (each member's
row: No access, Estimates, Manager — it counts at once, nobody signs out).
Make one with **New estimate** on the Estimates page, or from a custom job's
Estimates section, which fills it from the job: the customer, the rooms and
their style groups, the measuring booking, and the job's lines priced from the
catalogue that day. It gets its number, SB-EST-2001 up (JK-EST for every one made
before 2026-12-31, for good; search takes either), when first saved;
after that it saves itself two seconds after each change ("Saved 3:12 PM").
**One person edits at a time**: anyone else opening it reads it, with "Jackie
Martin is editing this", and **Take over** if needed — the first person is told
at their next save. Rooms hold finishes (Perimeter, Island — the cabinet line,
manufacturer, door style, finish) and categories, each one amount or SKU lines.
**The first-order offer** (5% of Select, J&K and HCI cabinetry, $5,000 or more,
to March 31, 2027) is chosen by you, after you check the customer is
first-time — the builder lists earlier purchases it finds; applied, Valid
until is held to March 31. **The measuring credit** ($149) is the customer's
own booking's, within 60 days of booking, on a rooms subtotal of $2,500 or
more, once — never with the offer; the builder says where a used one went, and
Shopify is asked whether the customer is tagged no-measure-credit. **A
Manager** also deletes a draft, gives a discount of its own, changes a
catalogue price, and keeps Settings: the offer, tax rates (Queen Creek, AZ,
8.95%, the store's), what is taxed (the mockup's rule until the accountant
confirms it — the switch is off, and every builder says so), the defaults.
Printing, sending and revisions come next (parts 1b and 1c).

**Sending an estimate** (2026-12-19, item 18 part 1c). An estimate is sent
from a **custom quote**: link one (the search's Link & import) or press
**Create custom quote** on the customer card — a CST- job made from the
estimate, its rooms and finishes as the job's specs, claimed by you. Then
**Send estimate** shows the review: where it goes (the custom quote's Help
Scout conversation, its customer and subject kept; else a new conversation,
"Your Cabinet Estimate | SB-EST-2001", saved on the job), Cc, **From** — your
Help Scout user, found by your OMS email (none found: choose one before
sending; so keep each member's OMS email their Help Scout email), the
greeting, the email as the customer reads it, the PDF and the sending
details. **Send** locks the revision exactly as Mark as sent, keeps its PDF,
and emails it as you, the conversation assigned to you and Pending. ⚠ **The email
shows no amount and has no attachment** (Garrett, 2026-12-21: customers get
scams) — it says so, and points to the estimate page. If Help
Scout does not take it, the estimate says **Not emailed** with **Retry**; it
is tried again every 15 minutes, never twice — and never once the estimate has
been canceled or a newer revision sent. **Send again** sends a new link to the
same estimate. A later revision's email hides the earlier ones of that estimate
from the history the customer sees quoted. **The customer** opens their own link on
`estimates.sagewoodandbrass.com` (§4), which works for 90 days: the whole estimate,
Download PDF, **Accept** (a screen with what it covers and the terms; their first
and last name and a tick), or a question or change request — which lands in the
conversation as their message. The page and the PDF print "Prepared for Garrett
B.", never the full name, address, email or phone, so **Before sending** holds an
estimate with contact details typed in a note or a line. **Sent to the wrong
person:** Revoke link, on that email's line — it stops at once. On acceptance the job's owner (the sender, when the job was
unclaimed — it is claimed for them) gets a follow-up — on the job ("…
accepted: review the project and move it to its next stage", **Done**), in
My work, in Help Scout (a note) and in Teams; moving the job to any stage
closes it too. The Custom Jobs list shows each job's estimate as a coloured
chip with its number, and filters by it (for those with Estimates access).
Stages are never moved by estimates. Mark as sent remains for an estimate sent
some other way.

**Revising an estimate a customer already has** (2026-12-21, item 18 part 1d).
The Estimates list shows what the customer has — the latest revision sent, its
status and total — and **R1 draft** beside its number when a revision is in
progress; each opens what it names. The draft's page says where things stand:
"Original accepted Dec 21 by Garrett Battles for $2,450.00. R1 is an unsent
draft totaling $2,675.00 (+$225.00)." ⚠ **Once a customer or a team member has
accepted a revision, no other revision of that estimate can be sent** — not by
Send, not by Mark as sent, not by a Manager. The draft is kept. Mark
accepted, Mark declined, Back to sent and Archive work with a draft in
progress. An accepted estimate stays with its custom quote: it
is not unlinked or moved to another job.

**Accepted is final; Cancel** (2026-12-22, part 1d's second deploy). An accepted
estimate is never revised or declined. Small changes — a door style, accessories,
measurements — go on the purchase order or contract. When the project needs a new
estimate: **Cancel estimate** (anyone with Estimates access; say why — only your
team sees it), alone or **Cancel and make a revised copy**, which is the next
revision with the same number, the same custom quote and the measuring credit.
From that moment the customer's link says the estimate is canceled and points them to
their most recent estimate email, so send the copy soon. A canceled estimate is never
reopened; who accepted it, when and for how much are kept, with its PDF, under
**History** on the custom job (team only). Any estimate that was sent can be
canceled. A team member's own Mark accepted, made by mistake, still goes **Back to
sent**; the customer's own acceptance never does. ⚠ An order already placed is not
stopped by it: Cancel says so when the custom quote is at Ordered or later.

**A discount on one group** (2026-12-22): open the category, **Add a discount** —
a name the customer reads ("Hardware sale"), then a flat amount off once OR a percent,
for the whole group or, in a room of several door styles, for one. **Estimates
Managers only.** It comes off first, so First order's 5% and its $5,000 minimum are
of the reduced price. The same three fields take a discount off the WHOLE estimate
(Discount, at the right). **How many cabinets:** each group has its own number, beside
its amount and finish; counted from its lines, or typed when it is priced as one
amount.

**One estimate number for each custom quote** (2026-12-22, later). An estimate with no
custom quote has two buttons: **Save & Create Custom Quote** saves what is typed, makes
the quote in your name and links it, in one press; **Link to Custom Quote** finds one
that exists. If that quote has an estimate already, you are asked whether to replace
it. **Replace** makes yours the next revision of the same number (SB-EST-2001-R1). The
customer keeps the one they have until you send yours. Every older version stays on the
custom quote, for the team to open. An accepted estimate has to be canceled first; the
same window asks why and does both. Someone else has its draft open: ask them to close
it. An estimate that was itself sent keeps its number: duplicate it, and link the copy.

**What a cabinet line costs and sells for** (2026-12-23; Estimates Managers): **Cabinet
Pricing**, in the sidebar and on Admin. For each line, how its 2020 catalogs start (WPT,
SCUS), a **multiplier** (0.40: your cost is 40% of list) and a **markup** in percent (45,
not 1.45). The calculator shows what a change does before you save it. A change is used by
the next import; estimates already made keep their prices. A new manufacturer: **Add a
cabinet line**, then **Add a manufacturer** in its list.

**An estimate from a 2020 design:** in 2020, choose the price group, then Presentation,
Reports, **Quote**, View, Export, CSV. In a draft estimate, **Import 2020 design**,
choose the file. **Tick the catalogs you want** (all are ticked), then **Continue**. One left
out can be added later: import the same file again, and only that one is ticked. It then
shows every line by 2020's numbers, and asks about any it cannot price:
**No charge**, **Type a price** (the LIST price) or **Leave out**. **Remember** gives the
same answer next time that code is $0.00. A sink or another product: **Type the customer's
price**. Something typed on the estimate already: **Use the Quote's**, **Keep mine** or
**Keep both**. Check the room, what it applies to, door style and finish, then **Add to
estimate**; what is still needed is said beside it. A Quote that does not add up, or with no
real price group, is not taken: correct it in 2020 and export again. In the estimate, press
a line's number to see its modifications; **Expand all** and **Collapse all** do the whole
group. A **Cabinet List** is still taken, with a warning: it leaves out charges for the whole
kitchen and anything added by hand in 2020. For an estimate made from one, **Check against a
Quote** shows what is missing and changes nothing.

**A dealer cost** (Estimates Managers): the estimate's **Cost and profit** card lists what
has no cost yet. Until it is typed, that sale is left out of the profit and the margin.

**The design changed:** in the estimate's **2020 design** card, **Import a revised design**.
It shows what is added, removed and changed first. Lines you added by hand stay. If a
Manager had approved a price, it asks whether the cabinet is the same size; **No or unsure**
sends that price to a Manager, and the estimate cannot be sent until it is settled under
**Prices to review**. **The
pricing changed:** **Recalculate prices**, on a draft; for one already sent, revise it
first. **Import history** shows each file, what was left out and who answered.

**The price books are paused** (2026-12-23). What follows works at the address
`/admin/spec-books`; nothing links to it, and no estimate uses it.

**A new price book:** choose the manufacturer, **Upload a new edition**, choose its PDF.
It is read in a few seconds and kept as a draft. **Review** lists what looks wrong in it,
each with a link to its page: keep what is printed, correct it, or leave it out. Then set
the date it is in effect from, and **Publish**. A published one never changes; **Correct
it in a new edition** starts a copy. **Changes** shows every price that differs from the
one before. Only Waypoint's PDF is read so far; for the others, **Upload a spec book**
takes a CSV, or cells copied from Excel: SKU, then a column for each price. A book over
50 MB: raise the limit first, in Supabase, Storage, Settings.

**A new manufacturer:** the same page, **Add a manufacturer**. It is in an estimate's
Manufacturer list at once, and in the promotions' choices, where it has to be ticked to
count.

**Removing an order that came from Shopify** (2026-10-13): cancel it — or delete
it — in Shopify. The OMS removes it with its files on its own. It cannot be
deleted in the OMS: only custom jobs are deleted there, and claims are closed.
Test orders deleted in the OMS before this left their purchase record behind;
cancelling them in Shopify clears it.

**The storage sweep** (admin, as needed). Deleting an order removes its files
since 2026-10-13; the sweep clears anything left over from before or from a
failure. Signed in as an admin, open `/api/admin/storage-sweep`: a dry run
listing every orphaned file and its count. To delete them, run in the browser
console on that page `fetch(location.href, {method: "POST", body:
JSON.stringify({confirm: N})}).then(r => r.json()).then(console.log)` with N the
dry run's count. If anything changed in between it refuses — run the dry run
again.

**Closing a warranty claim** (2026-10-13). A claim is never deleted: **Close
claim** on the claim, at any stage, as **Approved** (the claim was honoured;
everything is kept) or **Denied** (a reason is required; the claim's photos and
files are REMOVED for good, its details, notes and the reason kept). Either way
it moves to the archive, marked Closed · Approved or Closed · Denied, and its
Help Scout conversation gets the outcome as an internal note and is closed.
Restoring a closed claim from the archive reopens it. A denied claim's files
cannot come back.

**A claim's dates and tracking** (2026-10-13). At **Parts ordered**, record the
production dates or the ship-from-factory date (**Enter dates**), and **Move to
Shipped** when it ships; at **Shipped**, record the tracking number or the
delivery date, and **Move to Resolved**. They are a record — entering them
never moves the claim — and they can be corrected on the Production & delivery
card. "Ship from factory" is the date the parts leave production, on every
order type.

⚠ **Only Waypoint has a parser.** HCI and J&K use different acknowledgment
formats, and neither is implemented. Their orders satisfy the gate with an
attached file instead.

⚠ **SINCE 2026-10-28 (Garrett, item 57) A FILE NO LONGER STANDS IN FOR
WAYPOINT'S.** Its lines need the green acknowledgment; a mixed order needs
both; an acknowledgment's own kept file never counts as "a file".

⚠ **SINCE 2026-11-03 (feature 10) NO FILE STANDS IN FOR ANY LINE'S.** Each
cabinet line needs its own acknowledgment, uploaded with its own button on the
band: Waypoint's spreadsheet is checked against the order; HCI's and J&K's
(PDF or Excel) are received on upload. Each line also has its own start,
ship and delivery dates, and its own signed receipt before Delivered.

⚠ **A green acknowledgment goes stale if the order changes afterwards.** It is
evidence about a specific set of lines; if a customer amends the order, the
confirmation no longer describes it. The OMS detects this and blocks the advance
until a fresh acknowledgment is uploaded — see `OMS-STATE` §3. It does **not**
move an already-advanced order backwards.

## Product reference

**Door styles (6):** Shaker 410F · Vista 470F · Gilbert 460F · Slab 530S ·
Arizona 570F · Slim Shaker 580F

**Colours (11):** Painted Linen PL · Painted Vanilla PV · Painted Harbor PH ·
Painted Oat PO · Painted Sage PS · Painted Navy PN · Painted Black PB ·
Maple Rye MR · Maple Latte ML · Maple Truffle MT · Maple Slate MS

**Modifications:** reduce/increase depth → `RD-n`/`ID-n`; recessed toe kick →
`RTKL`/`RTKR`/`RTKB`.

---

# 2. The customer journey, and what we have promised

## At checkout

The Shopify order confirmation fires immediately, carrying a customised
"What happens next" block that scans **every** line item:

- **Made-to-order warning** — cannot be changed or cancelled once in
  production, usually within about 24 hours
- **Estimated lead time**, from a product metafield — time to factory
  dispatch, with delivery scheduled after that
- **Who will contact them**, by vendor mix
- **On delivery day** — delivered into the garage, an adult must sign the
  receipt, inspect before signing, and **visible shipping damage must be
  reported within 48 hours**

That 48-hour window is **Terms §12.3**, which makes the reporting windows
conditions precedent to a claim. The OMS delivery gate now captures the signed
receipt that backs it.

## ⚠ The promise that is not yet kept

> *"We will notify you when your order has finished production and is on its
> way to you."*

**Nothing sends that notification.** It goes to every cabinet order.

**How it will be kept (decided 2026-10-29, Garrett — the design in full is
`docs/SESSION-HANDOFF-2026-10-29.md` §4):** Shopify's own shipping
confirmation ("Order #1065 shipped" / "Your cabinets have shipped"), sent
when the OMS marks the cabinet lines fulfilled on their ship date. Until
that phase ships, the promise stays unkept. ⚠ **BUILT 2026-11-02** (commits
`4bc1dd4`, `c513ddd`, `3fde2c3`): kept from the phase 1 deploy, by the daily
cabinet-fulfilment run (§7).

## Notifications — decided 2026-10-29 (supersedes the August plan)

The design in full, every point decided with Garrett, is
`docs/SESSION-HANDOFF-2026-10-29.md` §4. In brief — at most seven emails per
order:

- **Shopify (2):** the order confirmation; the shipping confirmation, sent
  when an order is marked fulfilled — by the OMS, automatically, on each ship
  date (8:00 a.m. Arizona), after a "still on schedule?" check the business
  day before. No tracking on cabinets; backordered lines on their own date.
- **The OMS, through Help Scout (3), each confirmed by staff:** ship date
  changed; delivery date changed; delivered (with "Report any visible
  shipping damage within 48 hours of delivery."). One conversation per
  purchase, subject "Order #1065". ⚠ **Per cabinet line** (Garrett,
  2026-11-10): a mixed order's lines arrive on their own days, each with its
  own 48-hour window, so each line gets its own "delivered" and "delivery date
  changed" email, as it already gets its own "ship date changed"; each names
  its line (`docs/SESSION-HANDOFF-2026-10-29.md` §4.4).
- **Dropped from the August plan:** "ship-from-factory date set" / "in
  production" (it over-informs), "estimated delivery date scheduled" (the
  delivery agent and the customer arrange it; we are not told), and the
  scheduled "on the way" email (Shopify's shipping confirmation is that
  message — one or the other, never both).

## Rules for anything customer-facing

**Never show internal stage names.**

⚠ **TRANSLATE ON `(type, stage)`, NEVER ON STAGE ALONE.** Three flows now have
a stage called **Shipped** and they mean different things: a warranty claim's
parts, a sample parcel, a hardware parcel. A table keyed on the name alone would
tell a sample customer "Parts shipped". The build handoff has warned since
August that stage names are not globally unique; this is that same fact reaching
the customer-facing layer, where nobody had noticed it.

| Type | Internal | Customer-facing |
|---|---|---|
| Cabinets | New | Order received |
| Cabinets | Entered | Order has been processed |
| Cabinets | In production | In production |
| Cabinets | At cross dock | Arrived at our delivery partner |
| Cabinets | Delivered | Delivered |
| Samples | New | Order received |
| Samples | Shipped | Shipped |
| Samples | Delivered | Delivered |
| Hardware | New | Order received |
| Hardware | Ordered | Ordered from the manufacturer |
| Hardware | Shipped | Shipped |
| Hardware | Delivered | Delivered |
| Warranty | New claim | Claim received |
| Warranty | In review | In review |
| Warranty | Parts ordered | Parts ordered |
| Warranty | Shipped | Parts shipped |
| Warranty | Resolved | Resolved |

"At cross dock" means nothing to somebody waiting on a kitchen. Custom jobs are
not customer-visible: a customer never looks one up.

**Never return a delivery date the customer has not already been given.**

## ⚠ The public lookup contract

`POST /api/public/lookup` is **built** (`app/api/public/lookup`), and this is
what it has to honour. It lives here rather than in a build document because
it is a promise to
a customer, not an implementation detail.

⚠ **A LOOKUP RETURNS A PROJECT, NOT AN ORDER.** A checkout is one project with
one row per product category, so `SHO-1050` may have **cabinets in production
and samples already delivered at the same time**. A single status would have to
be wrong about something. The response needs a **status per category**.

- **Tracking numbers exist for samples and hardware only.** Cabinets travel by
  freight to a cross dock and never have one.
- **POST, not GET.** Order numbers and email addresses must not land in URLs,
  browser history or server logs.
- **Identical responses for "no such order" and "wrong email"**, or the endpoint
  becomes an order-number oracle.
- **A separate `public_api` database role.** The authenticated role holds a
  `qual=true` SELECT on `orders`, and since 2026-09-30 on `order_activity`,
  because Realtime requires it — acceptable for a small trusted team, not for a
  public endpoint.
- **Translate every stage** through the table above, keyed on `(type, stage)`.
- **A measuring booking** (2026-12-16, item 19) is found, with no steps and the
  note "This order is an in-home measuring visit, so there is nothing to ship
  or track. Your appointment details are on your confirmation email." — the
  samples note it fell to before said it was on its way. No appointment: a
  third query would make a booking's answer slower than a miss's.

## Order numbers

The customer sees **`ORDER #1035`**; the OMS stores **`SHO-1035`**. Shopify's
internal id (`8515280404780`) is never customer-facing. Normalise input by
stripping `#`, trimming, uppercasing, prepending `SHO-`.

---

# 3. Services and subscriptions

**≈ $188/month total.** Verified 2026-08-19 from billing.

| Service | What it does | Plan | Cost/mo |
|---|---|---|---|
| **Hetzner CPX31** | The box: app, cron, everything. 4 vCPU, 8 GB, 160 GB | CPX31 | **$30.59** ($24.99 + ~$5.00 backups + IPv4) |
| **Supabase** | Postgres, RLS, Realtime, Storage | Pro | **$34.97** proj. ($25 + 2× micro compute − $10 credits) |
| **Shopify** | Storefront, checkout, order source | Basic | $39.00 |
| **Shopify apps** | Aris Product Options $24 · TnC Terms Checkbox $12.99 · Workflow Transactional Email $0 | | $36.99 |
| *(Shopify tax)* | AZ state 5.60% + county 1.10% + Queen Creek 2.25% | | ~$6.80 |
| **Help Scout** | Helpdesk: email, live chat, knowledge base | Standard, 1 user | **$32.57** inc. tax — trial to Sep 1, **first charge Sep 2** |
| **`jk-sku-builder`** | The SKU builder, **RETIRING** (2026-10-28) — see below | | **~$17 total** — $7.00 host + $9.91 Supabase compute, the latter already inside the Supabase row above |
| **Upstash Redis** | Rate limiting (`rateLimitOr429`) | **Free tier** | $0.00 |
| **GitHub + GHCR** | Repo and container registry | **Free** | $0.00 |
| **healthchecks.io** | Dead-man's switch. **6 real checks of 13 on the account** — see §6 | **Free** | $0.00 |
| **GoDaddy** | Two domains — see §4 | | annual |
| **Microsoft 365** | Tenant, Outlook, `no-reply@` shared mailbox | Shared mailboxes need no licence | existing |
| **Avis Plus API** | Waypoint option catalogue, 60 req/min | | |
| **Tidio** | Current chat widget — **to retire** | | |

✅ **`jk-sku-builder` — ANSWERED 2026-10-28, by the website team.** It is the
**SKU builder**: the Shopify app "Sku-variation-builder" (code at GitHub
`JKCabinets/shopify-sku-builder`), running on **Render** at
`shopify-sku-builder.onrender.com`, with its own Supabase project. It drew the
HCI and J&K finish swatches on product pages and wrote the full SKU (`_sku` and
`SKU`) into cart lines. **Since 2026-10-28 JK ProductStudio (formerly JK
Pricing) does that work** — reading its lists from Shopify, hosted by Shopify,
no server of its own; test order #1066 confirmed it. The website team is
**retiring** the SKU builder: uninstalling it, deleting the Render service and
its database, archiving the repo. **~$17/month goes with it** (the $7 host, and
one of the Supabase row's "2× micro compute") — owner and exact cost to be
confirmed by them.

**The OMS never called it** — checked 2026-10-28: no code names it, and the
running app's 36 settings hold no onrender address. **What the OMS does read is
`_sku`** on each order line, now written by ProductStudio — and never trusted
blindly: the order webhook checks it derives from the variant's own SKU in
Shopify, flags a mismatch `sku_mismatch` and rebuilds.

**Upstash is doing ~301 commands a month** — about ten a day. Zero cost, but
worth knowing it is a whole vendor and network dependency for that volume.

⚠ **`rateLimitOr429` fails OPEN.** `lib/auth.ts`: *"Redis transient failure —
fail open to avoid locking out legit users."* Deliberate, and the right choice
for a small trusted team. ⚠ It is keyed by `${bucket}:${ip}`, so everyone behind
one office IP shares one allowance on every rate-limited route. See §12.

---

# 4. Domains

**Registrar: GoDaddy.** Auto-renew ON, privacy ON, locked.

| Domain | Renews | Role |
|---|---|---|
| `jkcabinets2you.com` | **25 Jan 2027** | The storefront's old address: it redirects. ⚠ Kept for good: every estimate link sent before 2026-12-31, and the pictures in those emails, are on it. Garrett turns on its auto-renew himself (2026-12-31) |
| `ordersjkcabinets2you.com` | **21 Apr 2027** | OMS |

⚠ **The rebrand to Sagewood & Brass (2026-12-31)** brought `sagewoodandbrass.com` (the website)
and `sagewoodbrass.com` (email; ⚠ no "and", on purpose). What outside the OMS has to change for it, and who does it:
`SESSION-HANDOFF-2026-12-31.md` §6.

**`estimates.jkcabinets2you.com`** (2026-12-19, item 18 part 1c): an A record
to the box (`5.78.220.153`), kept where `jkcabinets2you.com`'s DNS is kept;
Kamal's proxy holds its own certificate for it (`config/deploy.yml`'s
`proxy.hosts`). It serves the customer's estimate page and nothing else — the
OMS on it answers "not found" (Garrett: *"I don't want orders to be too
public"*). The OMS's own address answers none of the customer's paths.
⚠ Removing the record ends every estimate link; the deploy chain checks the
name resolves to the box before a deploy.

**`estimates.sagewoodandbrass.com`** (2026-12-31, the rebrand): the same pages under the new
name, beside the old one, which stays for good. It needs its own A record to the box, kept where
`sagewoodandbrass.com`'s DNS is kept (at Cloudflare: "DNS only", or the box cannot make its
certificate). Until the record is there, only this name fails. Kamal's proxy asks for its
certificate on the first visit, so that visit can take a few seconds. **Every link made since launch
day names this one** (`ESTIMATES_URL`); links sent before open where they were sent. The record went
in on 2026-12-31.
⚠ After a `kamal rollback` to a version from before 2026-12-31, this name shows the OMS's sign-in
page instead of "not found": the proxy still sends it to a version that does not know it. The old
name is untouched. After a roll-back to "Rebrand 1" both addresses go on working; estimates numbered
2001 and up are then shown as JK-EST, and staff addresses naming SB-EST are not found, until the new
version is back. The numbers themselves never go back.

Also held, not in use by these systems: `jkkitchencabinets2you.com`,
`jkoutdoorliving.com`, `kitchencabinets2you.com`.

---

# 5. ⚠ Credentials — everything that expires or fails silently

| Credential | Lives in | Expiry | Symptom when it dies |
|---|---|---|---|
| **Microsoft Graph client secret** | Entra only — **not on the box**: no Graph credential in `.env.kamal` or `.kamal/secrets` (checked 2026-09-08 and 2026-10-13). App **"JK Cabinets OMS — transactional email"**, client ID `e8560b8d-6d3c-4547-8c2e-d01eb2986069` | **17 August 2028** (recorded 2026-10-21; reminder 17 July 2028) | Nothing on the box uses it, and nothing will: Graph is NOT the notification channel (2026-10-29, §8) |
| **GHCR token** (GitHub PAT, classic) | `.env.kamal` | Expired 2026-08-18 **and again 2026-09-16**; renewed 2026-11-03 and **2026-12-22** (Garrett). ⚠ **Its date is the check's log, not written here**: `grep ' registry-token ' ~/cron-jobs/cron.log \| tail -1`. Renewing: below. **Checked weekly since 2026-09-16** — `check-registry-token.sh` logs the expiry date and alarms 14 days ahead (§6) | `kamal deploy` → **`denied: denied`** at docker login |
| **`SHOPIFY_WEBHOOK_SECRET`** | `.env.kamal` | No expiry | Webhook HMAC fails closed — **orders stop ingesting** |
| **`SHOPIFY_WEBHOOK_SECRET_FALLBACK`** | `.env.kamal` | Empty when idle | Rotation slot — see below |
| **`SHOPIFY_CLIENT_ID` / `_SECRET`** | `.env.kamal` | — | Shopify API calls fail; stage sync stops — and once feature 9's phase 1 ships, cabinet FULFILMENTS stop, and with them Shopify's shipping emails to customers. The app's permissions: §8 |
| **`AVIS_API_TOKEN`** | `.env.kamal` | No expiry; never rotated | Nightly catalogue sync fails; healthchecks alarms |
| **`ADMIN_BACKWARD_PIN`** | `.env.kamal` | Rotated 2026-07-28 | Backward moves fail closed (correct) |
| **`SUPABASE_SERVICE_ROLE_KEY` / `_JWT_SECRET` / `NEXT_PUBLIC_*`** | `.env.kamal` | — | Everything stops / Realtime fails |
| **`NEXTAUTH_SECRET`** | `.env.kamal` | — | All sessions invalidated — ⚠ **and, since 2026-12-19, every estimate link ever emailed** (each is the email's id and a MAC under this secret, `lib/estimateLinks`; nothing else is stored): the customer's page answers "not available". After a rotation, **Send again** gives a customer a working link |
| `ESTIMATES_URL` (2026-12-19) | `config/deploy.yml` — not secret: `https://estimates.sagewoodandbrass.com` since 2026-12-31 | — | The address NEW estimate links are made with. Which Hosts are the customer's is `lib/customerHost` `CUSTOMER_HOSTS` (2026-12-31): both names, whatever this says |
| **`CRON_SECRET`** | `~/.cron-secret` | — | Every cron route 401s — five today (§7), six once the fulfilment run ships; healthchecks alarms |
| **`QUOTE_WEBHOOK_SECRET`** | `.env.kamal` | Set 2026-09-24 | A speed bump, not a control (below). Empty, the check is skipped and Turnstile still guards |
| **`TURNSTILE_SECRET_KEY`** | `.env.kamal` | No expiry | The quote form answers 503; the page offers the phone number |
| **`TURNSTILE_CLAIMS_SECRET_KEY`** (2026-10-01) | `.env.kamal` | No expiry | The claims form answers 503; the page offers the email route |
| **`HELPSCOUT_APP_ID`**, **`HELPSCOUT_APP_SECRET`** (2026-10-05) | `.env.kamal` | No expiry. The app acts as the Help Scout user who created it, who must stay active — ⚠ and, since 2026-12-19, an administrator (or the account's thread editing on): hiding an earlier estimate email needs it | Claims — and, since 2026-11-24, quote requests; since 2026-12-19 estimate emails and the customers' answers — stay `pending` in the OMS (an estimate shows "Not emailed" with Retry); `helpscout-sync` alarms within the hour; and once phase 2 ships, customer notifications cannot be sent |
| `HELPSCOUT_MAILBOX_ID` (2026-10-05) | `config/deploy.yml` — not secret: `373175`, info@ | — | As above |
| **`UPSTASH_REDIS_REST_URL` / `_TOKEN`** | `.env.kamal` | — | Rate-limit behaviour unverified |

## The webhook secret can now be rotated without downtime

It never had been, because rotating it meant breaking ingestion. Since
2026-08-20 the handler accepts a primary and an optional fallback:

1. Put the CURRENT value in `SHOPIFY_WEBHOOK_SECRET_FALLBACK`, deploy
2. Change `SHOPIFY_WEBHOOK_SECRET` to the new value, deploy
3. Confirm from the logs that nothing reports `verified_by_fallback`
4. Clear the fallback, deploy

Proven on 2026-08-20 during the subscription migration.

## ⚠ Three ways a secret silently does not arrive

All three cost time on 2026-08-20:

1. **Not declared in `config/deploy.yml` under `env.secret`.** The value never
   reaches the container, however correct `.env.kamal` is. **No warning at
   deploy.** `kamal secrets print` will NOT catch it — the value is in the file.
2. **Edited but not redeployed.** Kamal reads `.env.kamal` at deploy time.
3. **Mistyped or partially pasted.** A 45-character value where 64 was expected
   produced no error at all — half the webhook deliveries simply stopped
   verifying.

**The only reliable check, after any secret change:**

```bash
docker exec "$(docker ps -q --filter label=service=cabinet-orders | head -1)" \
  sh -c 'echo "${#SHOPIFY_WEBHOOK_SECRET}"'
```

Lengths, never values. Check BEFORE deploying too:

```bash
awk -F= '/^SOME_KEY=/{print length($2)}' .env.kamal
```

**The safe direction:** declared in `deploy.yml` but MISSING from
`.kamal/secrets` fails loudly with `Kamal::ConfigurationError`.

**Both public write endpoints are guarded by Cloudflare Turnstile** — the quote
form since 2026-09-24, the claims form since 2026-10-01 — verified server-side
by `lib/turnstile.ts` before anything is written or stored. Each form has its
OWN widget and secret, so a token solved on one fails on the other:
`TURNSTILE_SECRET_KEY` and `TURNSTILE_CLAIMS_SECRET_KEY`, in `.env.kamal` like
every other value; the SITE keys are public and live in the storefront's Liquid.
The claims check also requires the token's action, `claim`, and a storefront
hostname.

**Both answer within seconds, and never save twice** (2026-11-04, feature 12;
`lib/publicForms`). The answer comes once the submission is SAVED, inside one
20 s budget — under kamal-proxy's 30 s, which otherwise answers 504 with no
CORS — and the files follow it, each upload retried three times. A file still
not stored is named on the quote's trail or in the claim's Help Scout note —
and, since 2026-11-24, in the quote's Help Scout note too — and
support asks the customer. A `submission_id` already saved — or twenty at once
— is answered 201 `duplicate: true` with the reference already issued; a save
that runs long answers 503 `try_again`, which both forms retry once with the
same id. ⚠ A restart mid-upload (a deploy) loses that upload — accepted
(Garrett, 2026-11-04).

⚠ **`QUOTE_WEBHOOK_SECRET` is NOT a control.** Its value sits in JavaScript on a
public page, so it authenticates nobody — it is a speed bump that stops casual
posting, and it is kept for that. It was also EMPTY in production until
2026-09-24, and the check is written `if (secret)`, so the endpoint accepted
anything at all. Found by the website team, not by us. The Turnstile check
refuses when its own key is missing rather than skipping itself.

## ⚠ `.kamal/secrets` is a LOADER, not a secret store

Every line is a command substitution that reads one value out of `.env.kamal`:

```
KAMAL_REGISTRY_PASSWORD=$(grep '^KAMAL_REGISTRY_PASSWORD=' .env.kamal | cut -d '=' -f 2-)
```

Which is why:

- **It is tracked in git ON PURPOSE**, and holds no values on any commit —
  checked across all of them on 2026-09-16. `.env.kamal` is the file with the
  values, and it is gitignored. Tracking the loader is what let
  `git reset --hard` recover the 2026-08-03 config damage. **Do not untrack
  it.** It was untracked on 2026-09-16 on a mistaken "secrets are in git"
  reading, and put back the same evening.
- **A line must keep that form.** Replacing one with a literal, or with a bare
  `$KAMAL_REGISTRY_PASSWORD` that nothing exports, breaks that one value and
  nothing else — the other nineteen keep working, so the failure looks like a
  credential problem rather than an edit. Both happened on 2026-09-16.
- **A new secret needs the line here AND the value in `.env.kamal` AND the
  name in `config/deploy.yml`.** Three places; §5 above lists what each one
  failing looks like.

**Check resolution before deploying, after any change to either file:**

```bash
kamal secrets print 2>&1 | awk -F= '/^[A-Z_]+=/ { v=substr($0, index($0,"=")+1); print (v=="" ? "EMPTY " : "set   ") $1 }'
```

Names and set/empty, never values. Only `SHOPIFY_WEBHOOK_SECRET_FALLBACK` is
empty by design (`TEAMS_WEBHOOK_URL` was too, until it was set 2026-10-21). (`QUOTE_WEBHOOK_SECRET` was listed here
until 2026-10-01; it has been set since 2026-09-24.) This is the
check that would have caught both of 2026-09-16's failed deploys before they ran.

## Renewing the GHCR token (proven 2026-11-03)

On GitHub, as **JKCabinets**: Settings → Developer settings → Personal access
tokens → Tokens (classic) → Generate new token (classic); scope
`write:packages` (it selects `read:packages`); the expiry chosen. Then **on the
box**, in an ssh session:

```bash
cd ~/cabinet-orders \
  && grep ' registry-token ' ~/cron-jobs/cron.log | tail -3 \
  && { test "$(grep -c '^KAMAL_REGISTRY_PASSWORD=' .env.kamal)" = 1 || { echo "NOT EXACTLY ONE KAMAL_REGISTRY_PASSWORD LINE"; false; }; } \
  && read -rsp 'New GHCR token (hidden): ' T && echo \
  && { [[ ${#T} -eq 40 && $T == ghp_* ]] || { echo "NOT A 40-CHARACTER ghp_ TOKEN (length ${#T})"; false; }; } \
  && printf '%s' "$T" | docker login ghcr.io -u JKCabinets --password-stdin \
  && printf '%s' "$T" | python3 -c '
import os, re, sys
p, t = ".env.kamal", sys.stdin.read()
s = open(p).read()
pat = re.compile(r"(?m)^KAMAL_REGISTRY_PASSWORD=.*$")
assert len(pat.findall(s)) == 1, "not exactly one KAMAL_REGISTRY_PASSWORD line"
fd = os.open(p + ".new", os.O_WRONLY | os.O_CREAT | os.O_EXCL, os.stat(p).st_mode & 0o777)
with os.fdopen(fd, "w") as f:
    f.write(pat.sub(lambda m: "KAMAL_REGISTRY_PASSWORD=" + t, s))
os.replace(p + ".new", p)
print("REPLACED")' \
  && { ~/cron-jobs/check-registry-token.sh; echo "check rc=$?"; tail -1 ~/cron-jobs/cron.log; } \
  || echo "STOPPED -- nothing after the failing step ran"; unset T
```

It shows the check's recent log lines; reads the token without echoing it;
refuses anything but a 40-character `ghp_` token (the partial paste of §5's
third failure); has GHCR accept it with `docker login` BEFORE writing; replaces
the one line in `.env.kamal` in place (its mode and every other line kept);
then runs the check, which turns healthchecks.io green. Expect `Login
Succeeded`, `REPLACED`, `check rc=0` and a log line with the new expiry — then
write the day it was renewed in the table above (the expiry is the log's), and
re-copy `.env.kamal` to the laptop (`RECOVERY.md`, "Keeping the copies off the
box current"; since 2026-11-23 — the laptop's copy is the only one off the
box). No
deploy is needed; Kamal reads the file at the next one. Proven 2026-11-03 on a
stand-in home (a good token, a partial paste, a duplicate line, a refused
login: each failure stops with a message and leaves the file byte-identical),
then used live.

## Reading a failed deploy

- **`Get "https://ghcr.io/v2/": EOF`** — transient. Retry.
- **`denied: denied`** — the GHCR credential is expired, revoked, or the
  account lost write access to the package. Replace the token in `.env.kamal`,
  then `printf '%s' "$TOKEN" | docker login ghcr.io -u JKCabinets
  --password-stdin` to confirm GHCR accepts it before deploying. Classic PAT
  with `write:packages` and `read:packages`; fine-grained tokens are unreliable
  against GHCR.
- **`flag needs an argument: 'p' in -p`** — the credential resolved to EMPTY.
  The token is fine; the LOADER LINE is broken. See the loader section above.
- **`Kamal::ConfigurationError`** — a declared secret is missing.
- ⚠ **`grep -c 'ERROR (SSHKit'` reports ZERO on a config error.** Use
  **`grep -cE 'ERROR \('`**.
- **`"Finished all"` prints on aborts.**

---

# 6. Monitoring and alerting

**healthchecks.io**, free tier, deliberately **off-box** so a box outage cannot
silence its own alarm. Email alerting, verified.

**Alerts reach Teams and email** (2026-10-21). healthchecks.io has two
integrations, each on every check — EIGHT from item 5 part 2's deploy:
`cabinet-fulfilment` since 2026-11-02 (its two integrations CONFIRMED by Garrett
2026-11-03 — this said "NOT YET CONFIRMED"), `sync-shopify-catalog` since
2026-11-04 (created 2026-11-05; its two integrations CONFIRMED by Garrett
2026-11-10 — this said "NOT YET CONFIRMED"); a check without them fails silently: **"OMS Health"** — its own Microsoft
Teams integration, through a Teams workflow made from the template "Send
webhook alerts to a channel" and never edited — and **"OMS Health Email"**, to
garrett@jkcabinets2you.com. A Teams alert is a card naming the check and its
state ("teams-digest" is DOWN …), with its period, pings, last ping and a "View
in Healthchecks.io" button. ⚠ It used to go through a Power Automate flow, "OMS
Health Webhook", edited to post FIXED text whatever it received — so an alert
could not say which job changed, and when the digest was pointed at it by
mistake, the digest came out as false "a job changed state" alerts. That flow
is turned off, not deleted. Ping-URL map at
`~/cron-jobs/healthchecks.map` (mode 600, not in git). ⚠ **But `cron.log` holds
four checks' ping ids** (found 2026-11-17): a `/fail` ping that cannot be sent
is logged with only `/fail` cut from its target (`run-cron.sh` line 157) — 33
lines from the IP block of 2026-11-05, for `helpscout-sync`, `webhook-health`,
`teams-digest` and `cabinet-fulfilment`. An id lets anyone ping its check green.
✅ **RESOLVED 2026-11-23** (item 6 bundle 2, `0a80482`;
`SESSION-HANDOFF-2026-11-06.md` §6.15): the line now reads `ping_failed
http=… ping=success|fail` — the endpoint names the check — and the 33 ids were
overwritten in place with `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`, the same
length, so no appended line was lost; `cron.log` holds no id-shaped string.
The four checks were not replaced: the ids left the box only in the logs
uploaded to two sessions (11-06, 11-17), private, in a sandbox since reset.

**The registry token is watched weekly** (2026-09-16):
`~/cron-jobs/check-registry-token.sh`, Mondays 15:00 UTC, one call to the GitHub
API with the token from `.env.kamal`. It fails when the token is rejected, has
lost `write:packages`, or expires within 14 days, and logs every run to
`cron.log` with the expiry date — so the date is written down without anyone
having to remember it. It pings the map entry keyed `registry-token`. The token
is passed to curl on stdin, never on its command line, and never logged.

⚠ **CORRECTION (2026-08-20).** Earlier documents said Teams alerting was
"blocked by the tenant". That was wrong. Teams worked at one point and was
**retired during migration cleanup** — it is not blocked, and a channel and
webhook can be recreated whenever wanted. The stale note would have sent
someone hunting for a restriction that does not exist. ⚠ SUPERSEDED 2026-10-21:
Teams alerting is live again — see "Alerts reach Teams and email" above.

**Six checks**, one per cron job (`registry-token` since 2026-09-16,
`helpscout-sync` since 2026-10-05). ⚠ **SEVEN from the phase 1 deploy:**
`cabinet-fulfilment` (2026-11-02), daily `0 15 * * *` UTC; its ping URL in
`~/cron-jobs/healthchecks.map` keyed `/api/cron/cabinet-fulfilment`; its own
health row, "Shopify fulfilment". The account held thirteen until 2026-10-20,
when Garrett deleted the seven strays — each with a 365-day period, so they
reported "up" forever whatever happened. Six remained, all real. ⚠ **EIGHT from
item 5 part 2's deploy:** `sync-shopify-catalog` (2026-11-04), daily `0 10 * * *`
UTC; its ping URL keyed `/api/cron/sync-shopify-catalog`; in the "Catalog sync"
row beside the Avis check (Garrett).

The in-app health panel groups every check into a named row (2026-10-20):
Shopify ingest, Catalog sync (the Avis and, since 2026-11-04, the Shopify
catalogue syncs), Scheduled jobs, Shopify fulfilment (since 2026-11-02 — this
list lacked it), Claims to Help Scout ("Claims and quotes to Help Scout" since
2026-11-24), and
**Deploys** (`registry-token`). The list that ignored the seven strays by name
(`IGNORED_CHECKS`) went with them; a genuinely NEW check, ungrouped, lands in
"Other checks", as it should.

| Check | Watches |
|---|---|
| `sync-avis-catalog` | Nightly Avis reconciliation |
| **`sync-shopify-catalog`** | **The Shopify catalogue** (item 5 part 2, from its deploy) — daily 10:00 UTC; fails when Shopify refuses, is not read whole within 15 s, or answers an id that is not numeric, or the table cannot be written — nothing is written unless the whole catalogue was read |
| `production-complete` | In production → At cross dock |
| `teams-digest` | Posts the morning briefing card to Teams — enabled 2026-10-21 |
| **`jk-webhook-health`** | **Shopify ingestion** — added 2026-08-20; skips cancelled orders since 2026-10-13; a refused Shopify answer is red since 2026-11-05 (item 5 part 4 — it read as "no orders", green); since 2026-11-30 also asks Shopify for every fraud verdict still waiting, and is red on a purchase with none two hours after it arrived — it stays held — until someone acknowledges the hold on the order (still asked, no longer red) |
| **`helpscout-sync`** | **Website claims reaching Help Scout**, every 15 minutes; fails when a claim is unsent after four attempts; since 2026-10-07 also sends a claim's progress notes, and fails when one is unsent after four attempts; since 2026-11-24 also website quote requests, and fails when one is unsent after four attempts or the pending ones cannot be read; since 2026-12-19 also estimate emails, the customers' answers from the estimate page and the hiding of earlier estimate emails, each failing it after four attempts — added 2026-10-05. The dashboard's row: "Claims, quotes and estimates to Help Scout" |
| **`registry-token`** | **The GHCR registry token** — Mondays 15:00 UTC, `check-registry-token.sh`; fails 14 days before it expires |
| **`cabinet-fulfilment`** | **Cabinet lines marked shipped in Shopify** (feature 9 phase 1, from its deploy) — daily 15:00 UTC; fails when Shopify refuses or cannot be read, a line cannot be found, a skip cannot be recorded, or the run runs out of time |

**When `sync-shopify-catalog` goes red on a 15 s read** (first 2026-11-17,
`SESSION-HANDOFF-2026-11-06.md` §6.4): nothing was written — the read is whole
before any write — and the run does not try again on its own. Run it by hand on
the box, `~/cron-jobs/run-cron.sh /api/cron/sync-shopify-catalog`: it writes
what the daily run would, logs its answer to `cron.log` and pings the check. On
2026-11-17 three runs took 9.0–10.1 s each, whole (the read inside that; 7.7 s
measured 2026-11-04).

## The ingestion check reconciles; it does not heartbeat

Its FIRST version asked "do the webhook subscriptions exist?" That was the
wrong question and it was wrong in **both directions** — it reported green
while ingestion was completely dead, and would have reported red forever once
the old subscriptions were removed.

It now asks Shopify for its ten most recent orders and confirms the OMS has
them. That catches a deleted webhook, a secret mismatch, a handler returning
500, and a Shopify delivery outage — all of which end the same way.

It stays quiet before launch because it only alarms on orders Shopify says
exist. ⚠ Every test order was deleted 2026-11-16 (Garrett): since 22:20 UTC that
day it answers 0 orders and 0 purchases, "no orders in Shopify to reconcile" —
the store's state, not a fault (`SESSION-HANDOFF-2026-11-06.md` §6.5). Orders newer than `WEBHOOK_RECONCILE_GRACE_MINUTES` (default 15) are
ignored as possibly in flight.

**Verified in both directions on real incidents on 2026-08-20**: it caught a
genuinely missed order (#1038) that neither of us knew about, and returned to
green when resolved.

`run-cron.sh` now captures response bodies on failure, so `cron.log` carries
the reason — previously `curl -f` discarded it and logged only `error: 500`.

## Still not monitored

- ✅ ~~**Deletions in Shopify.**~~ **MONITORED SINCE 2026-10-19** (item 10):
  `webhook-health` also asks Shopify about every purchase the OMS holds,
  removes one Shopify no longer has (one that claims refer to is kept, marked
  and archived) and goes red naming it; more than one gone in a run removes
  none. This entry read "reconciles in one direction only … Deletions depend
  entirely on the webhook arriving".
- **Refunds.** `payment_status` updates within seconds and blocks forward
  movement — including the overnight production run, since 2026-09-16 — and a
  held order shows in the work queue as "Refund acknowledgment required".
  Nothing alerts outside the app. Worth revisiting once order volume is real.
- Email send failures (once notifications exist)
- Credential expiry — all of §5
- (The `jk-sku-builder` application: retiring, 2026-10-28 — §3.)
- Anything in the storefront

---

# 7. Scheduled jobs

| UTC | Phoenix | Job | What it does |
|---|---|---|---|
| 07:30 daily | 12:30am | `sync-avis-catalog` | Reconciles the option catalogue. Never writes a SKU code, never deletes, refuses an empty catalogue. |
| 08:00 daily | 1:00am | `production-complete` | In production → At cross dock once the ship-from-factory date passes. Sole owner of that transition. |
| 10:00 daily | 3:00am | `sync-shopify-catalog` | Item 5 part 2 (2026-11-04, from its deploy): every variant Shopify has, read whole over GraphQL before anything is written; the rest marked removed, the colours judged — what the admin page's "Sync SKUs" runs. Catches a product deleted in Shopify: no deletion webhook is subscribed. Before cabinet-fulfilment, whose vendor lookups read the catalogue. |
| 14:00 weekdays | 7:00am | `teams-digest` | Posts the morning briefing card to Teams — see below |
| **hourly at :20** | | **`webhook-health`** | **Reconciles Shopify's orders against the OMS, both ways** — since 2026-10-19 also every held purchase against Shopify; since 2026-11-30 Shopify's fraud verdict for every purchase still waiting on one |
| every 15 min | | `helpscout-sync` | Website claims, and each claim's progress notes, to Help Scout (§6); website quote requests too, since 2026-11-24; estimate emails, the customers' answers and the hides, since 2026-12-19 |
| 15:00 Mondays | 8:00am | `check-registry-token.sh` | The registry token: alarms 14 days before it expires (§6). A script, not a route |
| 15:00 daily | 8:00am | `cabinet-fulfilment` | Feature 9 phase 1 (built 2026-11-02, from its deploy): marks each vendor's cabinet lines fulfilled in Shopify on their ship date, and each backordered line on its own, so Shopify emails the customer. After production-complete. |

⚠ **The cron scripts are in the repo** (item 65, 2026-11-02): `scripts/cron/`
holds `run-cron.sh`, `check-registry-token.sh` and the crontab as they stand.
The copies cron RUNS are still on the box (`~/cron-jobs/`, `crontab -l`); every
deploy chain diffs them against the repo. `healthchecks.map` is never
committed.

**`teams-digest` posts** since 2026-10-21 ("Sagewood & Brass — Morning briefing":
totals, each type, an "Open the SLA page" button); until then
`TEAMS_WEBHOOK_URL` was empty and it posted nothing. It uses the same SLA rules as the app and reports
**by type** rather than by stage, because 23 stages across five flows would be a
wall nobody reads.

⚠ **IT COVERED ONLY FOUR OF THE FIVE TYPES until 2026-08-26.** `CATEGORIES` was
a hardcoded list written when there were four; hardware shipped on 2026-08-25
and the list did not change, so hardware rows were loaded, dropped from every
category row, and **still counted in the headline total** — a digest whose
number would not have matched the sum of its own table, with nothing to error
about. The list now derives from `ORDER_TYPES` and the total is summed from the
rows. Inert while the webhook URL is empty; wrong the moment it is set.

It sends even when everything is on track — a digest that only arrives with bad
news is indistinguishable from one that has silently stopped working.

⚠ **The SLA clock and the digest schedule do not line up.** The clock runs
wall-clock hours including weekends; the digest runs weekdays only. An order
arriving Friday 5pm passes the 24h soft threshold on Saturday afternoon and
hard-breaches on Sunday afternoon with nobody working, and first appears in a
digest at **Monday 07:00 Phoenix**. Either the clock should respect business
days or the digest should run at weekends. Currently neither does. ⚠ DECIDED
2026-10-20 (Garrett): as intended. The clock measures how long an order has
been in the system, and a Friday order that was missed SHOULD read urgent on
Monday; the customer never sees it. The digest stays on weekdays.

**How it is set up (2026-10-21).** The Teams workflow **"OMS Daily Digest"**,
made from the template "Send webhook alerts to a channel" and never edited — it
posts the card it is sent. Its URL is `TEAMS_WEBHOOK_URL` in `.env.kamal`, which
`.kamal/secrets` reads; a redeploy picks a change up. ⚠ Never the health-alert
workflow: one that posts fixed text turns the digest into false alerts. Office
365 connectors ("Incoming Webhook") stopped working in May 2026; Workflows is
the only way now. The digest posts through `postTeamsCard` (`lib/teamsCard`),
which allows only Microsoft hosts; a refusal lands in `cron.log` with Teams'
reason.

---

# 8. Third-party configuration

## Microsoft 365 / Graph — set up 2026-08-18

⚠ **NOT THE NOTIFICATION CHANNEL (decided 2026-10-29).** Customer
notifications go through Help Scout, one conversation per purchase, whose
credentials are already on the box — see `docs/SESSION-HANDOFF-2026-10-29.md`
§4. This app and its secret stay unused; nothing on the box signs in with it.

Outbound transactional email via **Graph, app-only auth**, from the
**`no-reply@jkcabinets2you.com`** shared mailbox (free — no licence).

- App registration: single tenant, no redirect URI (a daemon)
- `Mail.Send` as an **Application** permission, admin consent granted
- Client secret created — **expires 17 August 2028** (recorded 2026-10-21, from
  Entra). App **"JK Cabinets OMS — transactional email"**, client ID
  `e8560b8d-6d3c-4547-8c2e-d01eb2986069`. To renew: a new secret on the same app
  (Certificates & secrets), into `.env.kamal` once Graph is built, redeploy,
  then delete the old secret. Whether anything besides the OMS signs in with
  this app can be read in Entra's service-principal sign-in log — not checked;
  optional.
- **`New-ApplicationAccessPolicy`** scoping the app to a mail-enabled security
  group, `oms-email-senders@jkcabinets2you.com`, containing only No-Reply

That last step is not optional: Microsoft describes app-only `Mail.Send` as
"Send mail as any user", and it is exactly that until scoped.

**Gotcha:** `PolicyScopeGroupId` will **not** accept a shared mailbox directly.
It needs a mail-enabled security group. The error is *"The identity of the
policy scope is not a security principal."* Propagation can take 30 minutes.

## Shopify webhooks

⚠ **App-created subscriptions do NOT appear in Shopify admin → Settings →
Notifications.** That page shows only admin-created ones. The two sets are
managed independently and both can deliver the same event.

**This single fact cost most of a day on 2026-08-19–20** — see §9.

The OMS now owns all five subscriptions, created through
`POST /api/shopify/webhooks` and visible at `GET /api/shopify/webhooks`. That
endpoint is the only reliable view. ⚠ **A SIXTH SINCE 2026-11-30 (item 7b):**
`orders/risk_assessment_changed`, the signal to read Shopify's fraud verdict.
After that deploy, signed in as an admin, run in the browser console on the OMS
`fetch("/api/shopify/webhooks", {method: "POST"}).then(r => r.json()).then(console.log)`
once: it creates what is missing and leaves the five standing (`alreadyExists`).

⚠ **A delivery has five seconds** (Shopify's documentation, checked 2026-11-04):
one not answered with a 2xx in time fails; a failed one is retried 8 times over
4 hours, each retry carrying the ORIGINAL payload; a subscription whose failures
persist is removed — ours are shop-specific, so it stays removed until `POST
/api/shopify/webhooks` creates it again. So the handler answers 500 only for a
failure that can pass. **`products/update` reads the product from Shopify**
(item 5 part 2), not its payload, within 3 s: a failed read writes nothing and
logs `product_read_failed` (500); a product Shopify says does not exist has its
variants marked removed, `product_gone` (200); one with no variants marks
nothing, `product_no_variants` (200) — all three in `webhook_events`.

⚠ **The payloads' API version is the APP's setting, not the code's** (Shopify:
a subscription's version is "inherited from the app"; "you can't specify it
per subscription"). The OMS's own calls use `lib/shopify`'s one version —
`2026-10` since item 5 part 4 — while the webhooks deliver in the version set
for the app in Shopify — in the Dev Dashboard, the app's Versions → Webhooks
API Version: `2026-10` since 2026-11-05 (4c; it was `2026-04`).
`GET /api/shopify/webhooks`
lists each subscription's `apiVersion`. Moving it is a step of its own: the
handler is read against that version's payloads first.

- ⚠ **The shipping confirmation — CORRECTED 2026-10-29.** This said
  "Fulfilment notification: TURNED OFF. The OMS will own everything after the
  order confirmation." The website team (2026-10-29): Shopify sends its
  shipping confirmation when an order is marked fulfilled; its template picks
  its version by the shipment ("Your cabinets have shipped") and hides
  tracking on cabinets; samples get it when their label is bought. Feature 9
  relies on it — the OMS will mark cabinet lines fulfilled. ⚠ **CORRECTED
  2026-11-09 (the website team): Shopify has NO on/off switch for it** — it
  is sent whenever a fulfilment is created with the customer notified; the
  template picks the cabinets version by the product's vendor (Waypoint, HCI,
  J&K) and never shows tracking or the Shop app button. (This said "Verify it
  is ON (Settings → Notifications) before phase 1 goes live.") Seen live
  2026-11-02; on a mixed order it lists only the lines that ship (Garrett).
- ⚠ **The run needs Shopify's fulfilment WRITE scope** (2026-11-02):
  `fulfillmentCreate` requires `write_merchant_managed_fulfillment_orders` (or
  `write_assigned_…` / `write_third_party_…`). The #1067 read proved the READ
  scope only. Check the app's Admin API scopes before phase 1 goes live. The
  run sends `notifyCustomer: true` (Shopify's default is false) and never an
  empty line list (that fulfils a whole fulfilment order).
- ⚠ **Estimates ask Shopify about a customer's tags** (2026-12-17, item 18):
  the measuring credit is never applied to a customer tagged
  `no-measure-credit`, and that needs the app's **`read_customers`**
  permission — not among those recorded on 2026-10-29 (`read_inventory`,
  `read_products`, `write_orders`, `write_merchant_managed_fulfillment_orders`).
  Without it Shopify refuses the question, and the credit is refused with
  "Shopify did not answer…" — no answer, not applied (the design).
  ⚠ **Granted 2026-12-17:** the app's version `cabinet-orders-sync-7` in the
  Dev Dashboard (version 6's settings, `read_customers` added), released and
  accepted in the store by Garrett (Settings → Apps → Cabinet Orders Sync:
  Customers granted). From part 1b it also tells a trade account — a
  Company's contact in Shopify — and its tier. ⚠ **The tier is the B2B
  MARKET's, not the location's:** the store assigns its "Trade 5%" and "Trade
  10%" catalogs through markets of those names (found 2026-12-17: a company
  location's own catalogs are empty), so reading it needs **`read_markets`** —
  granted the same day: version `cabinet-orders-sync-8` (version 7 and
  `read_markets`), released and accepted in the store (its consent appears only
  when the app is opened: Apps → Cabinet Orders Sync → Update). The probe then
  read both markets, one company location each. Scopes now: `read_customers`,
  `read_inventory`, `read_markets`, `read_merchant_managed_fulfillment_orders`,
  `write_merchant_managed_fulfillment_orders`, `read_orders`, `write_orders`,
  `read_products`. A permission is added this way: a new version in the Dev
  Dashboard, then accepted in the store, then the scopes check on the box.
- Shopify still sends the **order confirmation** — tied to checkout, keep it.
- Point the store's customer-facing email at Help Scout so replies land there
  — ✓ DONE per the website team (2026-10-29): the sender is `info@`, Help
  Scout's mailbox. Garrett to confirm in Shopify (Settings → Notifications →
  Sender email).
- **Shopify's sender stays `info@`** (website team, 2026-10-29): the order
  confirmation tells customers to reply, and Help Scout's mailbox (373175) is
  `info@`. A plan to move Shopify's emails to `no-reply@` conflicts with this.

## Help Scout — chosen 2026-08-18

**Standard, 1 user, trial to Sep 1.** Channels: **Email, Live Chat, Help
Center**. SMS, WhatsApp and Social deliberately skipped — an unwatched channel
is worse than an absent one.

**Chosen for continuity, not volume.** A shared mailbox copes with ~50
emails/month; what it cannot do is tell you who is already replying.

**Gorgias was rejected**: its Shopify integration surfaces *Shopify* order
data, and customers ask about production dates and cross-dock — OMS data
Shopify never sees.

**Do not sync OMS orders into the helpdesk.** The seam is a read-only lookup
endpoint, called live.

Note "Powered by Help Scout" appears on the Beacon widget on Standard;
removing it needs Plus, as do custom sidebar apps.

---

# 9. Incident history

**⚠ Deletion webhook reported success while deleting nothing (2026-09-15).**
SHO-1051 was deleted in Shopify, and the handler logged
`{"outcome":"removed","groups":2}` on `orders/cancelled` AND again on
`orders/delete` — twice — while the rows stayed. Six `.delete()` calls
discarded their errors and the success log ran unconditionally, so Shopify
got a 200 and never retried.

The blocker was `orders.about_order_id → orders`, one of the two `NO ACTION`
foreign keys on these tables (the other, `orders.project_id → projects`): a
warranty claim about `SHO-1051-CAB`. A
claim is standalone, so it is never among the group ids being deleted and
never gets cleared; Postgres rejected the orders delete and the projects
delete failed behind it.

⚠ **A stale comment sent the investigation to the wrong table first.** It
claimed every foreign key on those tables was `NO ACTION`; they are all
`CASCADE`. → **Produced three things:** every delete checks its error and
returns 500 so Shopify retries; a deletion blocked by a warranty claim is
**refused and named** rather than resolved, because a claim is evidence and
should outlive the purchase record; and `webhook_events`, so the next one is
diagnosable after a deploy.

⚠ **Nothing reconciles deletions.** `webhook-health` catches orders Shopify
has that the OMS lacks. The reverse — a row we hold that Shopify deleted —
is invisible to it, because a poll of current orders never notices an
absence. Deletions depend entirely on the webhook arriving.
(⚠ True when written. Since 2026-10-19 the hourly check reconciles deletions
too — §6.)

**⚠ An order vanished from one list and not another (2026-09-15).**
SHO-1052 was archived as a project AND as two individual groups, then
restored as a project. The projects hub reads `projects.archived`; the
cabinet-orders list reads `orders.archived`. Restoring cleared only the
first, so the order showed in one place and not the other, with the activity
trail asserting "Project restored" on both groups. Fixed by hand:
`update orders set archived = false where project_id = 'SHO-1052';`
→ **Produced the rule that a project is the only truth for archiving** —
§10, enforced the next day.

**⚠ `projects` readable and writable by the public anon key (2026-08-25 →
2026-09-01).** `projects` was the only table in the database with RLS
disabled. Supabase's default privileges grant ALL to `anon` on new tables in
the public schema, and RLS is what normally makes that harmless — so the grants
stood alone: SELECT, INSERT, UPDATE, DELETE, TRUNCATE. The key is
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, which **ships in the client bundle on every
page load, including the login page**; it is public by design, and RLS and
grants are the controls.

Exposed: customer email, phone, ship-to address, name and every price on the
table. PostgREST honours `limit` and `offset`, so the exposure was the whole
table, and it was **not read-only** — PostgREST exposes DELETE and a filter such
as `?id=neq.__none__` matches every row.

Found by asking what a public route's boundary actually was, not by an alarm.
Supabase's own linter had it as the single ERROR-level finding in the database.
`projects` is also **the only table created outside `migrations/`** — made by
hand when the project model landed 2026-08-25, while every table that went
through a migration got RLS. That is one fact, not two.

Closed by `migrations/2026-09-01-projects-rls.sql`: RLS and four policies in
one transaction, mirroring `orders`. ⚠ **The SQL editor cannot verify this** —
it runs as `postgres` and bypasses RLS. The only check that means anything is a
request with the anon key from outside, which now returns `200 []`.

→ **Produced the rule that a new table gets RLS in the same transaction as its
`create table`, before a row exists.** The window between the two is the whole
vulnerability. → **And the argument for the schema living in the repo:** the
database still cannot be rebuilt from git.

⚠ **The Supabase API logs have not been reviewed** for `anon` reads of
`/rest/v1/projects` during the window. Bots do sweep for exposed Supabase
projects using keys scraped from JS bundles. Probably nothing, given the store
is password protected — "probably" is doing work in that sentence.

**64-day cron outage (2026-05-21 → 2026-07-24).** All three crons dead, 175
silent failures. `run-cron.sh` had a hardcoded `sslip.io` hostname orphaned by
the domain cutover. Unnoticed because a duplicate code path was doing the stage
advance anyway. → **Produced the off-box dead-man's switch.**

**Shopify tag overwrite.** Stage sync replaced the entire tag list, wiping
vendor tags, in three write paths. Fixed via one shared `mergeTags`.
**Historical damage not repaired.** → **Produced the "one implementation, never
copies" rule.**

**Vercel zombie.** An old deployment still live, sharing the production
database, running stale code. Retired 2026-07-28.

**Quote form silently broken.** `QUOTE_WEBHOOK_SECRET` got set during the Kamal
cutover, activating a check the browser-posted form never satisfied.
→ **Produced the "`.kamal/secrets` fails open" warning.**

**Supabase resize (2026-07-29).** Nano → micro, 1m59s of orderly downtime. Not
a fault.

**GHCR token expiry (2026-08-18).** Deploy failed `denied: denied` while
`git push` succeeded. → **Produced §5.**

**Unrelated-session config damage (2026-08-03).** Another chat regenerated
`.kamal/secrets` and `config/deploy.yml` from a stale paste, silently dropping
four keys and breaking `NEXTAUTH_URL`. Nothing deployed; `git reset --hard`
recovered it. → **Produced the rule that config is patched by anchor, never
regenerated.**

**`orders_type_check` (2026-08-19).** Alternate Orders widened the TypeScript
union across three phases; nothing widened the database CHECK. Invisible for
three weeks because nothing inserted a `custom` or `sample` row until phase 3
tried — then both halves 500'd. → **A widened union is not a widened column,
and the test that catches it is inserting a row, not compiling.**

**⚠ Ingestion outage (2026-08-19 → 2026-08-20).** The longest and most
instructive.

`GET /api/shopify/webhooks` returned zero subscriptions. That was read as "no
webhooks exist" and five were registered through the API. In fact **five
admin-created webhooks existed and were doing all the work** — they simply are
not visible to that endpoint.

The five new ones failed HMAC on every delivery, because Shopify signs
app-created subscriptions with the app's **client secret** while admin-created
ones use the **store webhook secret**. Nothing surfaced this until webhook
outcome logging was added the following morning.

Then, while testing the health check, the admin `orders/create` webhook was
deleted — **and ingestion stopped completely**, because it was the only working
path. One order (#1038) was lost. Restoring it fixed ingestion immediately.

**Resolved by migrating properly:** dual-secret verification, swap the primary
to the client secret, delete the admin webhooks, drop the fallback. The OMS now
owns its webhooks, and `GET /api/shopify/webhooks` finally tells the whole
truth.

**Three things this produced:** webhook outcome logging; the reconciliation
health check; and the knowledge that Shopify's admin UI hides app-created
subscriptions.

**GHCR token expiry, second time (2026-09-16).** `kamal deploy` failed at
`docker login` with `denied: denied`, exactly as on 2026-08-18: nothing built,
nothing pushed, production untouched. Replacing the token took minutes; what
cost an hour was the diagnosis around it. `.kamal/secrets` was read as holding
secrets because it was tracked in git, and untracked — but it is a loader whose
lines fetch from `.env.kamal`, and it has never held a value on any commit, so
nothing was ever exposed and no rotation was needed. Two rewrites of the
registry line then broke it twice: first a literal token in a references-only
file, then a bare `$KAMAL_REGISTRY_PASSWORD` that nothing exports, which
produced `flag needs an argument: 'p'`. Restored with
`git checkout 0424889 -- .kamal/secrets`. → **Produced the loader section in
§5, the two new deploy symptoms, and the rule that `kamal secrets print` is
checked before any deploy that follows a secrets change.**

**⚠ Six-day monitoring outage (2026-08-20 → 2026-08-26).** Three healthchecks.io
ping URLs were pasted carrying angle brackets — `<https://hc-ping.com/uuid>` —
which are invalid in a URL, so every ping returned **HTTP 400** and
`curl … || true` discarded it. **For six days the dead-man's switch was dead.**
The jobs ran, cron logged `rc=0`, the container logged success; the only symptom
was a stale timestamp on a dashboard nobody had reason to open.
`jk-webhook-health` kept working because it was added separately, without the
brackets, which made it look like a scheduling fault for the first half hour.
Found with `od -c` — every readable view showed something plausible, a length
check reported 57 characters instead of 56 without saying which URL, and the
assumed culprit, a Windows line ending, was wrong. →
**Produced two rules:** validate the ping URL shape before pinging, and log a
non-2xx ping. **The job's exit status stays untouched by either** — monitoring
must never break the thing it monitors.

---

# 10. Decisions and why

**One `orders` table with a `type` discriminator**, not separate tables — the
warranty flow already worked this way and separate tables meant a union query
for every list, count and metric.

**~~Samples reuse the standard stage names.~~ REVERSED 2026-08-25.** They did,
and that sharing was load-bearing — it gave them backward-move detection, date
clearing and the tag merge for free.

"Entered" was renamed **"Shipped"**, because that is the word a customer
tracking an order sees; "entered" describes our bookkeeping. Samples now run
`New → Shipped → Delivered` with their own ordering array, and
`FLOW_BY_TYPE.sample` still reports `"order"` deliberately so they keep clearing
the delivery date on a reversal — the calendar reads it.

**Hardware was added 2026-08-25**: `New → Ordered → Shipped → Delivered`,
drop-ship from the manufacturer via UPS. ⚠ **A tracking number is what moves a
sample or hardware group to "Shipped"** — not a button. Cabinets travel by
freight and never have one.

**Samples get their own page**, reversed mid-discussion once volume was
clarified: if samples are the highest-volume type, mixing them in buries the
cabinet orders that carry the money.

**Custom orders do not sync to Shopify.** A quote request IS a custom order at
stage New — the Custom Orders page filtered to New already is the triage queue,
so no staging table is needed for quotes (unlike claims).

**SLA: 24h/48h, but two stages measure missing data rather than elapsed time.**
An order can legitimately sit in production for 42 days; what is never
legitimate is sitting there with no dates, because then nothing can advance it.

**New measures from the order date**, so a bounced order cannot look newer than
it is.

**Every override needs a reason, and every override is logged.** A gate that
can strand a genuinely delivered order gets routed around. The control is not
permission — anyone may override — it is accountability. ✅ **The
`override_ack` inconsistency is CLOSED (2026-09-15):** it was a bare boolean
that wrote nothing, and now takes a reason, refuses an empty one, and writes
`Acknowledgment gate overridden by <name> — <reason>` to the trail. Both
overrides are called **Manual Push**, which is what the stage page has always
called the row action; the modal had invented a second name for the same act.

**A PROJECT IS THE UNIT OF ARCHIVING** (2026-09-15). Archive a purchase and
every group goes with it; restore it and every group comes back. It is not
possible — by intent — to archive one group of a purchase on its own, and
archiving is refused until every group has reached the last stage of its own
flow, unless the purchase is refunded. Standalone rows, having no project,
are archived individually. ✅ **Enforced 2026-09-16:** the order-level
archive routes refuse a group that belongs to a purchase and name the
purchase to archive instead, no screen offers to archive one group on its
own, and the database refuses it outright. Before that, the order-level path wrote a duplicate flag, which is
how SHO-1052 disappeared from one list while showing in another. See §9.

**Archived work lives in its own section, `/archive`** (2026-09-16), not in the
projects hub: four tabs (All, Shopify Orders, Custom Orders, Warranty Orders),
one line per archived purchase showing its parts, one per archived custom job or
warranty claim, newest first. Restoring a purchase brings the whole thing back,
each part at the stage it had stopped at.

**Opening archived work shows it, and offers nothing** (2026-09-16). Every
detail, file, acknowledgment and activity entry is there to read; no button
changes anything, and the header says who handled the order and when it was
archived. Restore it and the controls come back.

**Archived work cannot be edited** (2026-09-16). Stage moves, dates, notes,
attachments, acknowledgments and deletion are all refused on anything archived,
whether it is a custom job or a whole purchase. Restore it first and the work is
editable again, at exactly the stage it stopped at. Updates Shopify sends for an
archived purchase still land — that is their record keeping current, not
somebody editing history.

**A claim is enforced, and admins are exempt but logged** (2026-09-15).
Someone else's claimed order refuses every edit — stage moves, dates,
tracking, notes, attachment uploads and deletions, acknowledgment uploads.
Unclaimed is open, because claiming is how you take a row. An admin may act
regardless and it lands on the activity trail — once the change actually goes
through; an attempt that is refused or fails records nothing (2026-09-16). The
modal's "Edit order"
toggle makes that a deliberate second act rather than a reflex, but it is a
UI convention and **not** the enforcement.

**Public form submissions land in staging tables, not `orders`** — except
quotes, above. Direct public writes would start SLA clocks on bot submissions.

**The assistant, if built, runs off the OMS box.** One CPX31, four vCPUs — a
scraper on a chat widget must not compete with order entry. Worth
reconsidering entirely now that Help Scout's AI Answers resolves from the
knowledge base at $0.75 a resolution.

**No CRM.** Claims and notifications belong in the OMS because the data lives
there; general enquiries belong in a helpdesk because they need threading.

**The digest goes to Teams — not email, not Help Scout.** Considered in that
order. Help Scout's model is conversations that get resolved; an internal daily
report would sit unresolved in the customer queue and train people to skip it.
Email was the fallback, but Teams gives per-channel routing and notification
control an inbox does not, and an alert you cannot route is the one that gets
ignored.

**A JOB IS ONE GROUP**, not a customer's whole relationship. A single checkout
may mix colours and door styles, and a follow-up checkout days later has its own
production timeline, acknowledgment and delivery. Grouping them would invent a
relationship the operation does not have — every stage gate, SLA clock and
delivery here is **per-group**. ⚠ **The word "order" in this decision predates
the project model**: what it called one order is now one **group**, and what it
called "a single order" at checkout is now a **project**. The reasoning survives
the rename; the noun did not.

**A CUSTOM JOB'S SPECIFICATIONS SAVE ONE ROOM AT A TIME** (2026-09-30), checked in
the database against THAT ROOM's revision. Per room, not per document and not
`updated_at`: `updated_at` moves on every edit to the row, and a document-wide
counter would make saving Kitchen conflict with a colleague's save of Bath. The
merge and the unlinking of a removed room's files happen in one database
function because PostgREST offers no transaction any other way. The document
went to v2 because a reader must not guess a shape from which keys are present;
a tab still running the old reader shows the job as having no specs until it
reloads, and cannot save — accepted, because a custom job is one designer's
(Garrett, 2026-09-30). A refusal keeps the designer's typing; a conflict replaces
it with what was stored, and says so. An unreadable document is refused and
named, never emptied.
⚠ **SINCE 2026-10-27/28 A REMOVED ROOM'S FILES ARE DELETED WITH IT**, after a
prompt that lists them: files live in FILE GROUPS, one per room (Garrett). The
"unlinking" above was the model before.

**HELP SCOUT HANDLES EVERY CUSTOMER REPLY; THE OMS SENDS NO EMAIL** (Garrett,
2026-10-01). A claim's customer is told it arrived by the website's own received
page, with its reference, and every human answer goes through Help Scout. An
automated email would need a sending service, a credential and a send log, all
new. Later, perhaps: messages the OMS drafts with a claim's details filled in,
for the team to send themselves.
⚠ **2026-10-29 (Garrett): customer notifications go through Help Scout too** —
as replies on one conversation per purchase, each shown to staff and sent only
on Send (feature 9 phase 2; designed, not built). Still no sending service,
credential or send log of the OMS's own. The "shipped" message is Shopify's
own shipping confirmation (phase 1).

**SINCE 2026-10-05 EVERY WEBSITE CLAIM BECOMES A HELP SCOUT CONVERSATION**
(Garrett): the OMS sends it on after recording it, never before, so a Help
Scout outage cannot cost a claim. It is built to the website's specification so
the website's own Help Scout workflow can send the customer's confirmation —
tag `oms-claim`, one reply per conversation. The OMS still sends no email
itself.

**SINCE 2026-11-24 EVERY WEBSITE QUOTE REQUEST DOES TOO** (the website team's
ask, 2026-11-09; Garrett, 2026-11-30; item 7a): saved first, then sent, as a
claim is — tag `quote-request`, which the website's Custom Quote Request view
shows alone; subject `Quote request received, reference QUO-…`; the customer's
files attached; no auto reply. Only requests from the deploy on: the jobs saved
before stay as they are. A request without an email is not sent, and the job
says so. A quote job deleted in the OMS leaves its conversation as it is — the
customer's correspondence is Help Scout's. (OMS-STATE: "Every quote request
becomes a Help Scout conversation".)

**A CUSTOMER'S CLAIM IS CLAIMED LIKE AN ORDER** (Garrett, 2026-10-06): "Once
claimed, the order is locked to that person to avoid duplicate communication
and duplicate orders." Since 2026-10-06 that includes the submissions waiting
in the warranty queue. Whoever promotes one claims it in the same step, and the
warranty claim it becomes is theirs.

**A CLAIM THAT ARRIVES BY EMAIL IS ENTERED BY HAND** (Garrett, 2026-10-06).
Staff type the details and the date and time the customer's email arrived,
and the claim is reviewed against that date. Photos are JPEG or PNG only; a PDF
is the one format that could carry something harmful, and claims never need
one. One claim per email conversation, though a customer may make several
claims. The claim keeps the customer's own Help Scout conversation, so their
confirmation arrives in their own thread.

**A CLAIM'S PROGRESS SHOWS IN HELP SCOUT** (Garrett, 2026-10-07). Each time a
warranty claim is created or moves stage, an internal note goes onto the
customer's Help Scout conversation: the stage, when, who has the claim, and the
tracking number once it ships. The team sees where a claim stands where they
answer the customer; the customer never sees these notes. A claim logged by
hand has no conversation, so it gets none.

**DELETING A CLAIM CLOSES ITS CONVERSATION; NOTHING IS DELETED IN HELP SCOUT**
(Garrett, 2026-10-07). When a warranty claim is deleted in the OMS, its Help
Scout conversation gets a last internal note saying so and its status becomes
Closed. Every message stays, and a customer's reply reopens it. A conversation
someone deletes in Help Scout simply gets no more notes. ⚠ **SUPERSEDED
2026-10-13:** a claim is no longer deleted in the OMS — the next entry.

**A WARRANTY CLAIM IS CLOSED, NEVER DELETED** (Garrett, 2026-10-13). Closed ·
Approved keeps everything; Closed · Denied needs a reason and removes the
claim's photos and files, both copies; either way it moves to the archive, and
restoring it reopens it. A claim is the record of what a customer reported and
what we decided — deleting one left its submission pointing at nothing.

**A WRONG PHONE ON AN ACKNOWLEDGMENT IS RED** (Garrett, 2026-10-07). The
delivery company calls that number; an order can sit waiting on one nobody
answers. Discrepancies are told on the lines they are about, and say WHAT
differs — one wrong colour made every cabinet look wrong.

**TERMS CONSENT IS KEPT WITH EVERY WEBSITE ORDER** (website team and Garrett,
2026-10-07). As Shopify sent it, never cleared; a missing one is flagged, not
blocked — the website refuses a checkout without it. Consent obtained by email
is recorded against its Help Scout conversation (2026-10-13).

**A STANDARD SHOPIFY ORDER IS REMOVED IN SHOPIFY, NEVER IN THE OMS** (Garrett,
2026-10-13). Shopify owns it; cancel or delete it there and the OMS removes it,
files and all. Only a custom job is deleted in the OMS.

**AN ORDER'S FILES GO WITH IT** (Garrett, 2026-10-13). Once its rows are gone
nothing can show or reach its files; kept, they are cost and customer data
with no use.

**A CLAIM KEEPS ITS OWN RULES; "SHIP FROM FACTORY"** (Garrett, 2026-10-13). A
claim's dates and tracking number are a record and it moves only by its
button. The production finish date is called "Ship from factory" on every
type — it covers every case.

**Order value is stored at ingest, not queried live.** A metrics page that
depends on Shopify is one that breaks when Shopify does, and 2026-08-20
demonstrated how that goes. Custom orders are hand-entered, having no Shopify
counterpart.

**A FRAUD VERDICT HOLDS PRODUCTION, BESIDE A REFUND** (the website team's answer,
2026-11-09; Garrett, 2026-11-30; item 7b). Shopify rates every order and stops
nothing, and production starts in the OMS — at the vendor PDF, before any stage
moves. So the OMS reads Shopify's own verdict and holds an order Shopify
recommends investigating or cancelling (medium and high risk), and every order
until Shopify has answered, until someone who holds it — or an admin — checks
and acknowledges it with a reason. A refund and a fraud verdict follow ONE
rule: neither lets an order forward by any door — the stage, the tracking
number, the start date, the vendor PDF, the overnight runs — until
acknowledged. Purchases from before the deploy are never checked (there were
none). The tag the website team offered is not needed.

**A MEASURING BOOKING IS A BOOKING, NOT AN ORDER** (Garrett, 2026-12-16; item
19). Booked and paid in Shopify, it is a purchase — reconciled, refunded,
cancelled like any — but nothing is produced from it: no work order, no queue,
no fraud hold. It is seen on its own page, and a cancelled one is kept, marked.
Its $149 credit goes to ONE later order that used MEASURE149 or ONE estimate,
never both — a rule the database holds. A checkout carrying two codes together
is Shopify's to refuse, and the website team's concern (Garrett, 2026-12-16).

**ESTIMATES, PART 1 AS DECIDED** (Garrett, 2026-12-16; item 18;
`SESSION-HANDOFF-2026-11-06.md` §6.24). Estimates have their own permission —
Estimates or Manager, set on the Team page — because pricing overrides,
promotions, deletion and (later) profitability are a Manager's. Numbers
JK-EST-1001 up, never reused. Saving is automatic and one person edits at a
time, so nobody overwrites anybody unseen. Money is whole cents, one function
for the builder, the server and the page. The first-order offer is the
website's, chosen per estimate, the first-time question answered by the
employee; the measuring credit is the store's MEASURE149 — once, the
customer's own, never with the offer. Tax by the mockup's rule until the
accountant confirms the taxable parts, and nothing is sent until then. Waypoint
may be shown on an estimate. Built in three deploys: 1a (build, save, list,
settings, the job), 1b (the PDF, statuses, revisions), 1c (sending through Help
Scout). ⚠ **Revised 2026-12-17 for 1b and 1c** (Garrett's notes and mockup;
handoff §6.28): Waypoint is printed as **Select Cabinets** on everything a
customer sees; the measuring credit stacks with the offers; trade accounts
come from Shopify, and the first-order offer is retail only; offers count
the cabinets only; no accountant's switch; a live preview of the one PDF.
⚠ **Decided again 2026-12-18 for 1c** (handoff §6.33): **Waypoint is printed
as chosen** — "Waypoint Cabinetry" — no rule (Garrett: *"What's selected on
the manufacturer list should show, no rules are needed"*); each manufacturer
is its own choice in an offer, Waypoint ticked on both; an estimate is sent
only from a custom quote; it is emailed through Help Scout as the sender's own
user, and the customer answers on `estimates.jkcabinets2you.com`; the job's
stages stay manual, its estimate's status shown beside them.
⚠ **Decided 2026-12-21 and 22 for 1d** (handoff §6.36, §6.38, §6.39, §6.41):
nothing of an estimate in the email, so a forged one is easy to tell; the terms a
customer accepts are Garrett's four paragraphs, his legal review done; accepted is
final, and only canceled; a canceled link shows only the notice, an outdated one
names the newer; quantities by room in every format; SKUs only in Itemized; a
discount on one group is a Manager's, and an offer is taken of what is left.

**A refund blocks forward movement but not backward.** A refunded order usually
needs walking *back*; blocking that would strand it exactly when someone is
undoing the damage. Acknowledgement is per-status rather than a boolean, so
clearing a partial refund cannot pre-clear a later full one. One acknowledgement
covers the whole purchase (2026-09-16); it used to be needed once per group. The
overnight production run honours the hold too: a refunded order waits In
production until somebody decides, because a refund is an ending.

**No consolidation of the current service list.** Reviewed 2026-08-19: eleven
services is lean for what this does, and the two genuine candidates (Upstash
into Postgres, the assistant into Help Scout) are small. **healthchecks.io must
stay off-box**, Graph-out and Help Scout-in are correct separation not
duplication, and Supabase must stay managed so the database has an independent
recovery story.
⚠ **SUPERSEDED IN PART 2026-10-29:** Help Scout is the way OUT as well
(customer notifications), and Graph is unused.

**DECIDED 2026-10-26 → 10-29 (Garrett).** Each in full in the session handoffs —
`SESSION-HANDOFF-2026-10-13.md` §6 (items 8, 53, 57, 60) and
`SESSION-HANDOFF-2026-10-29.md` §4:

- **FILE GROUPS, NAMED BY PEOPLE** (10-26). Every file is in one group of one
  order; the OMS makes Customer uploads, Proof of delivery and Acknowledgments
  by role; a custom job's ROOM has one that follows it — rooms only, not style
  groups (10-28: "it gets too busy").
- **NOTES ARE OPEN TO EVERYONE** (10-27, item 53), not locked to the claim.
- **EVERY ACKNOWLEDGMENT IS KEPT** (10-28): the one in use marked, the rest
  history that can be deleted; a failed one's file replaced by the next.
- **ENTERED, VENDOR BY VENDOR** (10-28, item 57): Waypoint needs its green
  acknowledgment; HCI and J&K a green one or any file. ⚠ Superseded 11-03
  (feature 10): every line its own acknowledgment; no file stands in.
- **A COLOUR SHOPIFY DROPS IS MARKED DISCONTINUED, NEVER DELETED** (10-28,
  item 60), judged by Shopify's Color option names. The two Nano finishes were
  deleted by hand, the store not being live.
- **CUSTOMER NOTIFICATIONS** (10-29): Shopify's shipping confirmation, sent when
  the OMS fulfils each vendor's cabinet lines on their ship date, after a
  "still on schedule?" check the business day before; three staff-confirmed
  Help Scout emails — ship date changed, delivery date changed, delivered.
  "In production" and "delivery confirmed" were dropped as over-informing.
  ⚠ 2026-11-10 (Garrett): each per cabinet line, since each line arrives on its
  own day with its own 48-hour window.
- **THE CATALOGUE IS SHOPIFY'S OWN ANSWER** (11-04, item 5 part 2; Garrett:
  "Should pull its truth from shopify and update based on what actually
  live"): the full sync over GraphQL, daily at 3 a.m. Arizona; the product
  webhook reads the product — an event is only the signal to read it. REST had
  hidden 85 variants past each product's hundredth. A product Shopify says is
  gone has its variants marked removed (reversible); a 500 only for a failure
  that can pass, since persistent failures remove the subscription.

---

# 11. Infrastructure detail

## The box

- **Hetzner CPX31**, 4 vCPU, 8 GB RAM, 160 GB. `5.78.220.153`.
- **Single host — no failover, no staging environment.** Every deploy goes
  straight to production.
- **`kamal-proxy` v0.9.2** terminates TLS, automatic certificates, health check
  `/api/health` every 5s. `--buffer-requests --buffer-responses` — ⚠ the whole
  request is buffered before the app sees it, which matters for the planned
  60 MB claims uploads. ⚠ **It gives up on a request after 30 s** (its default;
  `config/deploy.yml` sets no `response_timeout`) and answers **504** with no
  CORS — what the website's forms saw on 2026-11-04 while Supabase Storage was
  slow. The public forms answer within 20 s since feature 12.
- **Container logs rotate at 10 MB** and are **not shipped anywhere**. That is
  where `[ack-reject]` lands; a container replacement loses them. ✅ **Webhook
  outcomes are no longer only here** — since 2026-09-15 every `logWebhook`
  call also writes a `webhook_events` row, which survives a deploy. The
  console line stays, because it is what you can read during a deploy or when
  the database is the broken thing.
- **Kamal keeps 5 old containers** — the practical rollback window.

## Backup and recovery

**Hetzner backs the server up every 24 hours, retaining 7 days.** That covers
`.env.kamal`, `~/.cron-secret`, `~/cron-jobs/` and the crontab — the files that
exist nowhere else.

⚠ **THE CRON SCRIPTS ARE IN THE REPO SINCE 2026-11-02** (item 65, found
2026-10-29): `scripts/cron/` holds `run-cron.sh`, `check-registry-token.sh`
and the `crontab`. ⚠ `~/cron-jobs/healthchecks.map` is NOT (its URLs are
credentials in effect). Since 2026-11-23 the laptop holds a copy of it,
`.env.kamal` and `.cron-secret` (this said "this backup is its only copy").

Two caveats: **a 7-day window is short for a silent problem** — the failure
mode this system actually has — and **the restore has never been tested**.

**Checked 2026-11-23 (item 11; `RECOVERY.md`, `SESSION-HANDOFF-2026-11-06.md`
§6.10–6.11):**
- **Hetzner:** backups on, seven, daily at about 14:38 UTC. ⚠ They are
  deleted with their server (Hetzner's documentation).
- **Supabase:** seven days of daily physical backups at about 06:36 UTC;
  **point-in-time recovery is OFF** (inferred: the daily backups run, and they
  stop when it is on). Recorded only (Garrett). The Storage files are in
  neither backup — item 14. ⚠ Since 2026-12-18 that includes the PDF of every
  estimate marked sent (bucket `estimate-pdfs`): the record of what a customer
  was given. And since 2026-12-22 the spec books' own files (bucket `spec-books`):
  keep each PDF on the laptop too; the prices read from it are in the database, which
  is backed up. (This said "Supabase PITR status and retention
  are still unknown".)
- **The secrets off the box:** the laptop's only `.env.kamal` copy was from
  2026-05-20, 12 of its 24 keys missing or different — refreshed 2026-11-23,
  with `.cron-secret` and `healthchecks.map`, each checked by hash. **There is
  no password manager** (Garrett), so the laptop is the only copy off the box
  besides Hetzner's seven days.
- **Not run:** a test restore of either backup — each needs a temporary paid
  copy; declined for now (Garrett, 2026-11-23).

---

# 12. ⚠ Information this document still needs

## Critical

- **✅ `.kamal/secrets.bak` holds references, not values.** Checked 2026-09-08.
  All nineteen entries are templates: subtracting each key name's length from
  its value length gives **42 for every row without exception**, which only
  happens if each value interpolates its own key name. No rotation needed;
  deleting it is tidiness. ⚠ Two things it surfaced: it is missing
  `HEALTHCHECKS_API_KEY` relative to the live file, which is the 2026-08-03
  shape again in miniature, and **neither file holds any Microsoft Graph
  credential at all** — see below.
- **✅ The New → Entered gate stays LOOSE, and the wording now says so.**
  Decided 2026-09-08. HCI and J&K change their order forms constantly, so a
  parser for them would be a gate that breaks on someone else's schedule; the
  acknowledgment check is a helpful tool for Waypoint rather than a hard
  requirement for everyone. The in-app text was corrected to name both
  remedies. ⚠ Fixing the wording also uncovered that the modal's Entered button
  was broken in BOTH directions — see the 2026-09-08 handoff §3.
  ⚠ **OVERTAKEN FOR WAYPOINT 2026-10-28 (Garrett, item 57):** a file no longer
  stands in for its acknowledgment.

- **~~⚠ Should the New → Entered gate be tightened to match what we tell
  people?~~** *(superseded by the entry above; kept for the reasoning.)*
  It currently passes on **a green acknowledgment OR any attachment at all** —
  a customer drawing satisfies it. Every message about it, including the
  in-app requirement line, says "manufacturer acknowledgment required", which is
  stricter than what is enforced. Tightening means requiring an attachment of a
  specific `kind`; the column exists and `proof_of_delivery` already uses it.
  It is a real behaviour change — anyone relying on "attach anything" starts
  being refused — and it is the HCI/J&K path, so it is a business decision.
- **⚠ NOTHING IN THE OMS CAN SEND MAIL. Graph is UNBUILT, not broken.**
  Established 2026-09-08. There is no Graph credential in `.env.kamal` (44
  entries, none of them Graph), none in `.kamal/secrets`, none in
  `config/deploy.yml` — and **no code anywhere that sends mail**: no
  `graph.microsoft`, no `sendMail`, nothing.

  ⚠ **This was first written up as failure mode 1 from §5 — a secret that
  exists and silently does not arrive — and that was wrong.** Nothing arrives
  because nothing was put in, and nothing fails silently because nothing runs.
  §8's "set up 2026-08-18" describes an **app registration in Azure**; the box
  knows nothing about it.

  The distinction decides how this is treated. A broken integration is a fix
  and it is urgent. An unbuilt one is a feature and it ranks against other
  features — and filed under the wrong heading it would either be hunted for as
  a bug that does not exist, or trusted as working because it appears in a list
  of configured services.

  What it needs: the credential in all three files per §5, client-credentials
  auth, a send helper, the templates, and triggers hanging off
  `PATCH /api/orders/[id]`. Its own session.

  ⚠ **The promise in §2 is unaffected by which of the two it is.** The Shopify
  order confirmation tells every cabinet customer we will notify them when
  production finishes and it is on its way. Nothing can send that message, and
  the cron that would fire it runs unattended at 1am.

  ⚠ **THE PLAN ABOVE WAS REPLACED 2026-10-29 (Garrett).** Not Graph: the
  "shipped" message is Shopify's own shipping confirmation, sent when the OMS
  fulfils the cabinet lines (8:00 a.m. Arizona, not the 1am cron); the others
  are staff-confirmed Help Scout replies — `docs/SESSION-HANDOFF-2026-10-29.md`
  §4. Nothing sends until it is built.

- **⚠ THE `public_api` ROLE DOES NOT EXIST.** Found 2026-09-08. `pg_roles` has
  no such role, and both public endpoints run as the **service role** — full
  access, RLS bypassed. §9's note that `public_api` with column-level grants is
  "the control that matters, given the accepted `qual=true` SELECT risk"
  describes a compensating control that was never built, so that acceptance is
  void. Nothing is exploitable as written: each route selects an explicit
  column list. But the select lists are now the ONLY boundary, and a future
  edit to a public route can reach `customer_phone` or `internal_notes` with no
  second check. supabase-js authenticates with an API key rather than a
  Postgres role, so building it means signing a short-lived JWT with
  `role: "public_api"` using `SUPABASE_JWT_SECRET`, which is already in
  `.kamal/secrets`.

- **⚠ `projects`, `order_acknowledgments` AND `order_attachments` HAVE NO
  CREATING MIGRATION.** The first two are in neither `migrations/` nor the
  versioned schema files, which all predate them by months. `order_attachments`
  (found 2026-09-30): no tracked `.sql` file creates it — the earliest that names
  it, `2026-08-18-order-attachments-kind.sql`, is an ALTER.
  The schema of record exists only in Supabase, so the
  database cannot be rebuilt from the repo — and the RLS exposure in §9 is the
  first concrete cost of that.

- **⚠ Who supplies hardware, and are they integrated with Shopify?** Decides
  whether a tracking number ever reaches the OMS automatically or whether manual
  entry is the only door. Nothing should be built on the current code comments,
  which state as fact things nobody has verified.
- **⚠ Help Scout's trial ends 2026-09-01 and the first charge is 2026-09-02.**
  Two other items hang off that date: pointing the Shopify store contact email
  at Help Scout, and retiring Tidio once the Beacon is live. It is the nearest
  dated commitment in this document.
- **⚠ Warranty claims have customer-facing copy and no way to reach a
  customer.** The translation table in §2 gives all five warranty stages
  customer wording. The only specified public endpoint returns a **project**,
  and a warranty claim is standalone — it has none. Custom is explicitly carved
  out as never looked up; warranty is not. **Decide before public intake is
  built:** lookup by claim number, or those five rows have no delivery vehicle.
  A product decision, not a documentation one, and it blocked the public
  intake work. ⚠ **OVERTAKEN 2026-10-13:** both public routes exist — the
  lookup, and the claims endpoint (2026-10-01) — and a claim reaches its
  customer through its Help Scout conversation, where staff answer
  (2026-10-05). Whether the lookup should also answer by claim number is open.
- **⚠ Garrett is the sole admin on every service.** Confirmed 2026-08-18: OMS,
  Shopify, Supabase, Hetzner, GitHub, Microsoft 365, Help Scout, GoDaddy. No
  second holder of any credential, no break-glass procedure. **The largest
  single operational risk**, and a people problem rather than a technical one.
- ✅ **Supabase PITR status and retention** — answered 2026-11-23: off;
  seven days of daily physical backups (§11).
- **Test the Hetzner restore once.** An untested backup is a hypothesis.
  ⚠ Still open: declined for now 2026-11-23 — a test needs a temporary server
  at a small hourly charge. A restored box is LIVE when it boots; the fenced
  way to do it is in `RECOVERY.md`, Scenario 2.
- ✅ **What `jk-sku-builder` is** — answered 2026-10-28 (§3): the SKU builder,
  retiring; the OMS never called it.

⚠ **The sole-admin, restore and PITR items above are one chain, not three
separate gaps.** A single credential holder · files that exist only on the box
(`~/cron-jobs/healthchecks.map`, `.env.kamal`, `~/.cron-secret`, the crontab) ·
a 7-day backup window against a failure mode that is silent · a restore that has
never been tested · unknown Supabase PITR. There is no redundancy at any link,
so the first one to fail takes the rest with it. ⚠ **2026-11-23:** the box's
files now have a current laptop copy (the crontab is in git), and PITR is
known to be off; there is still no password manager, no second holder, and
no tested restore.

## Important

- **✅ A warranty claim CANNOT be raised against a custom job.** Decided
  2026-09-15. Our warranty process is a Terms process: the 48-hour reporting
  window, the conditions precedent and the evidence requirements all derive
  from the Shopify-checkout agreement, which a custom customer never
  accepted. A defect on a custom job is remedied under that customer's own
  contract and purchase order, which may set entirely different obligations
  — running it through our flow would apply the wrong document, exactly as
  the receipt gate did before 2026-09-10. It would also create a claim with
  no project, which the claim model assumes.

  The claim modal's order picker already excludes custom, so **the behaviour
  is correct and needs no change** — but the exclusion does not say why, and
  an unexplained exclusion reads as an oversight. Adding that comment is the
  only outstanding work.
- **⚠ Do the project money totals include line-item ADD-ONS?** Shopify line
  items carry `_apo_options` and `_apo_addons` from the options app, and the
  order inspected on 2026-08-27 had `_apo_addons: "23.89"` on a single line.
  If ingest sums only the base line price, that is revenue going unrecorded.
  Check before real orders arrive, or ingest bakes the error in.
- **Is "Simple Trends" ever a product VENDOR?** It appeared as a chip beside
  the vendor field on a Shopify product page. If it is a tag, it is irrelevant;
  if it is ever a vendor it will log as unknown and route to the cabinet queue
  by fallback, exactly as `HCI Cabinetry` and `J&K Cabinetry` did until
  2026-08-27.
- ~~**⚠ `orders` has no money column of any kind.**~~ **DONE 2026-08-25**, and
  not as planned. Money lives on **`projects`** — a checkout is what carries a
  total — and `orders` gained only `total_price`, constrained by
  `orders_total_price_standalone_only` so a project-linked row cannot hold one.
  Revenue is the sum of both with no overlap possible, enforced by Postgres.
  The `/admin` panel is live. ~~**Historic projects still need backfilling**
  through `/admin/shopify`.~~ **There is nothing to backfill** (2026-09-16):
  neither the OMS nor the storefront is live, and every order so far is a test
  order. The "Import orders" button that would have done it created orders in
  the shape from before projects existed, and was removed with its route. If a
  real import is ever needed, it should create projects and groups the way the
  webhook does.
- ~~**Record the Graph client secret's expiry** somewhere other than the Azure
  portal.~~ **DONE 2026-10-21: 17 August 2028** — §5.
- ~~**Does `rateLimitOr429` fail open or closed** when Upstash is
  unreachable?~~ **ANSWERED 2026-08-26: it fails OPEN.** `lib/auth.ts`:
  *"Redis transient failure — fail open to avoid locking out legit users."*
  Deliberate, and the right choice for a small trusted team.

- ⚠ **NEW: rate limiting is keyed by IP, not by user.** `checkRateLimit` builds
  its key as `` `${bucket}:${ip}` ``, so **everyone behind one office IP shares
  one allowance on every rate-limited route** — one person working quickly can
  429 a colleague, and a 429 body is not the shape any caller expects. Needs a
  decision about the bucket (session user id, falling back to IP for
  unauthenticated routes) and a pass over every caller's limit. **Its own
  session.**
- ~~**Delete the seven stray healthchecks.io checks**~~ **DONE 2026-10-20** (by
  Garrett, by name). Kept for the warning: **⚠ BY EXACT NAME, NEVER BY
  PATTERN.** All seven are `jk-`-prefixed, and so is **`jk-webhook-health`**,
  which is real, is the Shopify ingestion reconciliation, and caught the
  genuinely missed order #1038. A `jk-*` selection kills the only check with a
  proven catch. The seven are `jk-sync-failure`, `jk-orphan-mapping`,
  `jk-option-rename`, `jk-new-option-values`, `jk-stale-sync`, `jk-storefront`,
  `jk-orders-overdue`. See §6 for the panel-side follow-up.
- ✓ ~~**Point the Shopify store contact email at Help Scout.**~~ Done per the
  website team (2026-10-29): the sender is `info@`, Help Scout's mailbox —
  Garrett to confirm in Shopify (§8).
- **Retire Tidio** once the Beacon is live.
- **Confirm what the TnC Terms Checkbox app persists.** If it only gates the
  checkout button and writes nothing to the order, that is a silent gap in
  chargeback evidence.

## Useful

- **Legal entity name.** The M365 tenant is `JKCabinetsandDesign`; the
  storefront trades as "Sagewood & Brass" ("JK Cabinets 2 You" until 2026-12-31).
- **Team roster** and whether any leaver still holds credentials.
- **Business hours**, and whether the SLA clock should respect business days.
  It currently runs on wall-clock hours including weekends: an order arriving
  Friday 5pm is hard-flagged by Sunday afternoon with nobody working.
  ✅ **DECIDED 2026-10-20 (Garrett): as intended** — §7.
- **Retention rules** for claim submissions and their uploads, before the
  public intake goes live.
- **Rotate** the Shopify webhook secret and the Avis token — now possible
  without downtime for the former.

---

# 13. Chargeback evidence — what to assemble per order

⚠ **Shopify checkouts only — custom jobs are outside it.** This list is
built on our Terms, and a custom job is not governed by them: the customer
signs a contract and a purchase order with their own terms, and those two
documents are the record for a custom dispute. Terms 12.3 and the signed
proof of delivery that evidences it do not reach a custom job, which is why
the OMS does not gate a custom delivery on a receipt (decided 2026-09-09;
recorded on the custom block of `lib/requirements.ts`). Somebody assembling
evidence for a custom dispute from this list would find half of it missing
and conclude the file was incomplete.

Terms acceptance record — **kept on every website order since 2026-10-07**: the
time, the Terms version and the wording version — and, on orders since
2026-10-29, the Refund Policy's "Last updated" date — on the order's Full Order
tab (`projects.terms_*`, `refund_policy_updated`), or the Help Scout
conversation where staff recorded it by email; **the checkout's IP address and
browser, as Shopify recorded them** (`projects.checkout_ip`,
`checkout_user_agent`; since 2026-11-03, feature 11 — an order ingested
before then fills at its next update from Shopify) · **Shopify's fraud verdict
and, where it held the order, who acknowledged it and why** (`projects.risk_*`
and the order's activity; since 2026-11-30, item 7b) · order
confirmation email and its delivery confirmation · AVS and CVV results · 3DS
result where applicable · signed design approval · **signed proof of delivery —
now captured by the OMS delivery gate** · communication log (the order's Help
Scout conversation) · record of any replacement offered · prior order history.

**Two are cheap and disproportionately valuable:** logging the checkout terms
acceptance against the order, and **snapshotting the policy version with the
order**. ✅ Both done 2026-10-07. Defending a December order in February by
linking to a page that has since changed is weak evidence.

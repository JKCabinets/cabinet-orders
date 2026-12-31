# Start here — session handoff, 2026-12-31

⚠ **THE START POINT.** Supersedes `SESSION-HANDOFF-2026-11-06.md` as where a session
starts. That file keeps the method (§3), the open list (§4) and every design and result of
items 5 to 22 (§6); this one points into it. ⚠ **TWO THINGS ARE HELD HERE:** the rooms'
groups, **built and PAUSED** (§2), and the **rebrand to Sagewood & Brass**: decided (§3), its
first deploy **LIVE** (§4), its second **designed, not built** (§5).

Garrett, 2026-12-31: *"Write down the current state and update docs so we dont loose where we
are at. We need to put a pause on this for a second. Events happened and we are forced to
rebrand. … We need to update anything that connects or is branded JK Cabinets 2 you to the new
name Sagewood & Brass. … The web team is handling the website and helpscout, but you need to
handle anything else that connect to the oms. Then come up with a list of things that need
changed outside of the oms that connect to it."*

## 0. A new session, first

1. **Snapshot, on the box:**
   ```bash
   cd ~/cabinet-orders && git archive --format=tar.gz -o ~/repo52.tar.gz HEAD && cd ~ && sha256sum repo52.tar.gz > repo52_tar_gz.sha256
   ```
2. **Upload** it with its hash, this file, and `harness-2026-12-31b.tar.gz` with
   `harness-2026-12-31b_tar_gz.sha256`. ⚠ **That archive holds the only copy of the rooms'
   code** (`hx/paused_rooms/`): it is on no branch and not on the box.
3. **Read this file whole**, then the 11-06 handoff's §3, before any change.

## 1. Where things stand

**The box** (`5.78.220.153`, `~/cabinet-orders`, `main`): `HEAD` is this file's commit,
*"Docs: Rebrand 1, the new addresses let in, live (2026-12-31)"*; `HEAD~1` *"Rebrand 1: the new
addresses let in (2026-12-31)"*, **the running image**.

**Live:** everything in the 11-06 handoff through §6.48, and Rebrand 1 (§4). **Database:** its last migration is
`2026-12-24-quote-import.sql`.

⚠ **NO ESTIMATE OR ORDER IN THE OMS IS A REAL CUSTOMER'S YET** (Garrett, 2026-12-31: *"no
estiamte or order is a real live one"*). Nothing there needs protecting for a customer's sake; the
rules that protect sent and accepted estimates are for the day there is one.

**The order from here**, each built on the one before:
1. **Rebrand 2** (§5): the name, logo and links. Built and proved ahead, pictures to Garrett
   first, run ON launch day. ⚠ Its date is not set; he tells it.
2. **The rooms' groups** (§2), when Garrett takes it up again. It may go before Rebrand 2.

## 2. ⚠ PAUSED: item 22, Room → Group → category (11-06 handoff §6.49)

**Built and proved 2026-12-28. Not packaged, not deployed.** Garrett has fifteen pictures of
the finished screens (sent 2026-12-28) and has **not yet said yes or no** to them.

**What it is:** §6.49's design, as agreed. What building it added:
- `lib/estimateGroups.ts` (new) is the whole rule: a draft sorted into groups, a line, a
  category or a group moved, and what a move changes, said before it is made.
- A document that is in groups says so (`grouped`). **One sent before does not, and prints as
  it was issued.** Its next revision is sorted.
- A category of two groups stays whole, under Whole room, only while one discount covers it
  all. When that discount goes, it becomes one for each, at once.
- ⚠ Two groups of one name in a room, or one with no name beside another, hold sending.
- A group a discount names is a Manager's to remove.
- ⚠ A draft from before is **opened and saved once** before it can be sent.
- A moved line goes to its place by 2020's number. An empty row goes with the lines it is
  among.
- In the PDF, a group's band, a category's heading and its first item are one piece: none
  stands alone at the foot of a page.

**A migration** goes first: `2026-12-28-room-groups.sql`, one function
(`estimate_doc_problem_v4`): 12 categories a room become 60; `grouped` is true or absent. The
live code runs on it unchanged (tested).

**The proof** (none failed): `groups_units` 62, `groups_routes` 18, `groups_browser` 45 in
Chrome; 4,000 made-up estimates sorted with every total, room and printed line the same; 28
faults planted, each caught; every earlier suite; 102 PDFs the same to the byte; rolled back
and forward with no cent moved. ⚠ After a roll-back the older code cannot SAVE a room of more
than 12 categories, though it opens it.

**To take it up again:**
1. Garrett's answer on the fifteen pictures.
2. From `hx/paused_rooms/`: `patch_rooms_PAUSED.py` turns the box as it is at *"Docs: item 22,
   catalogs chosen first, live (2026-12-28)"* into the rooms' tree. ⚠ Rebrand 1 changed two
   files it changes too (`app/api/estimates/[ref]/send/route.ts`, `lib/estimateContact.ts`),
   and Rebrand 2 more: **merge onto the tree of the day and prove again**, never apply it to a
   later one.
3. Then: OMS-STATE and OPERATIONS, §6.49 as built, pins, patch, the chain with its migration,
   the harness.

**Also open on item 22:** the rest of its second deploy (11-06 §6.47, "After it"); a Primary
Quote to try; whether 2020 has Application Integration (XML); a promotional discount line from
Superior ("Premium Promo"), which is asked about and not supported.

**Waiting on Garrett, from before:** archiving the test estimates JK-EST-1003 and 1006 and the
job CST-1797878792388. **Not chosen, not started:** items 14 to 17, the rest of 20, 21 and 23
(11-06 §4).

## 3. The rebrand: what is known, and what Garrett decided

**From the website team's note** (`website-to-oms-rebrand-2026-12-31.md`):
- JK Cabinets 2 You becomes **Sagewood & Brass**. The legal name stays **JK Cabinets & Design
  Inc.**; the trade name was registered with Arizona on Dec 30.
- The same Shopify store (bknbsg-y0). On **launch day — not set; Garrett tells everyone** —
  its main address becomes `www.sagewoodandbrass.com`, and `jkcabinets2you.com` redirects to
  it. ⚠ **Nothing a customer sees changes before that day.**
- The 38 J&K products already read "JK Line …". Vendor, SKUs, tags and handles did not change.
- On launch day the store's name changes, and the vendor of 4 products (the sample kits and
  the measuring service) becomes "Sagewood & Brass".
- Website `www.sagewoodandbrass.com`; email `Garrett@` and `Jackie@sagewoodbrass.com` (⚠ no
  "and" in the email domain, on purpose); main line 844-803-2227, unchanged; the OMS keeps
  `www.ordersjkcabinets2you.com`.

**The logos:** Garrett's `JK Brand Guide/Assets/Sagewood & Brass logo`. The colours and type
are the ones already in use (#3A4239, #B8826A, #F0ECE4; Cormorant Garamond, DM Sans), so no
screen changes colour. For print, the email and the customer's page: *Website header logo,
NoTagline, ForLightBackgrounds*. ⚠ That folder has no mark that can be read at a browser tab's
size; the round **SB** monogram in his Downloads (`SagewoodBrass_Monogram_SB_Green`) can.

**DECIDED (Garrett, 2026-12-31), each as recommended:**
- **R1. Estimate numbers.** New ones from launch day are **SB-EST-2001** on. Every estimate made
  before keeps its JK-EST number for good. (The count jumps to 2001, so the number alone says
  which name it has.)
- **R2. Estimates sent before launch day** stay as they were issued, with one line above the page:
  "JK Cabinets 2 You is now Sagewood & Brass." His words: *"Yes, But also dont be worried about
  this, no estiamte or order is a real live one."* So nothing is built to hold the old look (§5).
- **R3. The phone on estimates** is the 844 number, 844-803-2227, not 480-219-9580.
- **R4. The J&K maker on estimates:** customers read **JK Line**, as the store says. Staff screens
  and matching keep the vendor's name.
- **R5. Order PDFs sent to manufacturers:** the new logo, with "JK Cabinets & Design Inc." under it.

## 4. Rebrand 1 — the new addresses let in: LIVE (2026-12-31)

**Nothing a customer or the team sees changed. No migration.**

1. **One list of the store's addresses** (`lib/storefront.ts`, new): both websites, each with
   and without www. The claim form, the quote form and the order lookup answer to all four, and
   the claim form's Turnstile check takes a token solved on any. ⚠ `QUOTE_ALLOWED_ORIGINS` and
   `LOOKUP_ALLOWED_ORIGINS` are not in `config/deploy.yml`, so the list in the code is what runs.
2. ⚠ **Our own stock under either name** (`lib/data` `SAMPLE_VENDORS`). Before this, every sample
   order after the vendor changes would have been filed as a CABINET order.
   ⚠ **Found in the building:** the webhook grouped lines by the vendor as sent, while the rest
   of it decodes text first. "Sagewood & Brass" has an ampersand, and Shopify has sent those as
   `&amp;`: one name, `vendorOf`, is now read everywhere. The measuring visit is known by its
   product or SKU, not its vendor, and stays a booking.
3. **The customers' estimate pages at a second address**, `estimates.sagewoodandbrass.com`, beside
   the old. New links still name the old one. ⚠ It answers once its DNS record is there (§6).
4. **The company's new emails and number** no longer hold an estimate as a customer's would.
5. **A person under either company email:** Send's From, and an acceptance's follow-up, find a
   team member in Help Scout whichever side changed first. An exact match wins; nobody else's
   address is ever matched but exactly.

**The proof** (`hx/prove_rb1.sh`; the code before is its control, and fails where it should): 74
checks on the parts, 48 on the three forms from every address and eleven look-alikes, 22 on real
Shopify payloads under both names and across the change, 17 on who sends and who follows up; both
customer hosts on the built server, with links made on either (79 each, four ways), their pages the
same to the byte; 22 older webhook cases saved the same; every earlier suite; 102 PDFs the same; 26
faults planted, each caught.

## 5. Rebrand 2 — launch day: DESIGN, not built

One deploy, proved ahead and run by Garrett the hour the store switches (about ten minutes).
Pictures to him first. **A small migration.**

**One home for the name** (`lib/brand.ts`, new): name, website, email, phone, logo. Everything
below reads it. ⚠ **SIMPLER THAN FIRST DESIGNED, since nothing sent is a real customer's (R2):**
no column on `estimate_revisions`. A kept PDF is a file and stays as it was issued. Every page, and
everything sent from launch day on, has the new name; the page of an estimate numbered below 2001
carries the one line above it. ⚠ If a real estimate goes out under the old name before launch
day, put this to Garrett again. The migration is then only the number (R1).

| Where | What it says now | After |
|---|---|---|
| Estimate PDF (`lib/estimatePdf`, `lib/estimateLogo`) | the JK mark, jkcabinets2you.com, 480-219-9580, the file's author | the new logo, sagewoodandbrass.com, R3 |
| Estimate email (`lib/estimateEmail`) | logo, name, info@, the store and FAQ links, estimates.jkcabinets2you.com | the new ones. ⚠ A NEW picture file: `/mail/logo.png` stays, emails already sent load it |
| Customer's page (`app/e/[token]`) | mark, name, info@, the tab's title and icon | the new ones, by the name it was sent under (R2) |
| Estimate links (`ESTIMATES_URL`) | estimates.jkcabinets2you.com | estimates.sagewoodandbrass.com. ⚠ Old links go on working at the old address |
| Send's review, "Measured by …", the measuring credit | JK Cabinets 2 You | Sagewood & Brass |
| Estimate numbers (R1) | JK-EST-1042 | SB-EST-2001 on; both read everywhere, in the database's own words too |
| "· JK stock" on a sample order's trail (the webhook) | JK stock | our own stock |
| Order PDFs (`orders/[id]/export`) | the JK mark, "JK Cabinets Order Management" | R5 |
| Damage email to a manufacturer | "JK Cabinets Team" when nobody is named | Sagewood & Brass |
| Terms consent (`lib/consent`) | v1: "all JK Cabinets 2 You orders …" | ⚠ v1 is a record and is never edited. **v2, in the website's exact words**, added the day the checkbox changes |
| Two refusals about the Help Scout inbox | "the JK Cabinets 2 You inbox" | the inbox's new name |
| Teams: morning briefing, catalog sync | "JK Cabinets — …" | Sagewood & Brass |
| Staff screens | "JK" squares (sidebar, phone bar, sign-in), "JK Cabinets" in 15 tab titles and the dashboard, the tab and phone icons | the SB monogram, Sagewood & Brass |
| Passwords refused as too easy | jkcabinets, jkorders … | and the new name's words |

**What does not change:** the OMS's address and passkeys; the acceptance terms (they name no
company); "JK Order", the tag the OMS puts on Shopify orders (staff see it, customers do not);
the vendor "J&K Cabinetry"; the image and repository names; `jk-estimate-link` in the links'
key (⚠ changing it ends every link ever sent).

**One read-only look first:** the default words kept in `estimate_settings`, and drafts, that
say the old name.

## 6. Outside the OMS, connected to it

⚠ = something of ours stops or goes wrong if it is missed.

**Before launch day**
1. ⚠ **DNS** (Garrett): an A record, `estimates.sagewoodandbrass.com` → `5.78.220.153`. If the
   DNS is Cloudflare's, "DNS only", not proxied: the box makes its own certificate.
2. ⚠ **`jkcabinets2you.com` renews 25 Jan 2027** (Garrett): keep it, on auto-renew, for good. Every
   estimate link sent, and the pictures in the emails that carried them, are on it. Its
   `estimates` record stays when the store moves.
3. ⚠ **Help Scout** (website team): **rename the inbox; do not make a new one.** The OMS knows it
   by number, 373175: claims, quote requests and estimate emails go there. The user who made
   the OMS's Help Scout app stays active, and an administrator.
4. **Info@sagewoodbrass.com** (website team): estimates and their emails give customers Info@.
   Without it, they would say Sagewood & Brass and give a jkcabinets2you.com address. The new
   domain's sending records (SPF, DKIM, DMARC) set in Help Scout too: estimate emails have gone
   to spam before.
5. ⚠ **JK ProductStudio, the Shopify app** (whoever keeps it; on neither team's note): it tells
   samples and measuring visits by product type or by the vendors "JK Cabinets 2 You" and "JK
   Cabinets 2 You Services", links to the old claims page, and signs its visit emails "JK
   Cabinets 2 You".

**On launch day**
6. ⚠ **Shopify vendors** (website team): spelled "Sagewood & Brass" exactly, **after** Rebrand 1.
   The measuring service (15487725175084) and Arrival window (15487986663724) edited, never
   made again.
7. ⚠ **The checkout's consent wording** (website team): if the name in it changes, it is sent as
   v2, and the OMS has the same words that day.
8. **OMS profiles** (each of the team): email changed on the same day as in Help Scout.

**Around launch day**
9. **2020 Design** (Garrett): the company name and logo on its Quotes and prints. The import
   reads neither.
10. **Manufacturers and delivery partners** (Garrett): told the new trade name. They speak to
    customers directly, and our order PDFs will look different.
11. **healthchecks.io and Microsoft 365** (Garrett): alerts go to garrett@jkcabinets2you.com. Keep
    the old mailboxes delivering. If his Microsoft sign-in name changes, check that the Teams
    morning briefing and alerts still post.

**Nothing to do:** GitHub and its registry, Supabase, Hetzner, Upstash, Avis (its values are
matched by id), the OMS's domain, Shopify's webhooks.

**The kitchen designer team's question, answered:** the OMS relies on neither the note "Created
by the JK Cabinets Kitchen Designer" nor the JK design numbers. It keeps an order's note as
text. ⚠ It does rely on the designer's line properties ("Color", "Door Style", the hidden
"_sku") and on the consent attributes' names: those stay.

## 7. This session's lessons

- **A new value has a new shape.** The old vendor's name had no "&"; the new one has, and one path
  read it without decoding. Test the value that is coming, as it will really arrive.
- **A name is data somewhere.** The dangerous line in a rebrand was not a logo but the vendor
  that tells a sample from a cabinet order.
- **A setting nobody passes to the container is not a setting:** two allow-lists "in the
  environment" have only ever been the code's own.

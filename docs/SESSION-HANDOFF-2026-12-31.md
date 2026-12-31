# Start here — session handoff, 2026-12-31

⚠ **THE START POINT.** Supersedes `SESSION-HANDOFF-2026-11-06.md` as where a session
starts. That file keeps the method (§3), the open list (§4) and every design and result of
items 5 to 22 (§6); this one points into it. ⚠ **TWO THINGS ARE HELD HERE:** the rooms'
groups, **built and PAUSED** (§2), and the **rebrand to Sagewood & Brass**, designed and not
built (§3 to §5).

Garrett, 2026-12-31: *"Write down the current state and update docs so we dont loose where we
are at. We need to put a pause on this for a second. Events happened and we are forced to
rebrand. … We need to update anything that connects or is branded JK Cabinets 2 you to the new
name Sagewood & Brass. … The web team is handling the website and helpscout, but you need to
handle anything else that connect to the oms. Then come up with a list of things that need
changed outside of the oms that connect to it."*

## 0. A new session, first

1. **Snapshot, on the box:**
   ```bash
   cd ~/cabinet-orders && git archive --format=tar.gz -o ~/repo51.tar.gz HEAD && cd ~ && sha256sum repo51.tar.gz > repo51_tar_gz.sha256
   ```
2. **Upload** it with its hash, this file, and `harness-2026-12-31.tar.gz` with
   `harness-2026-12-31_tar_gz.sha256`. ⚠ **That archive holds the only copy of the rooms'
   code** (`hx/paused_rooms/`): it is on no branch and not on the box.
3. **Read this file whole**, then the 11-06 handoff's §3, before any change.

## 1. Where things stand

**The box** (`5.78.220.153`, `~/cabinet-orders`, `main`): `HEAD` is this file's commit,
*"Docs: rooms paused, the rebrand designed (2026-12-31)"*; `HEAD~1` *"Docs: item 22, catalogs
chosen first, live (2026-12-28)"*; `HEAD~2` *"Item 22: catalogs chosen first, and Superior's
Quote (2026-12-28)"*, **the running image**. (The chain that commits this file checks all
three, and every file by its hash, before it writes anything.)

**Live:** everything in the 11-06 handoff through §6.48. **Database:** its last migration is
`2026-12-24-quote-import.sql`.

**The order from here**, each built on the one before:
1. **Rebrand 1** (§4): the new web address let in. Before launch day; nothing a customer
   sees changes. Not built: waiting for Garrett's word on §3.
2. **Rebrand 2** (§5): the name, logo and links. Built and proved ahead, run ON launch day.
3. **The rooms' groups** (§2), when Garrett takes it up again. It may go before Rebrand 2.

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
   catalogs chosen first, live (2026-12-28)"* into the rooms' tree. ⚠ Rebrand 1 changes two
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

## 3. The rebrand: what is known, and what Garrett decides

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

**⚠ GARRETT DECIDES** (each with what is recommended; none decided yet):
- **R1. Estimate numbers.** Recommended: new ones from launch day are **SB-EST-2001** on. Every
  estimate made before keeps its JK-EST number for good. (The count jumps to 2001, so the
  number alone says which name it has.)
- **R2. Estimates sent before launch day.** Recommended: page and PDF **stay as they were
  issued**, his standing rule, with one line above the page: "JK Cabinets 2 You is now Sagewood
  & Brass." Whatever is sent after launch day, a revision of an old one too, has the new name.
  ⚠ If his attorney wants the old name gone sooner, this changes.
- **R3. The phone on estimates.** They print 480-219-9580; the website's main line is
  844-803-2227. Recommended: the main line.
- **R4. "J&K Cabinetry" as a manufacturer on estimates.** Recommended: customers read **JK
  Line**, as the store says; staff screens and matching keep the vendor's name.
- **R5. Order PDFs sent to manufacturers.** Recommended: the new logo, with "JK Cabinets &
  Design Inc." under it, since their accounts are in that name.

## 4. Rebrand 1 — the new address let in: DESIGN, not built

Before launch day. **Nothing a customer sees changes. No migration.** It touches no file the
import fixes changed.

1. **One list of the store's addresses** (`lib/storefront.ts`, new): `jkcabinets2you.com`,
   `www.jkcabinets2you.com`, `sagewoodandbrass.com`, `www.sagewoodandbrass.com`. Read by the
   claim form, the quote form and the order lookup — the three public endpoints that check an
   origin — and by the claim form's Turnstile check. ⚠ `QUOTE_ALLOWED_ORIGINS` and
   `LOOKUP_ALLOWED_ORIGINS` are not in `config/deploy.yml`, so neither has ever reached the
   container: the lists in the code are what runs. (The quote form checks no Turnstile
   hostname, and still will not.)
2. ⚠ **OUR OWN STOCK UNDER EITHER NAME** (`lib/data` `isSampleVendor`). A line is a sample
   because its vendor is "JK Cabinets 2 You", exactly. **Without this, every sample order after
   the vendor changes would be filed as a CABINET order**, waiting for a manufacturer's
   acknowledgment that never comes. The measuring visit is known by its product or SKU, not
   its vendor (`lib/measuring`), and is safe — while those two products are kept, not made
   again.
3. **The customers' estimate pages on a second address**, `estimates.sagewoodandbrass.com`,
   beside the old one (`config/deploy.yml` `proxy.hosts`, `lib/customerHost`, the image rule in
   `next.config.mjs`). Links in emails stay on the old one until Rebrand 2. ⚠ Needs a DNS A
   record first.
4. **Company addresses in an estimate's notes** (`lib/estimateContact`): both new domains and
   844-803-2227 are ours, so they no longer hold sending as a customer's.
5. **A person under either email.** A sender and a follow-up are found in Help Scout by the
   exact email on their OMS profile. If one side changes to `@sagewoodbrass.com` first, sending
   asks for a user each time and follow-ups go unassigned. The same name at either company
   domain becomes the same person (`lib/helpscout` `userByEmail`, and Send).

**To prove:** each endpoint from all four addresses, and refused from look-alikes (another
ending, http, a longer name); samples, mixed and measuring orders under both vendor names,
through the real webhook; both estimate hosts, each serving only the customer's paths; the
people match, and never a customer at another domain; every earlier suite.

## 5. Rebrand 2 — launch day: DESIGN, not built

One deploy, proved ahead and run by Garrett the hour the store switches (about ten minutes).
Pictures to him first. **A small migration.**

**One home for the name** (`lib/brand.ts`, new): name, website, email, phone, logo. Everything
below reads it. ⚠ **An estimate remembers the name it was sent under** (a column on
`estimate_revisions`, set by the database when it is sent; every one sent before launch is
JK's): its page, its PDF and its email read that.

| Where | What it says now | After |
|---|---|---|
| Estimate PDF (`lib/estimatePdf`, `lib/estimateLogo`) | the JK mark, jkcabinets2you.com, 480-219-9580, the file's author | the new logo, sagewoodandbrass.com, R3 |
| Estimate email (`lib/estimateEmail`) | logo, name, info@, the store and FAQ links, estimates.jkcabinets2you.com | the new ones. ⚠ A NEW picture file: `/mail/logo.png` stays, emails already sent load it |
| Customer's page (`app/e/[token]`) | mark, name, info@, the tab's title and icon | the new ones, by the name it was sent under (R2) |
| Estimate links (`ESTIMATES_URL`) | estimates.jkcabinets2you.com | estimates.sagewoodandbrass.com. ⚠ Old links go on working at the old address |
| Send's review, "Measured by …", the measuring credit | JK Cabinets 2 You | Sagewood & Brass |
| Estimate numbers (R1) | JK-EST-1042 | SB-EST-2001 on; both read everywhere, in the database's own words too |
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

- **A name is data somewhere.** The dangerous line in a rebrand was not a logo but the vendor
  that tells a sample from a cabinet order.
- **A setting nobody passes to the container is not a setting:** two allow-lists "in the
  environment" have only ever been the code's own.

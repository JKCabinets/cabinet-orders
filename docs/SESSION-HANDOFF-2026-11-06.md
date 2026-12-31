# Start here — session handoff, 2026-11-06

⚠ **NO LONGER THE START POINT (2026-12-31):** begin at
`SESSION-HANDOFF-2026-12-31.md`. This file keeps the method (§3), the open list (§4)
and the designs and results of items 5 to 22 (§6). It superseded
`SESSION-HANDOFF-2026-11-04.md` as where a session starts. The 2026-11-04/06 session finished **item 5** — all four parts
and 4c, each deployed and checked live. Item 5's record is in
`SESSION-HANDOFF-2026-11-03.md` §6.3 (its home since its plan); this file points
into it rather than copying it, and records the rest. ⚠ **AMENDED through
2026-12-28** by the 2026-11-10/12-16 session: §4 items 1–4 done, items 8, 9,
10 and 12 designed, built and LIVE, item 11 done in part, item 6's three
bundles, item 7a, and items 7b and 13 designed, built and LIVE (§6), the
catalogue sync's one red (§6.4); items 15 and 16 found (§4 item 5). On
2026-12-16: the catalogue sync's second red (§6.22), item 17 proposed, item
18 — estimates — designed (§6.23) and decided (§6.24), and item 19 — measuring
bookings — designed (§6.25), built, deployed and LIVE (§6.26); item 20 found.
On 2026-12-17: item 18's part 1a built, migrated, deployed and LIVE, and the
Shopify app given `read_customers` (§6.27); item 18 revised to Garrett's notes
and mockup, and decided (§6.28) — 1b next; item 21 found. On 2026-12-18:
Next.js 16.4.0 → 16.5.3, for two critical advisories — item 20 in part
(§6.29); then item 18's part 1b built, migrated, deployed and LIVE, and the
Shopify app given `read_markets` (§6.30); Garrett's first look at it, four
changes asked, designed and decided (§6.31), built, deployed and LIVE (§6.32);
then 1c — sending, the customer's answer and a custom job's estimate status,
with Garrett's workflow note and a draft test in Help Scout — designed and
decided (§6.33). On 2026-12-19: 1c built, migrated, deployed and LIVE, with
Garrett's DNS record for `estimates.jkcabinets2you.com` (§6.34). On
2026-12-21: the live test — sent, viewed, a question, accepted — and one
fault found in it, held, fixed, deployed and LIVE (§6.35); then Garrett's
look: part 1d, designed with his adjustments and decided, in two deploys
(§6.36); Deploy 1 — an accepted estimate protected, the Estimates page — built,
migrated, deployed and LIVE (§6.37); Deploy 2 amended by him and decided — to
build (§6.38), and amended once more (§6.39); then item 22, estimates imported
from 2020 Design with Manufacturers & Spec Books, designed (§6.40). On
2026-12-22: both agreed, with a discount on one group added to Deploy 2 and
pricing by manufacturer (§6.41); then Deploy 2 built, migrated, deployed and
LIVE (§6.42); Garrett's look at it, four changes and the email in spam,
designed and decided (§6.43), built, migrated, deployed and LIVE (§6.44); and item
22's Import A, Manufacturers & Spec Books, built, migrated, deployed and LIVE
(§6.45). On 2026-12-23: ⚠ its scope changed by Garrett — the catalogs and price books
paused, their work kept — and Cabinet Pricing with Import 2020 Design designed,
approved with his adjustments, built, migrated and deployed (§6.46). On 2026-12-28: the
2020 Quote imported, with dealer costs and a Manager's prices held for review, built,
migrated and deployed (§6.47); then its catalogs chosen first and Superior's Quote taken,
built and deployed (§6.48), and Room → Group → category agreed (§6.49).

## 0. A new session, first

1. **Snapshot, on the box**, after this file's commit:
   ```bash
   cd ~/cabinet-orders && git archive --format=tar.gz -o ~/repo50.tar.gz HEAD && cd ~ && sha256sum repo50.tar.gz > repo50_tar_gz.sha256
   ```
2. **Upload** `repo50.tar.gz`, `repo50_tar_gz.sha256`, this file, and the
   harness archive `harness-2026-12-28b.tar.gz` with its
   `harness-2026-12-28b_tar_gz.sha256` (handed over together, 2026-12-28) —
   it carries items 10, 12, item 6's three bundles', item 7a's, items 7b and
   13's, item 19's, item 18 part 1a's, the Next.js upgrade's, item 18 part
   1b's, its four changes', part 1c's, its live-test fix's and part 1d's
   three deploys' files (§6.13, §6.15, §6.17, §6.19, §6.21, §6.26, §6.27,
   §6.29, §6.30, §6.32, §6.34, §6.35, §6.37, §6.42, §6.44), and item 22's package and
   readers (§6.40), its Import A's (§6.45), the paused catalog work and Cabinet
   Pricing's (§6.46), and the Quote's (§6.47, §6.48). Check both hashes — by VALUE: an upload
   renames `x.tar.gz` to `x_tar.gz`, so `sha256sum -c` fails on the name (§3).
3. **Read this file whole**, then the method (§3), before any change.

## 1. Where things stand

**The box** (`5.78.220.153`, `~/cabinet-orders`, `main`): `HEAD` is *"Docs:
item 22, catalogs chosen first, live (2026-12-28)"*, `HEAD~1` *"Item 22: catalogs chosen
first, and Superior's Quote (2026-12-28)"* (deployed), `HEAD~2` *"Docs: item 22, the 2020
Quote live (2026-12-28)"*, `HEAD~3` *"Item 22: the 2020 Quote imported, and dealer costs
(2026-12-28)"* (deployed), `HEAD~4` *"Docs: item 22, Cabinet Pricing live
(2026-12-23)"*, `HEAD~5` *"Item 22: Cabinet Pricing, and Import 2020 Design
(2026-12-23)"* (deployed), `HEAD~6` *"Docs: item 22, Import A live
(2026-12-22)"*, `HEAD~7` *"Item 22, Import A: Manufacturers & Spec Books (2026-12-22)"*
(deployed) (their hashes: `git log -8`), `HEAD~8` `77ae0f0`
*"Docs: item 18 part 1d, one estimate number, live (2026-12-22)"*, `HEAD~9` `7770924`
*"Item 18 part 1d: one estimate number for each custom quote; lit buttons
(2026-12-22)"* (deployed), `HEAD~10` `8ce26fe` *"Docs: item 18, four changes after
Deploy 2, decided (2026-12-22)"*, `HEAD~11` `be89418` *"Docs: item 18 part 1d, Deploy 2 live
(2026-12-22)"*, `HEAD~12` `e587010` *"Item 18 part 1d, Deploy 2: the estimate on
its page, accepted is final, group discounts (2026-12-22)"* (deployed), `HEAD~13` `05b6f9b`
*"Docs: items 18 and 22 agreed; group discounts, pricing by manufacturer
(2026-12-22)"*, `HEAD~14` `588ca8a` *"Docs: item 18
Deploy 2 amended; item 22, 2020 import, proposed (2026-12-21)"*, `HEAD~15`
`e63a86c` *"Docs: item 18 part 1d, Deploy 2 decided (2026-12-21)"*, `HEAD~16`
`5fe80d7` *"Docs: item 18 part 1d, Deploy 1 live (2026-12-21)"*, `HEAD~17`
`2c90a50` *"Item 18 part 1d, Deploy 1: an accepted estimate protected
(2026-12-21)"* (deployed), `HEAD~18` `43d3c53` *"Docs: item 18 part 1d decided
(2026-12-21)"*, `HEAD~19` `0dc5dc1` *"Docs: item 18 part 1c's live test and
fix; part 1d designed (2026-12-21)"*,
`HEAD~20` `e3e57a2` *"Item 18 part 1c: a sent email found as Help Scout lists
it (2026-12-21)"* (deployed), `HEAD~21` `17aac11` *"Docs: item 18 part 1c live
(2026-12-19)"*, `HEAD~22` `9eff3b6` *"Item 18: estimates, part 1c
(2026-12-19)"* (deployed), `HEAD~23` `2aaad2d` *"Docs: item 18 part 1c designed
(2026-12-18)"*, `HEAD~24` `120a214` *"Docs: item 18
part 1b's four changes live (2026-12-18)"*, `HEAD~25` `aae290b` *"Item 18:
part 1b's four changes (2026-12-18)"* (deployed), `HEAD~26` `5218d89` *"Docs:
item 18 part 1b's four changes designed (2026-12-18)"*, `HEAD~27` `a6d1547`
*"Docs: item 18 part 1b live (2026-12-18)"*, `HEAD~28` `bc858a2` *"Item 18:
estimates, part 1b (2026-12-18)"* (deployed), `HEAD~29` `a510558` *"Docs:
Next.js 16.5.3 live (2026-12-18)"*, `HEAD~30` `c132d32` *"Next.js 16.4.0 to
16.5.3: two critical advisories (2026-12-18)"* (deployed), `HEAD~31`
`244e8e5` *"Docs: item 18 part 1a live, revised and decided (2026-12-17)"*,
`HEAD~32` `b50a3c5` *"Item 18: estimates, part 1a (2026-12-17)"* (deployed).
**The next chain checks: `HEAD`'s subject is that one, tree clean.** ⚠ **The
running image is `HEAD~1`, the catalogs chosen** (§6.48); against
this docs `HEAD` the image check reads MISMATCH until the next deploy, by
design. ⚠ **Production's
database carries item 7a's migration** (`2026-11-24-quote-helpscout.sql`, run
2026-11-30 before the deploy, its check line as expected), **item 7b's**
(`2026-11-30-risk-hold.sql`, run 2026-12-01 before the deploy, its check line
as expected), **item 19's** (`2026-12-16-measuring-bookings.sql`, run
2026-12-16 before the deploy, its check line as expected), **item 18 part
1a's** (`2026-12-17-estimates.sql`, run 2026-12-17 before the deploy, its check
line as expected), **part 1b's** (`2026-12-18-estimates-1b.sql`, run
2026-12-18 before the deploy, its check line as expected, §6.30), **part
1c's** (`2026-12-19-estimates-1c.sql`, run 2026-12-19 before the deploy, its
check line as expected, §6.34) **and part 1d's three**
(`2026-12-21-estimates-1d-protect.sql`, run 2026-12-21 before its deploy,
§6.37; `2026-12-22-estimates-1d.sql`, run before its deploy, §6.42;
`2026-12-22-estimates-one-number.sql`, run before its deploy, §6.44), **and item
22's three** (`2026-12-23-spec-books.sql`, run before its deploy, §6.45;
`2026-12-24-cabinet-pricing.sql`, run before its deploy, §6.46;
`2026-12-24-quote-import.sql`, run before its deploy, §6.47). **DNS:** `estimates.jkcabinets2you.com` → the
box (Garrett, 2026-12-19), the customer's estimate pages' own host.
`~/cron-jobs/run-cron.sh` is bundle 2's (`2c3c64c7…`), installed by its chain;
the deploy chain's cron diff checks it. The 2026-11-04/06
session's commits — `git log --oneline
d04a568..2a7a20c` and after — each a design record, then its part and its
docs: part 2 (`4ccd94d`, its live record `2a7a20c`), part 3 (design `841fe89`,
`3914bc0`), part 4 (`5c8ea73`), its session record.

**Production's database:** this session's two migrations are above. `shopify_products` holds
3,064 rows, 2,622 current — every variant Shopify has, the 85 REST hid
included — every current row with its options recorded; no colour mapping
discontinued (11-03 §6.3, "Part 2, LIVE").

**Shopify:** ⚠ **the app's permissions** since 2026-12-17 — the Dev
Dashboard's `cabinet-orders-sync-8`, accepted in the store — add
**`read_customers`** (version 7, §6.27) and **`read_markets`** (version 8,
§6.30) to `read_inventory`, `read_products`, `write_orders` and
`write_merchant_managed_fulfillment_orders`. Every call the OMS makes is GraphQL **`2026-10`**, through
`lib/shopify`'s one strict call and one constant; **no REST is left**. The
webhook subscriptions — **six** since 2026-12-01, `ORDERS_RISK_ASSESSMENT_CHANGED`
added by item 7b (§6.21) — deliver in **`2026-10`** — the app's own setting in
Shopify, moved 2026-11-05 (4c); `GET /api/shopify/webhooks` lists each one's
`apiVersion`. The first order on those payloads, #1078 (2026-11-09, 21:28
UTC), was taken in cleanly: its project and its cabinet group. ⚠ **Every test
order, #1078 among them, was deleted 2026-11-16** (Garrett): Shopify answered
no orders, and the OMS held no Shopify purchase (§6.5). **One test order
since: #1079** (SHO-1079, HCI only, at New when seen) — items 10 and 12 were
checked on it (§6.7, §6.9), and item 6's first bundle, when it was still the
only purchase (2026-11-23, §6.13); it can go with the next clean-up. **And
#1080** (SHO-1080, HCI only, 2026-12-01): item 7b's live check (§6.21);
cancelled in Shopify by Garrett the same day (*"Test order was canceled"*).

**Cron** — eight jobs (`scripts/cron/crontab`, installed 2026-11-05):
`sync-shopify-catalog`, 10:00 UTC daily, joined them. ⚠ **The deploy chain runs
`npx next typegen` before `npx tsc --noEmit`** (§3). **healthchecks.io:** eight
checks, the dashboard's "Catalog sync" row holding the Avis and Shopify ones.
`sync-shopify-catalog` went red twice, 2026-11-17 and 2026-12-02 — each a slow
read at Shopify, nothing written, the next run clean (§6.4, §6.22); a second
try before going red is proposed as item 17 (§4 item 5).

**The GHCR token** was renewed 2026-12-22 (Garrett); its date is the Monday
check's log, which turns red 14 days ahead (OPERATIONS §5). **The website team:** as 11-04
§1 — they will confirm when the claims form's `submission_id` is live.

## 2. Done this session — all deployed, all checked live

- **Item 5 part 2 — the catalogue from Shopify's own answer** (`4ccd94d`): the
  full sync over GraphQL, read whole; daily at 10:00 UTC with its own check;
  the product webhook reads the product from Shopify. First run as predicted,
  2,622 synced; the product webhook's first live update kept every variant.
- **Item 5 part 3 — the payment-status backfill and its button deleted**
  (`3914bc0`): the app's last REST call.
- **Item 5 part 4 — one API version, one strict call** (`5c8ea73`): every call
  through `lib/shopify` on `2026-10`, after a read-only schema check validated
  all 13 operations against Shopify's own 2026-10 schema; webhook-health no
  longer reads a refused answer as "no orders" (11-03 §4 item 7); item 67's
  comments.
- **4c — the webhooks' payload version:** the handler's ~45 payload fields set
  against Shopify's 2026-07 and 2026-10 release notes (no change to any), then
  moved to `2026-10` by Garrett; the first delivery on it answered 200.
- Every detail, proof and live result: 11-03 §6.3, "Part 2" to "4c".
- ⚠ **An IP block, not the OMS's:** Hetzner blocked the server's IP 2026-11-05,
  about 11:45 → 17:55 UTC; the cause was on Garrett's end and he resolved it.
  What it took down and how it was recovered: 11-03 §6.3, "Part 2, LIVE".
- **The cron log, read whole** (2026-11-06; 6,696 lines, 2026-05-20 →
  11-06): every line accounted for; **no scheduled run missed** since August
  (helpscout-sync since 10-07, webhook-health since 10-01); the 265 entries
  that are not a clean `rc=0` fall into seven episodes, all known — the TLS
  errors of 05-21 → 07-24 (every job; `delivery-complete` never once ran clean
  and was retired after 07-23), the Avis 500s of 08-07 → 08-18, webhook-health's
  first day (08-20), a malformed ping URL (08-26), helpscout-sync's first run
  (10-06), SHO-1059 (10-19), and the IP block. teams-digest skipped with
  `TEAMS_WEBHOOK_URL not set` until 10-21, and has posted every weekday since.

## 3. Method — what holds

The full method is in `SESSION-HANDOFF-2026-09-15.md`; then 10-13 §2 (which
10-29 §2 keeps), 10-29 §2, 11-02 §2 and §3.8, 11-03 §3 and the rules of 11-03
§7.4, and 11-04 §3. In brief: read whole; design before code, decided by
Garrett and committed before the build; build in parts, each proven against
the deployed code as the control; ship as an anchored, pinned patch script; a
migration probed, transcribed and proven first.

**This session's lessons, each paid for once:**
- ⚠ **Every deploy chain runs `npx next typegen` before `npx tsc --noEmit`.**
  The box keeps route types Next.js generated earlier; a deleted or renamed
  route leaves them naming a file that is gone, and the typecheck fails on the
  stale list. Regenerating changes no tracked file.
- ⚠ **Check the control tree against the box by its pins before building on
  it.** A reply that never reached Garrett had edited five files in the
  sandbox, which keeps its files; the control tree, copied from the working
  tree, carried them. Found only because a file read differently from its
  first reading; reset and rebuilt in view (11-03 §6.3, "Part 4, as built").
- **A wrong-base test needs the true tree,** rebuilt and checked by its pins:
  a tree renamed twice was mislabelled, and "passed" for that reason.
- **Whole files, not filtered views** (Garrett, 2026-11-06): pull the file and
  account for every line — a `tail` had hidden part of a day.
- **Ask the data before the theory:** the IP block's start was first read off
  which checks were red (08:00); the log said 11:45 — the green ones had simply
  not been due.
- **The webhooks' payload version is the app's setting, not the code's**
  (OPERATIONS §8).
- **The harness:** PostgreSQL stops after every command (start it first); a
  database copied by TEMPLATE loses `hx.sandbox`; `pg_dump` writes a random
  `\restrict` line, so a snapshot keeps rows and sequences only; the Supabase
  stand-in now sends an array-typed RPC argument as an array; a page can be
  mounted and clicked in jsdom; `make_patch_script.py` builds the patch,
  pinned deletion included.

**The 2026-12-18 lessons (item 18, part 1b):** at the end of §6.30 — a
test server stopped by its PID or port (Next renames its process); a
design's Shopify field probed before the build; a screen the content-security
policy governs proven in a real browser.

**The 2026-12-18 lesson (Next.js 16.5.3, §6.29):** read `npm audit
--omit=dev` before and after any change to the lockfile — two clean libraries
being added is how 16.4.0's critical advisories were found.

**The 2026-12-17 lessons (item 18, part 1a):**
- **A migration runs minutes before its deploy, so it must serve the live
  code too:** a column the running code reads stays until a later deploy no
  longer reads it; a rule that changes accepts both the old shape and the new
  (§6.28: the accountant's columns kept; documents v1 and v2 both valid).
- **Two requests on leaving a page race:** the builder's save and its lease's
  release went as one request, the server doing them in order (§6.27).
- **A permission a design relies on is checked on the box before the build**,
  not assumed: `read_customers` had never been granted (§6.27).

**The 2026-12-16 lessons (item 19):**
- **Supabase's SQL editor warns of a new table without RLS whatever the file
  does.** **Run without RLS** runs the file as pasted; a file that enables RLS
  itself says so in its check line (`"rls": true`). The other button adds a
  statement of its own, and the result shown may no longer be the check.
- **A new table: confirm the server's grants on production**
  (`has_table_privilege`). The earlier migrations granted `service_role`
  explicitly; item 19's relied on Supabase's default privileges, as the
  harness's copy of production has them — all true.
- **A failure common to both trees is the harness's until shown otherwise:**
  `prod_base` lacked `damage_reports`, so every Shopify cancel or delete
  failed in both; a stand-in now (§6.26).
- **A rule new at create meets rows made under the old one:** an update must
  ask which rows the new code made before applying it — item 19's guard,
  proven load-bearing (§6.26).

**The 2026-11-30/12-01 lessons (items 7b and 13):**
- **A browser's `net::ERR_NAME_NOT_RESOLVED` is the laptop's own lookup**:
  nothing was sent, so a call like the subscription POST is simply run again
  (§6.21).
- **A stand-in answers in the server's shape, or it proves a different
  screen**: an enrichment stand-in sending a list where the server sends an
  object drew a row named "0"; item 13's shape check now calls it a failure.
- **The harness's Supabase stand-in sent an empty update as SQL**, a syntax
  error PostgREST never makes (it makes no update); a route's
  acknowledge-only request failed there alone. Fixed (the harness README).
- **The real store can be mounted** in jsdom (the realtime client, the session
  and the toast stood in; the store loading through the REAL `/api/projects`
  and `/api/team` on PostgreSQL), so a screen's live update is proven, not
  assumed.

**The 2026-11-10/17 session's lessons:**
- ⚠ **The sandbox can be reset between replies** (found 2026-11-16, after a
  six-day pause): the trees, the harness's new files and PostgreSQL were gone;
  the uploads were not. The control tree was rebuilt from repo30 and the two
  delivered docs patches, and checked against the 18 pins the box had given
  before any edit; the harness's new files were written again. Pack the
  harness archive as soon as its new files are proven; after a pause, check
  what survived before anything else.
- ⚠ **The deploy chain diffs cron** (OPERATIONS §6): `crontab -l | diff -
  scripts/cron/crontab` and `diff ~/cron-jobs/run-cron.sh
  scripts/cron/run-cron.sh`. The 2026-11-16 chain left it out; run the next
  day, clean.
- **A long log, read whole, by shape:** every line given its shape,
  continuation lines attached to their entry, every entry not a clean `rc=0`
  read in full, and the count checked against the last reading's (265 to line
  6,696 — the same, 2026-11-17).
- **The typecheck in the sandbox:** `xlsx` downloads from `cdn.sheetjs.com`,
  which the sandbox cannot reach. Installed from a copy of the lockfile without
  it, both trees carry one TS2307 (the acknowledgment route) and their error
  sets are compared; the box's chain typechecks whole.
- **An upload renames dots:** `x.tar.gz` arrives as `x_tar.gz`, so
  `sha256sum -c` fails on the name — compare the value.
- **A whole page, mounted:** item 9's proof mounted the real `OrderModal` (2,706
  lines) in jsdom with a store stand-in that names any field it was not given;
  a test row needs every field a real row carries (`notes` was missing first).

## 4. Open

1. ✅ **The `sync-shopify-catalog` check's two integrations** ("OMS Health",
   "OMS Health Email"): CONFIRMED by Garrett 2026-11-10 — both on, the check
   green (OPERATIONS §6).
2. ✅ **Where the app's webhook version is set** — ANSWERED by the record: the
   **Dev Dashboard**, where the app's permissions are set too (10-29 §4.6).
   OPERATIONS §8 names it. Closed 2026-11-10: nothing left to do.
3. ✅ **Item 4, Garrett's ruling** — RULED 2026-11-10: the "Delivered" and
   "Delivery date changed" emails go PER LINE, with the wording proposed;
   recorded with feature 9's design, `SESSION-HANDOFF-2026-10-29.md` §4.4,
   and two findings for phase 2's design in §4.3.
4. ✅ **The storage sweep** — DONE 2026-11-10 (Garrett). The dry run listed 7
   files, 256,143 bytes, each placed from the record before anything was
   deleted. `claim-photos` 2: the claims form's two attempts of 2026-11-04,
   CR-1016 and its retry CR-1017 by their times (the claims table rebuilt
   empty since). `order-attachments` 5: QUO-1793816226246's timed-out first
   attempt (2026-11-04, stored after the request gave up, so no row), and one
   each under WRN-1059-1, -3, -4 and SHO-1059-CAB, left by the hand removal
   of 2026-10-19 (10-13 item 40, corrected). Confirmed with 7: `removed: 7`;
   the dry run after it, `count: 0`.
5. From the 11-03 list (§4 there), still open: 8 (UTC "today": a line due today
   reads overdue after 5 p.m. Arizona), 9, 10, and 11 (RECOVERY has never been
   exercised). Item 7 was done with item 5 part 4. ✅ **8 and 9 DONE** —
   designed 2026-11-10, built, deployed 2026-11-16 and LIVE (§6.3). ✅ **10
   DONE** — designed 2026-11-17 (§6.6), with (b) and (c); built, deployed
   and LIVE (§6.7). Open: 11. Numbered on from there:
   - **12. The band's line rows, drawn at once** (Garrett: *"Option A as item
     12"*). ✅ **DONE** — designed 2026-11-18 (§6.8); built, deployed and LIVE
     (§6.9). ✅ **11 DONE IN PART** — designed 2026-11-23 (§6.10); A and E
     done, B and C (the test restores) declined for now, D not run (§6.11).
     Next, as planned: item 7 — item 6's three bundles are done (§4 item 6,
     §6.17); 7a (quote requests) DONE — designed 2026-11-24 (§6.18), LIVE
     2026-11-30 (§6.19); 7b (holding risky orders) and 13 ✅ DONE — designed
     2026-11-30 (§6.20), LIVE 2026-12-01 (§6.21); 14, 15, 16, 17, 20 (in
     part: Next.js done, §6.29) and 21 open; 18 (estimates) designed 2026-12-16 (§6.23) and decided
     (§6.24), 1a built, deployed and LIVE 2026-12-17 (§6.27), revised to
     Garrett's notes and mockup and decided (§6.28), 1b built, deployed and
     LIVE 2026-12-18 (§6.30), Garrett's four changes to it designed
     (§6.31) and LIVE (§6.32), 1c designed and decided (§6.33), built,
     deployed and LIVE 2026-12-19 (§6.34), its live test and one fix LIVE
     2026-12-21 (§6.35), 1d designed and decided (§6.36), its first
     deploy LIVE 2026-12-21 (§6.37), its second decided (§6.38, §6.39,
     §6.41), LIVE 2026-12-22 (§6.42), four changes to it decided (§6.43) and
     LIVE the same day (§6.44);
     19 (measuring
     bookings) ✅ DONE — designed (§6.25), built, deployed and LIVE 2026-12-16
     (§6.26).
   - **13. The enrichment hook hides a failed request** (Garrett, designing
     item 12). `useOrderEnrichment` returns nothing on a refused or
     failed request — silent by design (`lib/useOrderEnrichment` lines 28–31,
     105, 112) — so no screen can tell "waiting" from "failed", and no
     wording fixes that: item 12's rows stay as drawn until the modal is
     reopened. Garrett: *"the hook exposes a failed state, so the band can
     say "couldn't check — reopen the order""*. ✅ **DONE — designed 2026-11-30 (§6.20),
     built, deployed and LIVE 2026-12-01 (§6.21).** ⚠
     Not every missing answer is a failure: the hook asks only about cabinet
     groups not archived (line 82), so an archived group is never asked.
   - **14. The stored files have no backup** (Garrett, 2026-11-23, item 11:
     *"Yes"*). Supabase's backups hold the database and only metadata about
     Storage — its own Backups page says so — so every uploaded file
     (attachments, acknowledgments' kept files, signed receipts, claim
     photos) exists in one place. RECOVERY calls it a known gap. Its own
     item, to design.
   - **15. A jump past a gated stage** (found live, 2026-12-01, item 7b's
     check, §6.21). A cabinet group went from New straight to In production
     in one request — no line's acknowledgment, no start date — and the
     server took it. The two gates ask about one step only: the
     acknowledgment gate fires only when the request's stage is `Entered`
     (`body.stage === "Entered"`, the order route at `0a2bb27`), and the
     start-date gate only when the group is AT Entered (the requirement read
     from the current stage). A jump passes both, and a dateless In
     production row is one `production-complete` can never move on. Older
     than 7b, which let it through correctly (acknowledged). Which control
     sent the jump, to find. Its own item, to design.
   - **16. The order list's PDF pills on a held order** (found building 7b,
     §6.21). The design hid the modal's vendor PDF pills while a purchase is
     held; the order list's rows have their own (`VendorExportPills`, in
     `OrderTable`), which still show. The server refuses the PDF either way —
     the tab shows the hold's sentence — so it is a look, not a gap. A
     one-line change, if wanted.
   - **17. The catalogue sync tries once more before going red** (proposed
     2026-12-16). Two slow mornings at Shopify in fifteen days (11-17, 12-02:
     §6.4, §6.22), each the 15 s read, each leaving the catalogue a day old
     and the check red until the next day's run. The run would read once
     more, after a short wait, before it answers red — the check unchanged, a
     second failure still red. Not yet chosen.
   - **18. Estimates** (Garrett, 2026-12-16: *"I want to implement a estimate
     system into the oms. See mockup and notes."*). Designed 2026-12-16
     (§6.23), in three parts — build, save and print; send from the OMS;
     prices and credits. ⚠ Garrett's decisions the same day (§6.24) make part 1
     the first release — sending, the promotion's settings and the measuring
     credit in it — built in three deploys, 1a, 1b and 1c, after item 19.
     ✅ **1a DONE — built, migrated, deployed and LIVE 2026-12-17 (§6.27).**
     Revised the same day to Garrett's notes and 12-page mockup, and decided
     (§6.28): **1b** — the editor as the mockup, the customer PDF and the
     statuses; **1c** — sending. ✅ **1b DONE — built, migrated, deployed
     and LIVE 2026-12-18 (§6.30).** Garrett's first look: four changes —
     the dialogs, items on a one-amount category, each room's selections, no
     Draft mark — designed and decided (§6.31); ✅ built, deployed and LIVE
     2026-12-18 (§6.32). **1c** — Send estimate through Help Scout, the
     customer's Accept and questions on `estimates.jkcabinets2you.com`, a
     custom job's estimate status, promotions by manufacturer, Waypoint
     printed as chosen — designed and decided (§6.33); ✅ **built, migrated,
     deployed and LIVE 2026-12-19 (§6.34)**, after Garrett's DNS record. ✅
     **The live test, 2026-12-21:** sent, viewed, a question, accepted on his
     phone — and one fault found (an email Help Scout sent, shown "Not
     emailed"; its retry would have sent it twice), held, fixed, deployed and
     LIVE (§6.35). **1d** — the estimate shown whole on the customer's page
     and no longer in the email, acceptance on a confirmation screen with
     its full record, links that expire and can be revoked, the Estimates
     page showing what the customer has, revisions and order integrity, the
     complete timeline — designed with Garrett's adjustments and **decided
     2026-12-21 (§6.36)**. ✅ **Deploy 1 DONE — built, migrated, deployed
     and LIVE 2026-12-21 (§6.37)**: the Estimates page by what the customer
     has, staff's decisions with a draft in progress, and an accepted estimate
     protected from a later revision, by the database first. ✅ **Deploy 2 DONE — built,
     migrated, deployed and LIVE 2026-12-22 (§6.42)**, as he amended it (§6.38,
     §6.39 and §6.41): the whole estimate on the customer's page and nothing of
     it in the email; an accepted estimate canceled, never revised, its copy the
     next revision; each link its own revision's; the acceptance's full record;
     quantities by room; a discount on one group; what was sent kept as sent.
     ✅ **His four changes to it, and the email's pictures (§6.43), DONE — built,
     migrated, deployed and LIVE 2026-12-22 (§6.44)**: one estimate number for
     each custom quote, its versions stacked. Then, in his order: the
     acceptance receipt, Converted to Order, the terms and expiration as
     settings, the one-time code. Later, not scheduled: **protected design
     layouts** (§6.38).
   - **19. Measuring bookings, recognised** (found 2026-12-16, designing item
     18's measuring credit). A booking is a Shopify order of two lines, and
     the webhook files lines by vendor: a booking became ONE Cabinet order at
     New holding both lines (corrected, §6.26 — this said a Sample order and
     a Cabinet order), work no one can do. Designed (§6.25): recognised by its
     products, kept as a purchase with no work order, its details and its
     credit in `measuring_bookings`, a Measuring list. ✅ **DONE — built,
     deployed and LIVE 2026-12-16 (§6.26)**; no booking yet.
   - **20. The build's npm audit** (found deploying item 19, §6.26). The
     image build's `npm ci` reports 12 vulnerabilities (9 moderate, 1 high, 2
     critical); OMS-STATE §7 has `npm audit --omit=dev` at 0 on 2026-10-07.
     Which packages, and whether any ships in the app, to look at. Its own
     item. ⚠ And building 1a in the sandbox (§6.27), the Next.js CLI's own
     notice of a security release for its version — to read with them.
     ✅ **The Next.js part DONE 2026-12-18** — 16.4.0 → 16.5.3, built,
     deployed and LIVE (§6.29): `npm audit --omit=dev` 2 → 1, the whole
     audit 12 → 11. Still to look at: `semver` (moderate) through
     `jsonwebtoken`, the one left in the running app, and ten build-time
     tools (§6.29). Not yet chosen.
   - **21. The Measuring page's actions are not pills** (found building item
     18 part 1a, §6.27). Item 19's **Mark measured** and **Undo** are plain
     buttons; OMS-STATE §1: every action is a pill. A small change, if
     wanted. Not yet chosen.
   - **22. Estimates imported from 2020 Design; Manufacturers & Spec Books**
     (Garrett, 2026-12-21: *"I'd like to move forward with implementing
     automated cabinet quote imports into our OMS estimate system."*). The
     Cabinet List CSV read, checked against the manufacturer's published
     price book, its exceptions settled by the designer, and made a draft
     estimate; an admin page for the books. Waypoint first, then Superior and
     Primary. Designed 2026-12-21 (§6.40), ✅ **agreed 2026-12-22 with
     pricing by manufacturer (§6.41)**. ✅ **Import A DONE — Manufacturers & Spec
     Books, built, migrated, deployed and LIVE 2026-12-22 (§6.45)**: a price book read,
     reviewed and published from a date (Waypoint's March 2025 is the current
     one: Garrett), each manufacturer's multiplier and markup, a manufacturer
     added. ⚠ **THE SCOPE CHANGED 2026-12-23 (§6.46):** the books, 2020's
     catalog ZIPs and their matching are PAUSED, the work kept; ✅ **Cabinet
     Pricing and Import 2020 Design DONE**: 2020's CSV made into a draft's lines,
     by its own numbers, at each cabinet line's multiplier and markup; ✅ **the 2020
     Quote DONE** (§6.47): the file to import, held to its own totals. ✅ **its
     catalogs chosen first, and Superior's Quote, DONE** (§6.48). ⚠ **Next: Room →
     Group → category** (§6.49, agreed 2026-12-28; screens to Garrett before its
     deploy), then the rest of the second deploy (§6.47, "After it").
   - **23. The Admin page's first draw** (found building Import A, on the live
     code too). In Chrome's console, React says what the server drew is not what
     the page drew (error 418), and draws it again. Nothing is seen or lost. To
     look at, if wanted. Not yet chosen.
6. ⚠ **IN THREE BUNDLES (Garrett, 2026-11-23: "lets proceed with your
   recommendations").** Bundle 1, what staff screens show wrong — the
   backorders sort, the calendar's saves, the strip's claim, the projects
   page's attention, the back-on date, `missing_mod_value` — ✅ **DONE:
   designed 2026-11-23 (§6.12), built, deployed and LIVE (§6.13).** Bundle 2,
   the quiet admin and ops failures — the admin Shopify page, the admin home's
   warning, `cron.log`'s ping ids, and the calendar's delivery save (found
   building bundle 1) — ✅ **DONE: designed 2026-11-23 (§6.14), built,
   deployed and LIVE (§6.15).**
   Bundle 3, one rule everywhere — Waypoint's three tests, the vendor sorts,
   the raw ISO dates, and with them two dates in "Nov 17" form and revenue's
   month at Arizona midnight — ✅ **DONE: designed 2026-11-23 (§6.16), built,
   deployed and LIVE (§6.17).** Recorded only: the sync's retry, the product webhooks,
   the system map's line (Garrett's to edit); and with bundle 3, the admin
   pages' own vendor orders and the Shopify page's "Synced" time (§6.16).
   **Found this session, left for their own look:** the admin home's warning
   of orders "with no total recorded — backfill via Shopify sync" names the
   wrong tool; the admin Shopify page shows nothing when a sync fails (`if
   (data.ok)`, an empty `catch`); no product create or delete webhook is
   subscribed — the daily sync covers both. And (found 2026-11-10) the system
   map still reads "Planned (feature 9 phase 1)", live since 2026-11-02.
   **Found 2026-11-10, reading for items 8 and 9:**
   - A member's "back on" date (`oooUntil`, stored `YYYY-MM-DD`) shows a day
     early: `new Date(...)` reads it as UTC midnight, 5 p.m. the day before
     in Arizona — `app/team/page.tsx`, `ProfileView`, `ProfileSummary` (not
     yet read whole).
   - Raw ISO dates on staff screens ("Exp 2026-11-10", "Starts …", "Sched
     …"), where every other date reads MM/DD/YYYY (09-15 item 11): the
     backorders page, `OrderTable`'s status labels, the line editor's
     tooltips, the calendar.
   - The calendar's two saves close the editor without checking the server's
     answer (`saveDelivery` reads none; `saveProductionDates` closes on a
     refusal too).
   - `lib/backorders` sorts "oldest first" by `orders.date`, the yearless
     display string the screens stopped reading 2026-10-19.
   - The order modal's group strip reads `claimed_by` off the group, so every
     group of a claimed Shopify purchase reads "unclaimed" there.
   - The review-reason labels are two copies (`OrderDetails`, the export
     route), and both lack `missing_mod_value`, which reads "Review".
   **Found 2026-11-17:**
   - The daily catalogue sync does not try again: one slow morning leaves the
     catalogue a day old and the check red until someone runs it (§6.4).
     Recorded; a design only if it recurs or Garrett wants it to retry.
     ⚠ It recurred 2026-12-02 (§6.22): item 17 (§4 item 5).
   - `cron.log` holds four checks' ping ids: `run-cron.sh` logs a `/fail` ping
     it could not send with only `/fail` cut (OPERATIONS §6).
   - The projects page calls `attentionFor(g)` with no enrichment, so its
     "Needs attention" filter and count and each row's lead never include the
     acknowledgment or receipt reasons the work queue and dashboard show —
     the shape `attentionForProject`'s 2026-09-08 comment calls "identical to
     the feature not working" (found reading for item 10).
   **Found 2026-11-18, reading for item 12:**
   - Waypoint is tested three ways: the server's `isWaypointVendor`
     (`lib/vendorFamily` — the acknowledgment route, which decides whether an
     upload is checked; the fingerprint; the stage sentences); a regex in
     `AcknowledgmentPanel` (line 18) and the band (line 762) that also
     accepts a bare "Select"; and `ackStatus`'s `/waypoint/i`
     (`hasWaypoint`). The names lines carry (HCI, J&K and Waypoint
     Cabinetry) get one answer from all three; "Select Cabinetry", the
     storefront alias no line carries, is Waypoint to the first two and not
     to the third. The band moves to the server's test with item 12 (§6.8).
   - Two other screens order vendors by their own copy of the rule:
     `OrderDetails`' Full Order sections (line 123, `localeCompare` in the
     browser's locale) and the export route's headings (line 225, on the
     server, "Unassigned" last). Not the band's; today's names sort the same
     in every locale tried (§6.8).
   **Found 2026-11-23, building bundle 1:**
   - The calendar's delivery save writes to Shopify on every save of a group
     that carries the Shopify order's id — it always sends the window and the
     notes, and the route syncs on either being present — and the calendar
     shows nothing of Shopify's answer, so a failed write there is silent.
     Bundle 1 gave the production card its true line only, as designed; the
     delivery card never had one. In bundle 2 (Garrett: *"I agree, In"*).
   **Found 2026-11-23, designing bundle 2 — for later** (Garrett: *"We can
   work on these later"*):
   - Revenue's month and year begin at UTC midnight
     (`app/api/admin/revenue/route.ts` lines 35–40) — 5 p.m. Arizona — so an
     order placed the last evening of a month counts in the next, and on
     12/31 in the next year. ✅ Done in bundle 3 (Garrett: *"Yes to at
     midnight"*, §6.16, §6.17).
   - The revenue route admits any signed-in member (`requireAuth`, line 72);
     only `/admin` reads it, and every other admin-only route requires an
     admin. `/api/admin/health` is the other `requireAuth`, but the dashboard
     reads health for everyone.
   - The unpriced count includes refunded purchases, which the sums leave out.
   - The Shopify page's "No vendor" choice is `""`, the same as "All
     vendors": it lists every product.
   - (Found live, 2026-11-23.) The Shopify page reads every one of the 2,652
     SKUs out of stock: the sync stores Shopify's `inventoryQuantity`, writing
     0 when Shopify gives none (`lib/shopifyCatalogue` line 83), and a
     made-to-order product is likely not stock-tracked — so "not tracked"
     reads "out of stock". To confirm in Shopify before any design.
7. **The website team's answers (2026-11-09)** to the questions sent as the
   10-29 record has them — that notifications plan stands:
   - **Quote requests:** the website sends each only to the OMS's quote
     endpoint and does not push it into Help Scout. They ask the **OMS** to
     create a Help Scout conversation for each, as it does for claims, tagged
     exactly `quote-request` (the Custom Quote Request view shows only
     those), and to tell them when a test quote can confirm it. **An OMS
     feature, to design.** Item 7a: ✅ **DONE: designed 2026-11-24 (§6.18),
     built, deployed and LIVE 2026-11-30 (§6.19)** — Garrett's test quote is
     conversation #68; the website team to be told it can be confirmed.
   - **The shipping confirmation:** Shopify has no on/off switch — it is sent
     whenever a fulfilment is created with the customer notified (OPERATIONS
     §8, corrected). Garrett: tested in the last session — the email arrived
     2026-11-02 (11-03 §1), and on a mixed order it lists only the lines that
     ship — so their offered joint test on #1078 is optional. (#1078 was
     deleted 2026-11-16 with every test order.)
   - **Risky orders:** nothing holds them; Shopify rates each order low,
     medium or high and shows it, but does not stop the order. Production
     starts in the OMS, so the hold belongs there, from that rating (they
     offered a tag if easier). Garrett: *"Okay, that sounds good"*. **An OMS
     feature, to design** — beside the payment hold. Item 7b: ✅ **DONE:
     designed 2026-11-30 (§6.20), built, deployed and LIVE 2026-12-01
     (§6.21)** — from Shopify's own verdict, no tag needed; the website team
     can be told it is live.

## 5. Where each fact lives

`README.md` points here. `docs/OMS-STATE-2026-08-26.md` — what the system IS.
`docs/OPERATIONS-2026-08-26.md` — the business, services, credentials, cron,
checks, and why. `docs/RECOVERY.md` — when it has gone badly wrong. The
handoffs — each session's decisions; item 5's are in
`SESSION-HANDOFF-2026-11-03.md` §6.3, and the 2026-11-10/18 session's in §6
below. One fact, one home.

## 6. 2026-11-10 to 12-16 — this session's designs and results

Items 1 to 4 of §4: done and recorded there (`8ffab24`). Items 8 and 9 of the
11-03 list (§4 item 5): designed below, each agreed by Garrett and committed
before any code (`3eab9e5`); built together, one commit each, one deploy, item
9's patch pinned on item 8's (both touch `production-complete` and
`OrderDetails`) — as built and live, §6.3. Then the catalogue sync's red
(§6.4), the ingestion check's 0 and 0 (§6.5), item 10's design (§6.6), item
10 as built and live (§6.7), item 12's design (§6.8), item 12 as built and
live (§6.9), item 11's design, with its read-only part's facts (§6.10), and
item 11 as done (§6.11), item 6's first bundle's design (§6.12), that
bundle as built and live (§6.13), the second bundle's design (§6.14), that
bundle as built and live (§6.15), the third bundle's design (§6.16),
that bundle as built and live (§6.17), item 7a's design (§6.18), item 7a as
built and live (§6.19), items 7b and 13's design (§6.20), items 7b and 13 as
built and live (§6.21), the catalogue sync's second red (§6.22), item 18's
design, the estimates (§6.23), Garrett's decisions on it (§6.24), item 19's
design, measuring bookings (§6.25), item 19 as built and live (§6.26), item
18 part 1a as built and live (§6.27), item 18 revised and decided (§6.28),
Next.js 16.5.3 (§6.29), item 18 part 1b as built and live (§6.30),
Garrett's four changes to it, designed (§6.31), and as built and live
(§6.32), part 1c, designed and decided (§6.33) and as built and live
(§6.34), its live test and fix (§6.35), part 1d, designed and decided
(§6.36), its first deploy as built and live (§6.37), and its second, amended
and decided (§6.38, §6.39); item 22, estimates imported from 2020 Design
(§6.40); both agreed, with group discounts and pricing by manufacturer
(§6.41); Deploy 2 as built and live (§6.42); and four changes to it, decided
(§6.43) and as built and live (§6.44); and item 22's Import A as built and live
(§6.45), then its scope changed, Cabinet Pricing and Import 2020 Design as designed,
decided and built (§6.46), the 2020 Quote (§6.47), its catalogs chosen first (§6.48),
and the rooms' groups as designed (§6.49).

### 6.1 Item 8 — Arizona's "today". DESIGN, agreed 2026-11-10

Garrett: *"That looks good, and yes the calendar should be in it"*.

**Read whole:** `lib/dates` (115 lines), `lib/dateUtils` (60), `lib/backorders`
(206), `lib/data` (1,445), `app/backorders` (294 + 12),
`components/OrderDetails` (627), `components/OrderTable` (1,329),
`app/api/cron/production-complete` (153), the readers — the dashboard (1,040)
and the sidebar (531) — and the calendar (703). Every place that derives a day
from the clock was found by its output across the code, and every DATE field
parsed or compared against the clock checked the same way: the family is
complete.

**Found — seven places take "today" as UTC's date** (`toISOString()`), which
from 5 p.m. to midnight Arizona is already tomorrow (the record said five):
1. `lib/backorders` `rollupBackorders` — the dashboard's "past commit" and the
   backorders page's "Past" count a line due today as missed.
2. `lib/data` `getBackorderStatus` — `OrderTable`'s "N backordered" at At
   cross dock clears a day early.
3. `BackordersClient` (line 256) — "· past" on a line due today.
4. `OrderDetails` (line 218) — a line's pill reads "ready" the evening before.
5. `OrderTable` (line 1100) — "Early Push" turns to "Mark Cross-dock" the
   evening before the ship date. New to the record.
6. `production-complete` (line 12) — a run by hand after 5 p.m. moves
   tomorrow's orders a day early; harmless at its scheduled 08:00 UTC (1 a.m.
   Arizona), when the two dates agree. 10-29 §2.1 noticed it; no list held it.
7. `lib/backorders` `flattenBackorderedLines` — no caller anywhere.
And **the calendar's "today"** (its highlight, the month it opens on) is the
browser's own clock: right only on a computer set to Arizona.

**The change:** 1–6 take phase 1's `arizonaToday()` from `lib/dates`, the rule
the fulfilment run and `lib/shipDates` already use; the two `todayIso`
parameters stay for tests, their comments corrected (both said "local"). 7 is
deleted with a one-line note — dead code carrying the fault would read as live
(09-15, "The standard"). The calendar's "today" and starting month come from
`arizonaToday()`. `arizonaToday`'s comment ("five places found") names its
users. No migration; no change to what any route accepts or stores.

**The proof, the deployed code as the control:** the functions and the three
screens (jsdom) at 4:30 p.m. Arizona (both agree), 5:30 p.m. and 11:59 p.m.
(the control already "tomorrow"), midnight (both move), and New Year's Eve —
each with the browser in Phoenix and in Tokyo; `production-complete` on
PostgreSQL at 08:00 UTC (identical) and at 6 p.m. Arizona (the control
advances tomorrow's order, the new code does not); the typecheck, both trees'
error sets identical and a planted error caught in each changed file; the
patch on box-shaped trees.

### 6.2 Item 9 — three loose ends. DESIGN, agreed 2026-11-10

Garrett: *"Look right, lets proceed"*.

**Read whole:** `scripts/cron/run-cron.sh` (161), `FullOrderGroup` (62),
`OrderModal` (2,706), the export route (631), `lib/skuDecoder` (192);
`production-complete` and `OrderDetails` with item 8.

**(a) `production-complete`'s trail row.** The order moves (its error checked),
then the "Production complete — moved to At cross dock automatically" row is
inserted with its error discarded: a failed insert leaves a moved order with no
trail line, and the run reports full success. **The change:** the error is
checked, logged and named in the answer (`trail_failed`: the order and the
reason). The status stays 200 — the route's own rule for a partial failure,
and the move happened. `run-cron.sh` writes every answer's body to `cron.log`
(line 132), so it is seen there.

**(b) Edits offered where the server refuses — wider than the record put it.**
`OrderModal` gives Full Order's `OrderDetails` `readOnly = archived || Shopify
group` (line 1813), and the claim (`canEdit`) never reaches it. So the
backorder pill opened its editor on archived work and on a colleague's claim
(on a Shopify group staff must still set backorders, which is why it ignored
`readOnly`), and Edit, Delete and Add SKU were offered on a custom job or claim
a colleague holds — each refused with 409. **The change:** two answers, not
one. The lines (add, edit, remove): read-only on a Shopify group, archived
work, or a colleague's claim. The backorder: read-only on archived work or a
colleague's claim, where the pill shows its state (ok, back or ready, with its
tooltip) and opens nothing — read-only is never blank (09-15). An admin's
"Edit order" gives both, as everywhere in the modal. A new prop through
`FullOrderGroup` to `OrderDetails`; the modal's one call site.

**(c) The export route's comment.** It said `skuDecoder`'s `SkuItem` has no
review fields, so it read them "through this narrow cast"; that type is
`lib/data`'s full one, re-exported (`lib/skuDecoder` lines 153–158), with
`needs_review`, `review_reason` and `modifications`. **The change:** the comment
corrected and both casts (`ReviewFields`; the `modifications` cast, line 289)
dropped, so the fields are read through the real type — a renamed field fails
the typecheck instead of passing a cast. Types and comments only.

**The proof:** (a) the real route on PostgreSQL with the trail insert made to
fail — the control advances and says nothing, the new code advances alike and
names the row; a normal run's answer identical. (b) the real modal in jsdom:
the owner's claim (the pill opens), a colleague's (a label; no Edit, Delete or
Add — in the control they open), an admin's "Edit order", archived work, and a
Shopify group (backorder editable, lines not — as now). (c) the route's
compiled output byte-identical. Typecheck and patch as item 8.

### 6.3 Items 8 and 9 — AS BUILT, deployed 2026-11-16, LIVE

- **Built 2026-11-16 as designed** (§6.1, §6.2), after the sandbox was reset
  (§3): the control tree rebuilt from repo30 and the two delivered docs
  patches, checked against the 18 pins Garrett's box gave at `3eab9e5`.
- **Item 8** — `patch_item8_arizona_today_2026-11-16.py`, sha256 `cf4edafb…`;
  the eight files of §6.1. **Proven, ALL PASS:** five instants — 4:30 p.m.,
  5:30 p.m. and 11:59 p.m. Arizona, midnight, New Year's Eve at 6 p.m. — the
  functions in UTC, Phoenix and Tokyo, the three screens with the browser in
  Phoenix and Tokyo. From 5:30 p.m. the control was on tomorrow everywhere (a
  line due tomorrow "ready", "Awaiting delivery date" for "1 backordered",
  "Mark Cross-dock" for "Early Push", "· past" on a line due today), and on
  New Year's Eve in Tokyo it opened the calendar on January 2027; at 4:30 p.m.
  it was right but for the calendar in Tokyo; at midnight both moved together.
  `production-complete` on PostgreSQL: identical at 08:00 UTC; by hand at 6
  p.m. Arizona the control also moved tomorrow's order.
- **Item 9** — `patch_item9_loose_ends_2026-11-16.py`, `3baf9672…`, pinned on
  item 8's: on a box without item 8 it refuses, nothing written. The five
  files of §6.2. **Proven, box + item 8 the control:** (a) the trail insert
  refused for one order by a trigger — the control moved both orders, left the
  line missing and answered silent; the new code moved both, answered 200 with
  `trail_failed: 1` naming the order and the reason, and logged it; a normal
  run identical. (b) the real `OrderModal`, Full Order tab, seven cases: the
  owner's claim — all offered, both trees; a colleague's claim, and an admin
  before "Edit order" — the control offered Add SKU, edit, delete and an
  opening pill, the new code a label and nothing else; an admin after "Edit
  order" — all, both; archived work — the control's pill opened, the new
  code's is a label; a Shopify group, the owner's claim — backorder editable,
  lines not, both; a Shopify group, a colleague's claim — the control's pill
  opened, the new code's is a label. (c) two `SkuItem` fields renamed in
  copies: the control's casts passed it silently; the new code fails the
  typecheck at all five uses.
- **Two departures from the design's wording:** a read-only pill on a line
  not backordered is titled "Not backordered" (the button's "Mark as
  backordered" names an action); and (c) — dropping the cast left an alias
  `rf` with no purpose, removed, so the compiled route differs from the
  control by exactly that alias: the control with `const rf = item;` removed
  and `rf` read as `item` is byte-identical to the new.
- **Typecheck:** `next typegen`, then `tsc`: each item's error set identical to
  its control's; a planted error caught in every changed file (8, then 5).
  Both trees carry the sandbox's one `xlsx` TS2307 (§3).
- **Deployed 2026-11-16** (Garrett): `8af4e0f` *"Item 8: Arizona's today
  (2026-11-16)"*, then `c1401a1`, pushed, `kamal deploy`; the container up 21:21:39 UTC. The
  image check (2026-11-17): `DEPLOYED` at `c1401a1`. ⚠ The chain left out the
  cron diff (§3); run 2026-11-17: the crontab and `run-cron.sh` match the repo,
  the map's sync entry is well-formed.
- **LIVE** (Garrett, 2026-11-17): *"on an already claimed order a different
  team member can click and see the full order when clicking the tab, but cant
  interact with buttons."* The owner's pill still opening: proved in the
  harness, not checked live.

### 6.4 2026-11-17 — `sync-shopify-catalog` red once: a slow read, nothing written

- **What happened.** Garrett: the check DOWN; its ping #14 was `/fail` at
  10:00:16 UTC. `cron.log`, snapshotted whole (8,040 lines, sha256
  `682d16cc…`): `[2026-11-17T10:00:01Z] /api/cron/sync-shopify-catalog rc=22
  response=HTTP 502 {"ok":false,"error":"Shopify's catalogue was not read
  within 15s"}` — the read's own budget (`lib/shopifyCatalogue`,
  `CATALOGUE_READ_MS`), the whole read's race (no "page N"): a call to Shopify
  still unanswered at 15 s. **Nothing was written** — the read is whole before
  any write; the catalogue stayed as 11-16's sync left it.
- **What it was not.** Not the deploy: the six files the route runs
  (esbuild's inputs — the route, `lib/cronAuth`, `lib/shopify`,
  `lib/shopifyCatalogue`, `lib/shopifyColor`, `lib/supabase`) byte-identical
  before and after items 8 and 9, the container up since 21:21 UTC the day
  before. Not cron or the monitor: the diffs clean. No Shopify Admin incident
  published that day (IncidentHub).
- **The log, read whole** (§3): lines 1–6,696 as 11-06 read them (265 not clean,
  the same count); 6,697–8,040 every job on schedule every day, and ONE entry
  not clean — this one. The 13 runs before it (two by hand on 11-05, then
  daily from 11-06): each 2,622 variants, 131 products, nothing removed.
- **Run by hand three times, a minute apart** (18:16–18:19 UTC): 9.9, 10.1 and
  9.0 s each, the whole run (the read, six writes, two database steps); each
  2,622 / 131 / 0; each pinged, no ping failed — a success ping returns the
  check to UP. The read inside that, as the
  7.7 s of 11-04: the 15 s budget keeps about twice its margin. **One slow
  moment at Shopify, at 3 a.m. Arizona; nothing changed.**
- **Found:** the run does not try again (§4 item 6). What to do when it goes red
  this way: OPERATIONS §6.

### 6.5 The ingestion check reads 0 and 0 — every test order deleted

Since 2026-11-16 22:20 UTC `webhook-health` answers `"shopify_orders_checked":0,
"note":"no orders in Shopify to reconcile","oms_purchases_checked":0`. Both
counts went from 1 to 0 in the same hour and nothing went red: an order deleted
in Shopify, its delete webhook removing the purchase before the hourly check
looked. Garrett (2026-11-17): *"Yes, all old test orders were deleted"* — #1078
among them. The log shows the same after each earlier clean-up (from 10-19,
11-02 and 11-04). As designed; the first real order makes it reconcile again.

### 6.6 Item 10 — one waiting line named twice. DESIGN, agreed 2026-11-17

Garrett: *"Looks good and include both"* — (b) and (c) with it.

**Read whole:** `lib/attention` (384 lines), `lib/requirements` (456), and the
four readers of the reasons — the work queue (481), the projects page (694),
the dashboard (1,040), the sidebar (531).

**Found.** One function, `linesWaiting` (`lib/attention` lines 108–127). Two
screens show a reason's label over its detail — the work queue's rows and the
dashboard's Needs-attention panel; the projects page shows the label only; the
sidebar counts kinds. With ONE line waiting the detail repeats the label's name:
"Waypoint Cabinetry: acknowledgment required" over "Waypoint Cabinetry: no
acknowledgment yet".

**The change.** One line waiting: the detail drops the name and says why as a
sentence, in the order route's own words for the same states — "No
acknowledgment yet"; "Its acknowledgment did not match the order"; "The order
changed since its acknowledgment". Two or more: unchanged — "Acknowledgments
required: A, B" over "A: … · B: …", where the names say which why is whose.
Every label unchanged (decision D: the reason names the line); no kind,
severity, count or filter changes.
- **(b)** The receipt, one line: "Upload each line's signed delivery receipt"
  under a label naming one line becomes "Upload its signed delivery receipt";
  several unchanged.
- **(c)** The comment above `ENRICHED_REASONS` still says the New gate passes
  "on a green acknowledgment OR any attachment" and to "attach the
  acknowledgment for HCI and J&K" — retired by feature 10, 2026-11-02.
  Corrected; comment only.

**The proof, the deployed code as the control:** `attentionFor` in both trees
over every case — one line in each of the three states, two lines, one
receipt, two receipts, the unnamed fallbacks — the new differing from the
control only in those details, every label and every other reason identical;
the real work queue mounted in jsdom, the enrichment answered by a stand-in,
showing the row's two lines in both trees; the typecheck with a planted error;
the patch on box-shaped trees.

### 6.7 Item 10 — AS BUILT, deployed, LIVE

- **Built as designed** (§6.6): `lib/attention.ts` only —
  `patch_item10_one_line_named_once_2026-11-17.py`, sha256 `5668a75a…`.
- **Proven, ALL PASS.** `attentionFor` in both trees over the same 12 cases:
  every reason's kind, severity and label identical; the details differ only
  where agreed — one line missing, failed or stale (of two), a single-line
  order, one receipt of two; two lines waiting, two receipts, the fallbacks,
  met and no enrichment identical. The real work queue in jsdom, the
  enrichment from the stand-in, four cases: one line missing, failed or
  stale — the new detail without the name — and two, identical. The patch:
  `--check` writes nothing; it applies byte-identical to the tested tree,
  re-runs ALREADY APPLIED, refuses a broken anchor and another base, and
  carries no sandbox path.
- **Deployed** (Garrett): `5e32f74`, through the chain — `next typegen`,
  `tsc`, the cron diffs (§3) — and `kamal deploy`; the image check
  `DEPLOYED` at `5e32f74`.
- **LIVE** (Garrett): the dashboard and the modal on SHO-1079 (HCI only, at
  New), in screenshots.
- **A wording note.** §6.6 called the details "the order route's own words".
  For a failed line the route's refusal says "its acknowledgment did not
  match" (`app/api/orders/[id]/route.ts` line 361); the agreed detail, "Its
  acknowledgment did not match the order", adds "the order". Built as agreed;
  recorded so the two are not read as one string.
- **The harness:** item 10's files — `tests/item10_unit.ts`,
  `tests/item10_queue.tsx`, `prove_item10.py` — postdate
  `harness-2026-11-17.tar.gz` (§0).
- **Seen on the same order:** opening it, the band read "Each cabinet line"
  for a split second, then the HCI row (Garrett: *"For a split second it says
  the "Each cabinet line" then switches to the HCI"*) — item 12, §6.8.

### 6.8 Item 12 — the band's line rows, drawn at once. DESIGN, agreed 2026-11-18

Garrett: *"Option A as item 12"*; the receipts with it (*"Receipts: yes,
include (b)"*); and the design agreed with his four amendments — notes that
instruct rather than report, the server's own sort, the server's row key,
three more proof cases: *"With those, I'd agree the design as written."*

**Read whole:** `components/NextActionPanel` (786 lines),
`lib/useOrderEnrichment` (123), `lib/vendorLookup` (239), `lib/shipDates`
(196), `lib/vendorFamily` (19), `lib/requirements` (456),
`lib/acknowledgments` (249), `lib/deliveryProof` (30), `lib/ackStatus` (159),
the enrichment route (177), the vendors route (60); `OrderModal` (read whole
for item 9) again where it mounts the band (lines 470–560, 1546–1620).

**Found.**
- **The flash.** The band draws a cabinet line's rows from the enrichment —
  `ackLines` at New, `proofLines` on a mixed order at At cross dock — which
  lands a moment after the modal opens. Until then it draws the requirement's
  general row ("Each cabinet line's acknowledgment", the Waypoint-and-HCI
  remedy under it), then swaps it for the lines; the move column moves too
  (it sits level with the last line only once there are lines, line 524).
- **A row is a vendor's line, not a SKU.** The server keys each row by vendor
  name — `resolveVendors`' `uniqueVendors`, once each, sorted — one
  acknowledgment and one receipt per vendor: two HCI SKUs make one row. The
  order's own lines name the same vendors wherever a line carries its own
  (decision E: `lib/shipDates`' `lineVendor` asks a line's own vendor first,
  as `resolveVendors`' layer 0 does).
- **The sort was the server's alone,** inline in `resolveVendors`
  (`lib/vendorLookup` line 221), a module that imports supabase and cannot
  reach the browser. And `localeCompare` with no locale asks the runtime's
  default — the server's container (the Dockerfile and `deploy.yml` set no
  `LANG`, and with none Node answers `en-US`) or each person's browser — so
  even one function orders two ways wherever a locale does: in Danish or
  Turkish "HCI Cabinetry" sorts before "hci cabinetry", in Czech "Ch" after
  "H". The names in use, with the alias "Select Cabinetry", sort the same in
  all twelve locales tried, and the same by code units.
- **Before the answer** the band offers no upload, and the move is disabled —
  a gating unknown (the band's header, "UNKNOWN RENDERS AS UNMET").

**The change.**
1. **The rows are drawn from the order's own lines until the answer lands.**
   `cabinetVendorsOf(order)`, sorted by the server's rule (2), gives the
   names. Each row is the row the answer will draw — the same key
   (`ack:<vendor>`, `proof:<vendor>`), the same place, the same open circle —
   in a third state, *unknown*: no upload button and the move disabled, as
   now. Its note says what the line needs, never whether it has it (Garrett:
   *"it has to read as an instruction, not a status"*) — the line's
   "missing" note with the upload instruction taken off:
   - Waypoint: "Its acknowledgment spreadsheet, which must match the order"
   - HCI, J&K and any other: "A PDF or Excel file"
   - a receipt, on a mixed order: "Its signed delivery receipt"
   When the answer lands its names and states stand, even none: on the same
   names nothing moves — the circle, the note and the button change in
   place. One line keeps the receipt's single row, as feature 10 has it; a
   group whose lines name no vendor keeps the general row until the answer.
2. **One sort, in one place.** The server's sort moves, as it is, to a new
   pure module, `lib/vendorOrder`, which `resolveVendors` and the band both
   import — one function, not a copy. One thing is added: the locale, pinned
   to `en-US`, the container's own default — so the server's order does not
   change, and every browser orders as the server does. The container's
   default is checked on the box before the build.
3. **Waypoint by the server's test.** The notes ask `isWaypointVendor`
   (`lib/vendorFamily`) — the test the acknowledgment route uses to decide
   whether an upload is checked against the order — instead of the band's
   own regex, so "must match the order" is said exactly where the server
   checks it. They differ only on a vendor named "Select" alone, which no
   line carries. (The other two tests: §4 item 6.)

**Where a drawn row can still change** (Garrett: *"acceptable as the one
place a jump remains. It's honest, rare, and the server's names win"*): a line
with no vendor of its own — stored before 2026-08-24 — is drawn under the
group's vendor; the server may name another from the product cache (variant,
SKU shape, base SKU), and the row changes once, when the answer lands.

**If the answer never comes** — a failed request (the hook is silent by
design) or an archived group (never asked) — the rows stay as drawn: the
names and what each needs, no claim. Telling waiting from failed is item 13
(§4 item 5).

**Not changed:** the checklist's states and the move's gate; the remedies
the modal passes; the date fields (in line order, as now); the enrichment
hook; every server answer — `resolveVendors` returns what it did, in the
order it did. Files: `lib/vendorOrder` (new), `lib/vendorLookup`,
`components/NextActionPanel`. No migration.

**The proof, the deployed code as the control:** the real `OrderModal` in
jsdom, the enrichment held by the stand-in and then released — what the band
shows before the answer and after, both trees:
- SHO-1079's shape (HCI only, at New);
- Waypoint and HCI;
- J&K beside HCI and Waypoint — the `&` and the sort;
- two HCI lines and a Waypoint — one HCI row, the server's key;
- a line with no vendor of its own — drawn under the group's, changed by the
  answer;
- a group whose lines name none — the general row;
- each line's receipt on a mixed order at At cross dock, and one line's;
- an answer that never comes;
- switching from one purchase's order to another's with the first request in
  flight — its late answer must not paint the second band (the hook drops a
  superseded answer and keys its map by order id: shown, not assumed).
The control: the general row, then the lines. The new code: the lines
throughout, the same keys before and after; where the server names another
vendor, the one change. Then `resolveVendors` in both trees over a set of
inputs, the hard names among them ("J&K", "hci", "Select (Waypoint)"):
identical under the container's default locale; under a Danish one the
control's order moves and the new code's does not. The typecheck with a
planted error in each changed file; the patch on box-shaped trees.

### 6.9 Item 12 — AS BUILT, deployed, LIVE

- **Before the build** (Garrett, 2026-11-18): the box's pins for the 14 files
  item 12 touches or reads, and no `lib/vendorOrder.ts` — PINS MATCH at
  `af65791`. The running container's locale: `en-US LANG=unset LC_ALL=unset
  SAME ORDER` — so pinning `en-US` leaves the server's order as it was.
- **Built as designed** (§6.8): `lib/vendorOrder` (new: `compareVendorNames`,
  `sortVendorNames`), `lib/vendorLookup` (its inline sort replaced by
  `sortVendorNames`), `components/NextActionPanel` (the drawn rows, the
  unknown state's notes, `isWaypointVendor`) —
  `patch_item12_band_lines_at_once_2026-11-18.py`, sha256 `3051c14c…`.
- **Proven, ALL PASS** — the real `OrderModal`, the enrichment held and then
  released, its answer computed by each tree's own `resolveVendors`,
  `ackLineStates` and `proofLineStates`:
  - all nine cases: after the answer the new band is identical to the
    control's — rows, notes, buttons, the move, the action column. Before it,
    the control drew the general row and the new code each vendor's row,
    unknown, with the agreed notes and no upload; the move disabled, and the
    action column's and title row's controls the same in both;
  - where the drawn names are the server's (seven cases), every row is the
    same DOM node before and after, changed in place, and the move column no
    longer moves; two HCI lines are one row; J&K, HCI and Waypoint in the
    server's order;
  - the one change, as accepted: a line with no vendor of its own drawn under
    the group's (HCI), the server naming Waypoint for it — HCI kept, Waypoint
    added. A group whose lines name none: the general row in both, until the
    answer;
  - one line's receipt: the single row, unchanged; a mixed order's receipts:
    each line's row from the start;
  - an answer that never comes, and a refused one: the new rows stay as
    drawn; the control's general row stays;
  - switching to another purchase's order with the first request out, its
    answer landing before or after the second's: it never painted the second
    band, in either tree;
  - **found while proving:** the modal holds each line's upload BEFORE the
    answer (from the acknowledgment status, which answers first), so the
    band's own guard is what keeps an unknown line from offering one — with it
    removed, both lines offered "Upload acknowledgment";
  - `resolveVendors` over nine inputs, the hard names among them: identical
    in both trees under the container's locale; under a Danish one the
    control's hard names moved ("HCI Cabinetry" before "hci cabinetry"; "Ø"
    and "Å" last) and the new code's did not; the names in use moved in
    neither.
- **Typecheck:** `next typegen`, then `tsc`: both trees' error sets identical
  (the sandbox's one `xlsx`, §3); a planted error caught in each of the three
  files.
- **The patch:** `--check` writes nothing; it applies byte-identical to the
  tested tree, re-runs ALREADY APPLIED; a broken anchor, another base, and a
  different `lib/vendorOrder.ts` already present each MISS with nothing
  written; no sandbox path.
- **Deployed** (Garrett, 2026-11-18): through the chain — the pins, `next
  typegen`, `tsc`, the cron diffs — and `kamal deploy`. The running image
  checked against item 12's commit again by the chain that committed this
  record.
- **LIVE** (Garrett, 2026-11-18): *"Deployed and tested"*, with a screenshot of
  SHO-1079 answered: "HCI Cabinetry: acknowledgment" over "Upload theirs, a
  PDF or Excel file", Upload acknowledgment, Move to Entered waiting.
- **The harness:** `harness-2026-11-18.tar.gz` (sha256 `0e8a0dd3…`) carries
  items 10 and 12's files (§0).

### 6.10 Item 11 — exercising RECOVERY. DESIGN, agreed 2026-11-23

Garrett: *"Lets go with your recommendation"* — parts A, B, C and E; D, the
rollback rehearsal on production, not run. Point-in-time recovery: its status
recorded, nothing changed (*"I will go with your recomendation"*). The stored
files' missing backup: item 14 (*"Yes"*, §4 item 5).

**Read whole:** `docs/RECOVERY.md` (278 lines), `docs/OPERATIONS-2026-08-26.md`
(1,648), `config/deploy.yml` (135), `scripts/cron/crontab`,
`instrumentation.ts`; `scripts/cron/run-cron.sh` where it names its target
(line 55). Hetzner's and Supabase's own documentation (2026-11-18).

**Found.**
- **A restored box is live.** It boots with the crontab, and `run-cron.sh`
  calls production's own address (`APP_URL`, line 55) with the real cron
  secret, then pings the real checks; Docker restarts the app and
  kamal-proxy. With a network, a copy would run production's jobs a second
  time — claims to Help Scout within 15 minutes; at 15:00 UTC the cabinet
  fulfilment, which marks lines shipped in Shopify — and ping checks green
  from the wrong machine. A restore test fences the copy before it boots.
- **Hetzner:** a backup's menu offers "Create new Server", which leaves the
  server alone; Cloud Firewalls are stateful, and one outbound rule makes all
  other outbound traffic drop; the create form has a Firewalls step. Backups
  are deleted with their server.
- **Supabase:** "Restore to a New Project" (beta) copies the database into a
  new project and leaves production alone — not Storage, API keys or auth
  settings; extensions that act on their own (`pg_cron`, `pg_net`) start in
  the copy at once. A restore over the project overwrites production: never
  part of an exercise.
- **Scenario 1 rebuilds** (`git checkout <SHA>`, `kamal deploy`) and leaves a
  detached `HEAD` the deploy chain refuses; `kamal rollback <version>`
  switches to a kept container without a build, even with GHCR down.

**Part A, read-only — done (Garrett, 2026-11-23):**
- **The box-only files, by hash:** `.env.kamal` `38bea389…` (24 keys),
  `~/.cron-secret` `15784859…`, `~/cron-jobs/healthchecks.map` `90ccccd7…`.
  Also `run-cron.sh` `d3c094c6…`, `check-registry-token.sh` `a6c2f3dd…`,
  `.kamal/secrets` `b19cdce2…` and `crontab -l` `2b2e7e3a…`, all four in git
  too.
- ⚠ **The laptop's only `.env.kamal` copy was from 2026-05-20, and 12 of the
  24 keys were missing from it or different.** Missing: `AVIS_API_TOKEN`,
  `HEALTHCHECKS_API_KEY`, `HELPSCOUT_APP_ID`, `HELPSCOUT_APP_SECRET`,
  `TURNSTILE_SECRET_KEY`, `TURNSTILE_CLAIMS_SECRET_KEY`,
  `SHOPIFY_WEBHOOK_SECRET_FALLBACK`. Different: `KAMAL_REGISTRY_PASSWORD`,
  `SHOPIFY_WEBHOOK_SECRET`, `TEAMS_WEBHOOK_URL`, `QUOTE_WEBHOOK_SECRET`,
  `ADMIN_BACKWARD_PIN`. A rebuild from it would not have deployed, verified a
  webhook, reached Help Scout, served either form, synced Avis or posted the
  digest. **Refreshed 2026-11-23, 11:20 Arizona** (Garrett): `.env.kamal`,
  `.cron-secret` and `healthchecks.map` in `~/backups/cabinet-orders/`, each
  dated `20261123`, each matching the box's hash; the May copy kept beside
  them. `~/.cron-secret` holds exactly the `CRON_SECRET` in `.env.kamal`
  (checked 2026-11-23), so two files carry everything the box alone holds.
- ⚠ **There is no password manager and no secure note** (Garrett,
  2026-11-23: *"I dont have a secure not or password manager"*).
  `RECOVERY.md`'s "password manager as secure note" (lines 46–47, 134–135,
  231–245) was never true: the laptop is the only copy off the box besides
  Hetzner's seven days. A second copy off the laptop: Garrett's decision,
  open.
- **Hetzner backups are on:** seven, daily at about 14:38 UTC, 41.5–42.8 GB;
  the newest `2026-11-23T14:38:08Z`.
- **Supabase:** daily PHYSICAL backups at about 06:36 UTC, 16–23 November
  listed; Storage objects not included (the page says so). **Point-in-time
  recovery is off** — inferred: the daily backups run, and they stop when it
  is enabled (Supabase's documentation). Recorded only (Garrett).
- **Extensions:** `pg_stat_statements`, `pgcrypto`, `plpgsql`,
  `supabase_vault`, `uuid-ossp` — no `pg_cron` and no `pg_net`, so nothing in
  the database acts on its own and no trigger can make a web request: C's
  condition holds.
- **The rollback window:** six containers — running `75c9c55` (item 12), then
  `5e32f74`, `c1401a1`, `5c8ea73`, `3914bc0`, `4ccd94d` — two weeks back.

**B. The Hetzner restore, to a fenced temporary server** (the server
untouched):
1. A Cloud Firewall: inbound TCP 22 only; outbound one rule, ICMP to
   `192.0.2.1` (a documentation address nothing answers), so every other
   outbound packet drops.
2. The newest backup's "Create new Server": CPX31 (its disk at least the
   backup's), the firewall chosen IN the form. If the form does not offer it,
   stop and create nothing; the fallback is to convert the backup to a
   snapshot and create from the snapshot through Add server.
3. SSH in; the fence shown: healthchecks.io and production's health address
   both fail.
4. The box-only files against part A's hashes; the backup's git `HEAD` and
   its Docker images; each step timed.
5. The server deleted, then the firewall.
6. Nothing got out: healthchecks.io's pings all from `5.78.220.153`;
   production's kamal-proxy log with no request from the copy's address.
Not proven: a rebuild from scratch — the copy cannot reach GitHub or GHCR, by
design.

**C. The Supabase restore, to a new project** (production untouched): the
newest daily backup, the cost it shows read before confirming; timed; row
counts of the main tables against production's — production ahead by
whatever came after the backup; the new project deleted. While it exists, a
second full copy of the customer data.

**E. The docs, after:** `docs/RECOVERY.md` — what was exercised and when, the
timings, what was harder than expected; Scenario 1 leads with `kamal
rollback`; Scenario 2 fences a restored box before it boots; Scenario 3
records point-in-time recovery off and "Restore to a New Project" as the safe
first step; Scenario 4 rewritten to the truth — no password manager, the
laptop's copies, and whatever second copy Garrett chooses. `OPERATIONS` §11
and §12: the restore and point-in-time items closed or updated.

### 6.11 Item 11 — DONE IN PART, 2026-11-23

- **A, the read-only part: done** (§6.10). Its finding that mattered: the
  laptop's six-month-old `.env.kamal` copy, refreshed the same morning with
  `.cron-secret` and `healthchecks.map`, each checked against the box's
  hash; and no password manager. A second copy off the laptop: none for now
  (Garrett: *"Lets do 3 for now, and maybe later we can add a password
  manager"*).
- **B, the Hetzner test restore: not run** (Garrett: *"I don't want to create
  a new server just to test"* — it needs a temporary server at a small hourly
  charge). Found on the way: the Create Firewall form showed the production
  server under Apply to; caught on the form. Applied to production, the fence
  would have closed the site and cut it off from Supabase and Shopify —
  `RECOVERY.md` Scenario 2 now says Apply to must be empty.
- **C, the Supabase test restore: not run**, with B — it too makes a
  temporary paid copy (a project).
- **D: not run**, as agreed.
- **E: done** — `docs/RECOVERY.md`: "checked in part, a restore still never
  run"; where things live (PITR off, the Storage files in no backup — item
  14, the laptop as the only copy off the box); a new section, "Keeping the
  copies off the box current", with the refresh command (tested on a
  stand-in box: three OKs, and a missing file stops it); Scenario 1 leads with
  `kamal rollback`; Scenario 2 warns a restored box is live and gives the
  fenced way; Scenario 3 restores to a new project first, and records PITR
  off; Scenario 4 rewritten without the password manager. `OPERATIONS`: the
  2026-11-23 amendment; §5's GHCR renewal ends by re-copying `.env.kamal` to
  the laptop; §11 and §12 updated.
- **Still open from it:** a tested restore (OPERATIONS §12); a second copy off
  the laptop (a password manager, later perhaps); item 14.

### 6.12 Item 6, bundle 1 — what staff screens show wrong. DESIGN, agreed 2026-11-23

Garrett: *"Everything looks good"*, with one change — the back-on date reads
MM/DD/YYYY (*"I prefer mm/dd/yyyy"*). One deploy, ten files.

**Read whole:** `lib/backorders` (169 lines), `app/calendar/page.tsx` (706),
`app/projects/ProjectsClient.tsx` (694), `lib/attention` (393),
`lib/useOrderEnrichment` (123), `lib/dates` (122). **In part, for their
facts:** the order route's PATCH (lines 110–1157: its refusals and its Shopify
answer), the store's `updateOrderDetails`, `OrderModal`'s claim and strip
(read whole for item 9), the three back-on renderings, both review-label maps
and where `missing_mod_value` is set. **Read whole before building:**
`OrderModal`, `OrderDetails`, the export route, `ProfileView`,
`ProfileSummary`, the team page.

1. **The backorders sort** (`lib/backorders` line 112). "Oldest first" ran
   `Date.parse()` on `orders.date`, a display string with no year ("Nov 18"),
   which V8 reads as 2001: from January, January's orders sort before
   December's, and orders a year apart collide. → Sorted on `created_at`,
   which every row carries and whose Phoenix day is the day `orders.date`
   shows (`lib/dates`, checked 2026-10-19); ties by id. The counts, the
   overdue and undated flags and the SKU ranking unchanged.
2. **The calendar's saves** (`app/calendar/page.tsx`). The delivery save
   closed the editor without reading the answer; the production save closed
   it on a refusal too, and for a Shopify order said "Shopify sync failed"
   when nothing had been saved. A mixed order's dates are per line, so the
   calendar's one pair is refused ("The order's finish must be the latest
   vendor's…", 422); a locked vendor date is refused (409); archived and
   someone else's claimed work before either. And on a save it said "Synced to
   Shopify" without asking — the route answers `shopify_synced` and
   `shopify_error`. → On a refusal the editor stays open with the server's
   sentence under Save, and no Shopify status. On a save it closes: "Synced
   to Shopify" only on `shopify_synced: true`, "Saved — Shopify sync failed"
   on `false`, nothing more when no Shopify write happened. What is sent is
   unchanged (the scheduled delivery date alone); Realtime still updates the
   page.
3. **The strip's claim** (`OrderModal`, `GroupStrip`). It read `g.claimed_by`,
   null on every Shopify group since 2026-08-25, so every group of a claimed
   purchase read "unclaimed"; the strip shows only for two or more groups, so
   always a purchase. → It takes `resolvedClaimedBy`, the owner the modal
   resolves through the purchase — the header's answer — on every group, as
   the projects page does.
4. **The projects page's attention** (`ProjectsClient` lines 132 and 607). Its
   own list, `attentionFor(g)` with no enrichment and no purchase-level
   "Unclaimed", so its count, filter and lead missed the acknowledgment and
   receipt reasons and unclaimed purchases that the work queue and dashboard
   show. → `attentionForProject(project, groups, now, enrich)` with
   `useOrderEnrichment`, the queue's and the dashboard's own call; each
   expanded group's line `attentionFor(g, enrich(g))`. The count may rise on
   deploy, to the dashboard's; the two joined reasons arrive a moment after
   the page draws, as on the queue.
5. **The back-on date** (the team page, `ProfileView`, `ProfileSummary`).
   `new Date("2026-11-30")` is UTC midnight, 5 p.m. the 29th in Arizona: "Back
   Nov 29". → `lib/dates`' `formatMDY`, built from the date's own parts:
   "Back 11/30/2026", all three (Garrett: MM/DD/YYYY).
6. **`missing_mod_value`** read "Review" on screen and "review" on the vendor
   PDF: both copies of the labels lacked it. → One map in a new pure module,
   `lib/reviewReasons.ts`, typed so every `ReviewReason` must have a label (a
   new reason without one fails the typecheck); `OrderDetails` and the export
   route import it; unknown old values keep the fallback. Label "Missing
   modification value"; help "A modification on this line is missing its
   depth value. Confirm it with the customer before the order is placed."

**The proof, the deployed code as the control, each in both trees:** the sort
across December and January; the real calendar page — a refusal, a save
synced, a save whose Shopify write failed, a save with nothing to sync; the
real modal on a claimed two-group purchase; the real projects page against
`attentionForProject` for the same data; the three back-on renderings at
Arizona's clock; both labels for `missing_mod_value`. The typecheck with a
planted error in each changed file; the patch on box-shaped trees.

### 6.13 Item 6, bundle 1 — AS BUILT, deployed, LIVE

- **Before the build** (Garrett, 2026-11-23): the box's pins for the 15 files
  the bundle touches or reads, and no `lib/reviewReasons.ts` — PINS MATCH at
  `1a495a7`.
- **Built as designed** (§6.12), ten files —
  `patch_item6_bundle1_staff_screens_2026-11-23.py`, sha256 `37bb8b0b…`:
  1. `lib/backorders`: oldest first by `created_at`; a row without one last,
     ties by id.
  2. `app/calendar/page.tsx`: both saves read the route's answer
     (`readSave`). A refusal keeps the editor open with "Not saved: " and the
     server's sentence under Save — `message`, else `error`, else "HTTP n" —
     and takes the production card's Shopify line away; a request with no
     answer says "Could not reach the server. Check the dates and try again."
     A save closes the editor, and the production card reads "Synced to
     Shopify" only on `shopify_synced: true`, "Saved — Shopify sync failed" on
     `false`, and "Shopify order", as before any save, when no Shopify write
     happened. Cancel and reopening clear the sentence. What is sent:
     unchanged.
  3. `OrderModal`'s `GroupStrip` takes `claimedBy` (`resolvedClaimedBy`): the
     purchase's owner on every card. One addition, said with the patch: a
     holder no longer on the team list reads "claimed", as the header's chip
     says "Claimed" — the strip read "unclaimed".
  4. `ProjectsClient`: `useOrderEnrichment(allOrders)`; each row's reasons
     `attentionForProject(p, groups, Date.now(), enrich)`; each group's line
     `attentionFor(g, enrich(g))`.
  5. The team page, `ProfileView`, `ProfileSummary`: "Back" and `formatMDY`.
  6. `lib/reviewReasons` (new): `REVIEW_REASONS`, a `Record<ReviewReason,
     { label, help }>` with `missing_mod_value`, and `reviewReasonWords`
     (undefined for a value it does not know). `OrderDetails` and the export
     route read it and keep "Review" / "review" for an unknown value.
- **Proven, 165 checks, ALL PASS** — the box (`1a495a7`) the control:
  - the sort: the control put January before December, and its order
    depended on the input's; the new code oldest first by `created_at` either
    way, ties by id; the rollup's numbers and the summary identical;
  - the REAL calendar page, all four editors (the day's production and
    delivery cards, "Set dates →", "Schedule →"), the route's answer stood in.
    A 422 and a 409 with their sentences, a bare code, a body that is not
    JSON, no answer: the new editor stays open on each with its sentence; the
    control closed (with no answer, stayed open, silent) and on the
    production card read "Shopify sync failed". Synced, the Shopify write
    failed, no Shopify write: the new card reads "Synced to Shopify", "Saved —
    Shopify sync failed", "Shopify order"; the control read "Synced to
    Shopify" for all three. What each sends: identical;
  - the REAL modal on a two-group purchase: the owner (a colleague; the
    viewer) on both cards, with the avatar; "unclaimed" when nobody holds it;
    "claimed" for a holder not on the list. The control: "unclaimed" on every
    card. The header's chip unchanged;
  - the REAL projects page beside `attentionForProject` on the same rows and
    enrichment: identical once the enrichment answered (a missing
    acknowledgment, an unclaimed purchase, a missing receipt — 3 needing
    attention); as first drawn, the row-only reasons alone; the control 0. One
    enrichment request;
  - "Back …" for 2026-11-30 in all four renderings (the team page,
    `ProfileView`, `ProfileSummary` card and full), under Phoenix, UTC and
    Tokyo: "Back 11/30/2026" in each; in Phoenix the control read "Back Nov
    29" and "Back November 29";
  - `missing_mod_value`: the REAL `OrderDetails` names it, with its help and
    in the summary strip; the REAL export route's GET, on the sandbox's
    PostgreSQL, names it on the line and in the banner; an unknown value keeps
    "Review" / "review"; the whole PDF, the new label read back as "review",
    byte-identical to the control's.
- **Typecheck:** `next typegen`, then `tsc`: both trees' error sets identical
  (the sandbox's one `xlsx`, §3); a planted error caught in each of the ten
  files; with `missing_mod_value`'s words removed, `tsc` refuses
  `REVIEW_REASONS` (TS2741).
- **The patch:** `--check` writes nothing; it applies byte-identical to the
  tested tree, re-runs ALREADY APPLIED; a broken anchor and another base each
  MISS with nothing written; no sandbox path.
- **Deployed** (Garrett, 2026-11-23): `bb297fc`, through the chain — the
  pins, `next typegen`, `tsc`, ten files staged — then the cron diffs (CRON
  MATCHES) and `kamal deploy`. Checked after: tree clean, the ten files at
  their pins, LIVE IMAGE IS `bb297fc`.
- **LIVE** (Garrett, 2026-11-23): the projects page, SHO-1079 its one
  purchase — "3 needs attention", led by "HCI Cabinetry: acknowled…": the
  purchase's Unclaimed, the line's acknowledgment and Past SLA, which is
  `attentionForProject`'s answer for it; the code before asked for neither
  the acknowledgment nor the purchase's Unclaimed. Its group's line: "HCI
  Cabinetry: acknowledgment re…". The other five have nothing live to show
  them yet — no purchase with two groups (the strip), no backordered line, no
  member out of office, no `missing_mod_value` line — and the calendar's saves
  were not exercised live; each as proven above.
- **The harness:** `harness-2026-11-23.tar.gz` (sha256 `34ab4e13…`) carries
  items 10, 12 and this bundle's files (§0).

### 6.14 Item 6, bundle 2 — the quiet admin and ops failures. DESIGN, agreed 2026-11-23

Garrett: *"1) Agreed 2) Agreed 3) Yes 4) I agree, In 5) We can work on these
later"*. One deploy: four app files, and `run-cron.sh` installed on the box by
the chain.

**Read whole:** `app/admin/shopify/page.tsx` (278 lines),
`app/api/shopify/sync/route.ts` (87), `app/admin/page.tsx` (346),
`app/api/admin/revenue/route.ts` (123), `scripts/cron/run-cron.sh` (161),
`scripts/cron/check-registry-token.sh` (123), `scripts/cron/crontab` (65); the
calendar page as bundle 1 left it. **In part, for their facts:**
`lib/shopifyCatalogue`'s `runCatalogueSync` and its answers (lines 290–341);
the order webhook's money (lines 426–458, 824–872); OPERATIONS §6.

1. **The admin Shopify page** (`app/admin/shopify/page.tsx`). "Sync SKUs"
   acted only on `data.ok` (line 55), under an empty `catch` (59): a refused or
   failed sync — the 15 s read that turned the check red on 11-17 among them —
   stopped the spinner and said nothing. A failed load (`if (data.data)`, line
   39; an empty `catch`, 45) showed "No products synced yet — Click Sync SKUs
   to pull products from Shopify": false, and an invitation to sync. The
   vendor list (line 180) ran the previous render's fetch, which holds the
   vendor chosen before: each pick listed the one before it. → A refusal reads
   "Sync failed: " and the server's reason ("HTTP n" when it gives none), and
   the list reloads — a sync can fail after writing part, and the "Synced"
   time should say what is stored. No answer reads "No answer from the server
   — the sync may still have run. Reload in a minute to see its time." A
   failed load reads "Could not load the catalogue: " and its reason, with Try
   again, in place of the stats and the list. The vendor list fetches the
   vendor chosen.
2. **The admin home's warning** (`app/admin/page.tsx` line 93). "backfill via
   Shopify sync" names a tool that never wrote a total: the sync is the
   product catalogue, and a purchase's total is written by the order webhook
   on every create and update. → "⚠ N order(s) with no total recorded —
   counted as $0 here. Shopify's next update of the order writes it." The
   count read 0 when its query failed (`app/api/admin/revenue/route.ts` line
   121), hiding the warning exactly when it cannot know → the failure fails
   the route, and the panel says "Could not load revenue".
3. **`cron.log`'s ping ids** (`run-cron.sh` line 157). A ping that could not be
   sent was logged as its target with the last part cut — `/fail`, from a
   failure ping, leaving the check's id. → The line names the kind, never the
   address: `ping_failed http=… ping=success|fail` (the endpoint already names
   the check). The chain installs the script into `~/cron-jobs` by a copy and a
   rename, hash-checked — a run starting meanwhile reads the old file or the
   new, never half — and the cron diff then reads CRON MATCHES. The ids
   already logged (33 lines, 2026-11-05) are overwritten in place, each
   `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`: the same bytes, the same length, so
   a line a job appends meanwhile cannot be lost and the line count holds; the
   chain prints counts, never an id. The four checks are not replaced: the ids
   left the box only in the logs uploaded to these sessions (11-06, 11-17),
   private, in a sandbox since reset.
4. **The calendar's delivery save** (found building bundle 1, §4 item 6). It
   writes to Shopify on every save of a group carrying the order's id, and
   showed nothing of the answer. → It reads `shopify_synced` as the production
   save does, and the delivery card gets the production card's line — "Synced
   to Shopify", "Saved — Shopify sync failed", nothing more when no Shopify
   write happened: one status per order, the last save's answer, on both
   cards.

**Recorded, for later:** §4 item 6, "Found 2026-11-23, designing bundle 2".

**The proof, the deployed code as the control, each in both trees:** the real
admin Shopify page — a sync answered, refused, not JSON, unanswered; a load
answered, refused, unanswered; two vendor picks in a row; the real revenue
panel's warning, and the real revenue route on the sandbox's PostgreSQL with
the count's query failing; `run-cron.sh` in a stand-in home, a stand-in curl
failing the job and its ping; the overwrite on a copy of a log with made-up
ids while lines are appended; the real calendar's delivery card — synced,
failed, no write. The typecheck with a planted error in each changed file; the
patch on box-shaped trees.

### 6.15 Item 6, bundle 2 — AS BUILT, deployed, LIVE

- **Before the build** (Garrett, 2026-11-23): the box's pins for the 12 files
  the bundle touches or reads, `~/cron-jobs/run-cron.sh` the same as the
  committed one (755, garrett), no `run-cron.sh.new`; `cron.log` 8,807 lines,
  33 `ping_failed` lines holding an id and no other id-shaped string — PINS
  MATCH at `3b4d058`.
- **Built as designed** (§6.14), five files —
  `patch_item6_bundle2_quiet_failures_2026-11-23.py`, sha256 `909dd27c…` —
  and `redact_cron_log_ping_ids_2026-11-23.py`, sha256 `daa067ea…`, run once
  on the box:
  1. `app/admin/shopify/page.tsx`: a refused sync reads "Sync failed: " and
     the route's reason ("HTTP n" when none), and the list reloads; no answer
     reads "No answer from the server — the sync may still have run. Reload
     in a minute to see its time."; a failed load reads "Could not load the
     catalogue: " and its reason, with Try again, in place of the stats and
     the list; `fetchProducts` takes the vendor chosen. One addition, said
     with the patch: the vendors to choose from are those of the last load
     without a vendor filter, so a pick does not shrink the choice to itself
     (with the fix alone, it would: the choice was built from the list
     loaded).
  2. `app/admin/page.tsx`: "⚠ N order(s) with no total recorded — counted as
     $0 here. Shopify's next update of the order writes it." ("of each order"
     for more than one). `app/api/admin/revenue/route.ts`: a failed unpriced
     count throws; the route answers 500 and the panel "Could not load
     revenue".
  3. `scripts/cron/run-cron.sh`: `ping_failed http=… ping=success|fail`. The
     redaction script overwrites each old `ping_failed` line's id in place
     with `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`; it prints counts only,
     writes nothing unless it finds exactly `--expect` ids, says ALREADY
     REDACTED on a second run, and reads the file back (every byte it read
     unchanged but the ids, none left, the line count held).
  4. `app/calendar/page.tsx`: both saves set one status per order
     (`shopifyStarted`, `shopifyAnswered`); the delivery card shows the
     production card's line (`ShopifyLine`, one component for both).
- **Proven, ALL PASS** — the box (`3b4d058`, bundle 1 deployed) the control:
  - the REAL admin Shopify page: a load refused, not JSON, unanswered — "Could
    not load the catalogue: …" with Try again, where the control showed "No
    products synced yet" and four zeros; a sync refused (the 15 s sentence),
    not JSON (HTTP 504), unanswered — each said, the button free, the list
    reloaded after a refusal; the control said nothing; a sync answered and a
    load answered: identical; three picks in a row — each fetched and listed
    the vendor chosen, the choice whole; the control fetched the one before;
  - the REAL `/admin` revenue panel: the new warning, one and several; no
    warning with none unpriced; "Could not load revenue" on a refusal; the
    totals unchanged. The REAL revenue route on the sandbox's PostgreSQL (the
    stand-in taught PostgREST's head count): every query answered —
    identical, 1 unpriced this month and 2 this year; the count's query alone
    refused — 500, where the control answered 200 with 0 unpriced;
  - each tree's `run-cron.sh` in a stand-in home, a stand-in curl, a made-up
    id: the control logged the id after a failed `/fail` ping; the new line
    `ping=fail` / `ping=success`; exit codes, the pings sent and every other
    line identical; pings that land, no line;
  - the redaction script on a stand-in log of 8,807 lines with 33 made-up
    ids, another process appending 300 lines as cron does: `--check` and a
    wrong `--expect` wrote nothing; the run overwrote the 33 (3 lines
    appended during its own run), every byte it read unchanged but the ids,
    all 300 appended lines whole and in order, an id-shaped string in another
    line left alone; a second run ALREADY REDACTED;
  - the REAL calendar: a delivery save synced, its Shopify write failed, no
    Shopify write — the delivery card and the same order's production card
    read "Synced to Shopify", "Saved — Shopify sync failed", "Shopify order";
    the control's delivery card had no line; bundle 1's calendar test, all
    32 cases, identical to the deployed code.
- **Typecheck:** `next typegen`, then `tsc`: both trees' error sets identical
  (the sandbox's one `xlsx`, §3); a planted error caught in each of the four
  TypeScript files; `bash -n` on both `run-cron.sh`.
- **The patch:** `--check` writes nothing; it applies byte-identical to the
  tested tree, re-runs ALREADY APPLIED; a broken anchor and another base each
  MISS with nothing written; no sandbox path.
- **Deployed** (Garrett, 2026-11-23): `0a80482`, through the chain — the pins,
  `next typegen`, `tsc`, five files staged; `run-cron.sh` installed into
  `~/cron-jobs` by a copy and a rename, hash-checked; the redaction run; CRON
  MATCHES; `kamal deploy`. Checked after: tree clean, the five files and
  `~/cron-jobs/run-cron.sh` at their pins (755, garrett), no `.new` left;
  `cron.log` 8,810 lines, **no id-shaped string, 33 overwritten lines**; CRON
  MATCHES; LIVE IMAGE IS `0a80482`.
- **LIVE** (Garrett, 2026-11-23): the Shopify page, All vendors — 4 vendors,
  2,652 SKUs; HCI Cabinetry chosen — 1 vendor, 942 SKUs, where the code
  before listed every vendor on a first pick. `/admin`: "1 order · $0", no
  warning — SHO-1079's total is recorded as $0.00, not missing; the eight
  checks healthy. The failure paths and the calendar's delivery line have
  nothing live to show them; each as proven above. Found on the way: every
  SKU reads out of stock (§4 item 6, "for later").
- **The harness:** `harness-2026-11-23b.tar.gz` (sha256 `836286a5…`) carries
  items 10, 12 and both bundles' files (§0).

### 6.16 Item 6, bundle 3 — one rule everywhere. DESIGN, agreed 2026-11-23

Garrett: *"Yes to waypoint test"*; *"Yes the one rule is fine. As long as
waypoint doesnt enter any customer views. Customer facing vendor need to stay
select all internal can be waypoint"*; *"Yes to dates"*; *"Yes"* (the two
"Nov 17" dates); *"Yes to at midnight"*. One deploy, nine files.

**The customer-facing rule, restated** (OPERATIONS §1 has it since
2026-10-29, and Shopify's additional details since 2026-11-03): a customer
sees **Select**; Waypoint is internal. Nothing in this bundle reaches a
customer — it changes which test answers "is this Waypoint" on staff screens,
the order of vendor names (never the names) on the Full Order tab and the
vendor PDF (the manufacturer's), and how staff screens print dates. The one
place the OMS writes a vendor where a customer could ever see it — Shopify's
additional details, "Select (Waypoint) Cabinetry" — is untouched.

**Read whole:** `lib/vendorFamily.ts`, `lib/ackStatus.ts`, `lib/vendorOrder.ts`,
`lib/dates.ts`, `components/AcknowledgmentPanel.tsx` (316 lines),
`components/OrderDetails.tsx` (644), `components/OrderTable.tsx` (1,330),
`app/backorders/BackordersClient.tsx` (295), the export route (632); the
calendar and projects pages as bundle 2 left them; the revenue route.

1. **Waypoint: one test, the server's** (§4 item 6, "Found 2026-11-18"). The
   acknowledgment route decides whether an upload is checked by
   `isWaypointVendor` (`lib/vendorFamily`). The acknowledgment panel's own
   regex (line 18) also took a bare "Select" — demanding the .xlsx and calling
   it Waypoint's, where the server would receive any file as another vendor's;
   `ackStatus`'s `hasWaypoint` (line 64) matched "waypoint" anywhere and missed
   "Select Cabinetry" — it chooses the modal's "acknowledgment required"
   wording. → Both ask `isWaypointVendor`, pure and already in the browser (the
   band). The names lines carry (HCI, J&K, Waypoint Cabinetry): no change.
2. **Vendor order: one rule** (§4 item 6, "Found 2026-11-18"). The Full Order
   tab's sections (`OrderDetails` line 114, the browser's language) and the
   vendor PDF's headings (export route line 229, the server's default) → both
   `compareVendorNames` (`lib/vendorOrder`), "Unassigned" still last. The
   names in use sort alike in every language tried; this keeps it so.
3. **Raw dates → MM/DD/YYYY** (`formatMDY`): the backorders page's "Earliest
   expected", "Latest" and "Exp …" (lines 221, 224, 282); `OrderTable`'s
   "Starts …", "Start …", "Ship from factory …", "Sched …" (lines 782, 793,
   794, 807) and the Early Push confirmation's "…until 2026-12-04" (line
   1108); the backorder pill's tooltip, "Ready (expected …)" and "Backordered
   until …" (`OrderDetails` lines 263–264); the calendar's production card,
   "Started …" and "Est. finish …"; and (found designing) the projects page's
   milestone date and "Est. / actual" (lines 87, 90, 93, 659).
4. **Two dates in "Nov 17" form** — the projects page's Date column ("Nov 17,
   2026") and the acknowledgment panel's upload day ("· Nov 18"), both in the
   browser's zone → the Arizona day, MM/DD/YYYY (`stageDate`, the rail's).
5. **Revenue's month and year at Arizona midnight**
   (`app/api/admin/revenue/route.ts` lines 35–40, §4 item 6). They began at UTC
   midnight, 5 p.m. Arizona: from 5 p.m. on Nov 30 to midnight "This month"
   would read December — that evening's orders, November gone — and the year
   on Dec 31 likewise. → From `arizonaToday()`, at −07:00 (Arizona keeps no
   daylight saving). To be deployed before Nov 30.

**Recorded, not in this bundle:** the admin pages' own vendor orders (SKU
mappings and Shopify sync, a plain `.sort()`; Vendors, the browser's language —
its first order the database's, a question of its own); the Shopify page's
"Synced" time, in the browser's clock and its own form.

**The proof, the deployed code as the control, each in both trees:** every
name in use and the hard ones ("Select", "Select Cabinetry", "Select (Waypoint)
Cabinetry", case and spaces) through the three tests; the real panel's file
types and its wrong-file sentence for Waypoint, HCI and "Select"; the Full
Order sections and the PDF's headings under the default language and Danish;
each date on its real screen; the real revenue route on the sandbox's
PostgreSQL at 8 p.m. Arizona on Nov 30. The typecheck with a planted error in
each changed file; the patch on box-shaped trees.

### 6.17 Item 6, bundle 3 — AS BUILT, deployed, LIVE

- **Before the build** (Garrett, 2026-11-23): the box's pins for the 16 files
  the bundle touches or reads — PINS MATCH at `9e29196`.
- **Built as designed** (§6.16), nine files —
  `patch_item6_bundle3_one_rule_2026-11-23.py`, sha256 `acbc9dbb…`:
  1. `components/AcknowledgmentPanel.tsx`: `isWaypoint` asks
     `isWaypointVendor` (the file types and the wrong-file sentence follow
     it); `lib/ackStatus.ts`: `hasWaypoint` asks it too.
  2. `components/OrderDetails.tsx` (the Full Order sections) and the export
     route (the PDF's headings, "Unassigned" still last): `compareVendorNames`.
  3. `formatMDY`: the backorders page's "Earliest expected", "Latest" and
     "Exp …"; `OrderTable`'s "Starts …", "Start …", "Ship from factory …",
     "Sched …" and the Early Push confirmation; the backorder pill's state in
     words; the calendar's "Started …" and "Est. finish …"; the projects
     page's milestone date and "Est. / actual".
  4. `stageDate`: the projects page's Date column and the acknowledgment
     panel's upload day — the Arizona day, MM/DD/YYYY.
  5. `app/api/admin/revenue/route.ts`: the month and the year start at
     Arizona's midnight, from `arizonaToday()`, at −07:00.
- **Proven, 48 checks, ALL PASS** — the box (`9e29196`, bundle 2 deployed) the
  control, each test in a clean environment (the locale only what the case
  gives):
  - **Waypoint, twelve names** — `isWaypointVendor`, the REAL `useAckStatus`'s
    `hasWaypoint`, the REAL panel's file types and what it says given a PDF:
    the new code answers as the server for all twelve — the .xlsx and "Waypoint's
    acknowledgment is its .xlsx spreadsheet" exactly where the server checks
    the file, a PDF received exactly where it receives one. The control
    disagreed on five: "Select Cabinetry" (the panel Waypoint, the status
    not), "Select" and "select" (the panel Waypoint, the server not), "Select
    (Waypoint) Cabinetry" and "Waypoint Cabinetry West" (the status Waypoint,
    the server not). The names lines carry — Waypoint Cabinetry, HCI
    Cabinetry, J&K Cabinetry, JK Cabinets 2 You — identical in both trees;
  - **the vendors' order** — the REAL `OrderDetails` and the REAL export
    route's GET on the sandbox's PostgreSQL, under the default language and
    Danish: the new code one order in both places under both, the screen's
    the PDF's ("Unassigned" last). The names in use: unchanged everywhere.
    The hard names ("hci cabinetry" beside "HCI Cabinetry", "Øster",
    "Zeta"): unchanged under the default; under Danish the control reordered
    both screens — "Øster" after "Zeta", "HCI" before "hci";
  - **the dates, on their REAL screens** at Arizona's 2026-11-23, the browser
    in Phoenix, UTC and Tokyo: every one MM/DD/YYYY — "Starts 11/30/2026",
    "Start 11/10/2026" / "Ship from factory 12/04/2026", "Sched 12/09/2026",
    the Early Push "…until 12/04/2026.", "Earliest expected: 12/02/2026",
    "Latest: 12/15/2026", "Exp 12/02/2026", "Ready (expected 11/20/2026)",
    "Backordered until 12/04/2026", "Started 11/10/2026", "Est. finish
    11/20/2026", the projects page's milestone and "Est. / actual", its Date
    column "11/17/2026", the panel's "Received · 11/18/2026" — the same words
    as the control's, the date's form the only change. The two from a time
    (a purchase at 8:30 p.m. Arizona on the 17th, an upload at 8:30 p.m. on
    the 18th): the control read "Nov 17, 2026" and "· Nov 18" in Phoenix, and
    "Nov 18, 2026" and "· Nov 19" in UTC and Tokyo — a day late; the new code
    the Arizona day in all three;
  - **the REAL revenue route on PostgreSQL**, what its test rows add, the
    server's zone UTC and Phoenix: on an ordinary afternoon identical. At 8
    p.m. Arizona on Nov 30 the new code's month holds November — 1,500, four
    orders, the Nov 10 purchase and that evening's three; the control's, 500
    — December's evening, Nov 10 gone. 11:59:59 p.m. the same; at midnight
    Arizona, Dec 1, the new month starts empty. At 8 p.m. on Dec 31 the new
    year holds 2026's 2,050; the control's held 50;
  - **bundles 1 and 2's tests on these files:** the vendor PDF (byte for
    byte), the projects page, the review labels, the order modal, the
    calendar's 32 cases, the delivery card, the revenue route both ways —
    identical.
- **Typecheck:** `next typegen`, then `tsc`: both trees' error sets identical
  (the sandbox's one `xlsx`, §3); a planted error caught in each of the nine
  files.
- **The patch:** `--check` writes nothing; it applies byte-identical to the
  tested tree, re-runs ALREADY APPLIED; a broken anchor and another base each
  MISS with nothing written; no sandbox path. The chain itself ran first on a
  stand-in box (a copy of the control as a git repository with a bare
  remote): nine files staged and committed; with the wrong `HEAD` it stopped,
  nothing changed.
- **Deployed** (Garrett, 2026-11-23): `0e1e4b2`, through the chain — the pins,
  `next typegen`, `tsc`, nine files staged — then the cron diffs (CRON
  MATCHES) and `kamal deploy`. Checked after: tree clean, the nine files at
  their pins, CRON MATCHES, LIVE IMAGE IS `0e1e4b2`. (The box's `sha256sum`
  prints the export route's name in quotes, for its brackets; it read OK.)
- **LIVE** (Garrett, 2026-11-23): the projects page's Date column reads
  "11/17/2026" for SHO-1079, where it read "Nov 17, 2026"; SHO-1079's modal,
  its one HCI line: "Upload theirs, a PDF or Excel file". The rest has nothing
  live to show it yet — SHO-1079 has no production or delivery dates, no
  backordered line, no acknowledgment uploaded, one vendor — and revenue's
  month turns at Arizona midnight on Nov 30: `/admin` after 5 p.m. that day
  should still read November. Each as proven above.
- **A note on "Select (Waypoint) Cabinetry"**, the string Shopify's additional
  details carry: all three tests now call it not Waypoint, as the server
  always has. No line carries it; were one to, the server would receive its
  file unchecked — as before this bundle, now said the same way on every
  screen.
- **The harness:** `harness-2026-11-23c.tar.gz` (sha256 `4cd5c85f…`) carries
  items 10, 12 and the three bundles' files (§0).

### 6.18 Item 7a — quote requests into Help Scout: the design (2026-11-24)

Garrett chose 7a (*"Lets do 7a next"*). The ask (§4 item 7, the website team,
2026-11-09): the OMS creates a Help Scout conversation for each quote request,
as it does for claims, tagged exactly `quote-request` — the Custom Quote
Request view shows only those — and tells them when a test quote can confirm
it. Today nothing sends a quote anywhere: the job is saved at New on Custom
Orders, and that is all.

**Read whole** (box pins at `52fb37a`):
`app/api/webhooks/quote-form/route.ts` `857d54bb…`, `lib/helpscout.ts`
`01d4ad55…`, `lib/claimHelpScout.ts` `5e285ad8…`,
`app/api/cron/helpscout-sync/route.ts` `fa4d79cd…`,
`app/api/health-summary/route.ts` `dfaca455…`, `lib/data.ts` `9c01bbb4…`,
`components/QuoteSubmissionPanel.tsx` `df6007e5…`,
`docs/OMS-STATE-2026-08-26.md` `bc02d396…`, `docs/OPERATIONS-2026-08-26.md`
`9df622f6…`; and, for how claims do it, `app/api/public/claims/route.ts`
`fded5052…`, `lib/publicForms.ts` `e8e07723…`, `lib/helpscoutLinks.ts`
`c18dab33…`, `components/ClaimDrafts.tsx` `2caa88ee…`,
`migrations/2026-10-05-claim-helpscout.sql` `f48419d8…`,
`scripts/cron/crontab` `2b2e7e3a…` (unchanged by this).

**The design — claims' path, as it stands, for quotes:**

1. **The OMS first, then Help Scout.** The job is saved exactly as now (the
   answer to the form, its fields, its 201, unchanged), and from the same
   insert it carries `helpscout_state = 'pending'` with its lease held. After
   the answer, once its files are stored (`settleQuote`, as now), the lease is
   released and the job sent. Help Scout down, slow or not configured: the
   job is already saved, waits `pending`, and the 15-minute job sends it.
2. **The conversation** (the claims' shape, which the website built its
   workflow on): tag `quote-request`, on these and no others; subject
   **`Quote request received, reference QUO-1793816226246`** (question 1);
   the customer — the form's email, first and last name — as the
   conversation's customer, type `email`, status active, created at the time
   the request arrived; no auto reply (the inbox's own would be a second
   email; a confirmation, if any, is the website's workflow, as for claims).
3. **The first thread** — the customer may read it, so the form's words and
   plain punctuation: their own message ("No message given." if none), then
   one line each, only where answered: Project type, Home type, Rooms, Door
   styles, Colors, Finish notes, Budget, Timeline, Design help, Address,
   Phone, Reference. The labels the customer read (`$10,000 to $25,000`,
   never `10k_25k`), read by ONE function, `lib/quoteSubmission` — the
   Submitted Website Preferences panel moves onto it, its screen unchanged.
4. **The files** the customer sent attached to that thread, as claims'
   photos are (question 2). One Help Scout refuses (its limit is reported as
   under 10 MB a file; the form allows 10) is named on the job — "In Help
   Scout, but: …" — and stays in the OMS, as a claim's photo does.
5. **An internal note** for the team: "From the OMS: quote request
   QUO-…, under Custom Orders at https://www.ordersjkcabinets2you.com/custom."
   A file the form listed that never reached the job (the panel's own test:
   named in the submission, not among its customer uploads) is named, with
   "ask the customer to send it again".
6. **Never two conversations for one quote.** A sender gets a job only through
   `quote_helpscout_lease()` (the claims' lease, for `orders`), and searches
   the inbox for the reference before creating anything; a retried form
   submission is the same job (its `submission_id`, as now), so it is never
   sent twice either.
7. **No email, no conversation.** A request without an email is saved
   `skipped` with that reason, and the job says so; Help Scout cannot make a
   customer conversation without one.
8. **What staff see** — on the job, in the Submitted Website Preferences
   panel's header: **In Help Scout** (a pill, the conversation), "On its way
   to Help Scout.", "Not in Help Scout yet (tried 3 times): …" in amber, or
   "Not sent to Help Scout: the request has no email address." The claims
   card's words.
9. **The alarm**: `helpscout-sync` sends pending quotes after claims and their
   notes, and goes red when one is still unsent after four attempts — "QUO-…:
   not in Help Scout after 4 attempts. Last: …" — as for a claim. A failed
   read of the queue is red too, never "nothing stuck". The health row reads
   **"Claims and quotes to Help Scout"**. No new check, no crontab change.
10. **Only from the deploy on.** Quote jobs already saved stay as they are,
    never sent (question 3).
11. **A quote job deleted in the OMS** leaves its conversation as it is —
    the customer's correspondence is Help Scout's (question 4).

**Where the state lives — seven columns on `orders`**, as `claim_submissions`
has them: `helpscout_state` (`pending` / `sent` / `skipped`, NULL on every
other row), `helpscout_conversation_id`, `helpscout_url`,
`helpscout_attempts`, `helpscout_last_error`, `helpscout_leased_at`,
`helpscout_sent_at`. On `orders` rather than a table of its own because the
job's own insert then queues it — no moment where a saved quote is not
queued — and the panel reads them live like every other field (`shapeOrder`
maps them, the lesson of §3 in OMS-STATE). The database holds the rules:
only a custom job carries a state; `sent` exactly when there is a
conversation. `quote_helpscout_lease()` is `service_role`'s only. The
migration, `migrations/2026-11-24-quote-helpscout.sql`, is idempotent and
DROP-free, ends with a check, and **is run in Supabase's SQL editor BEFORE the
deploy**: the new route writes the columns, so without them every quote would
fail to save. The code deployed now ignores them.

**The code** — new: `lib/quoteHelpScout.ts` (the conversation, the send,
`pushQuotes`), `lib/quoteSubmission.ts` (the one reading of a submission),
the migration. Changed: the quote route (the insert's three fields;
`settleQuote` releases and sends), `helpscout-sync` (quotes, the alarm),
`health-summary` (the row's words), `lib/data` (`Order` and `shapeOrder`),
`QuoteSubmissionPanel` (onto `lib/quoteSubmission`; the Help Scout line),
`lib/helpscout` (takes `nameParts`, the time format and the escape from
`lib/claimHelpScout`, which imports them — one copy for both senders).
Docs: OMS-STATE (the quote's Help Scout paragraph, under "A quote submission
is the customer's request"), OPERATIONS (§5's Help Scout symptom, §6's check
and health row, §7's job, §10 the decision), this file.

**The proof**, the deployed code as the control: the real quote route on the
sandbox's PostgreSQL with the migration, Help Scout stood in at its address —
the 201 and the saved job unchanged; the exact conversation, thread, note and
files; Help Scout refusing (pending, then the real `helpscout-sync` sending
it, then red after four); an attempt that died before recording (found, not
repeated); a retried submission (one conversation); no email (skipped, never
sent); the honeypot and the two-second check (nothing saved, nothing sent, as
now); Help Scout not configured (pending). The claims' conversations and notes
byte for byte as the deployed code's. The panel's screen unchanged for every
submission shape, and its four Help Scout lines. The migration twice; its
rules refusing; two senders leasing at once, each job once. The typecheck
with a planted error in each changed file; the patch on box-shaped trees.

**Live**: the migration (its check line), then the deploy; then a test quote
from the live form with your own email — the conversation in the Custom
Quote Request view, tagged `quote-request`, the job showing **In Help
Scout**. Then the website team is told it can be confirmed.

**Questions:**
1. **The subject** — `Quote request received, reference QUO-1793816226246`
   (recommended: the claims' pattern; the reference is what finds the job in
   the OMS and what lets a retry find its conversation), or another wording?
   The customer sees it on every reply.
2. **The files in Help Scout too** (recommended, as claims' photos: whoever
   answers sees the drawings), or left in the OMS, the note saying how many?
3. **Quotes already saved** — none sent (recommended: some are tests, and a
   conversation may set off the website's workflow), or send them?
4. **A deleted quote job** — leave its conversation (recommended), or add a
   note and close it, as a deleted claim's was?

### 6.19 Item 7a — AS BUILT, migrated, deployed, LIVE

- **Answered** (Garrett, 2026-11-30): *"I agree with all your
  recommendations"* — the subject `Quote request received, reference QUO-…`;
  the files attached in Help Scout too; quotes saved before not sent; a
  deleted quote job's conversation left as it is. The design committed as
  `420ff9c`, its pins checked on the box.
- **Built as designed** (§6.18), twelve files —
  `patch_item7a_quote_helpscout_2026-11-24.py`, sha256 `10798905…`; the
  migration also handed over on its own to paste, `3dbf0fc3…`:
  1. `migrations/2026-11-24-quote-helpscout.sql` (new): seven `helpscout_`
     columns on `orders`, the state with no default — every row already there
     NULL, never sent (its attempts 0); the three rules
     (`orders_helpscout_state_check`, `orders_helpscout_custom_only`,
     `orders_helpscout_sent_has_id`, the last
     with IS NOT DISTINCT FROM so a NULL state cannot pass as unknown);
     `quote_helpscout_lease()`, `service_role`'s only; ends with its check.
  2. `lib/quoteHelpScout.ts` (new): the conversation, the send, `pushQuotes`.
     The address and phone are the JOB's — staff may correct them — with the
     form's as they arrived where the job has none; the email is the job's too,
     so a corrected address is the one the next attempt uses.
  3. `lib/quoteSubmission.ts` (new): the one reading of `quote_submission`,
     moved from the panel word for word; the panel and the conversation both
     read it.
  4. The quote route: the insert's three fields (`pending` with its hold, or
     `skipped` with "the request has no email address"); `settleQuote`
     releases the hold and sends, as `settleClaim` does.
  5. `helpscout-sync`: quotes after claims and their notes; red on one
     unsent after four attempts, and on a failed read of them.
  6. `health-summary`: "Claims and quotes to Help Scout". `lib/data`: the five
     fields the panel reads, mapped. `QuoteSubmissionPanel`: onto
     `lib/quoteSubmission`; the Help Scout pill and lines. `lib/helpscout`:
     the escape, the name split and the time format, moved from
     `lib/claimHelpScout` word for word, which imports them.
  7. OMS-STATE (after "The request is shown below the record"; the cron
     table) and OPERATIONS (§5, §6, §7, §10), amended in the same commit.
- **Proven, 55 checks, ALL PASS** — the box (`420ff9c`) the control, on the
  sandbox's PostgreSQL: production's schema with the claims tables as
  production has them, and the migration:
  - **the migration**, on a database holding an order, an older quote job and
    a custom job by hand: its check line; run twice, the same; every existing
    row's data unchanged, `updated_at` included; the rules refusing a state on
    an ordinary order, an unknown state, `sent` without a conversation, a
    conversation without `sent`; two senders at once, each job once, the held
    one not at all; an expired hold handed out again, its attempt counted;
    `anon` and `authenticated` refused the lease;
  - **the REAL quote route** with Help Scout stood in at its address: the
    form's answer, the saved job (every column), its trail and files
    identical to the control's; one conversation — the subject, the tag, the
    customer, type `email`, active, no autoReply — the customer's thread in
    the form's words with `< & "` escaped, both files attached, the note naming
    the file the form listed that never arrived. The deployed code on the
    migrated database: nothing sent, nothing called;
  - **Help Scout down**: the form still answered; the job pending, the reason
    recorded; two sweeps quiet; the fourth attempt red, naming it and why;
    Help Scout back, sent, green; one conversation. **An attempt that died
    before recording**: found by its reference, not by one whose number
    merely begins with it; nothing created. **A retried submission**: one job,
    one conversation. **No email**: skipped, never sent. **The honeypot and
    the two-second check**: nothing saved, nothing sent, as before. **Not
    configured**: pending, the sweep red saying so. **A file refused**: the
    rest sent, that one named. **A sweep during the upload**: held; sent once
    with its file. **A restart before the files**: held ten minutes, then sent
    by the sweep, the note naming the missing file;
  - **claims, byte for byte**: every builder `lib/claimHelpScout` exports, and
    the REAL `pushClaims` — the same calls, the same three conversations;
  - **the REAL panel**: nine submission shapes, View Form closed and open, the
    same HTML byte for byte; the four Help Scout states in the claims card's
    words;
  - **the REAL health panel**: one row changed, its words only.
- **Typecheck:** `next typegen`, then `tsc`: both trees' error sets identical
  (the sandbox's one `xlsx`, §3); a planted error caught in each of the nine
  changed code files. **The patch:** `--check` writes nothing; byte-identical
  to the tested tree; ALREADY APPLIED on a re-run; a broken anchor and another
  base MISS with nothing written; no sandbox path. The chain ran first on a
  stand-in box: twelve files staged, three of them new.
- **Two things the proof taught**, in the harness README: (1) the hold is
  written with the APP's clock and judged with the DATABASE's — a test clock
  half an hour behind made every hold look expired. Production is safe while
  the box's and Supabase's clocks stay within ten minutes of each other (both
  keep time by NTP); claims have always depended on the same. (2) A lease's
  batch is sent in no set order (`UPDATE … RETURNING` returns rows in the
  table's order, not the subquery's) — harmless, each send stands alone.
- **Migrated, then deployed** (Garrett, 2026-11-30): the migration pasted
  into Supabase's SQL editor first — its check line exactly as expected
  (seven columns, no default, every existing row `(none)`: 3, the three
  rules, `[postgres, service_role]`); then `3636ed5` through the chain — the
  pins, `next typegen`, `tsc`, twelve files staged — the cron diffs (CRON
  MATCHES) and `kamal deploy`. Checked after: tree clean, the twelve files at
  their pins, CRON MATCHES, LIVE IMAGE IS `3636ed5`.
- **LIVE** (Garrett, 2026-11-30): a test quote from the website's form,
  `QUO-1796068971431` — Help Scout conversation #68, *"Quote request
  received, reference QUO-1796068971431"*, tagged `quote-request`, from
  Garrett's own address; the first thread "No message given." and his
  answers in the form's words (project type, home type, door styles,
  colors, budget, timeline, design help, address, phone, reference), his
  file attached; the internal note with the Custom Orders link. On the job,
  Submitted Website Preferences shows **In Help Scout**. No Rooms line: the
  form does not send rooms yet (the 10-28 contract). Next: the website team
  told it can be confirmed (§4 item 7).
- **The harness:** `harness-2026-11-30.tar.gz` (sha256 `8a51a853…`) carries
  items 10, 12, item 6's bundles and item 7a's files (§0).

### 6.20 Items 7b and 13 — a fraud hold; a failed check said: the design (2026-11-30)

Garrett chose both (*"Lets do 7b and 13 next"*). **7b** (§4 item 7, the
website team, 2026-11-09): Shopify rates every order's fraud risk and shows
it, but stops nothing; production starts in the OMS, so the hold belongs
there, from that rating, beside the payment hold (Garrett: *"Okay, that
sounds good"*). The tag they offered is not needed: the OMS reads Shopify's own
verdict. **13** (§4 item 5): the enrichment hook hides a failed request
(Garrett: *"the hook exposes a failed state, so the band can say "couldn't
check — reopen the order""*).

**Read whole** (box pins at `360bd31`): `lib/useOrderEnrichment.ts`
`c3555da9`, `app/api/orders/enrichment/route.ts` `a5c75d43`,
`components/NextActionPanel.tsx` `783add05`, `components/OrderModal.tsx`
`93404e74`, `app/work/WorkClient.tsx` `160b3343`, `app/work/page.tsx`
`c3f353c7`, `app/dashboard/DashboardClient.tsx` `2ecc830f`,
`app/projects/ProjectsClient.tsx` `7518a4db`, `lib/attention.ts` `106489fb`,
`lib/data.ts` `6baa2206`, `lib/store.tsx` `e558f477`, `lib/autoAdvance.ts`
`0db56835`, `lib/archived.ts` `0935b45b`, `lib/shopify.ts` `854217b9`,
`app/api/orders/[id]/route.ts` `7b7699ba`, `app/api/orders/[id]/export/route.ts`
`cd30bf7e`, `app/api/orders/bulk/route.ts` `997b6ee6`,
`app/api/shopify/webhook/route.ts` `4bd0ba90`,
`app/api/shopify/webhooks/route.ts` `6c07de5e`,
`app/api/cron/webhook-health/route.ts` `ad171966`,
`app/api/cron/production-complete/route.ts` `882f5dc9`,
`app/api/cron/cabinet-fulfilment/route.ts` `f1c671ec`,
`docs/OMS-STATE-2026-08-26.md` `a0056e98`, `docs/OPERATIONS-2026-08-26.md`
`37bbb6f9`. **In part, for their facts:** `lib/requirements` (the
enrichment's shape), `lib/vendorLookup` (`prefetchVendorMaps`),
`lib/useRealtimeOrders` and `app/api/projects/route.ts` (a purchase's columns
reach the browser whole), `lib/shipDates` (`dueShipChecks`' held flag), the
public lookup (its column list). **Shopify's 2026-10 reference** (read
2026-11-30): `Order.risk` — `recommendation` ACCEPT / INVESTIGATE / CANCEL /
NONE, `assessments[].riskLevel` HIGH / MEDIUM / LOW / NONE / PENDING,
`read_orders`; the topic `ORDERS_RISK_ASSESSMENT_CHANGED` (*"Triggers when a
new risk assessment is available on the order"*, `read_orders`), whose payload
carries `order_id`, `admin_graphql_api_order_id`, `risk_level`,
`provider_id`, `provider_title`, `created_at` — and no `id`; Shopify's
analysis *"typically happens immediately, but in rare cases it can take a
few minutes"*.

**Found:**
- **Nothing in the OMS reads the risk** — not the webhook, not a query.
- **Production starts BEFORE the stage moves.** The designer pulls the vendor
  PDF at New — the header's pills, once claimed (`OrderModal` lines
  1171–1192) — and enters it in the manufacturer's system (OPERATIONS §1);
  New → Entered records it afterwards. A hold on the stage alone would come
  after the order was placed.
- **The refund hold — the model — stops only a stage sent in the request**
  (the order route, lines 413–464). The tracking number that ships a sample
  or hardware group (lines 571–594) and the start date that starts cabinets'
  production (lines 766–785) go through it; the vendor PDF never asks; and
  the band offers its move beside an active hold, so the server's 409 comes
  back as "Could not move to …".
- **The risk delivery has no `id`**: the handler's order-id check (line 616)
  would answer it 400 before any topic is read.
- **13, three ways a failure passes for an answer:** the hook keeps its last
  answer when a later request fails (line 105, `if (!res.ok) return;`) — after
  an upload, the stale one says the line is missing; a request that never
  answers is waited on forever (no time limit); and the enrichment route
  answers 200 when its acknowledgment or attachment read fails (lines 99–119,
  neither error read) — every line "missing", the reasons invented, which the
  hook's own header forbids.

**The design — 7b, a fraud hold beside the refund hold:**
1. **Shopify's own verdict, kept on the purchase.** `projects` gains
   `risk_recommendation` (`unchecked`, `pending`, `accept`, `investigate`,
   `cancel`, `none`), `risk_level` (the highest assessment: `high`, `medium`,
   `low`, `none`, `pending`), `risk_checked_at`, `risk_hold_cleared_for`,
   `risk_hold_cleared_at`. The verdict: CANCEL → `cancel`; INVESTIGATE →
   `investigate`; otherwise an assessment still PENDING → `pending`; ACCEPT →
   `accept`; NONE → `none`. A purchase ingested from the deploy on starts
   `unchecked`; every one from before stays NULL (question 5).
2. **How it is read** — a delivery is only the signal, as for products: (a)
   at `orders/create`, once the project and its groups are saved, Shopify is
   asked (3 s in all; a failure leaves `unchecked`, the create's answer
   unchanged); (b) a new subscription, `orders/risk_assessment_changed`,
   handled before the order-id check: Shopify is asked for that order's
   verdict — a failed read 500 and logged, so Shopify retries; no project yet,
   200 and logged (the create's own read, or the sweep, covers it); (c)
   `webhook-health`, hourly, asks Shopify about every purchase still
   `unchecked` or `pending`, and goes red on one with no verdict two hours
   after it arrived. **An answer is written only over an older one**
   (`risk_checked_at`), never the reverse, whoever reads last. Each change of
   verdict goes on the purchase's cabinet group's trail — "Shopify's fraud
   check: medium risk — it recommends investigating. Held until someone
   acknowledges it." / "… low risk — nothing held."
3. **The hold** — `riskHoldActive`: `investigate` and `cancel` hold
   (question 1), and so do `unchecked` and `pending` (question 2); `accept`,
   `none` and NULL hold nothing. Acknowledged per verdict, as the refund hold
   is per status: clearing `investigate` leaves a later `cancel` holding.
4. **What it stops** (question 3) — every forward move of every group of the
   purchase: the stage (409 `risk_hold`, the sentence), the tracking number
   that ships a sample or hardware group, the start date that starts
   production; the overnight production run and the cabinet fulfilment run
   skip it (`productionAutoAdvanceSkip` → `risk_hold`, with its own skip
   sentence); the vendor PDF answers 409 with the sentence, and the modal hides
   its pills. Backward moves, dates, notes and files stay open, as for a
   refund.
5. **Acknowledging** (question 4) — on the order, a banner beside the refund
   banner, its words by verdict: "Shopify recommends cancelling this order —
   high risk of fraud" / "… investigating this order — medium risk of fraud" /
   "Shopify's fraud check is still running" / "… has not answered yet"; then
   "It cannot go ahead until this is acknowledged: no stage moves forward and
   its vendor PDF is held. Check the order's Fraud analysis in Shopify — the
   customer too, if need be — then record what you found; it goes in the
   order's activity against your name." — the last two adding "It clears
   itself when Shopify answers, usually within minutes." A reason
   (`acknowledge_risk_hold`), written to the purchase — one covers every group
   — and to the trail: "Fraud check (investigate) acknowledged by … — …".
   After, the banner stays, muted: "Acknowledged — it can go ahead. Shopify's
   verdict still stands; see the activity for who cleared it and why."
6. **Where staff see it** — the work queue's reason **"Fraud check
   required"** (high; after the refund's) with its own filter chip, "Fraud
   check", and through it the dashboard's and the projects page's counts. The
   band's move waits while either hold is active — "On hold — acknowledge it
   above to move this on." — instead of offering a move the server refuses.
   The store resolves the verdict onto every group, as it does the payment
   status.
7. **Never a customer's to see**: nothing is written to Shopify; the public
   lookup names its columns; not on the vendor PDF.
8. **The subscription**: `POST /api/shopify/webhooks` gains the topic; Garrett
   runs it once after the deploy, from the browser console, as the storage
   sweep.

**The design — 13, a failed check said:**
1. **The hook says where it stands.** `useOrderEnrichmentState(orders)`
   gives the same `enrich`, a status — waiting, answered or failed — and
   `retry`; `useOrderEnrichment` stays as it is for every caller that asks only
   for `enrich`. A row it never asks about (anything but a cabinet group) is
   never "failed".
2. **A failed request is a failure**: a refusal, no answer within 20 s, an
   answer not of its shape — the hook drops its answer (a stale one would say a
   line is missing just after its upload) and says failed. Nothing invents a
   reason, as its header promises.
3. **The enrichment route fails when it cannot read**: an unreadable
   acknowledgment or attachment list answers 500, never "missing". (The vendor
   maps' read fails soft, to each line's own vendor — recorded, unchanged.)
4. **The band** (question 6): the rows stay as drawn — the names and what each
   needs — the move waits, and under them "Couldn't check — reopen the
   order." with a **Try again** pill that asks again without closing.
5. **The queue, the dashboard and the projects page** (question 7): one line
   above their lists while the check has failed — "Couldn't check
   acknowledgments and receipts, so those reasons may be missing." — with Try
   again.

**Not changed:** the refund hold's words and its acknowledgment; bulk (it
moves no stage); the requirement table; every server answer but those named;
Shopify's tags and attributes.

**Where it lives.** `migrations/2026-11-30-risk-hold.sql` (new: the five
columns on `projects`, no default; each value held to its list, an
acknowledgment's two columns together; idempotent, DROP-free, ending with its
check; **run in Supabase's SQL editor BEFORE the deploy** — the new webhook
writes the columns). `lib/shopifyRisk.ts` (new: the read, the verdict, the
write). Changed for 7b: the webhook and webhooks routes, `webhook-health`, the
order and export routes, `lib/archived`, `lib/autoAdvance`,
`production-complete`, `cabinet-fulfilment`, `lib/data`, `lib/store`,
`lib/attention`, the work page and queue, `OrderModal`, `NextActionPanel`;
OMS-STATE and OPERATIONS. For 13: `lib/useOrderEnrichment`, the enrichment
route, `NextActionPanel`, `OrderModal`, the queue, the dashboard, the projects
page. **Two commits, one deploy**: 7b, then 13 pinned on it — they share
four files — as items 8 and 9 were.

**The proof**, the deployed code as the control, on the sandbox's PostgreSQL
with the migration and Shopify stood in: the migration twice and its rules;
the REAL webhook route — a create answered accept, investigate, pending, slow
and refused (the order saved alike each time; the verdict as Shopify said it,
or `unchecked`), the risk delivery before and after its project, refused and
malformed; the REAL `webhook-health` — a waiting purchase answered and
recorded, one still pending after two hours red, a bad answer writing
nothing; the REAL order route — each verdict's refusal, backward moves open,
one acknowledgment for the purchase, a later `cancel` holding again, the two
automatic moves refused, an unheld purchase answered as the control; the
export refused, and otherwise byte-identical; both runs skipping a held
purchase and the rest identical; the REAL modal — each banner, acknowledging,
the PDF pills, the band waiting; the queue's reason and chip. For 13: the
hook answered, refused, timed out, malformed and retried; the band's line and
Try again; the three lists' line; the route's two failed reads (the control:
200, every line missing). The typecheck with a planted error in each changed
file; the patches on box-shaped trees.

**Live:** the migration, the deploy, then the subscription; a test order —
its verdict on the purchase and the trail line; to see the hold on screen,
the test purchase set to `investigate` in the SQL editor — the banner, the
queue, the PDF refused, then the acknowledgment. 13's line shows only when a
check fails; proven above.

**Questions:**
1. **Which verdicts hold** — medium and high (recommended: "investigate" is
   what a hold is for), or high only?
2. **While Shopify has not answered** — hold (recommended: it clears itself
   within minutes, and no order is placed that fast), or not?
3. **What the hold stops** — every forward move, the two automatic ones
   included, both overnight runs, and the vendor PDF (recommended) — and **the
   refund hold the same** (recommended: one rule for both holds; today its
   two automatic moves and the PDF go through it), or the refund hold left as
   it is?
4. **Who clears it** — whoever holds the claim, with a reason, recorded, as
   the refund hold (recommended), or admins only?
5. **Purchases from before the deploy** — never checked (recommended: the
   only one is SHO-1079, a test order), or checked by the sweep?
6. **The band's line** — "Couldn't check — reopen the order." with Try again
   (recommended), or your words alone?
7. **The three lists** — the line and Try again (recommended), or the band
   only?

### 6.21 Items 7b and 13 — AS BUILT, migrated, deployed, LIVE

- **Answered** (Garrett, 2026-11-30): 1, *"I lean towards medium and high"*;
  2 and 3, *"Your recommendation"* — hold while unanswered, and one rule for
  both holds; 4, *"The team member that holds it and admin"*; 5, *"All orders
  are gone now, no orders are live on oms"* — so NULL, never checked, holds
  nothing; 6 and 7, *"Your recommendation"*. The design committed as
  `9141b88`, its pins checked on the box.
- **7b built as designed** (§6.20), twenty files —
  `patch_item7b_fraud_hold_2026-11-30.py`, sha256 `fa39ca43…`; the migration
  also handed over on its own to paste, `55f78a29…`:
  1. `migrations/2026-11-30-risk-hold.sql` (new): the five columns on
     `projects`, no default; four rules (`projects_risk_recommendation_check`,
     `projects_risk_level_check`, `projects_risk_answered` — an answer has its
     time and level, none has neither — and `projects_risk_hold_cleared`);
     the waiting index; `risk_record()`, `service_role`'s only, which writes
     an answer only over an OLDER one (`FOR UPDATE`, so of two writers at
     once the later read stands whichever commits first); ends with its check.
  2. `lib/shopifyRisk.ts` (new): the one query (`nodes` … `risk`), the
     verdict, the write and its trail line; an answer that does not check out
     — a wrong count, a wrong id, a value not Shopify's — throws, so nothing
     is written from half an answer.
  3. The webhook: `unchecked` on each purchase it saves, then Shopify asked
     (3 s in all, the create's answer unchanged); the risk topic handled before
     the order-id check. The webhooks route: the sixth topic.
     `webhook-health`: the hourly sweep, red after two hours.
  4. The order route: the hold beside the refund's — the stage, the tracking
     number's ship and the start date's start refused, for BOTH holds; the
     acknowledgment, holder or admin, written to the purchase before anything
     else. The export: 409 with the sentence. `lib/autoAdvance` and both
     overnight runs: `risk_hold`, with the fulfilment run's own sentence.
  5. `lib/data` (`riskHoldActive`, `riskHoldLabel`, `purchaseHoldOf`),
     `lib/archived`, `lib/store`, `lib/attention` ("Fraud check required";
     no "Still on schedule?" while held), the work page and queue (the chip),
     `OrderModal` (the banner; the PDF pills hidden on either hold),
     `NextActionPanel` (the band waits on either hold).
  6. OMS-STATE and OPERATIONS, amended in the same commit.
- **Changed from the design, inside its intent** (told Garrett 2026-11-30,
  before the patches): (1) `webhook-health` was red every hour, for ever, on a
  purchase someone had acknowledged as the red asks — one acknowledged at its
  current verdict is still asked about, no longer red; a new verdict needs a
  new acknowledgment. (2) The export's "cannot read the purchase" answer is a
  plain sentence (500), as the hold's is, not JSON in a tab. (3) The trail's
  words are the banner's: "Shopify recommends investigating this order —
  medium risk of fraud. Held until someone acknowledges it."; "Shopify's fraud
  check is still running. Held until it answers."; "Shopify's fraud check: low
  risk — nothing held."; "Shopify's fraud check gave no verdict for this order
  — nothing held." (4) Question 4 as built: the holder or an admin; anyone
  else on an unclaimed purchase is told "Only the person who holds this order,
  or an admin, can acknowledge its fraud check. Claim it first." (an admin
  needs no claim). **Found, not built:** the order list's own PDF pills
  (§4 item 16).
- **13 built as designed** (§6.20), nine files, pinned on 7b —
  `patch_item13_failed_check_said_2026-11-30.py`, sha256 `b1a9743d…`:
  `lib/useOrderEnrichment` (`useOrderEnrichmentState`: waiting, answered or
  failed, `failedFor`, `retry`; 20 s; the answer's shape checked; the answer
  DROPPED on a failure), the enrichment route (500 on either read),
  `NextActionPanel` (the band's line under its rows, only where a row needs
  the check; `CheckFailedLine`, one look for all four), `OrderModal`, the work
  queue, the dashboard and the projects page (the line above their lists).
  OMS-STATE (after "Answering the joins") and OPERATIONS §1 ("Couldn't
  check") — not in the design's list for 13, added.
- **Proven** — 7b: **153 checks, ALL PASS**, the box (`9141b88`) the control on
  the sandbox's PostgreSQL with production's schema and the migration, run
  twice: on 7b alone and on 7b with 13 (`proof_item7b.txt`,
  `proof_item7b_with13.txt`):
  - **the migration**: its check line; twice, the same; every existing row
    unchanged; each rule refusing its case and taking the webhook's and an
    acknowledgment's; `risk_record` over an older read, not a same or earlier
    one, never on NULL; two writers at once, both orders; `anon` and
    `authenticated` refused;
  - **the REAL webhook**: a create answered accept, investigate, cancel,
    pending (two ways), none, in 2 s — each recorded, its line on the trail —
    and in 5 s, refused, gone, malformed, a wrong id — each left `unchecked`,
    logged why, answered within the 3 s; the rest of the save identical to the
    control's every time. The risk delivery before its purchase, after it,
    repeated (no second line), changed, refused (500), gone, with no id
    (400), by gid only, a write refused (500), unsigned (401), on a purchase
    from before the deploy (never checked), and an older read landing after a
    newer one (written nothing);
  - **the REAL `webhook-health`**: seven purchases, four asked; red naming
    the one pending five hours on, not the one twelve minutes old; an
    acknowledged one not red; all answered, green; a refusal or a shapeless
    answer red with nothing written; none waiting, Shopify not asked; a
    newer answer written mid-run left standing;
  - **the REAL order route**, 34 steps each from its own rows: every refusal's
    exact sentence with nothing written or sent to Shopify, where the control
    moved; backward moves, notes and dates open; the claim rule; one
    acknowledgment for every group; a later `cancel` holding again; a refund
    and a verdict each in turn; both automatic moves refused for both holds;
    an acknowledgment's failed write refusing the move; unheld purchases and a
    custom job identical to the control's;
  - **the REAL export**: eight held states refused with their sentences; the
    rest byte-identical to the control's PDF;
  - **both overnight runs, REAL**, six purchases: the held two skipped, the
    rest identical to the control's; the skip said once; acknowledged, moved
    and marked shipped on the next runs;
  - **the REAL modal under the REAL store**, loading through the REAL
    `/api/projects` and `/api/team` on PostgreSQL: every banner; who may
    acknowledge — the holder, an admin, not a colleague, not before a claim;
    acknowledging through the REAL route, the change arriving
    by realtime, a verdict arriving live, a refused write said; the PDF pills
    and the band, for both holds; accept and never-checked as the control;
  - **the REAL work queue under the REAL store**: the reason, its detail, the
    chip, the ship question gone while held; the rest as the control's;
  - **the REAL subscription POST**: the sixth topic created, the five left;
    again, nothing.
  13: **26 checks, ALL PASS**, 7b the control (`proof_item13.txt`): the REAL
  route's two unreadable reads (the control: 200, a line "missing" that is
  there); the REAL band — refused, thrown, malformed, unanswered at 20 s
  (silent at 19 s), each said with Try again and answered after it; an
  answer dropped when a later one fails (the control kept it); no line where
  no row needs the check; the REAL work queue, dashboard and projects page,
  each with its line and Try again.
- **Typecheck:** `next typegen`, then `tsc`: the error sets identical (the
  sandbox's one `xlsx`, §3); a planted error caught in each of 7b's seventeen
  and 13's seven changed code files. **The patches:** `--check` writes
  nothing; byte-identical to the tested tree; ALREADY APPLIED on a re-run; a
  broken anchor and another base MISS with nothing written; no sandbox path.
  The chains ran first on a stand-in box: 7b twenty files staged, 13 nine;
  run out of order, each stopped before writing.
- **Migrated, then deployed** (Garrett, 2026-12-01): the migration pasted
  into Supabase's SQL editor first — its check line exactly as expected (five
  columns, no default, `verdicts` `{}`: no purchase in production then, the
  four rules, `[postgres, service_role]`); then the two commits through their
  chains — `1fdc88b` (7b) and `0a2bb27` (13) on `9141b88` — and the deploy.
  Running: `ghcr.io/jkcabinets/cabinet-orders:0a2bb278a81be27ec07d03fe672d2d76c74f973c`.
- **The subscription** (Garrett, 2026-12-01, the browser console): the first
  run never left the laptop (`net::ERR_NAME_NOT_RESOLVED`, the Supabase socket
  failing at the same moment — the laptop's own lookup; nothing sent); run
  again: `ok: true`, created 1 — `ORDERS_RISK_ASSESSMENT_CHANGED` — the five
  already there, failed 0.
- **LIVE** (Garrett, 2026-12-01): test order #1080 (SHO-1080, HCI only). Its
  verdict recorded by the create's own read — `risk_recorded` on
  `orders/create`, `{was: unchecked, verdict: none}`, about a second after
  `ingested`: `none` / `none`, Shopify giving no verdict for it, so nothing
  held; the trail "Shopify's fraud check gave no verdict for this order —
  nothing held." Set to `investigate` in the SQL editor: the red banner (an
  admin, the field without a claim), the band "On hold — acknowledge it above
  to move this on.", Move to Entered greyed; claimed, still no PDF pill;
  acknowledged (3:11 p.m.) — the trail "Fraud check (investigate) acknowledged
  by Garrett Battles — …" with his reason, the banner muted, the HCI PDF
  pill back, the band at its own requirement (HCI's acknowledgment). The
  queue not looked at live (proven). 13's line shows only on a failure, so
  not shown live (proven).
- **Found live** — not from 7b or 13: at 3:12 p.m. the same group went from
  New straight to In production in one request, with no acknowledgment and
  no start date, and the server took it; then back to Entered by the PIN, its
  dates cleared. §4 item 15. And the move lines without a name ("Moved to
  "Entered"") are the store's own instant copy of each move (`lib/store`),
  shown beside the server's named line; the server saves only the named one.
  Older behaviour, recorded.
- **The harness:** `harness-2026-11-30b.tar.gz` (sha256 `c9daacf2…`) carries
  items 10, 12, item 6's bundles, 7a, and 7b and 13's files (§0) — its README
  has the new pieces and the stand-in's empty-update fix.

### 6.22 2026-12-02 — `sync-shopify-catalog` red again: a slow read, nothing written

- **What happened.** Garrett: healthchecks.io's "Catalog sync down" email —
  `sync-shopify-catalog` DOWN at 2026-12-02 03:00:17 −0700. `cron.log`,
  uploaded 2026-12-16 and read whole (11,678 lines, sha256 `d09e1e74…`):
  `[2026-12-02T10:00:01Z] /api/cron/sync-shopify-catalog rc=22 response=HTTP
  502 {"ok":false,"error":"Shopify's catalogue was not read within 15s"}` —
  the read's own budget, as on 11-17 (§6.4): a call to Shopify still
  unanswered at 15 s. **Nothing was written** — the read is whole before any
  write; the catalogue stayed as 12-01's sync left it.
- **The log, read whole** (§3): lines 1–8,040 are the 11-17 snapshot
  (`682d16cc…`) byte for byte, but for the 33 ping ids overwritten in place
  on 11-23 (§6.15); no id-shaped string anywhere in the file. Lines
  8,041–11,678, one entry each: every job on its schedule every day, against
  the crontab, and ONE entry not clean — this one. The next morning's run
  (12-03) clean, 2,673 variants and 134 products, and the check UP again.
- **Run by hand** (Garrett, 2026-12-16): 9.2 s, `rc=0`, 2,804 variants and
  136 products; the container `0a2bb27`, up two weeks. The read keeps its
  margin. **A slow moment at Shopify at 3 a.m. Arizona, the second in fifteen
  days; nothing changed on our side.**
- **Proposed: item 17** (§4 item 5) — the run reads once more before it
  answers red.

### 6.23 Item 18 — estimates: the design (2026-12-16)

Garrett (2026-12-16): *"I want to implement a estimate system into the oms.
See mockup and notes."*, with `JK_Estimate_Spec_with_Recommendations.docx`
(sha256 `a2820570…`) and `JK_Estimate_Mockup_for_OMS.pdf` (`41de1648…`); then
*"Brand details are in C:\Users\garre\Documents\JK Brand Guide"*. Garrett keeps
all three; a session building this needs the two files uploaded and the brand
folder reachable. The spec is in two parts — the spec, and "Proposed additions
for the first release"; where they disagree, the questions below.

**Read whole** (box pins at `22d003b`): the export route `d443feb6`, the quote
route `3595c6a9`, `app/custom/page.tsx` `409bde00`, `CustomSpecsPanel`
`f893834c`, the specs route `0d1e50b6`, `QuoteSubmissionPanel` `40633dd3`,
`lib/quoteSubmission.ts` `0eeabc4d`, `lib/quoteHelpScout.ts` `576897c9`,
`lib/helpscout.ts` `ca0b8cec`, `lib/auth.ts` `2a798456`, `lib/authOptions.ts`
`9ff21a46`, `next.config.mjs` `19140c7b`, `proxy.ts` `1241bdf4`,
`app/layout.tsx` `94d9516d`, `app/globals.css` `3154dce4`, `tailwind.config.ts`
`91ffa3ef`, `Sidebar` `97d36292`, `AppShell` `ac72ddc3`, `OrdersHubClient`
`8b8d88ad`, `lib/dates.ts` `82c32894`, `lib/data.ts` `8ff46611`,
`lib/customerFacing.ts` `72fae582`, `lib/vendorFamily.ts` `4b4f6b32`, the team
route `d3401315`, `migrations/2026-09-30-custom-specs-rooms.sql` `3eda27a5`,
`migrations/2026-11-24-quote-helpscout.sql` `3dbf0fc3`,
`migrations/2026-09-01-projects-rls.sql` `8e2855c2`, `package.json`
`de613fd2`, `Dockerfile` `bdbc6bb0`. **In part, for its facts:** `OrderModal`
`8b13a2ca` — where a custom job's panels mount (lines 1801–1823); to be read
whole before building. **The documents, whole:** the spec, both parts; the
mockup's three pages, rendered, every figure checked; the brand guide's 16
pages (`d3bbdd52…`) and its fonts' READ ME; the logo file
`jk-lockup-on-white.svg` (`b0ce9089…`: JK Green and Copper, no script, no
outside reference).

**Found:**
- **Nothing in the OMS prices a job.** A custom job carries a hand-typed
  `total_price`, its specs (rooms → style groups: manufacturer, door style,
  colour) and, for a quote request, what the customer asked for — an
  estimate's natural starting point: its customer and its rooms.
- **The vendor PDF is the model for a printed page**: a route that answers a
  page of its own — its own CSP, US Letter `@page`, the footer in the page's
  bottom margin box (Chromium 131+), headings that repeat, one button hidden
  in print. Not to copy: it loads Lato from Google, where the app's rule since
  2026-10-01 is that nothing is fetched from a third party (`app/layout.tsx`);
  and it is a staff page — the estimate is the customer's.
- **The fonts.** The app ships Cormorant Garamond and DM Sans (`app/fonts`,
  through `next/font`, which a route's own page cannot reach). The brand
  guide's folder has the exact files its print pieces used, and Cormorant
  Garamond LF — the same faces with lining figures by default, the guide's
  rule for prices ("so "$5,000" never reads as "$5,ooo""). The mockup was made
  from the same files (its embedded fonts: Cormorant Garamond Medium,
  SemiBold and Italic; DM Sans 9pt and 9pt Medium).
- **The brand guide's rules that bind an estimate:** the 5% offer is the
  store's automatic discount — first-time customers, Select, J&K and HCI
  cabinetry, $5,000 or more of those lines; it ends March 31, 2027, 11:59 p.m.
  Arizona, and is not to be printed on anything still out after that unless
  extended. *"Never print the name Waypoint next to a price"* — and Garrett's
  rule of 2026-11-23: customers see Select, never Waypoint. Copper is for
  headlines and labels only (3.3:1 on white), never body copy. "Premium
  cabinets delivered to your door." is an approved line; the contact lines
  are jkcabinets2you.com and 480-219-9580.
- **Money must be whole cents.** The mockup's figures all check — 5% of
  $15,743.50 is $787.175, rounded once to $787.18; 8.7% of $14,956.32 is
  $1,301.19984, so $1,301.20; the total $16,458.52, $16,607.52 before the
  credit. In floating point they come out right by luck: 5% of $1,281.10 is
  $64.055, which `Math.round(x * 100) / 100` makes $64.05.
- **The spec and its additions disagree** four times: the measuring credit
  ($149 filled in, or the fee actually paid); two print views or three (the
  mockup's first page is labelled "Room totals" and shows each category);
  delete any estimate, or drafts only; and whether a sent estimate is ever
  frozen.

**The design — three parts, each designed, built and deployed in turn:**
- **Part 1 — build, save, print** (in full below): the estimates and their
  list, the branded page printed or saved as PDF from the browser, statuses
  and revisions (question 7), and the link to a custom job (question 8).
- **Part 2 — send from the OMS**, designed once part 1 is live: the PDF made
  on the server and kept, byte for byte, as sent; emailed through Help Scout —
  in the quote's own conversation where there is one, since every customer
  reply goes through Help Scout (2026-10-01); the send recorded (revision,
  sender, recipient, time) and a failed one retried, as claims and quotes
  are. A PDF made on the server needs a renderer in the image — headless
  Chromium, printing part 1's page as it is, or a PDF library drawing it a
  second time: part 2's own question.
- **Part 3 — prices and credits**: the offer's settings editable (rate,
  minimum, lines, dates); the measuring credit tied to the payment it came
  from, redeemable once; SKU lines priced from the catalogue, each kept at its
  price when sent.

**Part 1, in full:**
1. **Where.** "Estimates" in the sidebar under Offline / service, after Custom
   Jobs: `/estimates`, the list; `/estimates/new`; `/estimates/JK-1042`, one
   estimate. Who opens it: question 1.
2. **The number.** `JK-` and a number from a database sequence, from 1001
   (question 2): never reused — a deleted draft's number is gone, and a save
   that fails may skip one. Given at the first save; until then the builder
   reads "Not saved yet". A revision keeps its number: JK-1042-R1, -R2. A
   duplicate takes a new one.
3. **The fields** — the spec's table: Date (Arizona's today); Valid until (30
   days, 60 days or a date — kept as a date, printed "January 15, 2027 (30
   days)" as the mockup); Prepared by (the active team, yourself first — the
   name kept with the estimate, so a later rename never changes one already
   sent); the customer (name, phone, email, project address); Cabinet line,
   Door style and Finish as text ("Painted Linen; island in Painted Navy", as
   the mockup); Measured by (JK Cabinets 2 You, Customer, or not yet); Notes,
   printed. From the additions: **Staff notes**, never printed; **Delivery**
   Priced (an amount), Included (printed in the Project panel, no charge
   line) or Pending ("Delivery pending" printed beside the total); the print
   view (question 4).
4. **Rooms.** Added, renamed, moved up and down, deleted (asked first when it
   holds amounts). A new room starts with Cabinets, Hardware and Molding &
   trim; Panels & fillers, Accessories and Other (named as you like) are added
   as needed. Each category is one amount or SKU lines — item, description,
   qty (whole or to two places), unit price; amount = qty × unit price,
   rounded to the cent. Switching a category's method shows both totals and
   asks; both are kept until cleared, and only the one chosen counts (an
   itemized print shows a one-amount category as one line). Every subtotal
   live.
5. **The totals** — one function, `estimateTotals` in `lib/estimateMath.ts`,
   pure and in whole cents, used by the builder (live), the server (which
   stores the total for the list and never takes the browser's) and the page:
   rooms subtotal; − discount (rate × subtotal, rounded once, half up); +
   delivery when priced; + sales tax (rate × (subtotal − discount), rounded
   once — question 6); − measuring credit; = the total. A total below $0.00
   is refused. A line that comes to $0.00 is left off the page.
6. **The discount.** A percent and its words. "First-order discount (5%)" in
   one click (question 5) while the offer runs — to March 31, 2027, Arizona —
   and the rooms subtotal is $5,000.00 or more ($4,999.99 is not); applied, it
   holds Valid until to March 31, 2027 at the latest, and the builder says
   why. Any other discount typed with its own words.
7. **The measuring credit** — question 3.
8. **Two people, one estimate.** One Save for the whole estimate, "Unsaved
   changes" while there are any, and a warning before leaving with them. A
   save names the version it started from; the database refuses one made over
   a newer save (as a room of a job's specs is), and the builder says whose
   and when — "Garrett Battles saved this at 3:12 PM, after you opened it." —
   with two choices: load theirs (yours dropped), or save yours over theirs.
   Who last edited, and when, on the estimate and the list.
9. **Statuses and revisions** (question 7). Draft, then **Mark as sent** —
   asked first: "It is kept exactly as it is now; to change it, make a
   revision (JK-1042-R1)." From then the database refuses any change to that
   revision, whoever writes — a route or the SQL editor. **Approved** or
   **Declined** set by hand on a sent one, with who and when; **Expired**
   shown when Valid until has passed and it is still Sent (read from the date,
   never stored). **Revise** copies it into the next revision, a draft; the
   one sent stays as sent. Printing changes nothing. **Delete**: drafts only —
   a deleted R1 leaves the estimate as sent. **Duplicate**: a new number, a
   draft, today's date and its own Valid until, the measuring credit cleared,
   so one payment cannot be credited twice. Approving creates no order.
10. **A custom job's estimates** (question 8). On the job's Overview, under
    the customer's preferences: an **Estimates** card listing its estimates
    (number, status, total) and **New estimate**, which opens the builder
    filled from the job, once: the customer's name, phone, email and address;
    the rooms by name, from its specs (or the rooms the customer requested);
    from its first style group the Cabinet line, Door style and Finish
    (another group's colour as "Island in Painted Navy") — a Waypoint
    manufacturer written "Select Cabinetry". The estimate keeps the job's id;
    the job's trail gets a line when one is made, sent, approved or declined.
    A job deleted leaves its estimates, unlinked.
11. **Waypoint never printed.** A save is refused when any printed field says
    "Waypoint", in any case, naming the field: "Customers see Select, never
    Waypoint. Change it in: Cabinet line." Staff notes may say it.
12. **The page** — the mockup's: `GET /api/estimates/JK-1042/print`, a page of
    its own like the vendor PDF's; US Letter, portrait, 0.6 in margins. The
    logo (`jk-lockup-on-white`, about 0.9 in tall, as the mockup), "Premium
    cabinets delivered to your door." and "jkcabinets2you.com · 480-219-9580"
    — no street address, no emails; "Estimate" with its number, date, valid
    until and prepared by; the Prepared for and Project panels on Sage panel,
    a row left out when empty; "Estimate by room" and the view's name; the
    rooms in the chosen view; Notes beside the totals; the total band, Cream
    on JK Green, the figure in Cormorant Garamond LF SemiBold. The footer on
    every page, in the margin: "This is an estimate, not a contract or
    purchase order. Pricing is valid until January 15, 2027." and "Page 1 of
    2". A room kept on one page when it fits; an itemized table that runs on
    repeats its headings. Colours as the spec's table; Copper for small
    capital labels only. Dates in the mockup's long form; amounts "$1,301.20"
    and "−$787.18" (a true minus, as the mockup). The fonts and the logo are
    the brand guide's own files, served by the OMS (`public/brand/`, about 385
    KB, with the licence) — nothing fetched from anyone else. One button,
    **Print / Save as PDF**, hidden in print; the page's title
    `JK-Estimate-1042-Ellis` — the customer's last name, a company's "LLC"
    dropped as `poReference` does — which Chrome and Edge offer as the file
    name. A draft prints as it stands; with unsaved changes the builder's
    button reads **Save and print**.
13. **Never on the page:** staff notes, the status, who edited it, the job's
    id, anything internal.

**Where it lives.** `migrations/<date>-estimates.sql` (new): the table
`estimates`, one row per revision — `id` (`JK-1042`, `JK-1042-R1`), `number`,
`revision`, `status`, the estimate as ONE document (`doc`, jsonb, its amounts
in whole cents), `total_cents`, the list's columns copied from the document by
the database on every write (customer, dates, prepared by) so the two cannot
disagree, the job's id (`on delete set null`), `version`, and who and when it
was made, saved, sent and decided; the number's sequence;
`estimate_doc_problem()`, which says what is wrong with a document and never
raises (the specs' validator's pattern, its counts capped: 30 rooms, 200 lines
a category); the rules — the document valid, the status one of four, one row
per number and revision, the id its number's, a sent revision frozen and
never deleted (a trigger, so every writer is held to it); the functions that
create, save (the version checked under a row lock), set a status, revise and
delete, `service_role`'s only; the list's view (the latest revision of each
number); row level security on, with no policy for `anon` or `authenticated`
— only the server reads it, and nothing in a browser needs it live.
Idempotent, DROP-free, ending with its check; **run in Supabase's SQL editor
BEFORE the deploy**. New: `lib/estimateDoc.ts` (the shape, its reading, a new
estimate, the job's prefill, the Waypoint check), `lib/estimateMath.ts` (cents
and totals), the routes (`app/api/estimates/route.ts` — the list, create and
duplicate; `[id]/route.ts` — read, save, delete; `[id]/status/route.ts` —
sent, approved, declined, revise; `[id]/print/route.ts` — the page), the pages
(`app/estimates/page.tsx` and its list, `app/estimates/[id]/page.tsx` and the
builder), `components/JobEstimatesCard.tsx`, `public/brand/` (the logo, five
fonts, `OFL.txt`). Changed: `Sidebar` (the entry), `OrderModal` (the card, one
line). No new package. Docs: OMS-STATE (what an estimate is), OPERATIONS (the
number, the brand files, the rules), this file.

**The proof** — most of it is new, so the control is the deployed code where
something changes (the sidebar, the modal) and the spec's own figures
elsewhere; on the sandbox's PostgreSQL with production's schema and the
migration:
- the migration twice; every rule refusing its case — a sent revision changed
  or deleted from the SQL editor, a bad document, a bad id; the functions
  `service_role`'s only;
- `estimateTotals`: the mockup's sample to the cent (13,851.00, 1,892.50,
  15,743.50, −787.18, 350.00, 1,301.20, −149.00, 16,458.52; 16,607.52 before
  the credit); the offer at $4,999.99, $5,000.00 and $5,000.01; the kitchen's
  cabinets as $12,485 and as the matching SKU list, every figure unchanged;
  5% of $1,281.10 → $64.06; quantities to two places;
- the REAL routes: numbers in order, never reused after a delete; two saves
  at once — one stands, the other told whose, nothing lost unseen; sent
  frozen; approved, declined, expired; revise; delete a draft only; duplicate;
  the Waypoint refusal; the job's prefill and its trail lines;
- the REAL builder and list in jsdom: the sample entered by hand, the totals
  live, the method switch, the conflict's two choices;
- the REAL page in headless Chrome, saved as PDF, beside the mockup: the
  sample in each view against the mockup's pages 1 and 2; a three-page
  itemized estimate — the footer and "Page X of Y" on every page, a room kept
  whole, a long table's headings repeated; empty rows and $0.00 lines left
  out; no request leaving the OMS;
- the REAL modal: the card, New estimate, a Waypoint job written Select; the
  sidebar's entry; both screens otherwise as the control's;
- the typecheck with a planted error in each changed file; the patch on
  box-shaped trees, its binary files by hash.

**Live:** the migration (its check line), the deploy; then the mockup's
sample entered by hand — its figures to the cent — printed in each view and
saved as PDF; marked sent, an edit refused, then R1.

**Not in part 1, on purpose:** sending from the OMS and the kept PDF (part
2); the offer's settings, the credit's link to a payment, catalogue prices
(part 3); an order made from an approved estimate (the additions: "Order
creation requires a separate action"); inclusions, exclusions and a next step
as fields of their own — the printed Notes carry them, as the mockup's do; a
design fee — an Other line can carry one; whether it is credited is the
spec's open question, for part 3.

**Questions:**
1. **Who opens Estimates** — every signed-in team member, as custom jobs
   (recommended: two people use it, and on a small team a lock-out costs more
   than an open door), or admins only?
2. **The first number** — JK-1001 (recommended), or another (the mockup's
   1042 is sample data)?
3. **The measuring credit** — typed as the fee actually paid, blank until it
   is (recommended: the fee "starts at $149", so an autofill credits $149
   whatever was paid; the link to the payment is part 3), or $149 filled in
   when "Measured by: JK Cabinets 2 You" is chosen, as the spec's table has
   it?
4. **The print views** — three: Category summary (the mockup's page 1, the
   default), Room totals (one amount a room) and Itemized (page 2)
   (recommended, as the additions), or the spec's two?
5. **The first-order offer on custom quotes** — offered as the mockup
   computes it: 5% of the rooms subtotal at $5,000 or more, to March 31, 2027
   (recommended until you decide otherwise: it is chosen per estimate, so
   leaving it off changes nothing stored), or never on a custom quote (the
   spec's open question; the store's own discount counts only Select, J&K and
   HCI lines)?
6. **Sales tax** — the mockup's rule until the accountant answers: the rooms
   subtotal less the discount taxed, delivery and the credit not
   (recommended: one function to change), or wait for the accountant?
7. **Statuses and revisions in part 1** (recommended: "Mark as sent" freezes
   what the customer has even while the email goes by hand, and a change
   after it is a revision), or all in part 2?
8. **The job link in part 1** — New estimate from a custom job, filled from
   it, and the job's card listing its estimates (recommended), or estimates on
   their own for now?

### 6.24 Item 18 — Garrett's decisions; part 1 as decided (2026-12-16)

⚠ **Supersedes §6.23 where they differ.**

**Decided** (Garrett, 2026-12-16, answering §6.23's questions and adding to
them; his words in brief):
1. **Access:** Estimates has its own permission; Jackie and Garrett full
   access. Later, authorized employees create, edit and send; administrators
   control pricing overrides, promotional settings, deletion and
   profitability.
2. **Numbers:** JK-EST-1001 up; revisions JK-EST-1002-R1, -R2; never reused,
   a deleted draft's included.
3. **Measuring:** the fee actually paid, blank until received. Four fields
   kept apart — Measured by, Measurement status, Measuring fee paid, Apply
   measuring credit — taken from the custom job where it holds them. The
   credit carries through revisions and later into the order, never applied
   twice.
4. **Print views:** all three — Category Summary (the default, the mockup's
   page 1), Room Totals, Itemized; switching changes nothing stored.
5. **The first-order promotion,** its eligibility the website's: first-time
   customers; a $5,000 minimum in qualifying products; Select, J&K and HCI;
   applied by the employee's choice; no unintended stacking; ends March 31,
   2027 — Valid until held to it, with a short note saying so. A way to mark
   the eligible part of a one-amount category. The promotion's settings
   configurable: percent, minimum, eligibility, end.
6. **Sales tax:** the mockup's rule for building and testing; the accountant
   confirms the taxable parts before live use. Configurable rates, taxable
   categories, tax-exempt customers, and the treatment of delivery,
   discounts and credits.
7. **Statuses in part 1:** Draft, Sent, Approved, Declined, Expired,
   Archived (Converted to Order later). Sent locks that revision and keeps the
   exact PDF, customer, selections, pricing, discounts, credits, taxes and
   expiry; any change after is a new revision; a catalogue price change
   never alters an issued estimate. Drafts deleted; issued ones archived.
8. **Custom jobs in part 1:** an Estimates section in each job — a new
   estimate, and every estimate and revision of the job — filled from the
   job: customer, address, rooms, cabinet collection, door style and finish,
   measuring, and its product selections. Standalone estimates too, linked to
   a job later.

**And, in the same message:** money in whole cents, with automated checks for
half-cent rounding, mixed eligibility, several rooms and the thresholds.
**Waypoint may be shown on an estimate** (*"Waypoint is allowed to be shown
on custom estimate forms"*): §6.23 point 11's refusal is dropped, and a
Waypoint manufacturer is written as recorded. The brand guide's *"Never print
the name Waypoint next to a price"* and the 2026-11-23 rule stand for every
other customer-facing place. Delivery Included, Priced or Pending — pending
saying an additional charge may apply. Internal notes and customer notes
apart. **Preview PDF, Download PDF, Print, Send Estimate and Mark as Sent in
part 1**: Send makes a branded email like the order confirmation, the PDF
attached; who sent it, when, to whom and which revision recorded; a failed
one kept for retry. The page: the mockup as foundation, the small text
larger, inclusions and exclusions, each finish told apart, a short next step,
the brand's colours and type. Automatic draft saving, and protection against
two people overwriting each other. The data shaped for later: Kitchen
Designer imports, SKU imports with quantities and prices, optional upgrades,
internal cost and profitability, converting to orders, customer approval,
follow-up reminders.

**What this changes in §6.23:** sending (its part 2) and the offer's settings
and the measuring credit (its part 3) move into part 1, which becomes the
first release, built in three deploys (answer 4). Later, with the data
ready for each: Converted to Order, customer approval, reminders, the imports,
optional upgrades, cost and profitability.

**Part 1, as decided:**
1. **Access.** `team_members.estimates_access`: none (every member today);
   **Estimates** — open, create, edit, preview, download, print, send, mark
   sent, approve, decline, revise, archive, link to a job; **Manager** — also
   delete a draft, a discount that is not a promotion, a changed catalogue
   price, the promotion and tax settings, the accountant's switch, and cost
   and margin when they come. Set by an admin on the Team page. The migration
   makes Garrett Battles and Jackie Battles Martin managers, by name, its
   check line naming who holds what. Read from the database on every request,
   never from the session, so a change counts at once. The sidebar's
   Estimates, and a custom job's Estimates section, show only to those with
   access.
2. **The number.** JK-EST-1001 up, from a database sequence; JK-EST-1002-R1
   for a revision; never reused; given at the first save.
3. **The data.**
   - `estimates`, one per number: the custom job (linked, or later), the
     measuring booking whose credit it applies (item 19, §6.25), archived at
     and by, the order it became (empty until
     Converted to Order), who made it and when.
   - `estimate_revisions`, one per revision: the status; its content as one
     versioned document (customer, rooms, finishes, lines, discount,
     delivery, tax treatment, notes, view) with its totals in cents as
     columns; the save version and the edit lease; who and when saved, sent
     and decided; once sent, the kept PDF's path and sha256. A trigger
     freezes a sent revision — content, totals, PDF — whoever writes, and
     refuses its deletion.
   - `estimate_sends`, each email: the revision, the recipient, who, when,
     pending / sent / failed, attempts, the last error, the Help Scout ids.
     The approval link and the reminders hang here later.
   - `estimate_events`, the estimate's own trail: made, linked, sent,
     emailed, approved, declined, archived, revised.
   - `measuring_bookings`, item 19's (§6.25): each booking paid in Shopify,
     and where its credit went — one estimate or one Shopify order, never two
     (the safeguard). Measured by and the visit's status kept with it.
   - `estimate_promotions`: name, percent, minimum, the eligible lines
     (Select and Waypoint, J&K, HCI), first-time only, starts, ends — the
     first row the website's 5% first-order offer, ending 2027-03-31 23:59:59
     Arizona.
   - The tax settings and rates: rates by name (a city), the taxable
     categories, delivery taxed or not, the discount and the credit taken off
     before tax or not — set to the mockup's rule — and "confirmed by the
     accountant", off.
   - The kept PDFs in a new private bucket, `estimate-pdfs`. ⚠ Like every
     stored file, in no backup (§4 item 14).
   - **A line, shaped for later:** where it came from (typed, the job, the
     catalogue — with the price and the day it was taken — and later the
     Kitchen Designer), an internal cost (empty; never sent to a browser
     without Manager access, never printed), and "optional" (later: upgrades
     priced apart from the total).
4. **The builder.** Rooms, each with its **finishes** — style groups with a
   name ("Perimeter", "Island"), cabinet line, door style and finish — so
   finishes are told apart on the page. Categories as §6.23 (one amount or
   lines), each line under one of its room's finishes; a one-amount category
   carries its **promotion-eligible amount** (the whole when its finish's
   cabinet line is eligible, else nothing; editable). **Customer notes**,
   printed; **internal notes**, never. **Included** and **Not included**, two
   short lists, printed. **Next step**, a short paragraph, printed; its
   default a setting.
5. **Saving.** Automatic: two seconds after the last change, and on leaving;
   "Saved 3:12 PM" in the header. **One editor at a time:** opening a draft
   takes its edit lease — renewed every 30 s while the page is open, lapsing
   two minutes after it closes. Anyone else sees it read-only: "Jackie
   Battles Martin is editing this (since 3:12 PM)", with **Take over**, which
   asks first and tells the first editor plainly that it was taken. Every save
   still names the version it started from, so nothing is overwritten unseen
   even if a lease is lost.
6. **The totals** (`lib/estimateMath.ts`: whole cents, half up; one function
   for the builder, the server and the PDF): rooms subtotal; − the discount;
   + delivery when priced; + tax by the settings; − the measuring credit when
   applied; = the total. **The measuring credit**, as the store's MEASURE149
   (decided 2026-12-16): $149, from the customer's own booking; offered when
   the rooms subtotal is $2,500 or more, within 60 days of the booking —
   Valid until held to the 60th day, with a note, as the promotion's end
   holds it — once per customer (a booking whose credit is on another
   estimate or was used on a Shopify order is not offered, the builder saying
   where it went), and never to a customer tagged no-measure-credit (asked of
   Shopify when applied; no answer, not offered). **Never with the
   promotion** — the store's code combines with no other discount: the
   employee picks one, the builder showing which saves more. **The promotion** applies only when the employee
   chooses it, it runs on the estimate's date, the qualifying amount — the
   eligible lines and the eligible parts of one-amount categories — meets its
   minimum, and the employee answers the first-time question, the OMS
   showing any earlier purchase it finds for the customer's email or phone —
   a measuring booking named as one, and counted as an earlier order until the
   store's own rule is confirmed (a promotion setting) — ⚠ overtaken
   2026-12-16: the rule is manual, no such setting (§6.26).
   The discount is its percent of the qualifying amount, rounded once. **One
   discount per estimate:** a promotion, or (Manager) one of its own, never
   both. Applied, Valid until is held to the promotion's end: "Valid until
   March 31, 2027, when the first-order offer ends." **Tax** by the settings:
   the rate by name, the taxable categories, delivery, the discount and the
   credit as set; a tax-exempt customer (the reason kept, not printed) pays
   none, and the page says "Tax exempt". **While "confirmed by the
   accountant" is off,** every builder says so, and Send Estimate and Mark as
   Sent are refused with the reason. A revision keeps the settings it was
   sent with; later changes alter only drafts.
7. **Statuses.** Draft; **Sent** — by Send Estimate or Mark as Sent: the
   revision frozen and its PDF made and kept; **Approved** or **Declined**,
   by hand, on a sent one; **Expired**, a sent one past Valid until (read
   from the date, never stored); **Archived**, an issued estimate hidden from
   the list until asked for, and restorable. Revise makes the next revision,
   a draft. Delete: a draft, by a Manager. Duplicate: a new number, a draft,
   no measuring credit.
8. **The custom job.** On the job's Overview, for those with access: an
   **Estimates** section — the customer's measuring booking (measured by,
   status, fee paid, apply credit), its estimates with every revision (number, status, total, date), and **New
   estimate**, filled from the job: the customer and address; the rooms
   (from its specs, else the rooms requested); each room's finishes from its
   style groups, the manufacturer as recorded; the measuring booking; and the
   job's own SKU lines (qty, SKU, description, vendor), each priced from the
   catalogue where the SKU is found — that price and its day kept on the
   line, never moved by a later catalogue change. A standalone estimate is
   linked to a job whenever wanted, the job's details offered, not forced.
   The job's trail gets a line when an estimate is made, sent, approved or
   declined.
9. **The page** — the mockup's (§6.23 point 12), and: no text under 8 pt;
   each room's finishes under its heading ("Perimeter — Select Cabinetry ·
   Shaker · Painted Linen", "Island — Painted Navy"); Included and Not
   included; a Next step box; pending delivery "Delivery pending — an
   additional charge may apply." beside the total; a draft marked "Draft" in
   its header, an issued one not. Its file name `JK-Estimate-1002-R1-Ellis.pdf`.
   **Preview PDF** opens it in a tab, **Download PDF** saves it, **Print**
   opens it ready to print. A sent revision's PDF is the kept file, byte for
   byte; a draft's is made fresh each time. Made with React PDF (answer 1).
10. **Send Estimate** — asked first, the recipient (editable) and the
    revision shown; the revision frozen and its PDF kept; the email recorded
    pending, then sent. Sent: who, when, to whom, which revision. Failed:
    "Not sent: …" with **Retry**, and the 15-minute job tries again, red after
    four attempts, as claims and quotes are; every attempt sends the same
    kept PDF. An attempt whose outcome is unknown is checked in Help Scout
    before it is sent again. A Help Scout reply, tried first as a draft (answer 2).
11. **The list** — number, customer, date, valid until, total, prepared by,
    status, last edited; searched by customer, number, email or phone;
    filtered by status; archived ones hidden unless asked.
12. **Settings** (Managers), `/estimates/settings`: promotions, tax rates and
    treatment, the accountant's switch, the next step's default.

**Where it lives:** the migration (the tables, the sequence, the rules and
triggers, the functions, the bucket, row level security, the first promotion
and the tax defaults, the two managers), run before the deploy that needs it;
`lib/estimateDoc`, `lib/estimateMath`, `lib/estimateAccess`, the PDF's and the
send's modules; the routes and pages under `estimates`; the job's section;
the Team page and the team route (the access); `Sidebar`; `OrderModal`;
`helpscout-sync` and the health row (the sends); OMS-STATE, OPERATIONS and
this file. Read whole before building: `OrderModal`, the Team page and route,
`lib/shopifyCatalogue`, `lib/skuOptions`, `helpscout-sync`, `health-summary`,
`lib/claimHelpScout`, `lib/usePresence`.

**The proof** — §6.23's, and: each access level at every route (none refused;
Estimates; Manager); autosave and the lease in two browsers — take-over, a
lapsed lease, a stale save refused; the promotion at $4,999.99, $5,000.00 and
$5,000.01 of qualifying products, a mixed estimate, a one-amount category's
eligible part, one discount only, an estimate dated March 31, 2027 and April
1, Valid until held; each tax setting, a tax-exempt customer, Send refused
while unconfirmed; half-cent cases; several rooms; a kept PDF served again
byte for byte, a catalogue price changed after sending leaving it unchanged;
Send with Help Scout stood in — sent, refused and retried, an unknown outcome
checked and not doubled, red after four.

**Answered** (Garrett, 2026-12-16):
1. **React PDF, inside the OMS** (*"Let's go with `@react-pdf/renderer`"*): the
   PDF close to the mockup in type, spacing, colour and finish; the brand's own
   fonts, logo and colours; Preview, Download, Print and the email ONE
   generated PDF; all three views, Category Summary the default; a long
   estimate with repeating headings, page numbers and the totals kept
   together; a sent revision's exact PDF kept for good, with its revisions.
   Samples first — made the same day outside the repo (React PDF 4.9.2, the
   brand guide's fonts and logo): the mockup's estimate in each view, one page
   each but Itemized, which runs to two at the larger text; a made-up
   five-room job of four pages, its kitchen running on with its headings
   repeated. *"Everything looks and sounds good."* Chromium only if React PDF
   falls short. **What the samples taught:** a wrapping text in a row with
   `flex: 1` gets no height and the rows print over each other, and a bare
   line height is misread — so every wrapping text has a width and every line
   height is in points; a room kept whole but taller than a page is squeezed
   onto it and the footer lost — so a room is kept whole only when it fits a
   fresh page; a fixed element inside a room repeats on each page the room
   runs onto (the column headings); two renders differ only in their creation
   date — a sent PDF is kept as its bytes, its date the sending's. The figures
   to the cent: $16,458.52, and $16,607.52 before the credit.
2. **A Help Scout reply** (*"start with the Help Scout reply"*): from the
   shared mailbox, in the quote's thread; tried first as a draft reply nobody
   receives, since the mailbox may not keep every style; a branded email
   service only if the draft cannot come close — and then with Reply-To the
   Help Scout mailbox. The order confirmation to match (a picture of the
   email, sha256 `a8d679a1…`): a cream ground, a white card, the JK mark, a
   kicker with a rule, a serif headline, a moss pill button, "What happens
   next" with numbered steps, a JK Green footer — "If you have any questions,
   reply to this email or contact us at Info@jkcabinets2you.com".
3. **Measuring is paid in Shopify, always** (Garrett's facts): at checkout,
   when the visit is booked — no paying at the visit; trade accounts pay full
   price. Each booking is ONE order of two lines: **In-Home Measuring Service**
   (product 15487725175084, tagged `measuring`; MS-2R-M to MS-10R-M, $149 to
   $229, measuring only; MS-2R-D to MS-10R-D, $199 to $279, with a $50 design
   fee that is not refunded; taxed; nothing shipped) and an **Arrival window**
   (product 15487986663724, $0; its SKU the date and time, `MA-20261210-0930`;
   the appointment, service address, rooms and phone on the line). The credit
   today is the code **MEASURE149** — $149 off a cabinet order of $2,500 or
   more, one use per customer, combined with no other discount, the Online
   Store only — for the customers who bought 15487725175084 in the last 60
   days and are not tagged `no-measure-credit`; the booking page asks for the
   same email at checkout. A cabinet order's MEASURE149 ties to the same
   customer's earlier MS- order. **No booking yet** (the segment holds no
   one). ⚠ For Converted to Order, later: a code for the Online Store alone may
   not apply to a draft order — then staff apply the credit by hand, the
   booking's order number the reference.
4. **Three deploys** (*"I would go with your recommendation"*).

**And the five that followed** (*"Everything looks and sounds good, lets
proceed to build"* — the recommendations): the credit $149, as the store's;
never with the promotion, the employee choosing one; the store's conditions —
$2,500, 60 days, once, the tag; first-time as the employee confirms with the
OMS's facts, a measuring booking counting as an earlier order until the
store's own rule is confirmed (Garrett to look at the 5% discount's customer
eligibility, and at what checkout does when both apply — answered, §6.26);
and item 19, below.

**The catalogue's own facts** (Garrett's read-only query, 2026-12-16):
product 15487986663724 is in `shopify_products` with vendor **"JK Cabinets 2
You Services"**, its arrival windows current (`MA-…`, $0) and its older
"Measuring Appointment" variants removed on 12-08. Product 15487725175084 is
there as ONE variant only, removed 12-08, with no SKU, $0 and vendor **"JK
Cabinets 2 You"** — none of the MS- SKUs. Where those are now: one more query
before item 19 is built (§6.25). ⚠ Answered (§6.26): on 15487725175084, vendor
"JK Cabinets 2 You Services".

### 6.25 Item 19 — measuring bookings, recognised: the design (2026-12-16)

Proposed with the measuring questions (2026-12-16) and agreed with them
(*"Everything looks and sounds good, lets proceed to build"*). Built first,
alone: a booking can arrive any day, and estimates' credit reads what it keeps.

**Read whole** (box pins at `6e77745`): the order webhook
`app/api/shopify/webhook/route.ts` `e47fc4e1`, `lib/categories.ts` `ce26771f`,
the hourly `webhook-health` `f0e36b5f`; `lib/data.ts` and the projects route
earlier. **In part, for
their facts:** every reader of `projects` (found by search), `ProjectsClient`
(it lists every purchase the store holds), `lib/shopifyCatalogue` (the sync
reads every variant, unfiltered).

**Found:**
- ⚠ **CORRECTED 2026-12-16 (§6.26): ONE work order, not two.** Both lines'
  vendor is "JK Cabinets 2 You Services", so a booking became one Cabinet
  order at New holding both; what follows read an older catalogue row.
  **A booking today becomes two work orders.** The webhook files each line by
  its vendor (`categoryForVendor`). The measuring line — "JK Cabinets 2 You",
  JK's stock vendor — makes a **Sample** order at New (New → Shipped →
  Delivered). The $0 arrival window — "JK Cabinets 2 You Services", on no list
  — falls to a **Cabinet** order at New, logged `unknown_vendor`, with the
  acknowledgment gate, production dates and the receipt gate it can never
  meet. Both unclaimed in the queues, both held by the purchase's fraud check;
  nothing records the booking as a booking.
- **Nothing reads a booking's details**: the appointment, the rooms, whether
  design was added, the service address.
- **The MS- SKUs are not in the catalogue** (§6.24): Shopify's sync reads every
  variant, so either they live on another product, or that product is not what
  the store sells now. Recognising a booking by its SKU as well as its product
  holds either way; the query below says which.

**The design:**
1. **A booking is recognised by its products**: a line is a booking's when its
   product is 15487725175084 or 15487986663724, or its SKU begins `MS-` or
   `MA-` — both rules in one place, `lib/measuring.ts`. An order whose every
   line is a booking's IS a booking; an order with other lines too has the
   booking taken out, the rest ingested as now.
2. **Still a purchase**: its project saved as every Shopify order's is —
   customer, money, payment status, consent — so the hourly reconcile, a
   refund, a cancel and a delete work as they do; marked `kind = 'measuring'`,
   with **no work order**. Not on the Projects page, the queues, the dashboard
   or any count; its fee stays in revenue, which it is. **No fraud hold** —
   nothing is produced from it; its verdict stays in Shopify (never checked,
   as a purchase from before 7b).
3. **`measuring_bookings`**, one per booking: the purchase and the Shopify
   order, the measuring line's id, the customer (name, email, phone, Shopify's
   customer id), the fee in cents and its SKU, the rooms and whether design
   was added (read from the SKU: `MS-4R-D`, four rooms, with design), the
   appointment (from the `MA-` SKU, Arizona time) and what its line carries
   (appointment, service address, rooms, phone); measured by and the visit's
   status (booked, measured, cancelled); and **where its credit went** — one
   estimate's number, or one Shopify order that used MEASURE149, never both and
   never two (a rule in the database: the safeguard).
4. **Kept current**: `orders/updated` refreshes a booking (payment status, an
   appointment moved); a cancel or a delete marks it cancelled and keeps the
   row — an estimate may name it — while its purchase goes as now.
5. **MEASURE149 on a later order**: a cabinet order carrying the code is tied
   to that customer's booking (Shopify's customer id, else the email), and the
   booking's credit marked used by that order — logged either way.
6. **Where staff see it**: a **Measuring** list beside Estimates — upcoming
   visits first: the appointment, customer, rooms, design or not, fee,
   address, phone, the order number, and its credit (unused, on JK-EST-1002,
   used on SHO-1112); and a custom job whose customer matches (email, else
   phone) offers its booking in its Estimates section, linked by a person.
7. **Before it is live**: a booking that arrives now becomes the two work
   orders above. Leave them, and say; the deploy brings a one-off conversion
   for any that came.

**Where it lives**: a migration (`projects.kind`, `measuring_bookings`, its
rules, `service_role`'s functions; run before the deploy), `lib/measuring.ts`,
the order webhook, the projects route and the store's realtime (a booking is
not loaded as a purchase), the list's route and page. Read whole before
building: `lib/shopifyRemoval`, `lib/store`, `lib/useRealtimeOrders`,
`ProjectsClient`, the public lookup, `teams-digest`, the revenue route.

**The proof**, the deployed code as the control: the REAL webhook on
PostgreSQL with a booking's own payload — both lines, the measuring line
alone, a booking with samples, a cabinet order carrying MEASURE149, an update,
a cancel and a delete: the purchase and its booking, no work order (the
control: the Sample and Cabinet orders); the REAL reconcile green with a
booking; the Projects page, the queues and the counts without it; the list.

**Before building**, one read-only query (Garrett's to run) — where the MS-
SKUs live:
```sql
select product_id, id as variant_id, sku, vendor, price, title, removed_at
from shopify_products
where sku like 'MS-%' or title ilike '%measur%'
order by product_id, sku;
```

**The order of work:** item 19; then estimates' 1a, 1b, 1c (§6.24).

### 6.26 Item 19 — AS BUILT, migrated, deployed, LIVE (2026-12-16)

- **The query before building** (Garrett, 2026-12-16): the MS- SKUs are on
  product 15487725175084 — MS-2R-M to MS-10R-D, $149 to $279 — with vendor
  **"JK Cabinets 2 You Services"**, the arrival windows' vendor too; the old
  "Measuring Appointment" variants were removed 12-08. ⚠ **So §6.25's first
  finding was wrong** (corrected there): a booking did not become a Sample
  order and a Cabinet order. Both lines' vendor is on no list, so it became
  **ONE Cabinet order at New holding both lines**, logged `unknown_vendor` and
  held by the fraud check. The proof's control shows exactly that.
- **The pins** (Garrett's check, 16 files at `ff749cb`): PINS MATCH, and no
  `lib/measuring.ts`. The chain checked the base of every file the patch
  changes besides.
- **Built as designed** (§6.25), fifteen files —
  `patch_item19_measuring_bookings_2026-12-16.py`, sha256 `0cc8ed51…`; the
  migration also handed over on its own to paste, `289c14d3…`:
  1. `migrations/2026-12-16-measuring-bookings.sql` (new): `projects.kind`
     (NULL or `measuring`, `projects_kind_check`); `measuring_bookings` —
     the Shopify order (unique), the purchase (on delete set null),
     `order_ref`, the line ids, the customer (the email lower case, a rule),
     the SKU, `fee_cents`, rooms, design, the appointment and its window's
     words, the visit's address and phone, every line property, the payment,
     `booked_at`, measured at and by, cancelled at and how, the credit's order
     (id, number, when) and `credit_estimate_number`; the rules
     `measuring_bookings_measured`, `_cancelled`, `_credit_order` (all or
     none) and `_one_credit` (an order or an estimate, never both); each
     credit unique; RLS on, no policy. It ends with its check, which names any
     order already holding a booking's SKUs and counts catalogue SKUs shaped
     like a booking's on another product.
  2. `lib/measuring.ts` (new): the one rule — a booking's line by its product
     or by an EXACT SKU shape (`MS-4R-DX` is a cabinet); rooms and design from
     MS-; the appointment from MA-, Arizona (UTC-7 all year; a day that does
     not exist is NULL); money in exact cents; the window still on the order
     (`current_quantity`) after an edit; `MEASURE149` in any case.
  3. The webhook: a booking's lines out before grouping; a booking alone is a
     purchase with no group, `kind = 'measuring'`, never checked for fraud;
     its row upserted on the Shopify order, a failure taking the purchase
     back (500, Shopify retries), a failed groups insert taking the booking
     too; `orders/updated` refreshes it; a fulfilment of its lines is no
     cabinet fulfilment; `MEASURE149` tied to the customer's booking.
     `lib/shopifyRemoval`: the booking marked cancelled first, once, and kept
     — for the webhook and the hourly reconcile alike.
  4. `/api/projects` and the store's projects realtime leave a booking out;
     the public lookup answers one with `NOTE_MEASURING` (`lib/customerFacing`)
     from the column it already selects — still two queries on every path.
  5. `GET /api/measuring`, `PATCH /api/measuring/[id]`, the Measuring page
     (`app/measuring`), the sidebar's entry under Shopify.
  6. OMS-STATE ("Measuring bookings", §3; §2) and OPERATIONS (§1, §2, §10),
     amended in the same commit.
- **Changed from the design, inside its intent** (told Garrett with the
  patches): (1) **Mark measured** and Undo on the page, recorded by name — the
  design kept who measured and the visit's state, and Shopify knows nothing
  of a visit; the state is read (booked, measured, cancelled), not stored; a
  cancelled booking is refused (409); a second mark leaves the first.
  (2) ⚠ **An update takes a booking's lines out only for a booking the OMS
  kept**: one ingested before the deploy is a Cabinet order holding both
  lines, and taking them out would empty it — the proof shows the guard
  load-bearing. (3) The lookup's words are Claude's: *"This order is an
  in-home measuring visit, so there is nothing to ship or track. Your
  appointment details are on your confirmation email."* — Garrett's to
  change. (4) `credit_estimate_number` is in this migration, so "never both"
  is a rule from the start; item 18 writes it. (5) No count on the sidebar
  entry: a booking is no work. **Not in 19:** a custom job offering its
  customer's booking (§6.25 point 6) is item 18's, with the job's Estimates
  section (1a); the one-off conversion (§6.25 point 7) — nothing to convert
  (the check: no booking already work).
- **The proof** (`proof_item19.txt`, 91 checks, the box the control): the
  migration twice on production's schema, its nineteen rules, the browser's
  roles refused; the REAL webhook on PostgreSQL — a booking, the measuring
  line alone, with samples, with cabinets, by SKU alone, by product alone,
  look-alike SKUs (cabinets, as the control), a day that does not exist, an
  ordinary order (byte-identical to the control), a duplicate, the risk
  webhook (never checked), an edit moving the window and a refund, a booking
  from before the deploy updated (its lines kept), a fulfilment, a cancel
  then a delete, a delete, a booking with samples cancelled, `MEASURE149` by
  customer id and by email, used, already used, on an estimate, no booking,
  the booking's and the groups' saves failing and Shopify's retry; the guard
  removed (the group emptied); the REAL `webhook-health` green with a booking
  and removing one gone (marked deleted); the REAL store, projects page and
  sidebar (control: the booking listed, an empty purchase, refunds counted);
  the REAL lookup (the same two reads on every path); the page and its routes
  (new); `lib/measuring` under three time zones; the typecheck, the same as
  the control's.
- **The harness** (`harness-2026-12-16.tar.gz`, sha256 `6ec50534…`): item
  19's tests, `prove_item19.py`, `item19_fail.sql`; and
  `damage_reports_standin.sql` — `prod_base` never had `damage_reports`, so
  EVERY Shopify cancel or delete failed at it in both trees until then.
- **Migrated** (Garrett, 2026-12-16, before the deploy). The SQL editor warned
  that the new table would have no RLS — the file enables it itself — so
  **Run without RLS**, which runs the file as pasted. The check line as
  expected: `kind` text, no default; `kinds` `{}` (no purchase in the
  database); no booking; the five rules; RLS on, no policy; no booking
  already work; no look-alike. ⚠ **The earlier migrations that made tables
  granted `service_role` explicitly; this one relies on Supabase's default
  privileges**, as the harness's copy of production has them — checked on
  production after the migration (`has_table_privilege`): `service_role`
  select, insert, update and delete, all true; `anon` and `authenticated`
  true as well, harmless with RLS on and no policy.
- **Deployed** (Garrett): `d6de949` *"Item 19: measuring bookings,
  recognised (2026-12-16)"*, through the chain — every base and result hash,
  `next typegen`, `tsc`, the cron diffs, fifteen staged — and `kamal deploy`;
  the image check `DEPLOYED d6de949`. Kamal's build folder held a stale clone
  ("Error preparing clone … deleting and retrying"): it deleted it and cloned
  again — harmless.
- **LIVE** (Garrett): `/measuring` reads "No measuring visits booked",
  **Measuring** under Samples in the sidebar with no count (a screenshot);
  `measuring_bookings` empty. **No booking yet**: the first real one is the
  end-to-end check — on Measuring with its appointment in Arizona time, not
  on Projects; cancelled in Shopify, moved to Cancelled.
- **Answered for item 18** (Garrett, 2026-12-16, after §6.24): *"First order
  rule will be manual"* — the employee answers the first-time question, the
  OMS showing the facts it finds; no setting counting a measuring booking as
  an earlier order (§6.24, part 1 point 6, overtaken). Both codes at one
  checkout: *"Shopify blocks this and its not on you, this would be for the
  website team."*
- **Found, deploying:** the image build's `npm ci` reports **12
  vulnerabilities (9 moderate, 1 high, 2 critical)**; OMS-STATE §7 records
  `npm audit --omit=dev` at 0 on 2026-10-07. Which packages, and whether any
  ships in the app, to look at — §4 item 20.

### 6.27 Item 18, part 1a — AS BUILT, migrated, deployed, LIVE (2026-12-17)

- **The pins** (Garrett's check, at `bd52960`): PINS MATCH. The chain checked
  the base of every file the patch changes besides.
- **Built as decided** (§6.24), 32 files —
  `patch_item18_estimates_1a_2026-12-17.py`, sha256 `c51107a7…`; the
  migration also handed over on its own to paste, `08596f0f…`:
  1. `migrations/2026-12-17-estimates.sql` (new): `team_members.
     estimates_access` (NULL, `estimates` or `manager`, a rule), the two
     Managers **by id** — `1` (Garrett Battles) and `member-1776815848028`
     (Jackie Martin; there is also an Alex Martin), only where nothing is
     set; `estimate_number_seq` from 1001; the document's rules
     (`estimate_doc_problem`, `estimate_totals_problem` and small JSON
     checks, none of which raises); `estimates` (the job, on delete set null;
     the booking; archived; the order it becomes; made by; a deleted draft's
     tombstone), `estimate_revisions` (status, `doc`, the totals in cents,
     the list's columns copied from `doc` by a trigger, version, lease, who
     saved, sent and decided, the PDF's path and sha256),
     `estimate_events`, `estimate_promotions` (the First-order offer: 5%,
     $5,000, Select/J&K/HCI, first-time, to 2027-03-31 23:59:59 Arizona),
     `estimate_tax_rates` (Queen Creek, AZ, 8.95%), `estimate_settings` (the
     mockup's rule; the accountant's switch off; the next step's default; 30
     days; the credit $149, $2,500, 60 days); the writes — the lease and its
     release (the database's clock), the credit's claim (checked first, then
     changed), create (a refusal decided before `nextval`, so no number is
     spent on it), save, link, delete a draft. RLS on every table, no
     policy; `anon` and `authenticated` refused; `service_role` granted
     explicitly — tables, the sequence and every function, the validators
     included. It ends with its check.
  2. `lib/estimateMath` (whole cents, `BigInt` half-up, ONE totals function
     for the builder, the server and the page), `lib/estimateDoc` (the
     document; `readDoc`, the server's strict reading; `settle`, the terms
     the server owns; the Manager-only changes; the job's prefill),
     `lib/estimateAccess`, `lib/estimateServer` (`prepareDoc`, every save's
     one path), `lib/useEstimatesAccess`.
  3. The routes under `/api/estimates` — the list and create/duplicate; one
     estimate's read, save (with the lease let go in the same request),
     link and delete; the lease; a new one's document; the customer's
     bookings and purchases; settings; access (admin) and the caller's own.
  4. The pages `/estimates`, `/estimates/new`, `/estimates/[ref]`,
     `/estimates/settings`; `EstimateStatus`, `JobEstimatesPanel`,
     `components/pill.ts`; the sidebar's entry after Custom Jobs; the job's
     section in `OrderModal`; the Team page's Estimates access.
  5. OMS-STATE ("Estimates — part 1a", §3) and OPERATIONS (§1, §8, §10),
     amended in the same commit.
- **Changed from the design, inside its intent** (told Garrett with the
  patch): the Managers by id, not name; leaving the builder saves and lets
  the lease go in ONE request (two raced: a release landing first refused the
  save); the Settings page reads the caller's access from its own route,
  never a cached guess; every action a pill (OMS-STATE §1) — ⚠ item 19's
  Measuring page breaks it (**Mark measured**, **Undo**), §4 item 21.
- **The proof** (`proof_est1a.txt`, 230 checks, none failed; the box at
  `bd52960` the control): the migration twice, a fuzz, two saves truly at
  once; the money in four time zones; the TypeScript documents judged by the
  SQL rules; 70 route checks — each access level at every route, the lease,
  conflicts, the server's totals, the mockup's figures, the Manager-only
  changes, the offer at $4,999.99, $5,000.00 and $5,000.01 and on 2027-03-31
  and 04-01, every refusal of the credit, settings, purchases found with `_`
  escaped, link, odd input, Expired; 19 builder checks; the shared screens in
  both trees (no access: the sidebar and the modal identical); 17 page
  checks; the typecheck the control's; an error planted in each of the 29
  TypeScript files, each caught; `next build`. The patch: check, apply, run
  again, an anchor missing, another base, no sandbox path
  (`proof_patch_est1a.txt`).
- **The harness** (`harness-2026-12-17.tar.gz`, sha256 `0c8f7248…`, 271
  entries): 1a's tests and `prove_est1a.py`; the Supabase stand-in gained
  `ilike` and array-typed columns.
- **Migrated** (Garrett, 2026-12-17, before the deploy; **Run without RLS**):
  the check line as expected — access `1` and `member-1776815848028`
  manager; next number 1001; the six tables; RLS on, no policy; the promotion
  as seeded, ending `2027-04-01 06:59:59+00`; Queen Creek 8950; the mockup's
  rule, the accountant's switch off; `service_role` all true, the browser's
  roles all false.
- **Deployed:** `b50a3c5` *"Item 18: estimates, part 1a (2026-12-17)"* —
  the running container's version, `b50a3c55…`, as `kamal app exec` reports
  it; the docs chain checks `HEAD` is that commit.
- **LIVE** (Garrett's screenshots): `/estimates` reads "No estimates yet";
  **Estimates** under Custom Jobs; Settings; a custom job's Estimates
  section; a draft with a room "Laundry Room".
- **Shopify's `read_customers`** (2026-12-17). The scopes check listed four —
  `read_inventory`, `read_products`, `write_merchant_managed_fulfillment_orders`,
  `write_orders` — so every measuring credit would have been refused
  ("Shopify did not answer"). At Garrett's request Claude made
  `cabinet-orders-sync-7` in the Dev Dashboard — version 6's settings
  exactly (its scopes, webhooks `2026-10`, the app URL, embedded) with
  `read_customers` added; Garrett verified with his passkey and it was
  released (12:42 p.m. Arizona); he accepted the updated permissions in the
  store, whose app page then read **Customers: granted**. `read_customers`
  covers `Customer`, `Company` and `CompanyLocation`; a company location's
  catalog needs `read_products`, which the app has. The app is older than
  Shopify's 2026-12-10 rule for new custom apps, so it keeps its access to
  protected customer data. The docs chain runs the scopes check and the
  read-only probe (tags, company profiles, the catalogs' titles — no customer
  details) and commits only if both answer.
- **Then Garrett's notes and a 12-page mockup** — the estimate as he wants
  it: §6.28.

### 6.28 Item 18 — revised to Garrett's notes and mockup: the design, decided (2026-12-17)

⚠ **Supersedes §6.23 and §6.24 where they differ.** Garrett, 2026-12-17,
with 1a live: *"See mockup to match and notes attached"* — a 12-page mockup
(`JK_OMS_Estimate_Mockup.pdf`, 1500×1010 pt) and ten notes: a new estimate,
rooms and categories, manufacturers and finishes, promotions, tax, the
editor's layout, the measuring credit, a live preview, review and sending,
testing. *"Please use this as a visual reference while maintaining our
existing OMS styling."* The mockup's figures, checked to the cent: rooms
$15,743.50; First order 5% −$715.25 (5% of the Cabinets alone, $14,305.00);
delivery $350.00, taxed; tax 8.95% of $15,378.25 = $1,376.35; the measuring
credit −$149.00, WITH the offer; total **$16,605.60** — and with delivery
pending, **$16,224.28** (tax on $15,028.25 = $1,345.03).

**Decided** (Garrett, 2026-12-17, answering the questions):
1. **Trade accounts, from Shopify** (*"please read it from Shopify rather
   than using a tag or a list in Estimate settings. There's no trade tag on
   our customers."*): every trade account is a Company, the buyer a contact.
   Trade when `Customer.companyContactProfiles` holds one or more; the tier
   the catalog assigned to the company's location, **"Trade 5%"** or
   **"Trade 10%"**. No list in Settings (*"would drift out of sync with
   Shopify"*); a manual override on an estimate for edge cases (*"a
   contractor whose account isn't set up yet"*), Shopify the default. The
   store's rules: trade customers pay full price for the In-Home Measuring
   Service ($149 to $279); **they don't get the 5% first-order discount**;
   MEASURE149 works the same for them as for everyone.
2. **The measuring credit stacks with promotions** (*"follow the mockup, so
   the credit always stacks with promotions"*) — §6.24's "never with the
   promotion" is overtaken, in the builder, the server and the database.
3. **`read_customers`** — granted 2026-12-17 (§6.27): the tag check and the
   trade accounts.
4. **Two deploys, 1b and 1c** (*"Yes"*).

Taken as written (proposed with the questions; not corrected): offers count
the **Cabinets** only (the mockup's figures); the number given when the
estimate opens, an untouched blank discarded; the tax sentence in Garrett's
words; **"Select Cabinets"** (his spelling; the storefront elsewhere says
"Select Cabinetry"); the Applies-to list; the file name `JK-EST-1001.pdf`;
pills, not the mockup's square buttons; the trade override a Manager's; the
trade discount on qualifying cabinetry only; a contact whose locations hold
different tiers shown as such, a Manager choosing.

**The deploys:** **1b** — notes 1–8, the Before sending checklist, the
customer PDF (preview, download, print) and the statuses: Mark as sent
(frozen, its PDF kept), Approved, Declined, Expired, Archived, Revise. One
migration, run before it. **1c** — Send estimate: the review (page 12), the
Help Scout reply with the PDF, retries; first a draft reply in Help Scout, to
see what it keeps of the branded email (§6.24 answer 2).

**1b, as decided:**
1. **A new estimate** is made at once: its number, today's date (Arizona),
   Valid through the default 30 days; everything else blank — customer,
   Prepared by ("Choose team member"), no rooms. (§6.24 point 2's "given at
   the first save" is overtaken.) Numbers never reused; an estimate still
   untouched when its maker leaves it is discarded, its number skipped and
   recorded on its trail. Anything typed is kept, blanks and empty rooms
   included, and reopens exactly as saved. **One search** — "Find a
   customer or job by name, phone, email or job number": customers from the
   OMS's own records (Shopify purchases, measuring bookings, earlier
   estimates), one entry per email, else phone, the latest details; **Use
   customer** fills the four fields (asking before replacing typed ones).
   Custom jobs (`QUO-…`, `CST-…`) with their address and the rooms they would
   bring; **Link & import** links the estimate and imports the customer,
   rooms, finishes, the measuring booking and the job's SKU lines (priced
   from the catalogue as in 1a) — on an estimate with rooms already, it asks:
   add them, or link only. **Enter manually** opens the fields. Chosen, the
   card folds to one line (name, city · email, Valid through, Prepared by). A
   job's **New estimate** does the same — made at once, linked, imported.
2. **Rooms and categories.** Add room: an empty room, its name blank, no
   finishes, no categories, open. Add category: Cabinets, Hardware, Molding &
   trim, Panels & fillers, Accessories, Other (named in place). Rooms and
   categories fold, each showing its total folded ("8 lines · $12,485.00").
   One amount or Lines, both kept (1a). Lines: SKU, Description, Qty, Unit
   price, Amount.
3. **Manufacturers and finishes.** A finish is four dropdowns — **Applies to**
   (Main cabinets, Island, Perimeter, Uppers, Vanity, Pantry, Other),
   **Manufacturer** (Select Cabinets, J&K Cabinetry, HCI Cabinetry, Waypoint
   Cabinetry, Superior Cabinetry, Primary Kitchens, Canyon Creek Cabinetry,
   Other), **Door style**, **Finish**; Other typed in the same field (page
   5). Added through "Add a finish" (page 4), edited in the room's row (page
   6); several a room. 1a's cabinet line and manufacturer text are one
   control now. Door styles and finishes by manufacturer: the catalogue's
   for Select/Waypoint, J&K and HCI (`/api/sku-options`, as a job's style
   groups); for the rest, what earlier estimates typed for that
   manufacturer. **Waypoint** is chosen and shown inside the OMS; every
   customer-facing output — PDF, preview, email, file name — prints **Select
   Cabinets** (§6.24's "Waypoint may be shown" is overtaken). Typed text is the
   gap — a room name, a line, a note, an Other manufacturer saying
   "Waypoint" — so the checklist holds sending until it is changed; nothing
   is rewritten silently. The offer's brand groups follow the manufacturer:
   Select Cabinets and Waypoint are Select / Waypoint; J&K; HCI; the rest
   Other. With two or more finishes in a room, Cabinets lines show a Finish
   column.
4. **Promotions.** Offers count the **Cabinets** only ("Minimum qualifying
   cabinetry"; 1a counted hardware and trim under an eligible finish too); a
   one-amount category's part that counts and a line's override stay, folded
   under More options. Percents shown and typed with the sign (5%, 10%,
   7.5%). Each promotion (Settings → Promotions, page 10): discount, minimum
   qualifying cabinetry, **eligible customers** (Retail and trade / Retail
   only / Trade accounts only), qualifying brands, start, end, first-time
   customers only, **Combine with other offers** (off by default), active,
   and the words it prints as ("First order · 5%"); a sentence saying it, a
   Promotion preview of sample dollars, an Eligibility card written from the
   settings ("With these settings, only one offer can apply to an
   estimate."). Combining: a second promotion only when both allow it, each
   its percent of its own qualifying cabinetry; a Manager's own discount
   alone. **The First-order offer becomes Retail only** (decided 1). **The
   Trade discount**: the customer's tier — 5% or 10% — of qualifying
   cabinetry, trade accounts only. **The customer's kind**: looked up by
   email (`customerByIdentifier`), `companyContactProfiles`, the contact's
   company locations and their catalogs' titles — "Trade account · Trade
   10%" or "Retail customer" on the customer card, with when it was checked;
   no answer from Shopify — an offer for retail or trade only does not
   apply, saying why, until checked again; a Manager's override ("not set up
   in Shopify yet"), with its reason, on the trail. The Discount panel: who
   it is for, the brands, the dates, the first-time question with the
   earlier purchases (1a), and the dollars — "Saves $715.25 — 5% of
   $14,305.00 qualifying cabinetry" — or why not.
5. **Tax.** The accountant's confirmation is gone — the banner, the Settings
   card, the hold on sending; its columns stay, unread (dropping them breaks
   the live 1a between the migration and the deploy). **"Estimated tax"**
   everywhere; the PDF says *"Final tax will be reflected on your purchase
   order or contract."* (the mockup's two other wordings not used). Settings
   → Estimated tax (page 11) with a Calculation preview on the mockup's
   estimate, live as boxes are ticked; its explanation written from the
   switches ("Discounts reduce the taxable amount. Delivery is taxable. The
   measuring credit applies after tax.") — 1a's fixed sentence, which said
   "delivery not" beside a ticked box, is gone.
6. **The layout.** Header: number, status, Saved ✓; **Editor | Split view |
   Preview**; **Print view** (Category summary the default, Room totals,
   Itemized); **Send estimate**; **⋯ More** — Download PDF, Print,
   Duplicate, Activity history, Mark as sent, Delete draft (Manager). Main
   column: Customer & project; Rooms; Notes & scope — Included, Excluded
   (one line each, as the mockup; 1a's lists joined), Customer notes, Next
   step ("Printed on estimate"), **Internal notes** (a lock, "Team only"),
   Activity history. Right column, kept in view while scrolling: the
   summary — **Total before delivery** while delivery is pending — then
   Discount, Delivery, Measuring, Est. tax, folded, each showing its value;
   then Before sending. Labels and figures larger and brighter. **Estimate
   settings** in the sidebar, its tabs Promotions, Estimated tax and
   Defaults. The OMS's look kept; every action a pill.
7. **The measuring credit.** Measured by JK Cabinets 2 You shows the
   customer's booking: its order, appointment, "Dec 10, 2026 · $149.00 paid"
   — Shopify's payment, no longer typed (a trade customer's full price is
   simply what was paid) — and whether measured. Each condition with ✓ or why
   not: payment `paid`; the rooms subtotal at $2,500 ("$2,500 room minimum
   met", or what is left); "Eligible through Feb 8, 2027"; not used
   elsewhere, or where; not tagged no-measure-credit. **Never twice**: one
   claim a booking, held by the estimate NUMBER, so every revision shares it;
   a sent revision keeps its claim even if a later draft drops the credit;
   Duplicate never copies it; an estimate and a Shopify order's MEASURE149
   never both (item 19's rule).
8. **One generated document.** Split view (editor left, PDF right — page 8);
   Preview (the whole PDF; the three views side by side — page 9). The PDF is
   made on the server by ONE React PDF module (§6.24 answer 1) from the saved
   estimate: the preview, Download, Print and 1c's attachment are the same
   file; the preview refreshes after each autosave ("Updating…" meanwhile).
   The page as page 8 — Prepared for, Cabinet selections (each finish: Select
   Cabinets · Shaker · Painted Linen; Measured by), Estimate by room
   (Category summary a table of rooms by category; Room totals; Itemized),
   Scope, Customer note, the totals with the dark total bar, Your next step,
   Valid through and Issued, the tax sentence, page numbers. Every view has
   the same totals block, so the three always agree. A draft says Draft.
   `JK-EST-1001.pdf`, `-R1`. **Samples first**, as for 1a, for Garrett's
   look before the build goes on.
9. **Before sending.** Required — they hold Send and Mark as sent: the
   customer's name; the email (Send only); Prepared by; a priced room, every
   room named; a tax rate or tax exempt with its reason; no "Waypoint" in
   customer text; a total not below $0.00. Informational: delivery pending;
   an offer or credit chosen but not applying; a room with no finish; a line
   with no price. Each opens its field. **Mark as sent**: asked, then the
   revision frozen and its PDF made and kept (bytes, sha256), who and when;
   Approve, Decline (by hand), Expired (by date), Archive and restore, Revise
   (the next revision a draft, `-R1`, the credit kept). **Send estimate
   (1c)**, page 12: To — the linked Help Scout conversation's customer, or a
   new conversation to the estimate's email; Cc; the subject (editable),
   the email as it will look, the attachment (name, view, pages), the total,
   where it goes.
10. **Existing estimates and the proof.** A 1a draft (document v1) opens
    in the new shape (v2) with nothing lost: a finish's name → Applies to;
    its cabinet line and manufacturer text → the manufacturer (Waypoint
    words → Waypoint; the others by name; else Other, with the text); the
    Included and Not included lists → one line each; a typed measuring
    status or fee with no booking → a line in Internal notes. A draft follows
    the new rules, so its totals may move. **The database takes both shapes**,
    so 1a works until the deploy. The proof, as note 10: a three-room estimate
    made, saved, reopened (blanks kept), edited, previewed, marked sent and
    revised (1c: sent, Help Scout stood in); the mockup's figures to the cent,
    and $16,224.28 pending; the three PDFs read back — the same totals,
    Select Cabinets, and never "Waypoint" in any PDF, file name, subject or
    email; the credit never twice — revisions, a duplicate, another estimate,
    a Shopify order; trade and retail with each offer (Shopify stood in: a
    contact, none, two tiers, no answer); every 1a document shape upgraded
    whole; 1a's proofs again; the typecheck; `next build`.

**The migration (1b):** promotions gain the words they print as, eligible
customers and combining; the First-order offer Retail only, and the Trade
discount added; documents v1 AND v2 accepted; the promotion-and-credit rule
dropped; the credit's claim held by any standing revision; events for a
credit applied or removed, a blank discarded, a customer's kind overridden;
the statuses' writes (mark sent, approve, decline, archive, restore, revise)
and a trigger freezing a sent revision; the bucket `estimate-pdfs`
(⚠ like every stored file, in no backup, §4 item 14); the accountant's
columns left, unread. **1c's:** `estimate_sends` (§6.24 point 3).

**Read whole before building** (beyond 1a's files, read for this design):
`app/api/sku-options`, `lib/skuOptions`, `lib/vendorFamily`, `lib/helpscout`,
`lib/quoteHelpScout`, `components/Sidebar`, the measuring bookings migration;
and for 1c, `lib/claimHelpScout`, `helpscout-sync`, `health-summary`.

### 6.29 Next.js 16.4.0 → 16.5.3 — item 20, in part: AS BUILT, deployed, LIVE (2026-12-18)

**Found building item 18 part 1b.** Adding the PDF libraries, `npm audit
--omit=dev` was read before and after: the libraries added nothing, but
`next@16.4.0` itself was listed under two critical advisories — remote code
execution through the image optimizer when SVG files are used
(GHSA-2464-fhr4-w9xw) and through `use cache` functions returning typed arrays
(GHSA-673q-mjm6-r5xr) — one high (denial of service through Server Actions,
GHSA-p3m5-59mp-jv5r) and seven moderate. The app uses none of `next/image`,
`use cache`, Server Actions or Edge routes, but every Next server answers
`/_next/image`. Recommended as its own small change ahead of 1b — `next` and
`eslint-config-next` to 16.5.3, nothing else. Garrett: *"I agree with your
recommendation"*. 16.4.6, the patch-only release, clears them too; 16.5.3 was
the one recommended and agreed (as 16.4.0 was chosen over the patch-only
16.3.8 in October), and its builds use less memory on the box.

**What changed** (`patch_next_16.5.3_2026-12-18.py`): `package.json`'s two
pins; the lockfile's 54 entries for Next's own packages and what they bring —
its new safe image optimizer (`@next/safe-image-optimization`, used only with
`experimental.imgOptSafeMode`, which is off), sharp 0.35.6, `@swc/helpers`
0.5.24 — and nothing else; OMS-STATE §7 (with the whole image-build command
from the working tree, which item 38 had only in part), the README, and
`docs/dependency-advisories.md`.

**Proved** (`hx/prove_next.sh`, `hx/proof_next.txt`; the control the box's
tree at `244e8e5`): each lock installed by `npm ci`; the typecheck (`next
typegen`, then `tsc`) the one known `xlsx` line in both; `next build` — the
same 101-route table, line for line, and no warning (16.4.0's build warns of
its own vulnerability); the two built servers run side by side — nine paths
(sign-in, health, an API and a page signed out, the CSP report, the favicon,
`/_next/image`, a missing page) answered with the same status, redirect and
security headers; `proxy.ts`'s 64 MB, as item 38 proved it — a 15 MB body
reached a route whole, a 70 MB one cut at 64 MiB with Next's one "exceeded"
line, in both; the audit: production 1 (`semver`, moderate, from
`jsonwebtoken`), all packages 11 — the control's 12 less `next`. **On the
box**, the chain: its files pinned, the patch, `npm ci`, Next 16.5.3
installed, the typecheck, the audit without `next`, the IMAGE built from the
working tree with its secrets (OMS-STATE §7's command), the cron check,
commit, push, `kamal deploy`, and the running container's Next read as 16.5.3.

**Still open in item 20:** `semver` (moderate, ReDoS in range parsing) through
`jsonwebtoken` 9.0.3, and ten build-time tools (ESLint's and the TypeScript
linter's packages, `cross-spawn`, `minimatch`, `postcss-selector-parser`,
`zod`) — none in the running app. Not yet chosen.

**Lesson:** read `npm audit --omit=dev` before and after any change to the
lockfile — that is how this was found, while adding two libraries that were
themselves clean.

### 6.30 Item 18, part 1b — AS BUILT, migrated, deployed, LIVE (2026-12-18)

- **The base:** `a510558`, §6.29's docs. The control tree is the box's at that
  commit: the 52 pins Garrett's check matched at `244e8e5` (PINS MATCH,
  2026-12-17), then both of §6.29's patches, every file's result hash the
  box's own APPLIED line. The chain pinned the 21 files 1b relies on and does
  not change, and the patch the base of each of the 50 it does.
- **Shopify's `read_markets`** (2026-12-17, before the build). The read-only
  probe at `244e8e5` found the tier is not where §6.28 put it: a company
  location's own catalogs are empty; the store assigns its "Trade 5%" and
  "Trade 10%" catalogs through **B2B markets** of those names, each listing
  its company locations — and a market needs `read_markets`. Garrett: *"Yes
  you can set this up"*, and the trade discount *"Covers cabinets only for
  now"*. Claude made `cabinet-orders-sync-8` in the Dev Dashboard — version
  7 exactly, with `read_markets` added; Garrett verified with his passkey,
  it was released (1:48 p.m. Arizona), and he accepted it in the store (the
  consent appears only when the app is opened: Apps → Cabinet Orders Sync →
  Update). The probe before he accepted: refused, as expected; after: *"B2B
  market: Trade 10% (ACTIVE); catalogs: Trade 10%; company locations: 1"*
  and the same for Trade 5% — one trade customer at each tier.
- **Built as decided** (§6.28), 50 paths — 24 new, 25 changed, 1 deleted —
  `patch_item18_estimates_1b_2026-12-18.py`, sha256 `bf31d438…`; the
  migration also handed over on its own to paste, `4fc7906e…`:
  1. `migrations/2026-12-18-estimates-1b.sql` (new): §6.28's "The migration
     (1b)", idempotent and DROP-free, ending with its check.
  2. `lib/estimateMakers` (new: the eight manufacturers; Waypoint printed
     Select Cabinets), `lib/estimateMath` (each offer its percent of its own
     qualifying Cabinets; the tier; retail or trade; combining; the credit
     stacking; the tax rule in words), `lib/estimateDoc` (version 2; 1a's
     documents upgraded on reading; a blank told; a job's import),
     `lib/estimateShopify` (new: retail or trade and the tier, the server's
     own question), `lib/estimateChecklist` (new: Before sending, ONE list
     for the builder and the server), `lib/estimateServer` (every save's one
     path; the job's import; the kind's change recorded; the kept PDF's
     place and name), `lib/estimatePdf` (new: the one React PDF module) and
     `lib/estimateLogo` (new), `lib/estimateAccess` (a comment).
  3. The routes: `/api/estimates` (an estimate made at once — blank, from a
     job, a duplicate), `[ref]` (the checklist, Check again, Link & import),
     and new `[ref]/discard`, `[ref]/pdf`, `[ref]/status`, `search`,
     `options`; `customer` and `settings` changed; `GET /api/estimates/new`
     deleted.
  4. The pages: the builder rebuilt to the mockup (`ui`, `CustomerCard`,
     `RoomsEditor`, `NotesScope`, `SidePanels`, `PdfPreview`), `/estimates/
     new` makes one and opens it, Estimate settings in three tabs, the list;
     the sidebar's **Estimate settings**; `EstimateStatus` (archived),
     `JobEstimatesPanel`.
  5. `public/estimate-pdf/` (the brand's six TTFs and their OFL licences),
     `next.config.mjs` (React PDF a server external), `package.json` and the
     lock (`@react-pdf/renderer` 4.9.2 and `pdfjs-dist` 6.5.438, exact: 60
     entries added, and eight existing ones no longer marked dev-only —
     nothing else).
  6. OMS-STATE ("Estimates — part 1b", §3; §7) and OPERATIONS (§8, §11),
     amended in the same commit.
- **Changed from the design, inside its intent** (told Garrett with the
  patch): the tier read from the B2B **market** (above); the preview drawn
  by pdf.js on a canvas, because the OMS forbids framing itself (§6.28 said
  the PDF beside the editor; how was open); Print opens the PDF itself for
  the browser's print; a customer with no email looked up by phone; a
  customer's kind asked again after a day (no answer, after five minutes),
  not only when the email or phone changes.
- **The proof** (`proof_est1b.txt`, 184 checks, none failed; the control
  the box's tree at `a510558`): the migration twice on a database holding
  1a's and a 1a draft — the draft still valid; the PDF module alone — the
  mockup's $16,605.60 and $16,224.28 pending, the three views agreeing, never
  "Waypoint", Select Cabinets, only a draft saying Draft, never the preparer
  or a trade account's company, every font the brand's and embedded; every
  1a document shape upgraded whole and judged by the database; 79 route
  checks on PostgreSQL (made at once and discarded, the job's import, the
  mockup to the cent, the credit never twice — revisions, a duplicate,
  another estimate, a Shopify order's MEASURE149 — retail and trade with
  each offer, Shopify stood in four ways, the Manager's override, Mark as
  sent with its PDF kept and served byte for byte, the freeze against a
  direct write, the statuses, Revise, search, options, settings); 29
  builder checks in jsdom on the real routes; the shared screens in both
  trees; 11 page checks; the typecheck the control's; an error planted in
  each of the 35 TypeScript files, each caught; `next build`, its server
  rendering a PDF with the fonts, serving pdf.js's worker, and — in headless
  Chrome, under the app's own content-security policy — the builder's
  preview DRAWING the PDF. The patch: check, apply, again, a changed file, a
  font not its own. The chain on a stand-in box (`proof_chain_est1b.txt`).
- **The harness** (`harness-2026-12-18.tar.gz`, its sha256 in
  `harness-2026-12-18_tar_gz.sha256`, handed over together): 1b's tests and
  `prove_est1b.py`; §6.29's `prove_next.sh` and its chain proof; the build
  marks the PDF libraries external; the Supabase stand-in keeps stored
  bytes and can be told to fail; the patch engine carries a binary file.
- **Migrated** (Garrett, 2026-12-18, before the deploy; **Run without
  RLS**): the check line as expected — First-order offer "First order", 500,
  cabinets, retail, not combinable, first-time, active; Trade account
  discount "Trade account", tier, cabinets, trade, not combinable, active;
  documents v1 1 (his 1a draft), v2 0, invalid 0; freeze trigger 1; the
  bucket private; `service_role` all true, the browser's roles all false.
  The chain's MIGRATION PRESENT read it too.
- **Deployed:** `bc858a2` *"Item 18: estimates, part 1b (2026-12-18)"*
  (the image `bc858a20…`), its docs `a6d1547`. Every step of the chain
  passed; the production audit before and after: `semver` (moderate) only,
  none added. Before it, the image built from the working tree rendered a
  PDF with the brand's font as the app runs (React PDF on Alpine); after it,
  the running container did the same, and was the commit's.
- **LIVE**, by the chain's checks; Garrett's first look (screenshots:
  Split view on his upgraded 1a draft, the trade setting by hand) asked four
  changes — §6.31.
- **Next: §6.31's four changes; then 1c**, Send estimate through Help Scout (§6.28 point 9, page 12) —
  first a draft reply in Help Scout, to see what it keeps of the branded
  email.

**The 2026-12-18 lessons (item 18, part 1b):**
- **Next's standalone server renames its process `next-server`**, so `pkill
  -f 'node server.js'` misses it: a test server left running answered a
  later run's checks. Stop one by its PID or its port, and check its log
  says it started.
- **A design's Shopify field is probed before the build**: the tier was the
  market's, not the location's (`read_markets`).
- **A screen the content-security policy governs is proven in a real
  browser**: jsdom has no policy and no canvas; headless Chrome drew the
  preview under the app's own headers.

### 6.31 Item 18, part 1b — Garrett's first look: four changes, designed and decided (2026-12-18)

Garrett, with 1b live — two screenshots (**Retail or trade, by hand** open
over the customer card; `JK-EST-1001`, his 1a draft upgraded, in Split view)
and four notes:
1. *"The popups are too translucent."*
2. *"Should allow you to add a whole total and add an optional itemized list
   to the group as well."*
3. *"The cabinet selections should show per line item as well as on the top
   under cabinet selections. It doesn't really display it well to show what's
   included in the line itself. Just shows laundry room and the price but not
   the line, door, and finish."*
4. *"Draft not sent yet isn't needed on pdf downloaded version. Example, If a
   team member send it via email."*

**Decided** (Garrett, 2026-12-18): *"I agree with both of your
recommendations. 1. One amount categories: Show item descriptions, SKUs where
applicable, and quantities only, with one category total. Individual pricing
should remain hidden across all PDF views, including Itemized. Categories
entered using Lines can display individual pricing in the Itemized view.
2. Draft watermark: Remove it from every PDF, including Split view, Preview,
Download, Print and email attachments. Keep the Draft status visible within
the OMS header. I want the preview to be an exact representation of what the
customer receives. Downloading or printing should leave the estimate's status
under the control of Send Estimate and Mark as Sent."*

**The design, as decided:**
1. **The dialogs.** ⚠ **The cause, found reading the code** (the sandbox's
   jsdom has neither styles nor layout, so 1b's proof could not see it): the
   estimates' `Modal` gave its panel a dark background (`bg-[#26332f]/95`)
   AND the class `glass-sage`, which `app/globals.css` defines after
   Tailwind's utilities — so the glass's 28% background won and the panel
   was see-through. And a dialog opened from a card (Retail or trade by hand,
   Link & import, Add a finish) was drawn INSIDE that card, whose own
   `backdrop-filter` makes it the containing block of anything `position:
   fixed`: the dark overlay covered the card alone, and the page behind
   showed through sharp. **The change:** every estimate dialog drawn at the
   page's top level (a portal into `body`), over the page darkened and
   blurred as the order modal's is, its panel the order modal's own colour
   (`OrderModal`'s `PANEL`, the sampled sidebar blue) made opaque. The menus
   and dropdowns are solid already (`#22302c`): unchanged. **Proved in a real
   browser:** headless Chrome's screenshots of each dialog, opened from where
   it lives.
2. **One amount, with items.** A category priced as **One amount** may list
   its items (optional) — the SKU where there is one, the description, the
   quantity, and the finish in a room with two or more — and its one amount
   is its only figure: **no item's price on any PDF view, Itemized
   included**. A **Lines** category keeps each line's price, printed in
   Itemized. Switching keeps both, as now: Lines → One amount shows the
   lines as its items (their prices kept, never printed, never counted);
   back to Lines prices them again. ⚠ **No new shape:** a one-amount
   category's `lines` ARE its items (1b already kept them, unprinted), so the
   database accepts it as it is — no migration. Before sending's "a line has
   no price" stays Lines-only; the offers count a one-amount category as
   now (its finish, or the part set under More options).
3. **Each room's selections.** Every print view shows, under each room's
   name, its finishes as the customer reads them — "Select Cabinets · 460R ·
   Maple Almond" (Waypoint printed Select Cabinets); a room with two or more,
   one line each, led by what it applies to ("Island: J&K Cabinetry · Slab ·
   White"). In Itemized, a line or an item under one of two or more finishes
   names which. Cabinet selections at the top stays as it is.
4. **No Draft mark on any PDF.** The preview, Split view, Download, Print and
   1c's attachment are one file — exactly what the customer receives; the
   OMS's header keeps the status. ⚠ **Downloading or printing never changes
   the status:** Mark as sent (and 1c's Send) alone do. Two guards, since a
   draft can now go out by hand: Download and Print ask first while Before
   sending has a required item open ("Not ready to send: … Download
   anyway?" — "Waypoint" typed somewhere above all); and after a draft is
   downloaded, the builder says "Sending it yourself? Mark as sent keeps this
   PDF and locks the revision", with Mark as sent — a reminder only.

**Unchanged:** the database (no migration), the packages, and anything marked
sent — its kept PDF is the one it was sent with.

**Read whole for this design:** `app/estimates/ui.tsx`, `RoomsEditor.tsx`,
`EstimateBuilder.tsx`, `CustomerCard.tsx`; `lib/estimatePdf.tsx`,
`lib/estimateMath.ts`, `lib/estimateDoc.ts`, `lib/estimateChecklist.ts`;
`app/api/estimates/[ref]/pdf/route.ts` and `[ref]/status/route.ts`; the 1b
migration's version-2 rule; `app/globals.css`'s glass classes and
`OrderModal`'s panel. **To change:** `ui.tsx`, `RoomsEditor.tsx`,
`EstimateBuilder.tsx`, `lib/estimatePdf.tsx`, the two routes (the renderer's
`draft` input goes), OMS-STATE. **The proof:** the dialogs in headless Chrome;
the PDFs read back — "Draft" in none, a one-amount category's items without a
price in all three views, a Lines category's prices in Itemized, each room's
selections; 1b's 184 checks again; the typecheck; `next build`.

### 6.32 Item 18, part 1b's four changes — AS BUILT, deployed, LIVE (2026-12-18)

- **The base:** `5218d89`, §6.31's design, committed by Garrett's chain after
  it pinned the 25 files the changes touch and read (THE FILES THE FOUR
  CHANGES TOUCH MATCH). The deploy chain pinned the 20 it relies on and does
  not change, and the patch the base of the 7 it does.
- **Built as decided** (§6.31), 7 files —
  `patch_item18_1b_four_changes_2026-12-18.py`, sha256 `8de8cd6b…`; no
  migration, no package:
  1. `app/estimates/ui.tsx` — `Modal` drawn into `<body>` (a portal), over
     the page darkened and blurred as the order modal's, its panel the order
     modal's colour, opaque (`rgb(58, 71, 78)`); no glass class on it.
  2. `lib/estimatePdf.tsx` — no Draft mark (the renderer's `draft` input
     gone); each room's selections under its name in every view
     (`roomSelections`); in Itemized, a line, an item, or a one-amount
     category under one of two or more finishes names which; a one-amount
     category's items printed with SKU, description and quantity, never a
     price, an empty one not at all.
  3. The PDF and status routes — the `draft` input dropped; the PDF route's
     note: serving a PDF changes nothing.
  4. `app/estimates/RoomsEditor.tsx` — a one-amount category's **Items
     (optional)**: SKU, description, quantity (finish with two or more), Add
     item; the switch's two questions say what happens to them.
  5. `app/estimates/EstimateBuilder.tsx` — Download and Print through one
     path: a draft with a required item open asks first ("Not ready to send",
     the items listed, Download / Print anyway); after a draft is downloaded,
     the reminder with Mark as sent and Not now. Neither changes the status.
  6. OMS-STATE (§3, "Estimates — part 1b", and its header), in the same
     commit.
- **The proof** (`proof_r1b.txt`, 220 checks, none failed; the control the
  box's tree at `5218d89`): all of 1b's again — the migration twice, the PDF
  module, every 1a document upgraded, 79 route checks, the builder, the
  shared screens in both trees, the pages; then the four changes: six PDFs
  of Garrett's own case and a room of two finishes read back — no "Draft" or
  "Waypoint", each room's selections in all three views, the planted item
  prices printed nowhere, the items' quantities alone, Lines' prices in
  Itemized, the same total in every view; a draft's PDF read back EXACTLY as
  the one kept when it was marked sent; 19 builder checks for the changes
  (a dialog in `<body>`, its panel solid; items added and saved without a
  price; the switch's questions; Download and Print asking while not ready
  and never changing the status; the reminder; Mark as sent from it;
  "Waypoint" typed holding a download); the typecheck the control's; an
  error planted in each changed TypeScript file, each caught; `next build`;
  and **in headless Chrome**, the dialogs opened from their cards — drawn
  into `<body>` over the whole page, on top, and on screen the panel's own
  colour, nothing of the page through it — while **the control, built and
  opened the same way, showed the fault as Garrett saw it** (its screenshot
  is his): on screen, a spot in the panel read exactly the page beneath it
  through the 55% overlay and the 28% panel, computed. The patch: check,
  apply, again, a changed file. The chain on a stand-in box
  (`proof_chain_r1b.txt`).
- ⚠ **§6.31's account of the cause, corrected by the measurement:** it gave
  two causes. The first is the one: `.glass-sage` beat the panel's own
  background, so the panel was 28% see-through. The second — the card's
  `backdrop-filter` confining the dialog to the card — is NOT what happened:
  in Chrome the overlay spanned and darkened the whole page and the dialog
  was on top (25 of 25 points across it). The dialog is still drawn into
  `<body>`, as a guard (a glass card is a stacking context, and by the spec a
  `backdrop-filter` can be the containing block of a fixed element), not as
  the fix of what Garrett saw; the code's comment and OMS-STATE say so.
- **The harness** (`harness-2026-12-18b.tar.gz`, its sha256 in
  `harness-2026-12-18b_tar_gz.sha256`, handed over together): `prove_r1b.py`,
  the new tests (`est_r1b_pdf`, `est_r1b_builder`, the dialogs page and its
  Chrome check), the design's and this deploy's chain proofs.
- **Deployed:** *"Item 18: part 1b's four changes (2026-12-18)"* — its hash:
  `git log -2`. Before it, the image built from the working tree and rendered
  a PDF with the brand's font; after it, the running container did the same,
  and was the commit's.
- **LIVE**, by the chain's checks. Garrett's look at the four — not yet
  recorded.
- **Next: 1c**, Send estimate through Help Scout (§6.28 point 9, page 12) —
  first a draft reply in Help Scout, to see what it keeps of the branded
  email.

**The 2026-12-18 lesson (part 1b's four changes):** a cause read from the
code is a guess until measured — §6.31 named two, Chrome confirmed one. The
harness's jsdom has neither styles nor layout, so a screen's look is proven
in a real browser, on the screen's own pixels, and the CONTROL is opened the
same way first, so the fix is shown against the fault itself.

### 6.33 Item 18, part 1c — sending, the customer's answer, and a custom job's estimate status: the design, decided (2026-12-18)

⚠ **Supersedes §6.24 and §6.28 where they differ** — Waypoint on customer
documents (§6.28 point 3, and Before sending's "Waypoint" item, point 9);
the statuses (§6.24 point 7); the offers' brand groups (§6.28 point 4).

**Garrett, 2026-12-18**, with §6.32 live: *"Let proceed, but with one small
fix rolled in as well. The pdf and estimate is still showing Select Cabinetry
When waypoint is picked. What's selected on the manufacturer list should
show, no rules are needed."* Then a note on how estimates join the OMS
(`uploads/29d5be09-attachment.txt`, kept by Garrett): custom quotes as the
lead and project record, an estimate standalone or linked — link an existing
quote, use an existing customer and make a quote, or make both from the
builder, nothing typed twice; a customer and a quote required before
sending; several estimates per project to compare; the subject kept in a
quote's conversation, *"Your Cabinet Estimate | JK-EST-1042"* for a new one;
sent as the team member's own Help Scout user, a warning when none matches,
their name and signature in the email; Pending after sending; **Accept
Estimate** and **Ask a Question or Request Changes** in the email, to
mobile-friendly pages by secure customer-specific links; Draft, Sent,
Viewed, Changes Requested, Accepted, Declined, Expired, Superseded,
Converted to Order; Viewed with link scanners accounted for; the draft test
first. **His answers** (to the questions the design put): Waypoint *"B -
Waypoint and select should be treated as a separate line. No rule needed"*;
*"One deploy"*; *"If its customer facing, It should be
estimates.jkcabinets2you.com … I don't want orders to be too public"*;
stages *"manual and automatically display the associated estimate's current
status"* — a colour-coded status with a clickable estimate number on the
Custom Jobs list and the job (⚪ Draft, 🔵 Estimate sent, 🟣 Estimate viewed,
🟠 Changes requested, 🟢 Estimate accepted, 🔴 Estimate declined or
expired), the accepted estimate first, then outstanding ones, a new draft
never covering a sent or accepted one; on acceptance the assigned team
member notified and a follow-up task made; the list filtered by estimate
status; every stage requirement and check kept. **Then, after the draft
test:** earlier emails of the SAME estimate hidden (JK-EST-1042-R1 hides
JK-EST-1042's, never JK-EST-1043's), customer messages and team replies
kept, the whole history kept inside, superseded links to the current
revision, a failed hide never stopping a send; the card signed with the
sender's full name and title, Help Scout's own signature giving the
company's phone and hours, no personal phone numbers; the From name stays
*"JK Cabinets 2 You"*, the sender still matched to their Help Scout user;
every manufacturer its own choice in Promotion settings, Waypoint ticked on
both offers, several manufacturers counting to one minimum, each item once,
existing estimates and their discounts kept. ⚠ **That message also said
Waypoint "continues to display as Select Cabinets"** — against answer B; put
to him with three choices, he chose **3: "Waypoint Cabinetry" printed as
selected, no check.**

**The draft test** (`estimate_email_test.mjs`, then `estimate_email_test2.mjs`;
run by Garrett in the live container on his own conversation 3549265473,
#91, customer `Battles7@yahoo.com`; the sample `JK-EST-1042.pdf` made by the
live code, $16,605.60):
- **The sender matched:** OMS member 1's email is Help Scout user 953120,
  Garrett Battles — exact match, as 1c will do it.
- **A draft reply** (thread 10854475203) and **a published one** (10854476242)
  both accepted with the PDF attached, the second setting #91 Pending.
- **Help Scout keeps inline styles and drops layout ATTRIBUTES** — `align`,
  `valign`, `width`, `height`, `bgcolor`: in Yahoo the card sat left, the
  number was not right-aligned, the step numbers sat off-centre. Version 2
  puts every layout rule in a style (`margin:0 auto`, `text-align`,
  `vertical-align`, widths); sent at 12:22, it rendered as built. In the
  sandbox, version 1 with those attributes stripped reproduced the fault
  exactly (card 12 px from the left with 588 to its right, the number 403 px
  from the edge) and version 2 did not (300 and 300; 40 px — the padding).
  **The email is built with inline styles only.**
- **Help Scout appends the inbox's signature** after the email, as plain text
  (*"JK Cabinets 2 You · 844-803-2227 · Monday through Thursday, 10am to
  4pm"*); the reply API has no option to leave it off. Hence the card's
  name-and-title signature, no phone.
- **Help Scout quotes the conversation's earlier messages** under each reply
  (*"On … wrote:"*) — why Garrett saw *"the old and new"*. Hence hiding a
  superseded estimate's email: the Update Thread API's `/hidden` takes a
  thread out of customer-facing emails (an administrator's or with thread
  editing on).
- **The From line reads "JK Cabinets 2 You <info@jkcabinets2you.com>"** — the
  inbox's From Name ("Inbox Name"); unchanged.
- A third copy at 12:26 was version 1 again — most likely the old draft sent
  from Help Scout rather than deleted.

**Decided:**
1. **Waypoint printed as chosen.** A Waypoint finish prints *"Waypoint
   Cabinetry"* on the PDF, the preview, the email and the customer page;
   Select prints *"Select Cabinets"*. Before sending's "Waypoint" item and
   the typed-text search go (`customerMakerName` and `waypointIn`). A revision
   already sent keeps the PDF it went with. Garrett's draft JK-EST-1001 will
   preview the new way.
2. **Promotions by manufacturer.** Each of the eight — Select, Waypoint, J&K,
   HCI, Superior, Primary Kitchens, Canyon Creek, Other — is its own box in
   Promotion settings. Today's meaning is kept exactly: the group "Select /
   Waypoint" becomes Select and Waypoint, so both offers gain Waypoint ticked;
   the group "Other" becomes Superior, Primary Kitchens, Canyon Creek and
   Other (unticked on both, as now). An offer's qualifying amount is the
   Cabinets (or every category, as set) under a finish whose manufacturer is
   ticked — one sum toward one minimum across manufacturers; each line and
   each one-amount category counted once, its own override (`eligible`,
   `eligible_cents`) as now. ⚠ **The old keys and the new share two names
   with different meanings** ("select" was Select and Waypoint; "other" was
   four manufacturers), so the new shape is the document's **version 3**
   (`eligible_makers` on each applied offer), the database accepting v1, v2
   and v3 as it does v1 and v2 now; a v2 draft is read as v3 with the old
   meaning carried over, so no draft's discount or total moves; a sent
   revision is frozen as it is. The promotions table gains `eligible_makers`
   (filled once from `eligible_lines`, kept in step by a trigger while 1b
   runs between the migration and the deploy); `eligible_lines` is then left
   and no longer read, as the accountant's columns were.
3. **One deploy, one migration** (run first, as always).
4. **A custom quote before sending.** Before sending gains a required item,
   "Link to a custom quote", holding Send AND Mark as sent. The customer card
   gains **Create custom quote** — after Use customer or Enter manually: a
   new custom job (`CST-…`) made from the estimate (name, phone, email,
   project address, the rooms and their finishes as its specs), claimed by
   whoever makes it, and linked; its trail and the estimate's say so. The one
   create path of `POST /api/orders` moves to `lib/createCustomJob` and both
   use it, as `createWarranty` is shared. Link & import, Use customer, Enter
   manually, several estimates per job: as now.
5. **Send estimate** (mockup page 12):
   - **The review.** To (the customer's email), Cc, the subject — in a quote
     request's conversation its own subject, shown and kept; otherwise
     *"Your Cabinet Estimate | JK-EST-1042"*, editable; **From**: the sender's
     Help Scout user, found by their OMS email — none found, the review says
     so before anything is sent and Send waits until a Help Scout user is
     chosen from the list; the email as it will look; the PDF (name, view,
     pages, View PDF); Sending details (Prepared by, Valid through, PDF
     format, Estimate total); and where it goes.
   - **Where it goes:** the custom quote's Help Scout conversation when it
     has one; otherwise a new conversation (type email, status Pending, the
     reply thread carrying the PDF), then saved on the custom quote (its
     Help Scout fields, as a website quote's) and on the estimate's send, so
     later revisions and estimates reply in the same thread.
   - **As Mark as sent, then the email:** Before sending met; the revision
     frozen and its PDF kept; that same PDF attached; the reply as the
     sender's Help Scout user, the conversation assigned to them and set
     Pending. Download and Print still never change the status.
   - **The email** (`lib/estimateEmail`): the draft test's version 2 — cream
     ground, the card, the order confirmation's logo file (Shopify's CDN), the
     photo, the kicker, *"Your cabinet estimate is ready"*, *"Hi {first}"*,
     the total and Valid through, **Accept Estimate** and **Ask a Question or
     Request Changes** (the customer's own link), the summary box, What
     happens next, *"Thank you,"* with the sender's full name and title, the
     green footer; inline styles only; never a personal phone number.
   - **Failure:** the estimate stays sent; "Not emailed: …" with **Retry**;
     the 15-minute `helpscout-sync` tries again; red after four attempts, as
     claims and quotes are. Every attempt sends the same kept PDF. **An
     attempt whose outcome is unknown is looked for first** — in the
     conversation, a reply carrying that send's own link (each email's link is
     unique); for a new conversation, one whose subject carries the number —
     and never sent twice.
   - **Hiding the superseded email:** once a send is done, the OMS hides
     that estimate NUMBER's earlier emails in that conversation — older
     revisions, and an older copy of the same revision sent again — so the
     newest is the only one the customer sees quoted. Only threads the OMS
     made and recorded are touched: customer messages, team replies, notes
     and other estimates' emails never. A hide that fails is recorded, shown
     in Activity history and retried by the 15-minute job; it never holds a
     send. Help Scout keeps every hidden thread for the team; the OMS keeps
     every revision, email and PDF.
   - **Send again:** a sent revision can be emailed again (another address,
     say), the same PDF; every email recorded.
6. **The customer's side, on `estimates.jkcabinets2you.com`:**
   - **The address.** Kamal's proxy serves that name too (`config/deploy.yml`),
     its certificate its own. On it, ONLY the customer page, its API, its PDF,
     and the files those load are answered; any other path is "not found" —
     no sign-in page, no OMS. The orders address answers none of the customer
     paths. ⚠ **Garrett's step before the deploy:** an A record `estimates` →
     `5.78.220.153` where jkcabinets2you.com's DNS is kept; the deploy chain
     checks the name resolves to the box before it deploys.
   - **The link.** Each email carries its own: 32 random bytes, only its hash
     kept; no account. It opens that estimate — its current revision — and
     nothing else; an archived or deleted estimate's link says it is no longer
     available, with the contact line.
   - **The page** (mobile first, the brand's): number, revision, customer
     name, total, valid through, **Download PDF** (the kept file); Accept
     Estimate; Ask a Question or Request Changes. Never indexed, no referrer
     sent, nothing fetched from anyone else.
   - **Accept:** a confirmation step — the customer types their name and
     confirms "I accept JK-EST-1042-R1 for $16,605.60"; the page says
     acceptance means they would like to move forward, and final measurements,
     contract details and payment are handled separately. Then: that revision
     Accepted, with the time, the name typed and the device; the custom job's
     status follows (point 8); the assigned team member notified; the Help
     Scout conversation reopened and assigned to them, with a note saying
     what was accepted; Activity history.
   - **Ask or request changes:** a message, and which it is. It lands in the
     conversation as the customer's own message (a customer thread — it
     reopens the conversation and Help Scout notifies its assignee); recorded
     on the estimate and the job; a change request sets Changes Requested.
     Recorded first, then sent, retried as sends are. Replying to the email
     still works.
   - **Expired:** no Accept; *"Request updated pricing"* (a message, as
     above). **Superseded:** *"A newer version of this estimate replaced this
     one"* and the current revision.
   - **Viewed:** a person's opening — the page open and visible in a real
     browser for a few seconds (a beacon from the page's own script, never the
     link's fetch); known bots' and scanners' agents ignored; every opening
     kept with its device, the first person's view marking Viewed.
   - **Protection:** each public route rate limited by link and by address;
     a message's length capped; Accept and messages by POST only.
7. **Statuses.** Draft; Sent; **Viewed** (a counted view of that revision);
   **Changes Requested** (stored, by the customer's request); **Accepted** —
   1b's Approved, renamed on screen, the stored value unchanged; Declined (by
   hand); **Expired** (read from Valid through); **Superseded** (a later
   revision of the same estimate issued — read, never stored); Archived;
   Converted to Order later, as decided. Staff can still set Accepted or
   Declined by hand, or put it back to Sent.
8. **A custom job's estimate status** — on the Custom Jobs list (a column)
   and on the job, for those with Estimates access: the colour and words as
   Garrett listed, and the estimate's number, which opens it.
   - **Which:** each estimate counts by its latest SENT revision (a draft
     revision never covers it); the job shows the accepted one; else an
     outstanding one — Changes requested, then Viewed, then Sent, the latest
     first; else declined or expired; Draft only when nothing has been sent;
     "+2" when there are others. Expired is read from the date, so a sent
     estimate turns red on the day after its Valid through.
   - **Kept on the job's row** by the database (`orders.estimate_standing`:
     each estimate's number, revision, status, dates — no amounts), so the
     list, the filter, the job and My work read it live; one function
     (`lib/estimateStanding`) decides what shows.
   - **The filter:** Estimate — No estimate, Draft, Awaiting reply (sent or
     viewed), Viewed, Changes requested, Accepted, Declined or expired.
   - **On acceptance:** a follow-up — *"JK-EST-1042-R1 accepted: review the
     project and move it to its next stage"* — a My work reason
     (`lib/attention`) for the job's owner, and a filter chip there; on an
     unclaimed job the database claims it for the estimate's sender, saying
     so on the trail. It closes with **Done** on the job, or when the job's
     stage changes; the trail says which. Notified: Help Scout (reopened,
     assigned, the note), the follow-up, and a card in the team's Teams
     channel naming them.
   - **Stages are never moved by estimates.** Every requirement, check and
     the PIN for moving back are unchanged; the proof compares them with the
     live code.
9. **The job's Estimates section:** each estimate and revision with its
   amount, status, sent date and to whom, viewed, and who accepted or
   declined it and when (the customer by name, or staff).
10. **The health row** reads *"Claims, quotes and estimates to Help Scout"*;
    `helpscout-sync` carries the sends, the hides and the customer messages.

**Where it lives.** `migrations/<date>-estimates-1c.sql` (new; idempotent,
DROP-free, ending with its check; run BEFORE the deploy, the live 1b
unaffected until it): the document's version 3; `estimate_promotions.
eligible_makers` and its sync; `estimate_revisions.status` gains
`changes_requested` (the freeze allowing it); `estimate_sends` (revision,
to, cc, subject, the Help Scout user, pending / sent / failed, attempts, the
last error, the conversation and thread, the lease, hidden or not);
`estimate_links` (the hash, the send, revoked); `estimate_views`;
`estimate_responses` (accept, question, changes: name, message, device,
Help Scout state); their writes — begin a send (frozen first when a draft),
its lease and result, a hide's result, a view, an acceptance, a message, the
follow-up's Done; `orders.estimate_standing` and `orders.estimate_followup`,
written only by the database's triggers, filled once for every linked
estimate; the events emailed, email failed, email hidden, viewed, accepted
(by the customer), changes requested, question, follow-up done. RLS on, no
policy; `service_role` alone; the browser's roles refused. Code: new
`lib/estimateEmail`, `lib/estimateSend` (send, find, hide, retry),
`lib/estimateLinks`, `lib/estimateStanding`, `lib/createCustomJob`; changed
`lib/estimateMakers`, `estimateMath`, `estimateDoc`, `estimateChecklist`,
`estimatePdf`, `estimateServer`, `helpscout` (reply, users, customer thread,
threads, hide), `attention`, `data`; routes — new `[ref]/send`, `[ref]/job`,
`api/public/estimate/[token]/…` (page data, PDF, view, accept, message),
the follow-up's Done; changed `[ref]`, `[ref]/status`, `api/estimates`,
`settings`, `api/orders` (the shared create), `cron/helpscout-sync`,
`health-summary`; pages — new `/e/[token]` (the customer's), the builder's
Send dialog; changed the builder, `CustomerCard`, `SidePanels`,
`EstimatesClient`, `EstimateStatus`, `SettingsClient`, `JobEstimatesPanel`,
`OrdersHubClient`, `OrderTable`, `OrderModal`, `WorkClient`; `proxy.ts`
(the two addresses kept apart), `next.config.mjs` (the customer page's
headers), `config/deploy.yml` (the name). No new package. Docs: OMS-STATE,
OPERATIONS, this file.

**Read whole for this design:** `lib/helpscout`, `lib/claimHelpScout`,
`lib/quoteHelpScout`, `lib/helpscoutLinks`, `cron/helpscout-sync`,
`health-summary`, `lib/estimateMakers`, `lib/estimateMath`,
`lib/estimateChecklist`, `[ref]/status`, the 1b migration, `JobEstimatesPanel`,
`EstimateStatus`, `OrdersHubClient`, `WorkClient`, `lib/attention`,
`lib/stageLogic`, `lib/teamsCard`, `proxy.ts`, `lib/publicForms`,
`lib/quoteSubmission`, `app/api/orders/route.ts`, `app/custom/page.tsx`,
`config/deploy.yml`; Help Scout's documentation for reply, create
conversation, customer thread, users, get conversation, update thread and
the inbox settings. **In part, for their facts:** `lib/data` (the `Order`
type), `NewOrderModal`, the 1a migration (statuses, promotions, events),
`v15` (profile fields), `lib/useRealtimeOrders`. **To read whole before
their code:** `lib/estimateDoc`, `lib/estimateServer`, `lib/estimatePdf`, the
builder, `CustomerCard`, `SidePanels`, `SettingsClient`, every estimates
route, `EstimatesClient`, `OrderModal`, `OrderTable`, `lib/data`,
`lib/store`, `NewOrderModal`, `QuoteSubmissionPanel`, the custom specs panel
and route, `next.config.mjs`, `lib/auth`, the public routes, the 1a
migration, OMS-STATE's and OPERATIONS' estimates sections.

**The proof** — 1b's and the four changes' proofs again, and: the migration
twice on a database holding 1b's and a v2 draft, the live 1b's writes still
accepted after it; every v2 document read as v3 with the same totals to the
cent (offers, qualifying amounts, tax); the promotions' manufacturers — the
two offers as today, a Waypoint-only offer, several manufacturers to one
minimum, an item counted once, the overrides; Waypoint printed as chosen in
every PDF view, the email, the page, the file name; the Before sending items
(a custom quote; no Waypoint item); Create custom quote through the shared
create path, identical to `POST /api/orders`'s; Send with Help Scout stood in —
a quote's conversation and a new one, the sender matched and not (refused
until chosen), the PDF attached byte for byte, Pending, assigned, failure and
Retry, four attempts red, an unknown outcome found and not doubled, the hide
of only that estimate's earlier emails (another estimate's and the
customer's kept), a failed hide not holding the send and retried; the
email's HTML with every layout attribute stripped, rendered in headless
Chrome at desktop and phone widths, as the draft test's version 2; the
customer page in headless Chrome under the app's own headers — on the
estimates address only, every other path there "not found", the customer
paths "not found" on the orders address; Accept (the name and confirmation,
expired refused, superseded sent to the current, twice the same), a question
and a change request into the conversation, Viewed counted by the page's
beacon and not by the link's fetch, the rate limits; the job's status chip
for every case of point 8 (accepted over outstanding, a draft never
covering, expired by date, "+2"), the filter, the follow-up (claimed for the
sender when unclaimed, Done, closed by a stage move), the stage checks
compared with the live code and unchanged; the shared screens in both trees
for staff without Estimates access; the typecheck with an error planted in
each changed file; `next build`. Then on the box the chain, and live: an
estimate sent to Garrett's own conversation #91, accepted on his phone.

**Garrett's steps, in order:** the DNS record; then, with the patch, the
migration pasted in Supabase (Run without RLS) before the deploy chain.

### 6.34 Item 18, part 1c — AS BUILT, migrated, deployed, LIVE (2026-12-19)

- **The base:** `2aaad2d`, §6.33's design, committed by Garrett's chain after
  it pinned the 41 files 1c touches (THE FILES 1C TOUCHES MATCH). The control
  tree is the box's at that commit. The deploy chain pinned the 64 files 1c
  relies on and does not change (among them the stage logic, the
  requirements, the order route and the specs functions Create custom quote
  saves through), and the patch the base of each of the 54 it does.
- **Garrett's DNS record** (before the deploy): `estimates` → `5.78.220.153`
  at `jkcabinets2you.com`'s DNS; the chain read it (DNS:
  estimates.jkcabinets2you.com IS THIS BOX).
- **Built as decided** (§6.33), 54 paths — 17 new, 37 changed —
  `patch_item18_estimates_1c_2026-12-19.py`, sha256 `f49676f2…`; the
  migration also handed over on its own to paste, `95184987…`:
  1. `migrations/2026-12-19-estimates-1c.sql` (new; 722 lines; idempotent —
     run twice, the same check line; no table, column or row dropped, its
     triggers re-made as 1a's and 1b's were): `eligible_makers` and its sync,
     the document's version 3, `estimate_sends`, `estimate_views`,
     `estimate_responses`, `orders.estimate_standing` and
     `orders.estimate_followup` (the database's alone), the follow-up's
     triggers (claimed for the sender; closed by Done or a stage move), every
     write a function — begin a send, its lease and result, a hide, the link's
     state, a view, Accept, a message — RLS on, no policy, `service_role`
     alone.
  2. New: `lib/estimateEmail`, `lib/estimateSend`, `lib/estimateLinks`,
     `lib/estimateStanding`, `lib/createCustomJob`, `lib/customerHost`; the
     routes `[ref]/send`, `[ref]/job`, `orders/[id]/followup`,
     `public/estimate/[token]` and its `/pdf`; the customer's page
     `app/e/[token]` (`page`, `EstimateCustomer`); `app/estimates/SendDialog`;
     `components/EstimateChip`, `EstimateFollowupBanner`.
  3. Changed: `lib/estimateMakers`, `estimateMath`, `estimateDoc`,
     `estimateChecklist`, `estimatePdf`, `estimateServer`, `helpscout`,
     `attention`, `data`; the routes `api/estimates`, `[ref]`, `[ref]/status`,
     `settings`, `api/orders` (the shared create), `cron/helpscout-sync`,
     `health-summary`; the builder, `CustomerCard`, `SidePanels`, `NotesScope`,
     `EstimatesClient`, `SettingsClient`, `ui` (a wide dialog),
     `EstimateStatus`, `JobEstimatesPanel`, `OrdersHubClient`, `OrderTable`,
     `OrderModal`, `WorkClient` and its page; `proxy.ts` (the two hosts kept
     apart), `app/layout.tsx` and `globals.css` (the customer page bare),
     `next.config.mjs` (its headers; Shopify's CDN for the Review's email),
     `config/deploy.yml` (the name, `ESTIMATES_URL`).
  4. OMS-STATE ("Estimates — part 1c", §1, §4) and OPERATIONS (§1, §4, §5,
     §6, §7, §10), amended in the same commit. No package.
- **Changed from the design, inside its intent** (told Garrett with the
  patch):
  - (a) **Changes requested is read, not stored** — a change request on the
    current sent revision — so the status rule and the freeze are as 1b left
    them.
  - (b) **The customer's link is the email itself**: its id and an
    HMAC-SHA256 of it under `NEXTAUTH_SECRET`, checked before the database is
    asked; nothing stored, no `estimate_links` table. ⚠ Rotating
    `NEXTAUTH_SECRET` ends every link ever emailed (OPERATIONS §5); Send again
    gives a new one.
  - (c) The version-3 rule is version 2's, the offers' field aside.
  - (d) **An earlier revision's link SHOWS the current one**, saying which it
    replaces, rather than only pointing to it.
  - (e) In the custom quote's conversation, To is its customer and the
    subject its own, both shown and fixed; Cc stays editable.
  - (f) **A revision marked accepted by a team member**: the follow-up, the
    claim and the Teams card, no Help Scout note (nothing happened in the
    conversation); the customer's page reads "Accepted on <date>", no
    member's name.
  - (g) A quote request still on its way to Help Scout is sent first; still
    on its way, Send waits (never a second conversation).
  - (h) The Custom Jobs filter is by the estimate the chip shows.
  - (i) Caps: 200 openings kept a link a day; 20 messages a link a day.
  - (j) **The chip, its column and its filter are for those with Estimates
    access only** (point 8); anyone else sees the list and the job exactly as
    before — the follow-up, which is the job owner's work, shows to its owner
    either way.
  - (k) **The email's kicker wraps on a phone** — found measuring it in
    Chrome at 390 px: held on one line, "ESTIMATE JK-EST-1042-R1" pushed the
    whole email 20 px sideways; the number itself never breaks.
  - (l) The Review counts the PDF's pages by making it once (a draft's — not
    kept) or reading the kept file.
  - (m) The follow-up names the customer as they typed it ("Accepted online
    by Jordan Ellis").
  - (n) The customer's page allows zoom (the staff app's layout stops it).
  - (o) A link the server did not make shows "This estimate is not available"
    (200, noindex), as a withdrawn one does.
- **Found, not this work's** (left as they are): the order modal's
  duplicate-key warning for a custom job (React, in development builds only;
  the box's tree raises the same three); Add Custom Order with a source the
  table does not take answers 500 (the box's own, identical); and Next's
  `/_next/static` and `/_next/image` are answered on both hosts, as the proxy's
  matcher has always left them (the app's compiled files; no remote image is
  allowed).
- ⚠ **A rollback to 1b after 1c has saved a document would not read it**
  (version 3 is new to 1b): roll forward.
- **The proof** (`proof_1c.txt`, 205 checks, none failed — the pure
  parts' 54 and the migration's 104 each counted there as one; the
  control the box's tree at `2aaad2d`): the migration's own
  (`proof_1c_migration.txt` — twice; 1b's writes taken after it; the offers kept in
  step while 1b runs; every function's refusals; the follow-up's claim, Done
  and stage move; the browser's roles refused); the pure parts (manufacturers,
  offers counted once to one minimum, v1/v2/v3 documents, the statuses and
  every case of the chip's order, the link against an independent HMAC, the
  host, the email with Help Scout's attributes stripped, Before sending, the
  page count against `pdfinfo`); the REAL routes on PostgreSQL with Help
  Scout, Teams and Shopify stood in at their addresses (the offers; Create
  custom quote through the specs panel's own function; the Review; Send into
  the quote's conversation and a new one, the kept PDF attached byte for byte;
  an answer lost and found, never twice; Help Scout refusing and the sync's
  four attempts, red, then green; the earlier email hidden, a refused hide
  retried; the customer's views, question, change request, Accept, twice,
  expired, superseded, archived; the rate limits; Done; a stage move; every
  PDF view printing Waypoint as chosen; the health row); the REAL screens in
  jsdom on those routes (the builder's Review, Send, Not emailed and Retry,
  Create custom quote, Jackie warned and held, the Custom Jobs list's chips
  and filter, the job's follow-up and Done, My work); a member without
  Estimates access drawn exactly as the box's tree draws them; unchanged where
  it should be — 7a's eleven quote cases, Add Custom Order and every stored
  1a and 1b document's totals identical on both trees; the typecheck the
  control's, an error planted in each of the 48 TypeScript files, each
  caught; eleven faults planted in the code, each caught by its test; `next
  build`, served against a PostgREST stand-in over the seeded database — both
  hosts by their Host header (the customer host answering the page, its
  answers and its PDF only; the orders host none of them) — and **in headless
  Chrome as an iPhone**, the customer's page under the app's own policy:
  Viewed counted by its beacon, a question, Accept, Request updated pricing,
  an earlier revision's link, the kept PDF; the email at a desktop's width
  and a phone's. The patch: check, apply, again, a changed file. The chain on
  a stand-in box (`proof_chain_1c.txt`).
- **The harness** (`harness-2026-12-19.tar.gz`, its sha256 in
  `harness-2026-12-19_tar_gz.sha256`, handed over together): `prove_1c.py`
  and `prove_1c_migration.py`, the new tests (`est1c_*`), the Help Scout and
  Teams stand-in, the PostgREST stand-in, the chain and its proof.
- **Migrated** (Garrett, before the deploy; **Run without RLS**): the check
  line as expected — both offers' makers `select, jk, hci, waypoint` (from
  `select, jk, hci`); documents v3 0, invalid 0; the three tables; RLS on, no
  policy; the eight triggers; `service_role` able, the browser's roles not.
  The chain's MIGRATION PRESENT read it too.
- **Deployed:** *"Item 18: estimates, part 1c (2026-12-19)"* — its hash: `git
  log -2`. Before it, the image built from the working tree rendered a PDF
  with the brand's font; after it, the running container did the same and was
  the commit's.
- **LIVE**, by the chain's checks: `estimates.jkcabinets2you.com` with its own
  certificate, its root and `/login` not found, a link the server did not make
  "not available"; the orders host's `/e/…` not found and its sign-in page
  there.
- **Next:** with Garrett's OK, the live test §6.33 set — an estimate sent to
  his own conversation #91 and accepted on his phone — then his look.

**The 2026-12-19 lessons (item 18, part 1c):**
- **Measure an email at a phone's width before it is sent to anyone**: the
  draft test proved the desktop; Chrome at 390 px found the kicker pushing it
  sideways.
- **Re-read the decided design against the build before the patch**: three
  points (the Review's sending details and pages, the status for Estimates
  access only, the email's look at a phone's width) were found that way and
  built.
- **A built server can read the sandbox's database** through a small
  PostgREST stand-in (`hx/postgrest_shim.mjs`), so a server-rendered page is
  proven in Chrome on real rows, not a sandbox-only page.

### 6.35 Item 18, part 1c — the live test, and a sent email found as Help Scout lists it: AS BUILT, deployed, LIVE (2026-12-21)

- **The live test** (§6.34's next step; Garrett: *"Your good to test"*), in
  the OMS as Garrett, 2026-12-21: **JK-EST-1003** — a blank estimate filled
  with JK-EST-1001's rooms for his own address `battles7@yahoo.com` (trade
  10%, $6,812.06) — **Create custom quote** made `CST-1797878792388`; the
  Review read as designed (a new conversation, the sender matched to Help
  Scout user 953120, one page); **Send** at 11:46.
- ⚠ **Found: the email went out, and the OMS said "Not emailed".** Help
  Scout made conversation **#92** (`3551474668`) with the email (thread
  `10861745258`, the PDF attached, Pending, assigned). The OMS recorded
  *"conversation 3551474668 was started but its email thread was not found"*
  and offered Retry. **The cause:** Help Scout MAKES a user's email as a
  thread of type `reply` and LISTS it as type `message` (Mailbox API 2.0,
  List Threads: `beaconchat, chat, customer, forwardchild, forwardparent,
  lineitem, message, note, phone` — no `reply`); `lib/estimateSend` looked
  for `reply`. ⚠ **A retry — the Retry pill, or the 15-minute
  `helpscout-sync` — would have REPLIED into that conversation: the same
  email twice.** A reply into a quote's own conversation was not affected
  (its thread id comes back with the reply).
- **Held first.** Garrett ran one command on the box (given whole) setting
  that email's lease to 2026-12-23, so neither Retry nor the sync could take
  it: *"200 email 1: pending, attempts 1, held until 2026-12-23T19:00:00+00:00,
  conversation 3551474668"*.
- **Why the 1c proof missed it:** the Help Scout stand-in
  (`tests/hs_est_standin.ts`) listed a thread by the type it was made with —
  the same reading of the documentation as the code's. It now lists a `reply`
  as `message`, as Help Scout does; with that, 1c's own routes test fails 10
  of 81 on the deployed code, in the live test's words, and its retry sends
  twice.
- **The fix** (`patch_item18_1c_email_thread_fix_2026-12-21.py`, sha256
  `83f79c68…`; two files): `lib/estimateSend` — a sent email is a thread of
  type `message` or `reply`; and ⚠ **a conversation an email STARTED is never
  replied into by that email's retry**: its one email there is recorded;
  none there, or several and none carrying its link, is left "Not emailed"
  with the reason for a person — nothing is sent again, and after four
  attempts the sync names it. OMS-STATE's "Estimates — part 1c" says so.
- **The proof** (`proof_1c_fix.txt`, none failed; the control the box's tree
  at `17aac11`): 1c's routes test with the corrected stand-in — the deployed
  code failing as live, the fix passing all 81; the fix's own test
  (`est1c_hotfix.ts`: the live state recreated, held — the sync and Retry
  leaving it — released and recorded by its link; its link rewritten: the
  conversation's one email recorded; no email there, or two without its
  link: nothing sent, the reason kept, the alarm), the deployed code failing
  7 of its 9; the screens and the pure parts on both trees; four faults
  planted in the fix, each caught; the typecheck, an error planted in the
  changed file caught; the patch (check, apply, again, a changed file); the
  chain on a stand-in box IN THE LIVE TEST'S STATE, made by the deployed code
  (`proof_chain_fix.txt`, cases A–H).
- **The chain** (Garrett's, one command): the pins (the 20 files it changes
  and relies on); ⚠ **the hold still in place, and Help Scout asked to list
  #92 — one email, typed `message`, carrying the estimate's link (the cause
  confirmed on the real account, read only)**; the patch; `npx next typegen`
  then `npx tsc --noEmit`; the image built; committed and pushed; deployed;
  then the hold released, `helpscout-sync` run once, and the email checked:
  recorded Sent as #92's one email.
- **Deployed and LIVE:** `e3e57a2` *"Item 18 part 1c: a sent email found as
  Help Scout lists it (2026-12-21)"*. The chain's last lines: *"JK-EST-1003
  email 1: sent, attempts 2, thread 10861745258 | Help Scout #92: 1 email(s):
  10861745258"* — *"RECORDED SENT AS ITS ONE EMAIL -- NOTHING SENT TWICE"*.
- **The rest of the live test** (Garrett, on his phone, the same day), each
  as designed: the email in Yahoo; the page **Viewed** at 12:15; a question
  ("Test") — in #92 as the customer's own message, the conversation
  reopened; **Accept** at 12:16 — the original Accepted, the follow-up on
  `CST-1797878792388` (claimed for him), Help Scout's note, the conversation
  assigned to him. The Teams card was not confirmed here.
- **Left on production:** the test estimate JK-EST-1003 (accepted) and its
  custom quote; **a draft R1 of it**, made at 12:06 by a session of
  Garrett's, not by the test (Revise sits in the banner above Retry) —
  harmless, his to delete or keep; #91's old draft from the 2026-12-18 draft
  test, untouched.
- **The harness** (`harness-2026-12-21.tar.gz`, its sha256 in
  `harness-2026-12-21_tar_gz.sha256`, handed over together):
  `prove_1c_fix.py`, `tests/est1c_hotfix.ts`, the corrected stand-in,
  `chain_1c_fix/` — superseded the same day by `harness-2026-12-21c.tar.gz`,
  which adds §6.36's design and decision chains.
- **Garrett's look, after the test** — two asks, and one thing found on the
  OMS side; all three are §6.36: *"the estimate should fully show when you
  select accept estimate"*; *"go away from the email carrying the estimate
  … only be viewable and downloadable on the site … This would avoid
  customers getting scams"*; and *"It shows its been viewed but only in the
  bottom small activity section. It just shows draft as status."*

**The 2026-12-21 lessons (item 18, part 1c's live test):**
- **A stand-in written from the same reading of the documentation as the
  code shares the code's mistakes.** Where an API's create and its list name
  a thing differently, the stand-in must too: check List against Create.
- **Hold first, then diagnose**: one command took the email out of every
  retry's reach before the cause was known.
- **A chain can confirm a cause on the real service before it changes
  anything** (read only), and finish the repair after the deploy.
- **A proof that never revises a sent estimate never sees what a draft
  covers** — §6.36's findings 1 to 3 were in 1b and 1c, unseen.

### 6.36 Item 18, part 1d — the estimate on the site, not in the email; what was quoted, approved and ordered: the design, decided (2026-12-21)

⚠ **Supersedes §6.33 where they differ** — the email's attachment and total
(point 5), the customer's page and Accept (point 6), the list's status
(point 7). **Decided:** Garrett's answers to the three calls, with one
change to the phases, are below; this section is the design as decided
(committed once with the calls open, then this). ✅ The legal review is done
(Garrett, 2026-12-21). ⚠ **AMENDED FOR DEPLOY 2 BY §6.38, which wins where
they differ:** the acceptance wording (point 2), a link's revision (points 1
and 5), the change after acceptance (R4 and phase 2 — now Cancel and a revised
copy), quantities by room, and estimates already sent (point 4).

**Garrett, 2026-12-21**, after the live test (§6.35): the estimate shown in
full on the site; the email no longer carrying it. To the design's
questions: **1A** — the email carries no amounts; **2A** — the security line
as written; **3A** — nothing personal on the page, the page opening straight
from the email. Then, *"with a few adjustments before we finalize the
design"*:
- **Customer experience and security:** *"Keep one-tap viewing from the
  email. Display the customer's first name and last initial instead of their
  full name. Keep the PDF verification, failed-attempt protection and 90-day
  link expiration. Add the ability to manually revoke a link in case an
  estimate is sent to the wrong person. Keep link expiration separate from
  estimate validity. We may want a customer to be able to view an estimate
  after their quoted pricing has expired. Leave email OTP for a future
  improvement."* And: *"explore whether the customer-facing PDF actually
  needs all their personal information. If it doesn't, we could simplify
  that experience considerably."*
- **Revisions and order integrity** (*"particularly important to me since
  estimates are tied directly to our OMS"*): *"Every sent revision should be
  an immutable snapshot, including pricing, line items, customer information
  and terms. Creating a draft should never affect an existing sent or
  accepted revision. Sending a newer revision should prevent acceptance of
  an older, unaccepted revision. If an estimate has already been accepted, a
  subsequent revision should be treated as a proposed change requiring new
  approval. The previously accepted scope should remain intact until then.
  Orders should always reference the exact revision that was accepted.
  Prevent duplicate order creation from repeated acceptance attempts."*
- **The draft banner** with the price difference: *"Original accepted Dec 21
  by Garrett Battles for $2,450.00. R1 is an unsent draft totaling $2,675.00
  (+$225.00)."*
- **Customer acceptance:** *"a deliberate action with a clear confirmation
  screen showing the revision, total, scope and applicable terms. Have the
  customer enter their full name and explicitly confirm acceptance. Record
  the acceptance timestamp, name, exact revision, amount and terms … If
  acceptance automatically initiates an order or authorizes work, let's also
  evaluate whether additional verification is appropriate at that point."*
- **Activity history:** *"a complete activity timeline for each estimate
  covering creation, revisions, sending, viewing, acceptance, expiration and
  conversion to an order. Make sure automated email security scanners don't
  incorrectly trigger meaningful customer-viewed events."*
- *"as frictionless as possible for the customer while maintaining a
  reliable history internally of exactly what was quoted, what was approved
  and what became an order … Flag anything that materially increases
  complexity or would make more sense as a second phase before we build."*

**Garrett's decisions, 2026-12-21** (his note to the three calls):
- **P — A.** *"Let's use 'Prepared for Garrett B.' on both the
  customer-facing page and PDF."* No check on the download; the full
  details kept in the OMS; the 90 days and Revoke kept; *"Make sure personal
  contact information cannot inadvertently appear through other fields,
  descriptions or notes"* (point 4); the shared model, compared by text and
  page images.
- **T — his wording, "subject to final legal review"** (point 2), *"in
  readable paragraphs, with the customer entering their full name and
  explicitly confirming acceptance"*; *"preserve the exact wording they
  accepted alongside the revision, total, name and timestamp so future
  changes to our terms don't affect historical acceptance records."* The
  one-time code can wait.
- **S — the phases, one change:** *"I'd like the protection against
  overwriting accepted estimates implemented as early as possible. If that
  requires moving the migration forward, I'm comfortable with that. The
  staff decision fix and the accepted-revision protection should work
  together."* — both move into Deploy 1, with a migration of its own (point
  12). *"Please also check whether any existing estimates have already been
  affected by these two issues"* — done, below.
- **Phase 2:** *"the previously accepted scope and amount should remain
  clearly visible and effective until the customer approves the proposed
  change."*
- **After these, in this order:** (1) the customer's acceptance receipt
  email; (2) the full change-after-acceptance workflow; (3) Converted to
  Order; (4) terms and expiration as settings; (5) the one-time code —
  *"required before acceptance ever authorizes work, payment or order
  placement."*
- ⚠ **The release gate:** *"specifically test the scenario where an Original
  is sent, an R1 draft exists, and the customer or a staff member accepts
  the Original. The Original should remain accepted and visible throughout
  the OMS, the draft should remain intact, and neither sending method should
  be able to supersede that acceptance until phase 2 is implemented."*

⚠ **PRODUCTION CHECKED for the two issues** (findings 3 and 4), 2026-12-21,
read only, every number ever used through the OMS's own routes: **no
accepted estimate has been covered by a later sent revision.** JK-EST-1001
is a draft, never sent; 1002 and 1004 were blanks, discarded; **JK-EST-1003
is the one to review** — the only estimate ever sent, its Original accepted
at 12:16 with the draft R1 over it (made 12:06; both $6,812.06). It is
exposed to both: staff cannot put the Original back to sent, decline or
archive it while R1 exists, and ⚠ **sending R1, or marking it sent, before
Deploy 1 would cover the acceptance.** Nothing to repair. A refused staff
decision leaves no record, so an earlier refusal cannot be ruled out, but
no other estimate has ever been in that state. Its printed text was read
too (R1's, copied from the Original's): no email address, phone, street
address or last name in it.

**What the live code does today** (read whole for this design; the files are
listed below) — against each rule he set:
1. ⚠ **A draft revision covers the sent one on the Estimates page.** The
   list shows each estimate's NEWEST revision (`api/estimates`), so JK-EST-1003
   — viewed and accepted — reads "JK-EST-1003-R1 · Draft".
2. ⚠ **The original cannot be opened once a revision exists.** A reference
   without "-R" resolves to the newest revision (`[ref]/route.ts`, the PDF,
   Send and lease routes: `revision > 0 ? revision : null`), so the
   "Original" pill, the job's chip and Teams' link all open R1 — and
   Download, Send again and Duplicate asked for by that reference act on R1.
3. ⚠ **A draft blocks staff's decisions on the sent revision.** Mark
   accepted, Mark declined and Back to sent are refused while any later
   revision exists, a draft included (`estimate_decide`: `not_latest`); so is
   Archive (`estimate_archive`: `draft`). The customer's page and Accept are
   NOT affected by a draft (they read the latest issued revision), nor is
   the job's chip.
4. ⚠ **After acceptance, a later revision SENT becomes the estimate's
   current one everywhere**: the job's chip turns to "Estimate sent" (the
   standing is by the latest sent revision), the customer's link shows it,
   and accepting it leaves two accepted revisions, the follow-up rewritten.
   The accepted scope is covered, not kept.
5. **A sent revision is already frozen by the database** (1b's trigger,
   whoever writes): its document — every line, price, the customer's
   details, each offer's terms as applied, the tax treatment, the credit —
   its totals, its kept PDF's path and sha256, who sent it and when. Only its
   decision moves (sent, accepted, declined). It is never deleted. ⚠ **Not
   protected:** the trail (`estimate_events`), the customer's answers and
   views — nothing writes them twice, but nothing refuses a change.
6. **Accept takes only the current revision** (an older link's Accept
   answers "superseded" and shows the current one); **twice is the same
   answer** — one record, one follow-up, one note, one Teams card; the
   estimate's row is locked, so two taps at once are one acceptance.
   Recorded: the time, the name typed, the revision, the device, the address
   it came from, the link. NOT recorded: the amount, the terms shown, the
   kept PDF's hash.
7. **Acceptance creates no order and authorizes nothing**: it opens the
   follow-up on the custom quote; stages stay manual (§6.33 point 8);
   "Converted to Order" is later, as decided (§6.24 point 7).
8. **Viewed** counts only from the page's own script after three visible
   seconds, known scanners' agents left out; the link's fetch never counts.
9. **The PDF prints the customer's name, address, email and phone.**
10. ⚠ **Mark as sent and Accept can pass each other** (found writing the
    decisions in). Send and the customer's Accept lock the estimate's row;
    Mark as sent (`estimate_mark_sent`) and staff's decisions
    (`estimate_decide`) lock only a revision's. A check for an accepted
    revision added to Mark as sent alone could read "none" while an Accept
    is finishing. All of them must take the estimate's row first.
11. ⚠ **An accepted estimate can be unlinked from its custom quote, or moved
    to another** (`estimate_link` does not look at the decision): the job
    would lose the scope it was accepted for, its follow-up left behind.
12. **Back to sent and Mark declined undo an acceptance at one click**, by
    anyone with Estimates access, the customer's own online acceptance
    included.

**The design:**
1. **The customer's page shows the whole estimate** (one tap from the email,
   no sign-in, no check): the number and revision, *"Prepared for Garrett
   B."* — ⚠ **first name and last initial, everywhere on the page** (the
   name's rule: point 4); never the address, email or phone — Valid through
   and the total; **Accept estimate**, **Download PDF**, **Ask a question or
   request changes**; then the estimate itself, in the format its PDF was made
   in (Category summary, Room totals or Itemized): the cabinet selections,
   each room, the scope and the customer note, every total line (subtotal,
   offers, delivery, estimated tax, the measuring credit, the total), Your
   next step, Valid through and Issued, *"This is an estimate, not a contract
   or purchase order."* Laid out for a phone: rooms as cards, Itemized rows
   wrapping. An item's price is never shown where the PDF does not print it.
   - ⚠ **The page and the PDF cannot disagree**: what the PDF prints moves
     into one pure model (`lib/estimateView`) that the PDF and the page both
     draw. ⚠ **The model never holds the customer's full name, address,
     email or phone** — what is not in it cannot be drawn. The proof: every
     stored document in all three formats — the PDF's text and page images
     the same as today's (not its bytes: a PDF carries its making time;
     Garrett: *"perfectly acceptable"*), FIRST with the old Prepared for
     block, then with the new one, only that block differing; and the page's
     words and figures the PDF's.
   - ⚠ **SUPERSEDED: §6.38 point 4 — a link shows its own revision, always.**
     A link's states, as now: the current revision shown; an earlier
     revision's link says which it replaces; expired pricing — no Accept,
     *"Request updated pricing"* (the estimate still shown: a link's life
     is not the pricing's, point 5); accepted; declined.
2. **Acceptance, deliberate.** **Accept estimate** — at the top (it goes to
   the foot of the estimate) and after the estimate — opens a confirmation
   screen: the revision (*"JK-EST-1003-R1"*), the total, Valid through, **the
   scope** (each room with its selections and total; Includes and Excludes),
   and **the terms** (below), in paragraphs. The customer types their
   **full name** (first and last) and ticks *"I accept JK-EST-1003-R1 for
   $6,812.06"*; then **Accept estimate**. Nothing is accepted by opening a
   link: every change is a POST from that screen.
   - **Recorded, never changed** (the acceptance record): the time (the
     database's clock), the name typed, the estimate and exact revision, the
     amount, Valid through, the kept PDF's sha256 (the exact document), ⚠
     **the terms' full words as shown — the text itself, not only its
     version** — and the line ticked, the link it came through (so the
     address it was emailed to), the device and the network address. A later
     change of the terms touches no record. The page sends which version it
     showed; if the terms changed while it was open, the acceptance is
     refused, the new words shown, and the customer accepts those — so the
     words kept are always the words read. Shown to staff on the estimate
     and in the job's Estimates section; a typed name that differs from the
     estimate's customer is marked, not refused (a spouse may accept).
     Staff's own Mark accepted records who marked it and the amount, and says
     the customer was shown no terms. JK-EST-1003's acceptance, made before
     this, is left as it is: nothing is filled in after the fact.
   - **After:** *"Accepted Dec 21, 2026 at 12:16 PM by Garrett B."*, what
     happens next, Download PDF.
   - ⚠ **SUPERSEDED: §6.38 point 1 has the wording to build.** The terms as
     first given — Garrett's words, three paragraphs, before his legal
     review:
     > By accepting this estimate, I confirm that I have reviewed the
     > proposed design, pricing, scope and exclusions and would like to move
     > forward with the next steps.
     >
     > I understand that this estimate is not a contract or purchase order.
     > Final layouts and measurements will be confirmed with me before an
     > order is placed. Changes to the design, measurements or selections may
     > affect the final price. Any revised pricing will be presented to me
     > for approval before the order is placed.
     >
     > Final sales tax will be reflected on the purchase order or contract.
     > Acceptance of this estimate does not place an order, authorize work or
     > obligate me to make a payment. Contracts and payments are handled
     > separately.
     They live in `lib/estimateTerms`, each version numbered; a published
     version is never edited, only followed by the next (a test holds each
     one's hash). Changed by the review before Deploy 2, they are version 1;
     after it, version 2. Settings for them come later (his order, 4).
   - ✅ **Answered by §6.38 point 1's wording.** Two points for that review (raised with Garrett; the words are
     his until he says): *"Any revised pricing will be presented to me for
     approval"* — until phase 2 the OMS cannot send a revision of an accepted
     estimate, so until then a new price reaches the customer in the contract
     or purchase order, or after a Manager's Back to sent; and *"reviewed the
     proposed design"* — the page shows each room's cabinet selections, not a
     drawing or layout.
   - **More verification at acceptance — evaluated, not added now.**
     Acceptance starts no order, takes no payment and authorizes no work (it
     opens the team's follow-up; the contract and payment are separate), so
     the typed name, the explicit confirmation, a link emailed to the
     customer's own address and the recorded device are in proportion
     (Garrett agrees). ⚠ **The one-time code is REQUIRED before acceptance
     ever authorizes work, payment or order placement** (his order, 5).
3. **The email carries no estimate**: no attachment, no "Attached:" line, ⚠
   **no amount anywhere** (1A). It keeps the number, the rooms in words,
   Valid through and Prepared by. The button reads **View your estimate**;
   under it, in plain text, `estimates.jkcabinets2you.com`; then (2A) *"For
   your security, we don't attach estimates to email. Yours is always at
   estimates.jkcabinets2you.com."* **Ask a question or request changes**
   stays. Step 1 reads *"Your estimate page shows each room, its selections
   and pricing, with the PDF to download."* A mis-sent email now shows a
   first name, a number and the rooms — and its link can be revoked (point
   5). The PDF is still made and kept at Send (the snapshot); the Review
   says *"Made and kept when you send; not attached. The customer views and
   downloads it on their estimate page."* In Help Scout the email shows
   without a file.
4. ⚠ **What the customer's copies say of the customer (P — A):**
   *"Prepared for Garrett B."*, on the page and the PDF alike. The PDF drops
   the address, email and phone; **Download is one tap, no check.** One PDF
   is made (the builder's preview, Download, Print and the kept file are the
   same — §6.31), so staff see exactly that. The OMS keeps everything: the
   frozen document, the customer card, the job.
   - **The name's rule** (`lib/estimateView`, one function for the PDF, the
     page and *"Accepted … by"*): the first word and the last word's
     initial — Garrett Battles, *Garrett B.*; Mary Ann Smith, *Mary S.*; a
     single word as it is; titles (Mr., Mrs., Ms., Dr.) and suffixes (Jr.,
     III) skipped. ⚠ **A business's name prints whole** (LLC, Inc., Co.,
     Corp., Ltd., Company): it is not a person's, and "Desert L." would
     name no one. The email greets by first name, as now.
   - ⚠ **Contact details in other fields: checked before anything is sent.**
     Before sending gains a required item, holding Send AND Mark as sent and
     naming the field (*"Kitchen, line 4: remove the phone number"*), over
     every text a customer can read — the customer note, Your next step,
     Included and Not included, room names, what a finish applies to, its
     door style, color and typed manufacturer, category names, each line's
     item and description, a discount's own label — and the greeting and
     subject typed at Send. It finds: the customer's
     own phone (however written), email, street address (the house number
     with its street) and full name; ANY other email address; and any other
     number written as a phone number. The company's own address and numbers
     pass. A plain ten-digit item number passes unless it is the customer's
     phone. ⚠ **Their last name alone is pointed out, not held**: White,
     Stone and Oak are surnames and finishes. The server checks again at Send
     — never the browser's word.
   - ⚠ **What a check cannot do:** know every address written an unusual
     way, or someone else's name. The Review shows the customer's copy last,
     as now, and Before sending says what was looked for.
   - **Internal notes never print**, as now, and are not in the model.
   - ⚠ **SUPERSEDED: §6.38 point 6 — it keeps its page and its download.**
     A PDF kept BEFORE Deploy 2 prints all four (JK-EST-1003's only) and
     stays as sent, a frozen snapshot: the customer's page shows that
     estimate without a download; staff still have the file.
5. **Links.** Each email's link is its own, as now (unguessable, never
   indexed, rate limited; an archived or deleted estimate's is "not
   available").
   - ⚠ **A link works for 90 days from the day it was emailed** — its own
     clock, apart from Valid through: an estimate past its pricing is still
     shown (with *"Request updated pricing"*); a link past 90 days shows
     *"This link has expired. For your security, estimate links work for 90
     days. Reply to our email or contact us and we'll send a new one."* and
     nothing else — no estimate, no PDF, no Accept. **Send again** makes a
     new link.
   - ⚠ **Revoke link** — a pill on each emailed line of the estimate (asked
     first: *"Revoke the link emailed to …? It stops working at once. Send
     again makes a new one."*), for an estimate sent to the wrong person. At
     once that link shows *"This estimate is not available"* — the words an
     unknown link gets, confirming nothing — and refuses the PDF, Accept and
     messages. Recorded with who and when; never undone. It does not recall
     the email (which now carries no amount and no file) and does not undo
     an acceptance already made through it (Back to sent does).
   - The estimate shows each link's state to staff: live until a date,
     expired, or revoked.
6. **Revisions and order integrity** — each rule, and what makes it true:
   - **R1 — a sent revision is an immutable snapshot.** Already enforced by
     the database for the document (pricing, line items, the customer's
     details, the terms as applied), the totals and the kept PDF (finding
     5); proven again. ⚠ **Added: the records cannot be changed either** —
     the trail, the acceptance record and every other answer, the views, and
     an email once sent (to whom, when, where) are append-only by the
     database's own triggers: no change, no deletion, whoever writes (only
     their delivery state into Help Scout, a link's revocation and a hide
     still move).
   - **R2 — a draft never affects a sent or accepted revision.** Findings 1
     to 3 fixed in Deploy 1: the list and every link (point 7); Mark accepted,
     Mark declined, Back to sent, Archive and Send again act on the latest
     SENT revision whether or not a draft is in progress. Deleting the draft
     restores nothing, because nothing changed.
   - **R3 — a newer sent revision stops acceptance of an older, unaccepted
     one.** Already so for the customer (finding 6) and for staff (only the
     latest sent revision can be decided). ⚠ Made true for Mark as sent and
     staff's decisions too (finding 10): every one takes the estimate's row
     first, so of two at once, one is first and the other sees it.
   - ⚠ **R4's PROPOSED CHANGE IS SUPERSEDED: §6.38 point 2 — an accepted
     estimate is canceled, never revised; there is no phase 2.** As first
     agreed — accepted, then revised: a proposed change needing new
     approval. The rules: the accepted revision stays
     the estimate's accepted one — on the job, in the list, on the
     customer's page — until a later revision is itself accepted (by the
     customer, or by staff by hand); the later revision reads **Change
     proposed** to staff and, to the customer, *"a proposed change to the
     estimate you accepted on Dec 21 ($6,812.06): new total $7,000.00
     (+$187.94). Your accepted estimate stays in place until you accept this
     one."*; declined, expired or replaced by a newer proposal, the accepted
     one is untouched; accepted, it becomes the accepted one, the earlier
     reads *"Replaced by R1, accepted <date>"*, and a new follow-up opens.
     Garrett: the accepted scope and amount *"clearly visible and effective
     until the customer approves the proposed change."* **Phase 2 (part 1e),
     agreed** — the largest single piece (the database's standing, the
     link's state, Accept, the chip, the job's section, My work, the email's
     words, the page — each in six states).
   - ⚠ **R4's HOLD (Deploy 1; it stays — its way out is now Cancel, §6.38
     point 2).** While any revision of an
     estimate is accepted, **no other revision of it can be sent: Send and
     Mark as sent are refused by the database** — in both functions, and by a
     trigger behind them that refuses the same write from anywhere else —
     and the screens say so before: *"JK-EST-1003 is accepted. A change to an
     accepted estimate cannot be sent yet; the draft is kept."* Drafting,
     editing, previewing and deleting R1 go on as usual. **Send again of the
     accepted revision itself still works** (the same document, the same
     acceptance). ⚠ **The one way out is deliberate:** Back to sent or Mark
     declined on the accepted revision — asked first, naming who accepted and
     when, on the trail; and undoing **the customer's own online acceptance
     needs a Manager** (finding 12 — otherwise two clicks by anyone would
     walk around the hold). The acceptance record stays whatever is undone.
   - **R5 — the order references the exact accepted revision.** The custom
     quote is the order's record (it becomes the order at its "Ordered"
     stage). Its row already names each estimate's standing revision and the
     follow-up names the accepted one (`orders.estimate_standing`,
     `estimate_followup` — the database's alone, no amounts on the job's
     row); with R4's hold that revision is always the accepted one. ⚠ **An
     accepted estimate stays with its custom quote** (Deploy 1; finding 11):
     unlinking it, or moving it to another job, is refused while it is
     accepted; one whose job is gone can still be linked. The job's
     Estimates section shows it first (Deploy 1): *"Accepted: JK-EST-1003
     (Original) · $6,812.06 · Dec 21 by Garrett Battles, online"* — its link
     opening exactly that revision and its kept PDF (point 7). ⚠ **Every
     stage move of the job is written on the estimate's timeline with the
     accepted revision, amount and PDF hash AT THAT MOMENT** — so the move
     to **Ordered** records exactly what was ordered from. Stages are still
     never moved, or held, by estimates.
   - **R6 — no duplicate from repeated acceptance.** Acceptance creates no
     order (finding 7), and a repeat — a double tap, two devices at once, an
     older link, a replay — is the same answer with nothing made twice
     (finding 6); proven for each. When conversion is built, it is keyed by
     the estimate's number so a second conversion is refused by the database.
7. **The Estimates page shows what the customer has** (Deploy 1).
   - **The list:** each estimate by its latest SENT revision — its number,
     total, Valid through and status (Sent, Viewed, Changes requested,
     Accepted, Declined, Expired) — with a small **"R1 draft"** tag when a
     newer draft is in progress (the tag opens the draft). An estimate never
     sent shows its draft, as now. The filters follow the status shown; the
     Draft filter also finds an estimate with a draft in progress.
   - **Every link opens the revision it names.** ⚠ **Corrected from the
     first writing of this point**, which had "JK-EST-1003" mean both the
     Original and "what the customer has": those part once R1 is sent. So:
     the WORDS never change ("JK-EST-1003" is the Original's printed number);
     every link the OMS makes to a revision NAMES it in its address, the
     Original's as `…/JK-EST-1003-R0` (the pill, the list, a job's chip and
     its Estimates section, the follow-up, Teams' card), and so does every
     request a revision's page makes (its PDF, Send again, Duplicate, the
     lease). An address with no revision — typed, or in an older Teams card —
     opens **what the customer has**: the latest sent revision; a draft only
     when nothing was sent. `parseEstimateRef` answers "no revision named"
     apart from revision 0, and each of the ten calls that read a reference
     says which it means.
   - **On a draft revision, the banner** (his words): *"Original accepted
     Dec 21 by Garrett Battles for $2,450.00. R1 is an unsent draft totaling
     $2,675.00 (+$225.00)."* — or *"Original sent Dec 21 for $2,450.00,
     viewed Dec 22. R1 is …"*; *"(no change)"* when equal; under an accepted
     one, that it cannot be sent yet (R4's hold), Send and Mark as sent off
     with that reason; a pill opens the sent one. On the sent revision, as
     now: sent, viewed, accepted and by whom, with **Revise** — moved away
     from **Retry** (they sat one above the other; §6.35's stray draft).
8. **The activity timeline**, complete, one list per estimate (the builder's
   Activity history; "This revision / All", earlier entries on request —
   today it stops at the newest 100): made (blank, from a job, a copy);
   retail or trade set; the custom quote made, linked, unlinked; each
   revision made (and from which), a draft deleted; the measuring credit
   applied or removed; an edit taken over; **sent** (emailed or marked, with
   the total and the PDF's hash); each email queued, failed, emailed (to
   whom, which conversation), hidden; a link revoked; **viewed** (the first
   person's view of each revision, with the device); the PDF downloaded by
   the customer (first time per link); a question, a change request, a
   request for updated pricing; **accepted** (the customer: name, revision,
   amount — or staff by hand), put back to sent, declined; the follow-up
   opened and closed; **the custom quote's stage moves after acceptance —
   "Ordered" among them, naming what was ordered from**; archived, restored.
   ⚠ **Read from the dates, never stored, shown in their place:** *Expired*
   (the day after Valid through, while still unanswered), *Superseded* (when
   a later revision was sent), *Link expired* (day 91). Each line: when
   (Arizona), who — a team member, the customer as typed, or the system —
   what, and which revision. The job's own trail keeps its estimate lines,
   without amounts, as now.
9. **Scanners never make a customer's view.** As now: only the page's own
   script reports a view (a link fetched by a mail scanner runs none), after
   three visible seconds, known scanners' agents left out, every opening
   kept with why it did or did not count. ⚠ **Added:** a view counts only
   after **a person's touch, scroll, pointer move or key press** on the page
   — a sandbox that loads the page and waits does none — and never from a
   browser that says it is automated. Nothing a scanner can do changes an
   estimate: opening a link changes nothing (point 2).
10. **Unchanged:** Send's review, where it goes, the sender, Not emailed and
    Retry (§6.35), hiding the superseded email, questions and change
    requests into the conversation, the follow-up, the job's chip and
    filter, the stage rules, Estimates access.
11. **After Deploy 2, in Garrett's order** — each its own design:
    1. **The acceptance receipt**, emailed to the customer through the
       conversation: what they accepted, when, and the link (no amounts, 1A);
       their own record, and a wrong-person acceptance is noticed by the
       right person.
    2. ~~Phase 2 (part 1e): the change after acceptance~~ — ⚠ **replaced by
       Cancel and a revised copy, in Deploy 2** (§6.38 points 2 and 3).
    3. **Converted to Order** — keyed by the estimate's number, a second
       conversion refused by the database; which accepted estimate a job
       orders from when it has two (⚠ two different estimates of one job can
       both be accepted today: the chip shows the latest, "+1").
    4. **The terms and the 90 days as Estimate settings.**
    5. **The emailed one-time code** (a mail sender outside Help Scout is
       needed first: there, each code would land in the conversation) —
       required before acceptance authorizes work, payment or an order.
12. **Two deploys** (S, with his change):
    - ⚠ **Deploy 1 — the Estimates page, and the accepted estimate
      protected.** Point 7 (the list, the links, the draft banner); R2
      (staff's decisions and Archive with a draft in progress); **R4's hold**;
      R3's locks; an accepted estimate kept with its quote; Back to sent and
      Mark declined asked first, a Manager's for the customer's own
      acceptance. **Its own migration, run first** — ⚠ **the hold protects
      from the moment it is run**, before the deploy: the live code already
      treats a database refusal as "not sent", drops the PDF it made and
      changes nothing (its words are plainer until the deploy). Nothing the
      customer sees changes.
    - **Deploy 2 — the core.** Points 1 to 5, 8 and 9, R1's append-only
      records, R5's timeline; its own migration. ⚠ With §6.38's points; the
      legal review done.

**Where it lives.** Both migrations idempotent, DROP-free, ending with
their check, run BEFORE their deploy, the live code unaffected until it.
- **Deploy 1** — `migrations/<date>-estimates-1d-protect.sql`:
  `estimate_mark_sent` and `estimate_send_begin` refuse while a revision is
  accepted (`accepted_exists`, naming it), the trigger behind them;
  `estimate_decide` acts on the latest SENT revision; `estimate_archive`
  works with a draft in progress once something was sent; `estimate_link`
  keeps an accepted estimate with its quote; each takes the estimate's row
  first. ⚠ **Its check line lists every estimate in either issue's state** —
  an accepted revision under a later sent one (expected: none), a draft over
  a sent or accepted one (expected: JK-EST-1003) — so production is read
  again by the database itself at that moment. Code: `lib/estimateDoc` (the
  reference), `estimateStanding`, `estimateServer` (the refusals' words),
  `estimateSend` (Teams' link); `api/estimates`, `[ref]`, `[ref]/status`,
  `[ref]/send`, `[ref]/pdf`, `[ref]/lease`, `[ref]/job`, `[ref]/discard`,
  `customer`; the builder, `EstimatesClient`, `SendDialog`,
  `JobEstimatesPanel`, `EstimateChip`, `EstimateFollowupBanner`.
- **Deploy 2** — `migrations/<date>-estimates-1d.sql`: `estimate_sends`
  gains the revocation (when, who); `estimate_link_state` refuses a revoked
  link and one past 90 days, and `estimate_link_revoke`;
  `estimate_responses` gains the acceptance record's amount, Valid through,
  PDF hash, terms version and text, and `estimate_accept` takes and checks
  them (a full name); the append-only triggers on `estimate_events`,
  `estimate_responses`, `estimate_views` and a sent `estimate_sends`; the
  stage-move event from the orders' stage trigger; the customer's download
  event; which kept PDFs print the customer's details; RLS and grants as the
  house pattern. Code — new `lib/estimateView`, `lib/estimateTerms`; changed
  `lib/estimatePdf`, `estimateEmail`, `estimateSend`, `estimateLinks`,
  `estimateChecklist` (the contact-details item), `helpscout` (an email
  without a file); the customer's page and its two routes; `[ref]`,
  `[ref]/send`, `[ref]/status`; a new route for Revoke; the builder,
  `SendDialog`, `NotesScope`, `JobEstimatesPanel`.
No package in either. Docs with each: OMS-STATE, OPERATIONS, this file.

**Read whole for this design:** the customer's page (`app/e/[token]/page`,
`EstimateCustomer`), `api/public/estimate/[token]` and its `/pdf`,
`lib/estimateEmail`, `lib/estimateSend`, `lib/helpscout`, `[ref]/send`,
`SendDialog`, `PdfPreview`, `lib/estimatePdf`, `api/estimates`,
`EstimatesClient`, `lib/estimateStanding`, `EstimateStatus`, the builder,
`[ref]/route`, `[ref]/status`, `[ref]/lease`, the 1b and 1c migrations.
**In part, for their facts:** the 1a migration (the tables, the trail),
`lib/estimateServer` (`loadEstimate`, `customerSignals`), `lib/estimateDoc`
(references), `lib/estimateChecklist` (a phone is not required),
`lib/data` (a custom job's stages), §6.24 and §6.33. **To read whole before
their code:** `lib/estimateDoc`, `estimateMath`, `estimateServer`,
`estimateLinks`, `customerHost`, `proxy.ts`, `next.config.mjs`, `[ref]/pdf`,
`[ref]/job`, `JobEstimatesPanel`, `EstimateChip`, `NotesScope`, `OrderModal`,
`lib/attention`, the 1a migration, OMS-STATE's and OPERATIONS' estimates
sections.

**The proof** — 1c's and §6.35's again, and ⚠ **the stand-ins checked
against the services' own list and create answers first** (§6.35's lesson).

⚠ **THE RELEASE GATE, Deploy 1 (Garrett's scenario)** — on the real routes
and screens, over PostgreSQL: an Original sent, an R1 draft over it, then
accepted — (a) by the customer on their page, (b) by staff — each with R1
made before the acceptance and after it, R1 unchanged and edited, open in a
colleague's builder and closed. After each, all of:
- the Original **Accepted** in the list, on its own page, in the revision
  pills, on the job's chip and in its Estimates section, in Custom Jobs'
  filter, in the follow-up and My work, in Teams' card, on the customer's
  page and by every link to it;
- **R1 intact**: its document, totals, version and status the same, byte for
  byte, still editable, its banner naming the acceptance and the difference
  to the cent;
- **Send and Mark as sent of R1 refused** — by the screen, by the route
  called directly, by the database's functions called directly, by a plain
  update as `service_role` — nothing written, no email, no PDF left behind;
  through a dialog opened BEFORE the acceptance too;
- **at the same moment**: Accept against Mark as sent, and against Send,
  many times over — never both, whichever wins;
- Send again of the Original: the same document emailed, still accepted.
Then the way out: Back to sent refused to a member for the customer's own
acceptance, allowed to a Manager, asked first, on the trail, the record
kept — and R1 can then be sent. The control (the live code) fails this same
gate where findings 1 to 4 say it does.

**Deploy 1, also:** findings 1 to 4, 10 to 12 each reproduced on the control
and gone; every link and request naming its revision, an address with no
revision over each mix of sent and draft; decisions and Archive with a draft
over a sent, viewed, declined and expired revision; unlinking refused and a
gone job relinked; the migration twice, and the live 1c code run against it
(the hold's refusal leaving nothing behind); the check line on a database
holding every state.

**Deploy 2:** the PDF by the shared model as point 1 says; the page's words
and figures the PDF's, in headless Chrome as an iPhone — ⚠ **the customer's
full name, address, email and phone searched for in everything the customer's
host answers** (the page's HTML and its data, the PDF's text and its
properties, every message) and absent; the name's rule, each case; the
contact-details item — each field, each way of writing a phone, the
company's own passing, ten-digit item numbers and surname finishes not held,
the server's check without the browser's; the email — no amount, no file,
the security line, at a desktop's width and a phone's, Help Scout stood in
taking an email without a file; links — day 90 and day 91 by the database's
clock, pricing expired with the link live, revoked (the page, the PDF,
Accept, a message, each in the unknown link's words), Send again's new link;
acceptance — the terms word for word his, in three paragraphs, the screen's
revision, total and scope, a one-word name refused, every field recorded, the
terms changed afterwards and the record unmoved, changed while the page was
open and refused, then each record unchangeable as `service_role`; the
double tap, two devices at once, an older link, a replay — one of
everything; each stage move on the timeline with what was accepted then; the
timeline — every event of point 8 in order, the three read-from-dates
entries on their days; a view not counted without a person's touch, nor from
an automated browser, and counted with one.

**Both:** a member without Estimates access drawn as the control draws them;
the typecheck with an error planted in each changed file; faults planted,
each caught; `next build`, both hosts. Then on the box each chain, and live:
Deploy 1 — JK-EST-1003 itself, already in the gate's state (Accepted in the
list, its Original opening, R1's banner, Send off on R1); Deploy 2 — a fresh
send to Garrett's own address, accepted on his phone.

**Garrett's steps, in order:** this design committed; **Deploy 1** — its
patch, its migration pasted in Supabase (Run without RLS), then its chain
(✅ done 2026-12-21, §6.37); the legal review of point 2's words; **Deploy 2**,
the same way.

### 6.37 Item 18, part 1d, Deploy 1 — the Estimates page, and the accepted estimate protected: AS BUILT, migrated, deployed, LIVE (2026-12-21)

Built to §6.36 — points 6, 7 and 12, its release gate — with nothing left out
and nothing the customer sees changed. What the system does now is OMS-STATE's
"Estimates — part 1d, Deploy 1"; this is the record.

- **The migration** (`2026-12-21-estimates-1d-protect.sql`, sha256
  `aea24355…`; run before the deploy). `estimate_accepted_other`; the trigger
  `estimate_revisions_accepted_hold`; `estimate_mark_sent`,
  `estimate_send_begin`, `estimate_decide`, `estimate_archive` and
  `estimate_link` remade with their signatures kept, each taking the
  estimate's row first. ⚠ **It protects from the moment it is run**: proven
  with the live code on the migrated database — with the Original accepted,
  both ways of sending R1 refused, in the same moment too, no PDF left. Its
  check line names every estimate in either issue's state.
- **The code** — two files new, 23 changed. `lib/estimateRevisions` (new, pure):
  which revision the customer has, the draft over it, the accepted one that
  holds it, and the words. `lib/estimateDoc`: `estimatePath` (the address,
  `-R0` for the Original) beside `estimateRef` (the words), and
  `parseEstimateRef` answering `null` for an address that names none. Each
  route says what no revision means to it: reading is what the customer has;
  a save, the edit hold, Mark as sent, Revise and the job go to the newest; a
  decision to the latest sent.
- **Where the build went past the design** (each small, each proven):
  - ⚠ **A decision names the status its page showed** (`was`). An Original's
    page left open, the customer accepting meanwhile, then **Mark declined**:
    the live code wrote the decline over the acceptance, at one click. Now
    nothing is done and it says who accepted.
  - An import from another custom job is refused BEFORE it is saved: the
    database refuses the link after it, and the draft would have kept another
    job's rooms.
  - A Send refused in its dialog reads the page behind it again when closed.
  - Archiving an accepted estimate asks first (it stops the customer's link).
  - Mark as sent refuses an archived estimate, as Send does.
  - ⚠ **The builder's dates were cut from UTC**: anything sent or accepted
    after 5 PM Arizona read as the next day. They are Arizona's now, as the
    new banner's are — the two would have disagreed on one screen.
  - "accepted December 21, 2026 by Garrett Battles, online" where it read
    "(Garrett Battles (customer))".
- ⚠ **THE RELEASE GATE, met** (`tests/est1d_gate.tsx`, the real routes and
  screens over PostgreSQL): four ways — the customer or staff accepting, R1
  made before or after, unchanged or dearer, the Original emailed or marked
  sent by hand — the Original Accepted in the list, on its page by either
  address, in the pills, on the job's chip, under Custom Jobs' filter, in the
  follow-up, the job's Estimates section, My work, Teams' card and the
  customer's page; both ways of sending R1 refused by the screen, the route,
  the functions and a plain write, nothing emailed, recorded or kept; R1 byte
  for byte as made, and still editable; the Original sendable again; a dialog
  opened before the acceptance, and an acceptance landing inside a send's own
  request; the Manager's way out. **112 checks, none failed. The box's own
  code on the same test: 89 of 107 fail** — an R1 sent over an accepted
  Original among them.
- **The proof** (`prove_1d.py`, `proof_1d.txt`, `proof_1d_migration.txt`; none
  failed): the migration's own 60 checks (twice, nothing changed to the byte;
  Accept against each way of sending, 150 times over each way, never both);
  the pure parts, Garrett's banner word for word; 1c's own tests on the change,
  on the box and on the box's code over the migrated database; a member
  without Estimates access drawn as the box draws them; the typecheck with an
  error planted in each changed file; 14 faults planted in the code and
  the migration, each caught; `next build` served — both hosts, the customer's
  page in Chrome as an iPhone, and the staff screens in Chrome SIGNED IN, at a
  desktop's, a tablet's and a phone's width.
- **The chain:** the pins; the migration confirmed by the database, and no
  accepted estimate covered; the patch; `npx next typegen` then `npx tsc
  --noEmit`; the image built; committed; deployed; the database asked again
  that JK-EST-1003's Original is accepted and holds R1. Proven on a stand-in
  box, its failures stopping where they should.
- **Deployed and LIVE:** *"Item 18 part 1d, Deploy 1: an accepted estimate
  protected (2026-12-21)"* — its hash: `git log -2`.
- ✅ **The live look, 2026-12-21** (read only, in the OMS as Garrett, minutes
  after the deploy): the migration's check line as expected (JK-EST-1003-R1
  the one draft over an accepted estimate; nothing covered). JK-EST-1003
  **Accepted** in the list, $6,812.06, its R1 draft tag beside it; its Original
  opening, *"accepted December 21, 2026 by Garrett Battles, online"*; R1's
  banner to the word, Send and Mark as sent off with the reason; the custom
  quote's chip, filter, follow-up and first line the Original's; R1 unchanged
  since 12:06. Sending R1 was not pressed live. R1 was then deleted by Garrett
  (13:58), his to keep or delete; the Original still Accepted, by either address.
- **Next: Deploy 2**, as amended (§6.38).
- ⚠ **Found, not changed (the editor's layout, live since 1b):** at 1440 px a
  finish row whose door style and finish are both typed ("Other") runs wider
  than its card, over the summary beside it. ✅ Garrett: in Deploy 2 (§6.38
  point 7).
- **The harness** (`harness-2026-12-21d.tar.gz`, its sha256 in
  `harness-2026-12-21d_tar_gz.sha256`, handed over together): `prove_1d.py`,
  `prove_1d_migration.py`, `tests/est1d_{units,gate,seed_built,browser}`,
  `e1d_built.sh`, `chain_1d_protect/`; 1c's tests taking either shape of
  address (`HX_1D`); the PostgREST stand-in giving a date as a date.

**The 2026-12-21 lessons (item 18, part 1d, Deploy 1):**
- **Test the page left open.** The decision that wiped an acceptance needed no
  race: a page opened before it and one click after. Every write from a page
  names what the page showed.
- **One text for words and address will be wrong for one of them.**
  "JK-EST-1003" is the Original's printed number and was the address of
  whatever was newest.
- **A stand-in's convenience shows on the screen**: signed in to the served
  build, the list read "2026-12-21T00:00:00.000Z" — the stand-in's dates, not
  the app's — and nothing before had drawn that page from it.

### 6.38 Item 18, part 1d, Deploy 2 — amended after Deploy 1: the wording, Cancel, quantities, a link's own revision: the design, decided (2026-12-21)

⚠ **AMENDED BY §6.39, which wins where they differ:** any sent estimate can be
canceled; a canceled link shows only its notice; an earlier link names the
newer revision; an empty row is never counted; the document's version 4 also
holds modifications.

⚠ **Amends §6.36 for Deploy 2 and supersedes it where they differ.** What is
not named here stands as §6.36 has it: the whole estimate on the page, no
estimate in the email, *"Prepared for Garrett B."*, the contact-details check,
90 days, Revoke, the append-only records, the timeline, a person's view.

**Garrett, 2026-12-21**, after Deploy 1 (§6.37): *"Legal review is complete on
my end, and we're good to proceed with Deploy 2."* Then what accepting is for:
*"Acceptance is intended to establish the current cabinet selections and
associated pricing as the agreed starting point for the project. Once an
estimate is accepted, it cannot be revised. If a substantial change requires a
new estimate, a team member must cancel the accepted estimate and issue a new,
revised copy for customer acceptance. The original acceptance and its history
must be preserved. Smaller changes, such as changing a door style, adding
accessories, adjusting measurements or finalizing design details, can be
reflected in the final purchase order or contract without requiring another
estimate."*

**His answers to three questions:**
- **Quantities:** *"Include a quantity summary by room on both the estimate
  page and PDF in every format"* (his example: Kitchen — 14 cabinets, 3
  finished panels, 2 fillers, 5 accessories; Laundry Room — 4 cabinets, 1
  finished panel). *"Keep the existing pricing presentation for each estimate
  format … Only expose individual SKUs and detailed cabinet lists when we
  explicitly select the Itemized format."* And ⚠ *"Already-sent estimates,
  including JK-EST-1003, should retain their original presentation. We
  shouldn't retroactively change what a customer received."*
- **The revised copy: the same number, the next revision** — *"Preserve the
  complete estimate history, custom quote association and existing $149
  measuring credit. The credit should carry forward without being
  duplicated … A completely new estimate number should be reserved for a
  separate estimate or project."* ⚠ *"I don't want the customer's original link
  automatically redirecting to the revised estimate. Each link should remain
  tied to the specific revision it was issued for."* The copy: *"Start as an
  unsent draft. Receive its own unique customer link when sent. Require a new
  customer acceptance. Preserve the original acceptance and cancellation
  history. Never inherit the previous revision's acceptance."*
- **Who cancels:** anyone with Estimates access, a reason required, the
  acceptance record always kept.

**Found reading for this:**
- ⚠ **Category summary and Room totals print no quantity today; only Itemized
  does** (`lib/estimatePdf`). JK-EST-1003 went out as Category summary.
- ⚠ **His estimates are priced as ONE AMOUNT per category, so their items
  cannot be counted.** JK-EST-1001 and 1003, read only: Office — Cabinets,
  $3,806.00, no item listed; Laundry Room — Cabinets, $2,889.00, one B24
  listed. A count taken from the items would print "1 cabinet" beside $2,889.00,
  and nothing for the Office.
- A document's room has no place for a quantity, and "fillers" is not a
  category (cabinets, hardware, molding, panels, accessories, other).
- Back to sent CLEARS who accepted and when from the revision's row; only the
  trail keeps it. Mark declined overwrites them. Neither preserves an
  acceptance as he asks.
- `estimate_link_state` answers with the estimate's CURRENT revision whatever
  revision the link was sent for: the redirect he does not want.
- Revise keeps the measuring credit (its claim is the number's); Duplicate
  drops it. The same number is what carries the credit.
- ⚠ The default *"Your next step"* printed on every estimate (production's
  setting, read 2026-12-21, and JK-EST-1003's own) reads *"Reply to
  this email to approve the estimate or ask for changes. We confirm your final
  layout and sizes with you, then place your order."* — it does not match
  accepting on the page (point 8).

**The design:**
1. ⚠ **The acceptance wording, version 1 — Garrett's words, exactly, four
   paragraphs** (his revision after the quantities question; the last two as he
   gave them the same day). Replaces §6.36 point 2's text; everything else
   there stands (`lib/estimateTerms`, the full text kept in each record):
   > By accepting this estimate, I confirm that I have reviewed the project
   > scope, selections, pricing and exclusions presented in this estimate and
   > would like to move forward with my project.
   >
   > Acceptance establishes the quoted pricing for the project as summarized
   > in this estimate. Changes to door styles, finishes, accessories,
   > measurements, cabinet selections or other project details may affect the
   > final price.
   >
   > Final layouts, measurements and selections will be confirmed with me
   > before an order is placed. Any pricing adjustments, along with applicable
   > sales tax, will be reflected in the final purchase order or contract for
   > my review and approval.
   >
   > This estimate is not a contract or purchase order. Accepting this
   > estimate does not place an order, authorize work or obligate me to make a
   > payment. Contracts and payments are handled separately.
   Both of §6.36's points for the review are answered by it: no *"proposed
   design"*, and revised pricing comes in the purchase order or contract.
2. ⚠ **ACCEPTED IS FINAL; THE ONE WAY OUT IS CANCEL.** Replaces §6.36's R4 —
   its proposed-change rules, its phase 2 (part 1e) and Deploy 1's way out.
   - **While accepted: no Revise** (the database refuses it too), no Mark
     declined, no sending of another revision (Deploy 1's hold stands). A
     draft made BEFORE the acceptance is kept and can be edited; it becomes the
     revised copy if the estimate is canceled.
   - **Cancel estimate** — in More, and a pill in the banner — for anyone with
     Estimates access (the database asks). A dialog names who accepted it,
     when and for how much, and where the job stands (⚠ said plainly when it
     is at Ordered or later; not refused); it says *"Small changes — a door
     style, accessories, measurements — go on the purchase order or contract.
     Cancel only when the project needs a new estimate."*; **a reason is
     required** (internal, never shown to the customer). Two buttons: **Cancel
     estimate**, and **Cancel and make a revised copy** (or *"Cancel and open
     R1"* when a draft is there).
   - ⚠ **NOTHING OF THE ACCEPTANCE IS ERASED.** A new stored status,
     `canceled`, reached only from Accepted (⚠ SUPERSEDED: from any sent
     estimate, §6.39 point 1) and never left. The row keeps who
     accepted, when, the amount and the acceptance record; beside them, who
     canceled, when and why. On the timeline, the job's trail, and a Teams
     card ("Estimate canceled: …").
   - **Then:** the hold is gone, so the revised copy can be sent; the job's
     open follow-up closes; the job's chip reads *"Estimate canceled"* (its
     filter: "Declined, expired or canceled") until the copy is sent; the
     list shows **Canceled** with the copy's draft tag; the job's Estimates
     section: *"JK-EST-1003 (Original) · accepted Dec 21 by Garrett Battles ·
     canceled Dec 22 by …: <reason>"*.
   - **The customer is told by the revised copy, not by the cancellation:** no
     message goes out by itself. The copy's email says *"This is a revised
     estimate. It replaces JK-EST-1003 and needs your acceptance."* — no
     amount.
   - **A team member's OWN Mark accepted, made by mistake**, can still be put
     Back to sent (asked first, on the trail). ⚠ The customer's own online
     acceptance never can, by anyone, a Manager included: Cancel only.
     Deploy 1's Manager rule goes with it.
3. **The revised copy is the next revision of the same number** (Revise, after
   a cancel): an unsent draft with today's date and a new Valid through, the
   same custom quote, ⚠ the measuring credit still the one claim of that
   number (proven: never on two estimates, never twice on one). Its own link
   when sent, its own acceptance; nothing decided is copied to it.
4. ⚠ **A LINK SHOWS THE REVISION IT WAS SENT FOR, ALWAYS.** Replaces §6.36
   point 1's *"an earlier revision's link says which it replaces"* and 1c's
   page. No redirect, no other revision's words, figures or number, no link to
   another. Its views and messages are that revision's.
   - **Canceled** — Garrett's banner, exactly: *"This estimate has been
     canceled and is no longer available for acceptance. Please refer to your
     most recent estimate email."*
   - **Replaced** (a later revision sent, this one never accepted): *"This
     estimate has been replaced and is no longer available for acceptance.
     Please refer to your most recent estimate email."* — his words, one
     changed.
   - ⚠ **SUPERSEDED: §6.39 points 2 and 3 — the notice only, and it names the
     newer revision.** Under either banner the estimate can still be read and a question asked;
     no Accept and no Download (a PDF would carry no word of it).
   - Which message wins: revoked, then past 90 days (§6.36 point 5), then
     canceled, then replaced, then accepted, declined, expired pricing.
   - ⚠ Between a cancel and the copy being sent, the banner points to an
     email the customer does not have yet: the Cancel dialog says so, and the
     list's **Canceled** and the job's red chip stay until it is sent.
5. ⚠ **A QUANTITY SUMMARY FOR EACH ROOM, IN EVERY FORMAT.** On the page a
   short list, as his example; in the PDF one line under the room's
   selections (*"14 cabinets · 3 finished panels · 2 fillers · 5
   accessories"*). The pricing of each format unchanged. ⚠ **SKUs, item
   descriptions and lists only in Itemized — and in the other two the server
   never sends them to the browser at all.**
   - **Where the numbers come from.** A category priced BY LINES is counted:
     its lines' quantities — Cabinets, Finished panels, Trim pieces, Hardware
     pieces, Accessories, an Other by its own name; a line whose SKU or
     description says "filler" counts as a filler. ⚠ **A category priced as
     ONE AMOUNT is never counted from its items; the team member types it.**
     Either way the builder shows the room's **Quantities** row, and any
     number can be typed over.
   - **Before sending, required:** each room with priced Cabinets has its
     number of cabinets (*"Office: add the number of cabinets"*). Pointed out,
     not held: another priced category with no quantity; a typed number that
     differs from its lines.
   - A quantity of none is not printed. *"1 cabinet"*, *"2 cabinets"*.
   - **Stored in the document: its version 4** (each room's `quantities`),
     beside 1, 2 and 3, a draft upgraded when read, as 1b's and 1c's were.
6. ⚠ **AN ESTIMATE ALREADY SENT KEEPS ITS PRESENTATION: the document's
   version says which.** Version 3 or earlier, sent: the customer's page as it
   is today (the name and total as they received them, its kept PDF to
   download) and the PDF as it was made — JK-EST-1003 is the only one.
   Replaces §6.36 point 4's *"without a download"*. Version 4: Deploy 2's page.
   A revision sent before Deploy 2 and still open is accepted through the new
   confirmation and wording. The rule holds for later changes: a new
   presentation is a new version, never a change to a sent one.
7. **The finish row** (§6.37): its columns may shrink (`minmax(0, …)`; an
   input's own width pushed them out), so a row with a typed door style and
   finish stays in its card at every width. Garrett: *"Yes"*.
8. **"Your next step"** — a Manager's own setting (Estimate settings ›
   Defaults), printed on every estimate. Proposed, his to change or keep:
   *"Review and accept this estimate on your estimate page, or ask us a
   question there. We confirm your final layout, measurements and selections
   with you before an order is placed."* No code; drafts already made keep
   theirs until edited.

**The order after Deploy 2** (Garrett's, with phase 2 now point 2 above): the
acceptance receipt; Converted to Order; the terms and expiration as settings;
the one-time code. A cancel after "Converted to Order" is that design's.

⚠ **FUTURE ENHANCEMENT — PROTECTED DESIGN LAYOUTS** (Garrett, 2026-12-21;
*"It should not delay Deploy 2"*; not designed, not scheduled): *"the ability
to upload a PDF of a design layout and associate it with a specific estimate
revision. Protecting our design work is extremely important. One of the
biggest challenges in our industry is customers using a designer's time and
expertise to obtain a layout that they then take elsewhere to purchase."* To
explore: *"Secure, view-only design previews within the estimate page.
Server-generated image previews that keep the original PDF private. Repeating,
personalized watermarks containing our company name, estimate number and a
unique customer reference. Restricted resolution suitable for reviewing the
design. No direct download, printing or exporting of the original design. The
ability to revoke design access independently. Tracking when designs are
viewed. The option to withhold detailed measurements and technical drawings
until a later stage in the sales process. The goal is to allow customers to
confidently review their proposed layout while protecting the value of our
design services."*
- **For its design, noted now:** what Deploy 2 builds carries it — a link is
  one revision's, revocable, expiring, its views counted. The original PDF
  would sit in a private bucket and never be served, only images made from it
  on the server. ⚠ A picture on a screen can always be photographed or
  captured: watermarks and resolution make a copy traceable and less useful,
  not impossible, and the design should say so.

**Where it lives.** One migration, run first, the live code unaffected until
the deploy (`migrations/<date>-estimates-1d.sql`): §6.36's list for Deploy 2,
and — `estimate_revisions.status` gains `canceled`, with `canceled_at`,
`canceled_by`, `canceled_by_name`, `cancel_reason`; the freeze trigger lets
only an accepted revision become canceled, and nothing after;
`estimate_cancel`; `estimate_decide` and `estimate_revise` as point 2;
`estimate_doc_problem` takes version 4; `estimate_job_standing_of` and the
follow-up's trigger know `canceled`. ⚠ **The link's new meaning is a NEW
function** (`estimate_link_open`), the old one left for the live code until the
deploy. Code — §6.36's list, and `lib/estimateDoc` (version 4),
`lib/estimateQuantities` (new, pure), `lib/estimateRevisions`,
`lib/estimateStanding`, `lib/estimateChecklist`; `RoomsEditor` (Quantities; the
finish row), `EstimatesClient`, `EstimateStatus`, `EstimateChip`.
No package.

**The proof** — §6.36's for Deploy 2, amended:
- **Cancel:** by a member and a Manager, of the customer's own acceptance and
  of staff's mark; without a reason refused; by a member without access, by a
  plain write, from Sent, twice — each refused by the database; against an
  Accept and a Send in the same moment; the acceptance's every field the same
  before and after, byte for byte; nothing leaves `canceled`; Revise refused
  while accepted by the screen, the route and the database.
- **The revised copy:** a draft; nothing decided on it; its own link; the
  Original's acceptance never shown as its own; the credit claimed once, on
  every path (cancel, copy, delete the copy, copy again, send, accept).
- **Links:** two revisions, two links, each opened at every step (sent,
  viewed, accepted, canceled, the copy drafted, sent, accepted): ⚠ each page
  and PDF searched for the other revision's number, total and words — absent.
- **Quantities:** by lines, one amount, typed over, fillers, one and many, a
  room with none; the same words on the page and in the PDF, all three
  formats; ⚠ in Category summary and Room totals every SKU and item description
  of the document searched for in everything the customer's host answers —
  absent; held before sending without a cabinet count.
- **Already sent:** JK-EST-1003's stored document (a copy) and one of each
  earlier version: today's page and today's PDF, word for word and page image
  for page image.
- **The finish row** at 1280, 1440 and 1920 px and a phone, every mix of
  chosen and typed, nothing past its card (Chrome).
- ⚠ **Garrett sees samples before the deploy:** the PDF in the three formats
  and the customer's page on a phone, from a made-up estimate, as 1a's and
  1b's samples were.

**Garrett's steps, in order:** this design committed; the samples looked at;
then **Deploy 2** — its patch, its migration pasted in Supabase (Run without
RLS), its chain. ⚠ Nothing of it is built before this is committed.

### 6.39 Item 18, part 1d, Deploy 2 — amended again: a canceled link closed, an outdated one naming the newer, any sent estimate canceled, an empty row never counted (2026-12-21)

✅ **AGREED by Garrett 2026-12-22; §6.41 adds to it** (a discount on one group;
version 4's `discounts`; a manufacturer checked by its key's shape).

⚠ **Amends §6.38 and supersedes it where they differ.** Garrett, 2026-12-21:
*"Canceled estimates should be marked as outdated and have a newer revision
clearly visible. I don't want customers to get confused and accidentally accept
an old estimate. A team member should be able to mark an estimate and
canceled. Which just removes it from view of customers and becomes history for
the designer on the custom job."* And his brief the same day: *"Canceled
estimates immediately lose customer access. Superseded estimates clearly
indicate that a newer revision exists. Previous revisions cannot be accepted.
Complete estimate history remains available to staff on the custom job …
Customer-facing quantities remain consistent throughout the OMS, estimate page
and PDF."*

1. **Any estimate that was sent can be canceled**, not only an accepted one:
   Sent, Viewed, Changes requested, Expired, Accepted, Declined, by anyone with
   Estimates access, a reason required. A draft is deleted as today. The stored
   status `canceled` is reached from `sent`, `approved` and `declined`, and
   never left. Everything else of §6.38 point 2 stands (nothing of an
   acceptance is erased; an accepted estimate is never revised).
2. ⚠ **Canceling closes the customer's link at that moment.** Replaces §6.38
   point 4's *"can still be read and a question asked"*: the page shows only
   the notice — no rooms, no amounts, no PDF, no form — and the server sends
   none of them. Before a newer revision is sent, Garrett's sentence exactly
   (§6.38 point 4); how to reach the team stays under it.
3. ⚠ **Once a newer revision is sent, every earlier link says it is outdated
   and names the newer one** — canceled or simply replaced, the same page:
   *"This estimate is outdated. It has been replaced and can no longer be
   accepted. Your current estimate: JK-EST-1003-R1, emailed to you on December
   22, 2026. Please open the link in that email."* Nothing of the old estimate
   is shown. ⚠ **It names the newer one and does not link to it**, and never
   shows its amount: whoever holds the old link (forwarded, say) would
   otherwise be given the new one; Garrett ruled out the redirect (§6.38). A
   newer revision marked as sent without an email reads *"Please contact us for
   it"*. A newer DRAFT changes nothing for the customer.
4. **Accept asks the database again as it is pressed:** this revision sent, not
   canceled, not revoked, and the newest one sent — else refused, and the page
   turns into the notice. A tab left open since yesterday cannot accept.
5. **On the custom job:** the current revision first, by itself; the others
   under **History, for the team only**: status, amount, who accepted, who
   canceled, when and why, and the files of each.
6. ⚠ **"2 items" beside one cabinet — found.** Garrett's screenshot: JK-EST-1003,
   Laundry Room, Cabinets. The stored document has two rows: B24 × 1, and an
   EMPTY one left by **Add item** (no SKU, no description, quantity 1);
   JK-EST-1001 has the same. `RoomsEditor` line 254 counts rows
   (`cat.lines.length`); the PDF already skips an empty row (`itemsOf`), so no
   customer has seen it. The fix: ONE rule for what a row is
   (`filledLines`, in `lib/estimateDoc`: a SKU, a description or a price), used
   by the category's header, the quantities, the checklist and the PDF; an empty
   row is taken out when the estimate is SENT, never while someone types.
   1003's stored document stays as it is; its header reads "1 item".
7. ⚠ **Version 4 of the document takes what the 2020 import needs (§6.40), so
   its shape changes once, not twice:** on each line, `mods` — the cabinet's
   modifications, each with its code, words and amount, all of them INSIDE the
   line's unit price, so every sum already written stays right — and
   `counts_as` (cabinet, finished panel, filler, decorative door, trim,
   hardware, accessory, not counted; or by its category). Empty until the
   import ships. §6.38 point 5's quantities gain **decorative doors**, and a
   modification is never counted as anything.

**The proof, added to §6.38's:** cancel from each sent state; a canceled and an
outdated link searched whole for any room, SKU, amount or PDF — absent; Accept
from a tab opened before the cancel, before the newer send, and in the same
moment as each; the newer revision's amount absent from every earlier link; a
document with empty rows counted the same in the header, the quantities, the
page and the PDF; JK-EST-1003's own document (a copy) reads "1 item".

### 6.40 Item 22 — estimates imported from 2020 Design; Manufacturers & Spec Books: the design (2026-12-21; agreed 2026-12-22)

⚠ **AMENDED 2026-12-23 (§6.46):** Import A was built (§6.45) and is paused; Imports B and C,
the matching of a design against the makers' books, were set aside. What was built instead
is §6.46. Kept as the record.

✅ **AGREED by Garrett 2026-12-22, AMENDED BY §6.41, which wins where they
differ:** pricing by manufacturer, a manufacturer added in Import A, rounding up
to .99, Add from the spec book. **Nothing is built.** His brief, 2026-12-21,
with a package (`OMS-Waypoint-team.zip`: two real exports, the Waypoint book, a
reference importer in Python with 20 tests, a 4-page brief) and the spec books
of the three lines he wants (Waypoint, Superior, Primary): *"The ultimate goal
is for our designers to complete their work once in 2020 Design, import it into
our OMS, resolve any exceptions and generate an accurate, professionally
presented customer estimate without manually recreating the entire project."*
And: *"Nothing should be silently omitted, substituted or incorrectly matched."*
*"New manufacturer pricing should never retroactively change previously sent or
accepted estimates."* The readable copy, and the screens, were given to him as
two artifacts.

**Found, each checked here (2026-12-21):**
- **The package holds up.** Its 20 tests pass; its totals reproduce: as
  exported 6 cabinets, 8 modifications, 2 accessories, $7,180.20; without RTKB
  7 modifications, **$7,036.00** ($5,621.00 + $1,041.00 + $374.00). His detailed
  quote PDF (`Test_Quote_2.pdf`) agrees with the CSV line for line: $3,860.40 +
  $3,319.80. `Design1.csv` is the parts export (its first line is `Usercode,…`,
  not `Cabinet List`).
- **The Cabinet List already carries each line's LIST price**, percent charges
  included as lines of their own. The book is needed to say what a code IS and
  to check the price, not to find it.
- **The price group names up to four door styles, never the one chosen, and
  never the finish or the room** ("G6- 410F/S, 470F/S Maple/Painted").
- ⚠ **The Waypoint book can be read by machine, exactly.** Two independent
  readers (poppler; `pdfjs-dist` 6.5.438, already in the OMS) got the same
  answer: 107 price pages (P-2 to P-108) in two table layouts, 2,888 rows of
  amounts, **2,885 taken, 3 not** (P-60, and two amounts misprinted on P-100:
  157.855, 103.3). All 121 rows of ProductStudio's own Waypoint test sheet match
  it. The whole book in 3 seconds.
- ⚠ **The book itself has errors, so what is read must be reviewed — 21 rows.**
  On P-60 the narrowest linen cabinet's code is cut off in four rows: three read
  only "SD", "AS" and "AS SD" (⚠ taken as codes by both readers: a code that is
  only an ending must be flagged), and one has no code and its prices one column
  to the left. 9 codes printed twice at different prices (B36 1TD BUTT CD on P-23, $1,133 and $887
  in 400 Series, the second under spice drawer inserts; eight range-hood liners,
  P-75 against P-107) and 6 rows where a lower series costs more than a higher
  one (W3918 X 24 DP on P-9: 500 Series $744, 400 Series $799).
- **The sample's own conflicts, by the book's pages:** W939R $457.00 against
  $456.00 (P-7), its ID-19 following ($91.40, $91.20) — the $1.20. RTKL with
  RTKR: the book has ONE code for both sides, RTKB, at 10% (P-1, p. 66); the
  export charges 10% twice, $288.40 for $144.20. A wall cabinet 19" deep must be
  stacked, floor mounted or over a refrigerator (p. 65). DMDB {L} with BEP34
  {R}: the panel, or furniture ends, is recommended on the side the door goes
  (p. 198). A recessed toe kick needs BTK8 for the front and each exposed side
  (p. 66): none in the file. VTK, RD and FE together are allowed (pp. 63–66).
  The 2020 catalog calls itself WPT1025 while the book is March 2025: the
  catalog may be newer. To ask Waypoint.
- **Superior** (May 2025, 408 pages; a first pass, one reader): 2,790 codes, in
  four columns (case
  only, price levels 1 to 3) — but a price there is the level's price AND the
  finish's percent (−15% to +35%), species and plywood (15%) premiums. 7 rows
  look wrong. **Primary** (April 2025, 423 pages; a first pass): 7,888 codes in
  four price groups, and percent and per-square-foot charges. ⚠ Its guide has orders
  entered in Primary's own online system and never mentions a 2020 catalog:
  whether a 2020 export of it exists is not known.
- **JK ProductStudio** (the Shopify app he calls Price Studio,
  `Documents\jk-pricing` on his laptop, read whole):

  | What it has | For this |
  |---|---|
  | The formula, approved 2026-10-19: list × multiplier × (1 + adjustment) = cost; cost × markup + surcharge = price | **Used**, in whole cents, in one place (`lib/catalogPricing`) |
  | Rules from broad to specific, two that tie refused; a second look at a markup under 5%; big changes flagged | **Used** |
  | The price-sheet reader (CSV, a pasted sheet) and its "rows to check" | **Used**, beside the PDF reader |
  | Review, exact counts, then apply; a history of runs | **The pattern used** |
  | Its storage: values kept by the app inside Shopify, 128 KB a piece, one book per line, no editions, unreadable to anything else | **Not usable**: the OMS's own tables |
  | Its screens (Shopify's components), and three lines fixed in its code, Waypoint as one 400 Series column | **Not usable** |

  It goes on pricing the store. ⚠ Two places then hold a Waypoint book. Later,
  if wanted: ProductStudio loads its 400 Series column from the OMS's published
  edition, so a new book is reviewed once.
- **In the OMS already:** estimates, revisions, the freeze of what was sent, the
  measuring credit; private file storage with groups; `sku_mappings` (Waypoint's
  style and colour codes); the same modification codes in `lib/waypointAck`
  (RD-, ID-, RTKL/R/B), so an acknowledgment can later be checked against the
  imported cabinets.
- ⚠ **"An acknowledgment or an attachment" is satisfied by any file but an
  acknowledgment** (`app/api/orders/enrichment` line 141 and the stage gates): a
  design file stored as an ordinary attachment would let an order into Entered.
  Design files need kinds of their own, left out of that count.
- ⚠ **Sizes:** the app takes requests up to 64 MB and staff files up to 20;
  Waypoint's book is 35.9 MB, Primary's 17.8, **Superior's 71.5**. A book goes
  straight from the browser to storage on a one-time signed address, and the
  Supabase project's file limit must allow it (50 MB is the most on its free
  plan).

**The design:**
1. **Three steps kept apart, each pure and tested alone.** Read the file
   (`lib/import2020/read`: rows as printed, nothing judged) → match it to a
   published edition (`match`: what each line is, its price in the book, what is
   wrong) → price it (`lib/catalogPricing`). Then one database call makes the
   draft. Ported from the package's `review.py`; ⚠ where that stops at the first
   problem, this keeps every line and lists every problem at once.
2. **Reading the file.** By its first line, never its name; a parts export, or
   anything else, refused with how to export the right one (Presentation ›
   Reports › Cabinet List › View › Export › CSV). Amounts and group names split
   by unquoted commas rejoined only by known patterns; line numbers kept as text
   (2.1 is not 2.10); a size on a modification's row never replaces its
   cabinet's; the footer's count checked. A line that cannot be read is SHOWN,
   as printed, to correct or leave out by name and reason.
3. **Which book.** The file's catalog and price group (WPT1025A_7, G6) against
   the published editions. Not known: held, *"This file is from a catalog the
   OMS does not have"*; an admin attaches it to an edition once.
4. **Matching a code, in this order, and never by likeness:** exactly as the
   book prints it; an approved match; ⚠ a last L or R dropped only when the full
   code is not in the book, the shorter one is, AND the file's hinge column says
   the same side (B12R, Right → B12). {L} and {R} are placement. Anything else is
   **unknown**, held, with likely codes offered and a person choosing. An admin
   may save that choice for this edition or for the manufacturer; a designer's
   choice is for this import alone.
5. **A cabinet and its modifications are one thing.** B36 1TD BUTT with VTK,
   RD-23 and FE: one cabinet, three modifications, $1,551.00 list, each charge
   once. A percent charge is taken from the cabinet's list price, not from other
   charges. A matching door or panel under a cabinet is its own line. A
   modification with no cabinet is held.
6. **What holds the draft, and what is only pointed out.** Held until answered:
   an unreadable line; an unknown code or catalog; a price that differs from the
   book; a modification the book does not allow with the cabinet or with another
   one (both sides, reduced AND increased depth, AH with RTK or VTK); an unclear
   quantity; a door style, finish or room not chosen. Pointed out, one press to
   confirm: placement the file cannot show (19" deep), a door and panel on
   opposite sides, something usually ordered with it (BTK8). ⚠ Every answer keeps
   who, when, what it was and what it became.
7. ⚠ **Quantity above one, settled by the book.** No sample has one, so whether
   Price is for one or for all is unknown. Per line: the price equals one × the
   book → for one; quantity × the book → for all; neither, or no book price →
   held. A real export with a quantity of 2 must confirm it before the first
   deploy that prices one.
8. **The same file twice.** The file's own fingerprint: on the same job it opens
   the import already there; on another it says where it was used. Create draft
   pressed twice makes one draft. Two identical cabinets in one file stay two.
9. ⚠ **A new export of the same design** (designs change; not in the brief):
   **Update from 2020** on a draft compares the new file with the last — added,
   removed, changed — and replaces only what came from 2020; lines typed by hand
   stay. A sent revision is never touched: Revise first.
10. **What the draft holds.** Each price group becomes a finish of its room
    (manufacturer, door style, finish, applies to); cabinets in Cabinets,
    doors and panels in Panels & fillers, and so on, by lines; version 4's `mods`
    and `counts_as` (§6.39 point 7). Always a draft: sending stays its own
    step. In Itemized the customer reads a cabinet with its modifications named
    under it, one price; in the other formats, amounts and quantities only.
11. ⚠ **Its pricing: §6.41 B.** **Four prices, never mixed:** the file's list, the book's list, the dealer
    cost, the customer's price. Only the last is in the estimate. ⚠ The cost and
    the multiplier live in the import's own tables, answered to Estimates
    Managers only (§6.24 point 3's rule) and never to the customer's host. A
    changed price on an imported line is a Manager's, as a catalogue line's is.
12. **Manufacturers & Spec Books** (`/admin/spec-books`, a card on Admin;
    admins). Per manufacturer: its books, editions, products, door styles and
    finishes, modifications and what each excludes, the 2020 names matched,
    pricing, history. Upload a book → it is read in the admin's own browser
    (3 to 6 seconds; nothing heavy on the server) → **Review**: rows not
    understood, a code cut short, a code at two prices, prices out of order, and,
    against the
    edition before, every added, removed and changed price → **Publish**, with
    its date. A published edition is frozen by the database; a correction is a
    new edition. ⚠ **An estimate keeps its own prices**: a new edition is offered
    to drafts, never applied to them, and cannot reach anything sent.
13. ⚠ **A new manufacturer is not automatic.** Each book has its own layout, so
    each needs a reader made and tested once (Waypoint's first; Superior's and
    Primary's after). Until then a manufacturer's prices come in as a sheet (CSV
    or Excel). ⚠ SUPERSEDED: added in Import A (§6.41 B5). The eight manufacturers an estimate can name are fixed in the code
    and the database; adding one here adds it there, in the third deploy.
14. **Design files** on the job, each optionally of one revision: the .kit, the
    Cabinet List, the design PDF, the quote. Private, for the team; kept with
    their revision's history; not counted as an attachment by any stage gate. The
    CSV of an import is filed by itself. The protected customer viewer (§6.38)
    later reads from here.

**The database** (each migration run before its deploy; RLS on, no browser
policy, functions for the service role only):

| Table | Holds |
|---|---|
| `manufacturers` | The list, seeded with today's names; its vendor; whether 2020 files are read |
| `spec_books` | Each uploaded book: file, fingerprint, pages, who, when |
| `catalog_editions` | A manufacturer's edition: draft, published, retired; from and to; frozen once published |
| `catalog_price_groups`, `catalog_2020_groups` | The price columns; which 2020 catalog and group each is |
| `catalog_styles` | Door styles, finishes, which go together |
| `catalog_items`, `catalog_prices` | Codes, what each counts as, its page; its list price per group (about 14,000 for Waypoint) |
| `catalog_options` | Modifications: charge, limits, what each excludes |
| `catalog_matches` | Approved matches: from, to, edition or all, by whom, why; ended, never deleted |
| `catalog_pricing` | Multipliers, markups, surcharge, rounding: each save a new version |
| `catalog_events` | Who changed what |
| `estimate_imports`, `estimate_import_lines`, `estimate_import_answers` | The file as read, each line's match and prices, every answer; the draft it made |

And: `order_attachments` gains four kinds and an optional estimate and
revision; `order_file_groups` a role, `design_files`; a private bucket,
`spec-books`. Functions: `catalog_publish`, `estimate_import_apply` (one
transaction, one draft per import).

**The deploys, in order:**
1. **Deploy 2 of estimates** (§6.36, §6.38, §6.39): the import writes to its
   version 4, and its quantities.
2. **Import A — Manufacturers & Spec Books**, Waypoint read, reviewed by
   Garrett and published; pricing; matches; two editions compared.
3. **Import B — Import from 2020**: the button on the custom job and in the
   builder, the preview, the draft, Update from 2020, design files; the general
   modification rules (pp. 61–67).
4. **Import C** — which products take which modification, from the spec pages'
   own option boxes (⚠ not tried yet); the quote PDF read as a second check;
   adding a manufacturer anywhere.
5. **Superior, then Primary**, each when its sample export has been read.
Then the rest of item 18 as §6.38 orders it, unless Garrett puts it first.

**The proof:** the package's 20 tests and both expected files, to the cent, in
the OMS's own code; every price of the book against the page it is on, by two
readers; planted faults (a dropped line, a doubled charge, a wrong column, a
swapped side) each caught; the same file twice and two presses at once; a new
edition published while a draft, a sent and an accepted estimate stand —
nothing of them changed; cost searched for in everything a member without
Manager access, and the customer's host, is sent — absent; the preview, the
estimate, the page and the PDF showing one count.

**Needed from Garrett** (⚠ now §6.41's list: no pricing beforehand)**:** a Cabinet List with a quantity of 2, with its quote;
whether March 2025 is Waypoint's current list, what WPT1025 means, and whether
Waypoint gives its prices in Excel; for each line, how list becomes the
customer's price (multiplier, markup, surcharge, rounding) with one worked
example; a Cabinet List and quote from Superior and from Primary, if Primary
has a 2020 catalog; one design per room or a whole house in one file; the
Supabase project's file limit.

### 6.41 Garrett's answer to §6.39 and §6.40: both agreed; a discount on one group, in Deploy 2; one multiplier and one markup per manufacturer (2026-12-22)

⚠ **Amends §6.39 and §6.40 and supersedes them where they differ.** Garrett,
2026-12-22, on the design and its screens: *"This looks perfect. One change id
make. The prices in the spec book are list prices. I would like to add a
multiplier input section on the admin page for each manufacturer that I add.
Each spec book should be grouped by manufacturer and each manufacturer has their
own multiplier. There should also be a markup line as well for each. This is
similar to how the Product studio app works. This would generate the correct
prices on the estimate sheet."* And: *"On the estimates, group discounts should
be able to be applied per line group. So if there's a sale on hardware, of that
specific door style you can apply a percentage or a flat amount off with an
option name/tag for the discount."* ✅ **§6.39 is agreed, to build; §6.40 is
agreed as amended here.** His answers to three questions, the same day: an offer
is taken from the price **after** the group's discount; **Managers only** add
one; spec-book prices round **up to .99, like Price Studio**.

*"On the export is shows qty 1 but on the oms screen it shows qty 2"*: §6.39
point 6's empty row. The PDF is right; the builder's header counts the row.
Fixed in Deploy 2.

**A. A discount on one group (Deploy 2, version 4 of the document).** In
Deploy 2 because it changes the same document and the same totals.

1. **On a category** (Cabinets, Hardware…) of one room: a name, printed; and a
   percent (0.01 to 100) or a flat amount. In the open category, **Add a
   discount**. `discounts` on the category: `{id, label, kind: percent | amount,
   percent_bp, cents, finish_id}`.
2. ⚠ **"Of that specific door style":** in a room with two or more finishes it
   covers every line of the group, or only those under one door style, chosen.
   No line is ever under two group discounts: one for the whole group, or one per
   door style. A one-amount group is its one finish's.
3. **A flat amount is off the group, once** — not off each piece — and never
   takes the group below $0.00: it is held to the group's amount, and the
   checklist says so.
4. ⚠ **The order the money is taken in, one place (`estimateTotals`):** each
   group's own discount, from the lines it covers, rounded once → each offer, its
   percent of its qualifying amount AFTER those → or a Manager's whole-estimate
   discount, of the rooms subtotal after them → delivery, tax, the measuring
   credit as today. A group's discount falls on its lines in proportion, so an
   offer that counts only some of them is reduced by their share. ⚠ **An offer's
   minimum is tested on the reduced amount too:** $5,100.00 of cabinets with
   $200.00 off is $4,900.00, under First order's $5,000.00, and the panel says
   why. The credit's own minimum stays on the rooms subtotal before any discount.
   Worked: Laundry Room Cabinets $2,889.00 and Hardware $250.00, Office Cabinets
   $3,806.00; "Hardware sale" 10% on the hardware, −$25.00; "Floor model" $200.00
   off the Office's; First order 5% of ($2,889.00 + $3,606.00) = −$324.75;
   subtotal $6,945.00, discounts $549.75.
5. **Tax:** its part on taxed categories comes off the taxable amount when
   "Discounts reduce the taxable amount" is on, as every discount's does. In the
   database it is inside `discount_cents`: the totals check is unchanged.
6. **What the customer reads.** The rooms show their amounts before discounts, as
   today, so they add up to the subtotal; under the group, in By room and
   Itemized, its words ("Hardware sale, 10% off"); in every format, its line in
   the totals ("Hardware sale · 10%  −$25.00"). The same name and percent in
   several rooms is one line; so is the same name of flat amounts.
7. **Managers only** (§6.24's rule for a discount that is not a promotion), kept
   by the server: `managerChanges` gains "a group's discount". Anyone with
   Estimates access sees it. No name: required before sending. Kept by Duplicate
   and by a revised copy; an estimate already sent has none.

**B. Pricing by manufacturer (Import A). Amends §6.40 points 11 to 13.**

1. **The page is by manufacturer:** choose one, and its **Pricing** is at the
   top — **Multiplier** and **Markup %** — with its **spec books** under it, each
   with its editions. One multiplier and one markup per manufacturer, for all its
   books; an optional surcharge, as in Price Studio.
2. **The price:** list × multiplier = the dealer cost; cost × (1 + markup) +
   surcharge = the customer's price, rounded up to .99, once per cabinet WITH its
   modifications, then times the quantity. Integers, Price Studio's formula.
   ⚠ Groups then end as their count does (six cabinets end in .94).
3. **Before saving, real items of its own book priced both ways** (now and with
   what was typed). A markup under 5% asks a second time (45 is 45%, not 1.45),
   as Price Studio does. Every save kept: who, when, from what to what.
4. ⚠ **A change of pricing, like a new edition, reaches only what is priced after
   it.** A draft keeps its prices and offers **Update prices**; nothing sent
   moves. A manufacturer with no multiplier or markup: its file can be read and
   checked, the draft not made, and it says so.
5. **Adding a manufacturer moves from Import C to Import A:** its name, then its
   pricing and books, and it is in the estimate's Manufacturer list and in the
   promotions' choices. ⚠ The eight are fixed in `MAKER_KEYS` and in the
   database's checks; so version 4's check (Deploy 2) takes a manufacturer by its
   key's SHAPE, and the save function asks whether it exists. Still true: a new
   manufacturer's PDF needs its own reader (§6.40 point 13); until then a CSV or
   Excel price sheet.
6. **In the builder (Import B), Add from the spec book:** a code typed under a
   manufacturer with a published edition offers its description and its price. For
   the odd cabinet not drawn in 2020.
7. Dealer cost and the multiplier: admins on the page, Estimates Managers on an
   estimate; never in the document, never to the customer's host.

**The deploys now:** Deploy 2 (§6.36, §6.38, §6.39, A above) → Import A (with B)
→ Import B → Import C → Superior → Primary. Pricing is no longer needed from
Garrett beforehand: he enters it on the page. Still needed: a Cabinet List with a
quantity of 2 and its quote; whether March 2025 is Waypoint's current list; one
file per room or per house; samples for Superior and Primary; the Supabase file
limit.

**The proof, added for A:** the worked example to the cent; percent and flat,
one amount and lines, one and two door styles; a flat amount over its group; an
offer at its minimum before and after a group's discount; a mix of taxed and
untaxed groups; the builder, the server, the page and the PDF equal on random
documents; every document of versions 1 to 3 with the totals it has today; a
member who is not a Manager refused by the server; planted faults (the offer
taken first, the flat amount per piece, the tax forgetting it) each caught.

### 6.42 Item 18, part 1d, Deploy 2 — the whole estimate on the customer's page, accepted is final, a discount on one group: AS BUILT, migrated, deployed, LIVE (2026-12-22)

Built to §6.36 as amended by §6.38, §6.39 and §6.41 A, the later winning. What the
system does now is OMS-STATE's "Estimates — part 1d, Deploy 2"; this is the record.
Garrett saw samples of the three PDFs, the email and the customer's page on a phone,
from a made-up estimate, before the deploy.

- **The migration** (`2026-12-22-estimates-1d.sql`, sha256 `db393109…`; run before the
  deploy). Thirteen functions new, none gone, every signature kept: `estimate_cancel`,
  the link's six (`estimate_link_open` and what asks it), version 4's check
  (`estimate_doc_problem_v4`, `estimate_j_maker`), `estimate_doc_filled`,
  `estimate_sends_stop`, and two triggers' own. Remade: `estimate_mark_sent`,
  `_send_begin`, `_send_lease`, `_decide`, `_revise`, `_job_standing_of`, the freeze
  trigger. ⚠ 1c's link functions stay, for the code live between the migration and
  the deploy, and for a rollback; they refuse a canceled or revoked estimate.
- **The code** — 12 files new, 34 changed. New libraries, all pure: what the
  customer reads (`estimateView`), the terms (`estimateTerms`), quantities
  (`estimateQuantities`), the contact check (`estimateContact`), the history
  (`estimateTimeline`). New screens: `CancelDialog`, `AcceptanceRecord`,
  `GroupDiscounts`, `RoomQuantities`. New routes: `[ref]/links`, `[ref]/history`.
- **Where the build went past the design** (each small, each proven):
  - ⚠ **An email that never went is stopped.** Help Scout down at Send, the email
    waits and is retried every 15 minutes; the estimate canceled meanwhile, the retry
    would have emailed it. `estimate_sends.state` gains `stopped`.
  - ⚠ **The first page of an Itemized PDF was empty** when its first room was long
    (live since 1a): the room went whole to page 2. The first room now runs on. One
    sent before keeps the PDF it was sent with.
  - A category priced as one amount printed "Qty 1" beside "4 cabinets"; it prints
    no quantity now.
  - ⚠ **The builder's lines ran past their card at 1280 px**, over the summary, in a
    room of two finishes (live since 1b; §6.38 point 7 named the finish row only).
    Finishes, lines and items are laid out by their own card's width now: 1280 px,
    Split view and a phone too. And the estimate's number stays on one line.
  - An item in Before sending opens the folded room or category it is about.
  - A draft kept at version 3 is saved again when its editor opens it.
- **The proof** (`prove_1d2.py`, `proof_1d2.txt`, `proof_1d2_migration.txt`; none
  failed): the migration's own 105 checks (twice, nothing changed to the byte;
  Cancel from every state; the acceptance written once, whoever writes; day 90 and
  day 91; six races of 12 rounds); 62 of the pure parts (§6.41's worked example to
  the cent; 4,000 random estimates; Garrett's four paragraphs word for word);
  Garrett's release gate, for accepted-is-final (89); the new screens and the
  customer's page in every state (32); the routes (101); 1c's screens
  (34). ⚠ **Every estimate stored before, 13 of them and four more, in the three
  formats: 51 PDFs, 89 pages, the text and the picture the same as the live code's.**
  A member without Estimates access drawn as the box draws them. The typecheck with
  an error planted in each of 40 files. **27 faults planted, each caught.**
  `next build` served: both hosts (53 checks); Chrome as an iPhone at 390 and
  320 px and at a computer, and the team's screens at five widths (36); every
  response the customer's host gave searched for the full name, email, phone,
  address, custom quote and team — none.
- **The chain:** the registry token and login checked; the pins; the migration
  confirmed by the database; the patch; `npx next typegen` then `npx tsc --noEmit`;
  the image built; committed; deployed; the database asked again; the customer's
  page on its own host. Proven on a stand-in box, its failures stopping where they
  should.
- **Deployed and LIVE:** *"Item 18 part 1d, Deploy 2: the estimate on its page,
  accepted is final, group discounts (2026-12-22)"* — its hash: `git log -2`.
- ⚠ **After the deploy, Garrett's:** the default **Your next step** (Estimate settings)
  still says to contact you to approve. Proposed: *"Review and accept this estimate on
  your estimate page, or ask us a question there. We confirm your final layout,
  measurements and selections with you before an order is placed."* New estimates take
  it; a draft keeps its own words.
- **The live look:** Garrett used it the same day — JK-EST-1006 sent to his Yahoo
  (delivered to spam) and one to Gmail (the inbox) — and asked four changes: §6.43.
  Still to see: an acceptance, a cancel with a revised copy; JK-EST-1003 unchanged.
- **Next: his four changes (§6.43), then item 22, Import A** (§6.40, §6.41 B). Then, in
  his order: the acceptance
  receipt, Converted to Order, the terms and expiration as settings, the one-time
  code.
- **Found, not changed:** switching Editor, Split view and Preview folds the rooms
  again. The GHCR token was renewed by Garrett 2026-12-22; its date is the check's log
  (OPERATIONS §5).
- **The harness** (`harness-2026-12-22b.tar.gz`, its sha256 in `harness-2026-12-22b_tar_gz.sha256`, handed
  over together): `prove_1d2.py`, `prove_1d2_migration.py`,
  `tests/est1e_{units,gate,builder,ui,routes,browser,hosts,sample,legacy_pdf,…}`,
  `build2.sh`, `e2_serve.sh`, `e2_browser.sh`, `chain_1d_deploy2/`; the Supabase and
  PostgREST stand-ins answer an exact count.

**The 2026-12-22 lessons (item 18, part 1d, Deploy 2):**
- **Look at the page, not only its text.** Every check of the Itemized PDF passed with
  its first page empty, and the editor's with the amounts over the summary. Both were
  found by looking at a picture, at the width people use.
- **A thing waiting to happen must ask again.** The email queued before a cancel was
  the acceptance race of §6.37 once more: whatever is retried later asks, at that
  moment, whether it should still go.
- **The version a document is stored in is a fact about it.** It says how it was shown
  to its customer; reading it into today's shape must not lose it.

### 6.43 Item 18, part 1d — Garrett's look at Deploy 2: quantity in the group, a discount's three fields, lit buttons, one estimate number for each custom quote; and the email in spam: the design, decided (2026-12-22)

Deploy 2 is live (`e587010`, docs `be89418`). Garrett, the same day, having used it:

> *"The Cabinet qty should be up and inside the group and next to finish and
> amount."* — *"When adding discount, you can just enter in a number. Should be
> three fields (Tag/Name of discount, Flat amount, Or Percentage Off)"* — *"the
> send email and other terracotta button looked greyed out. These should be more
> vibrant and lit up."* — *"When creating a custom quote from the estimate form the
> button says create custom quote and took too attempts to actually create. This
> should be a green button that says Save & Create Custom Quote (This would save the
> customer details entered above and create and link a new custom quote). Another
> button next to it should say link to custom quote, This would be for when a custom
> quote already exists and a designer is trying to create a new estimate. If a
> estimate already exists a prompt should say an estimate already exists would you
> like to replace. This would make it a -R1. All estimates just stack and the older
> versions are still available for team member to view and open when the custom quote
> is opened."* — *"Got the emailed estimate to my email, but it went to spam"*.

✅ **Agreed, on boards 8 to 12 of the design canvas:** *"Nope, everything looks
good."* One number for each custom quote: *"Yes, Lets go with your
recommendation"*. Where the lit buttons go: *"Go with your recommendations, a good
rule is anywhere where its a next step or to save or send content."* The outlines
(point 6): *"Show me an example first"* — shown, his answer awaited.

**1. How many, in the group.**
- An open group has its number beside what prices it. One amount: **Amount, Finish,
  Cabinets how many**. Lines: the same field, showing what its lines count, typed
  over at will. Panels & fillers has two, finished panels and fillers. Folded, a
  group says its number and its amount.
- The room's **Quantities, printed** section goes. One line takes its place: what
  the customer reads.
- ⚠ **Each group its own number.** A room may have two Cabinets groups (main,
  island), each with its finish and amount. Kept in the room's `quantities` under the
  GROUP'S id, which the database already takes for any group (`c_…`), so no document
  change; the room prints their sum. A number typed before this, under the room's
  kind, goes to its one group; in a room of two it stands until either is typed.
- Decorative doors: under a Cabinets group's More options. What prints does not
  change, so nothing sent changes.
- Before sending still holds each priced Cabinets group with no number, and opens it.

**2. A discount: three fields.** Tag / name, Flat amount off, or Percent off, all
shown. ⚠ It starts EMPTY (it started at 10%); typing in one clears the other. In a
room of two door styles priced by lines, Applies to stays.
- **The whole-estimate discount too** (a Manager's own): it was a name and a percent.
  `discounts.manual` gains `kind` and `cents`; one without them is a percent. A flat
  amount comes off after the groups' discounts, never more than what is left, its tax
  part in proportion, as the percent's. Still never with a promotion.
- A half-filled one saves with the draft; Before sending holds it (*name it*, *it
  takes nothing off*). Today the save itself is refused.
- ⚠ The database's version-4 check asks version 3's for this part, and that one wants
  a percent of 1 or more: version 4 checks it itself (the migration).
- Managers only, as now.

**3. Lit buttons.** Garrett's rule: *a next step, or to save or send content.*
- **Terracotta, filled** (`#e08a62`, dark words): the next step, or sends. **Green,
  filled** (`#86c873`): saves or creates. An ordinary action keeps its outline.
  Measured on today's: words 2.8 to 1 against their own fill, 1.5 when disabled.
- ⚠ **Send estimate is never greyed for something missing.** Pressed, it lists what
  is missing, each opening its field. Archived, canceled, held by an accepted one,
  read-only: it says why, where a hover tip said it.
- **First, Estimates and the custom quote's own pages** — terracotta: Send, Send
  again, New estimate, Add room, Mark as sent, Revise, Make a revised copy, Take
  over, Claim, the move to the next stage, New custom job. Green: Save & Create, Save
  on Estimate settings, specs, notes, the order's details and receipts, Replace. ⚠ A
  custom quote opens in the window EVERY order opens in, so its Save, Claim and
  next-stage buttons are lit for every order.
- **Not the order lists' rows** (a Claim on nearly every one), nor the bulk bar.
- Kept in one place, `components/pill` — the hand-written ones on these pages move
  to it.

**4. Save & Create, and Link.**
- ⚠ **Why it took two tries (reproduced in Chrome on the live code,
  `tests/two_attempts.py`):** an action first saves what is typed (`flush`), and
  `save` answers "no" at once while the autosave is still under way — several seconds,
  when it asks Shopify who the customer is. Create asked its question and then
  stopped, with no word. **Send, Mark as sent, Duplicate, Link, Download and Print do
  the same.** `flush` waits for the save under way, saves what is left, and every
  action that cannot go on says why.
- **Save & Create Custom Quote**, green: one press, no browser question. It says
  *Saving…*, then *Creating…*. With no customer's name, it goes to that field.
- **Link to Custom Quote**, beside it: a window with one search, opened on this
  customer's own quotes (by email, else phone, else name). Each shows its rooms and
  its estimate. Linking imports as Link & import does.

**5. ⚠ One custom quote, one estimate number; its versions stack.**
- **The quote has an estimate already** — linking, or New estimate on the quote:
  *"An estimate already exists. Would you like to replace it?"*, with its number,
  status and amount. **Replace** or **Go back**; never both kept.
- **Replace:** this draft becomes the next revision of THAT number. Its own number is
  let go, never used again, and both trails say so. From New estimate on the quote,
  the next revision is made from the quote's rooms.
- **Whatever it was, it stays, for the team to open:**
  - *sent, viewed, declined, expired or canceled* — as it is. The customer keeps it
    until the new one is sent; then its link says outdated (§6.39);
  - *an unsent draft* — kept as it was, read-only, "Replaced, never sent". ⚠ This is
    READ, not stored: a draft with a later revision. Should a Manager delete the later
    one, it is the draft again;
  - *accepted* — accepted is final (§6.38): the same window asks why it is canceled,
    and does both in one step, or neither. The acceptance's record is kept;
  - *archived* — counted, and restored by it.
- **Refused, in words:** someone else has its draft open; it changed since the window
  opened; this estimate was itself sent already (it keeps its number); its measuring
  credit is another booking's.
- **One function, `estimate_replace`**, holds both estimates, the lower number first.
  `estimate_link` and `estimate_create` refuse a second number on a quote, so two
  people at once cannot make two. `estimate_save`, `_lease` and `_mark_sent` refuse a
  draft that is not the latest.
- **Duplicate** starts with no quote: linking it asks the same question.
- A quote with two numbers from before keeps both; Replace takes the one the quote
  shows (its chip).
- **On the custom quote:** the draft in progress, what the customer has, then the
  older versions, open to see; each opens, each sent one with its kept PDF.

**6. The outlines — OPEN, his to choose.** Found measuring the buttons: twelve shades
the screens ask for (`border-white/12`, `/14`, `border-cream/18`, `bg-white/4`, `/8`,
`/12`…; 157 uses) are not in Tailwind's opacity scale, so they were NEVER BUILT. An
outline falls to the browser's near-white, and a pressed choice, the current page in
the menu and a hover show no fill. The fix is eight steps in `tailwind.config.ts` and
no screen's file. ⚠ It changes the look of the whole OMS: he was shown the same
screens both ways. Not built unless he says so.

**7. The email in spam: Yahoo's own judgment, not the setup.**
- **The setup is right**, by the message's own headers at Yahoo: DKIM passed for
  `jkcabinets2you.com`, SPF passed, DMARC passed. Help Scout's two DKIM records are
  in GoDaddy (⚠ this corrects 2026-10-06's note that they were needed). **The same
  email to Gmail reached the inbox.**
- **What can be bettered:** its logo and photo load from Shopify's CDN, in an email
  Shopify did not send — a known mark of a scam, and the one point against our own
  part in SpamAssassin. Both go to `estimates.jkcabinets2you.com/mail/…`, files of the
  app; `CUSTOMER_FILES` lets those two through and nothing else. Emails sent before
  keep Shopify's.
- His Yahoo inbox had several near-identical tests in four days, and the address in
  the link was three days old. ⚠ No promise that the pictures alone settle it: the
  next send to Yahoo is the test.

**The build:** one migration, run before the deploy (`estimate_replace`; the guards;
version 4's own check of the whole-estimate discount), then one deploy. The running
code must work between the two; a second number on a quote is refused there, in the
OMS's plain refusal. ⚠ Rolled back after a flat whole-estimate discount is used, the
older code would read it as nothing off: say so in the chain's notes.

**Its proof:** the two attempts, before and after, in Chrome; every action pressed
during a save; Replace against each state above, twice, and by two people at once;
nothing lost of the draft that moves; the number let go never used; the credit
claimed once; each group's number and the room's sum; every estimate stored before,
its PDF the same to the picture; both discounts, flat and percent, to the cent; a
member who is not a Manager; the lit buttons read for contrast; the two pictures on
the customer's host and nothing else there.

**Read whole for it:** the builder and its cards (`EstimateBuilder`, `CustomerCard`,
`RoomsEditor`, `RoomQuantities`, `GroupDiscounts`, `SidePanels`, `SendDialog`,
`CancelDialog`, `ui`, `inputs`), `pill`, `JobEstimatesPanel`, `EstimateChip`,
`NewEstimate`, `EstimatesClient`; the estimate routes but `send`, `pdf`, `links`,
`history`, `options`, `customer` and `settings`; `createCustomJob`; `estimateDoc`,
`_Math`, `_Quantities`, `_Revisions`, `_Standing`, `_Checklist`, `_View`, `_Timeline`,
`_Server`, `_Email`, `customerHost`; every live function it remakes. ⚠ **Before the
code, still to read whole:** `estimateSend`, `estimatePdf`, `estimateContact`, the
`send` route, `OrderModal`, `NextActionPanel`, `NewOrderModal`, `CustomSpecsPanel`,
`OrdersHubClient`.

**After it:** item 22's Import A.

### 6.44 Item 18, part 1d — one custom quote, one estimate number; quantity in the group; a discount's three fields; lit buttons: AS BUILT, migrated, deployed, LIVE (2026-12-22)

Built to §6.43. What the system does now is OMS-STATE's "Estimates — part 1d, one
number" and §1's pills; this is the record. Garrett saw pictures of the real screens,
on made-up customers, before the deploy: *"Looks perfect"*.

**His answers since the design:** the outlines (point 6): *"b"* — softer, the whole
OMS. And the colours, from boards 8 to 10: *"Green for all progress and saves and
terracotta for all cancel and delete functions if that makes sense."* ⚠ **That
supersedes point 3's terracotta for the next step** (and board 12's drawing of it).

- **The migration** (`2026-12-22-estimates-one-number.sql`, sha256 `add8c662…`; run before
  the deploy). Four functions new (`estimate_replace`, `estimate_of_job`,
  `estimate_later_revision`, `estimate_seen`), none gone, every signature and grant
  kept, no table, column, trigger or row changed. Remade: version 4's check,
  `estimate_create`, `_link`, `_save`, `_lease`, `_mark_sent`, `_delete_draft`, and for
  the fault below `_cancel`, `_decide`, `_archive`.
- **The code** — 5 files new (`LinkDialog`, `ReplaceDialog`, the two pictures, the
  migration), 50 changed. Not among them: the customer's page and its answers, the
  PDF, what the customer reads, the terms, sending.
- **Where the build went past the design:**
  - ⚠ **A fault in the live database, found proving Replace.** Canceling an accepted
    estimate, taking a Mark accepted back to sent, or archiving it, in the same instant
    as its quote changed stage or its follow-up was marked done, stopped one of the two
    with a database error — each waited for the other; nothing was half done. Those
    functions held the estimate `for update`, which kept out even the stage's own line
    on its trail. `for no key update` now.
  - ⚠ **A replaced draft's measuring credit.** Its credit is free for another estimate
    while it is replaced. Should it be the draft again, it claims it again as it is
    sent, or is not sent.
  - **The colours reach further than the design's pages**, by his rule: the order
    lists' step buttons (Claim, Submit order, the next stage) are a green tint, New
    custom job on the dashboard, Create claim and Record the claim lit green, the bulk
    bar's and Team's Delete terracotta. A terracotta tint there now read as a cancel.
  - **On a phone, an order's buttons go under its name**: the claim covered the name
    (live before this).
  - **A canceled estimate with its copy in progress** is under Older versions: the
    customer has nothing.
  - The quote's two panels had one React key: each its own now.
- **The proof** (`prove_1f.py`, `proof_1f.txt`, `proof_one_number_migration.txt`; none
  failed): the migration's own 52 checks (twice, nothing changed to the byte; a
  failure at the very last write undone whole; twenty-two races, nearly all of 25 rounds: two
  replaces, two links, a make and a link, a save as it moves, the customer accepting as
  it is replaced, a stage move); Replace by the routes against twelve states of the
  quote's estimate, with who and when it is refused, and its credit (109); the new
  windows and the stack (44); 30 of the pure parts; and every suite of Deploy
  2 carried forward (89, 32, 34, 101, 62). ⚠ **6,000 documents as the
  database holds them: totals, rows, quantities and the customer's view the same by the
  live code and the new. The 17 estimates stored before, in three formats, as sent
  before Deploy 2 and since: 102 PDFs, 170 pages, the text and the picture the same.**
  **Between the migration and the deploy**, the live code on the migrated database: its
  own suites, all but the one step that makes a second estimate on a quote. The
  typecheck with an error planted in each of 51 files. **25 faults planted, each
  caught.** `next build` served: both hosts (64, the two pictures and nothing else of
  the app's files); Chrome (36 and 44): every action pressed while a save was
  under way, each window at a computer and a phone, thirteen main pages, and every lit
  button's words read for contrast, 4.7 to 1 or better.
- ⚠ **The two attempts, before and after, in Chrome:** the live code, Create pressed
  while the page said Saving…: *"message none; linked: no"*, and a second press made it.
  This one: one press.
- **The chain:** as Deploy 2's; it names any quote with two numbers from before.
- **Deployed and LIVE:** *"Item 18 part 1d: one estimate number for each custom quote;
  lit buttons (2026-12-22)"* — its hash: `git log -2`.
- ⚠ **Rolled back** after either is used: Deploy 2's code reads a flat discount on the
  whole estimate as nothing off, and a number typed in a group as missing. The
  documents are whole; come forward again rather than save over them. Its database
  functions stay either way.
- **The live look:** to do — an estimate made and linked in one press; Replace over a
  sent one, and the older version opened from its quote; the next email to Yahoo, its
  pictures from our own host, as the test of §6.43 point 7. Still open from Deploy 2: an
  acceptance, a cancel with a revised copy, JK-EST-1003 unchanged; and the default
  **Your next step** (§6.42).
- **Next: item 22, Import A** (§6.40, §6.41 B). Needed from Garrett for it: a Cabinet
  List with a quantity of 2, and its quote; whether March 2025 is Waypoint's current
  list, or its prices as Excel; one job already priced from Waypoint.
- **The harness** (`harness-2026-12-22d.tar.gz`, its sha256 in `harness-2026-12-22d_tar_gz.sha256`, handed
  over together): `prove_1f.py`, `prove_one_number_migration.py`, `mk_1f*.py`,
  `tests/est1f_*`, `e3_serve.sh`, `e3_browser.sh`, `est1f_pdfs.sh`,
  `chain_1d_one_number/`; the PostgREST stand-in answers searches, the order lists and
  a kept file.

**The 2026-12-22 lessons (item 18, one number):**
- **Race the new thing against everything that touches the same rows**, not only
  against itself. Two replaces at once were right the first time; a replace beside a
  stage move found a fault that had been live for a day.
- **An action that cannot go on must say so.** Create, Send, Link and four more each
  returned without a word while a save was under way. No error was ever logged, because
  nothing had failed.
- **A colour is a rule once it means something.** When terracotta came to mean cancel,
  every place it still meant "next" became wrong, on pages nobody had asked about.

### 6.45 Item 22, Import A — Manufacturers & Spec Books: AS BUILT, migrated, deployed, LIVE (2026-12-22)

Built to §6.40 as amended by §6.41 B, and to the agreed screen (canvas board 2). What
the system does now is OMS-STATE's "Manufacturers & Spec Books"; this is the record.
Garrett saw seven pictures of the real page, with the real March 2025 book in it, before
the deploy: *"All pictures look perfect. And yes, all of these are up to date"* — so the
March 2025 Waypoint book is the current one, and Superior's and Primary's with it.

- **The migration** (`2026-12-23-spec-books.sql`, sha256 `cfd47e7a…`; run before the
  deploy). Seven tables new, RLS on, no policy; eighteen functions, all `catalog_…`; the
  private bucket `spec-books`. Remade: version 4's check of an estimate's document and an
  offer's manufacturers, both only to take an ADDED manufacturer. No row changed.
- **The code** — 24 files new, 14 changed. Not among them: the customer's page and
  its answers, the PDF, the email, the packages.
- **Where the build differs from the design:**
  - **An item's prices are one list on its row**, in its table's column order, not a row
    for each price. `catalog_prices` was not made.
  - **Not made yet, with Import B that fills and uses them:** `catalog_2020_groups`,
    `catalog_styles`, `catalog_options`, `catalog_matches`, and so the tabs Door styles
    and finishes, Modifications and 2020 matches. Garrett was told.
  - **A manufacturer has books, a book its editions.** One manufacturer can have two
    books in use at once.
  - **A published edition can be taken out of use** (terracotta, asked), for one
    published by mistake: kept whole, and the one before it is in use again.
  - **The Waypoint reader goes by WHERE an amount stands on the page**, not by counting:
    the one row with no code (P-60) has its prices one column to the left, and counting
    would have priced it a series too low.
  - **What each heading's items count as** (cabinet, panel, filler…) is guessed from the
    heading's words, and an admin changes it for the heading while it is a draft.
  - ⚠ **Price Studio's rounding, exactly:** cost and surcharge to the nearest cent, then
    never below the exact amount before .99. 40,000 random prices the same as its engine.
- **An added manufacturer on an estimate:** its name goes in the document (`maker_other`),
  so what was sent keeps the name it was sent with. ⚠ The words typed under **Other**,
  when they are an added manufacturer's name, become that manufacturer at the save. An
  offer counts one only when it is ticked.
- ⚠ **A fault live before this, fixed:** in **Add a finish**, the Manufacturer list was
  cut off by its own window — two of the names showing, the rest found by scrolling. A
  list in a window is laid over it now (`Combo` in `app/estimates/ui.tsx`).
- **The proof** (`prove_ia.py`, `proof_ia.txt`, `proof_spec_books_migration.txt`; none
  failed): the migration's own 21 checks (twice; not a byte of the tables there were
  changed; 8,932 documents judged the same by the old check and the new but for an added
  manufacturer; four people at once saving a pricing, keeping a file, publishing); ⚠
  **every price of the book by two readers that share nothing: all 2,885 rows the other
  took the same, and the three it could not take flagged**; the parts alone (28); the
  routes with the real book (55); the estimates' own suites as they were; today's code on
  the migrated database; 6,000 documents and 102 PDFs the same as before; no page or
  route outside `/admin/spec-books` reaches a cost, followed through its imports; the
  typecheck with an error planted in each of 37 files; **26 faults planted, each
  caught**; `next build` served, Chrome (34): the 35.9 MB book read in about five
  seconds, sent to storage under the page's own security policy, reviewed, published.
- **The chain:** as part 1d's; before anything is changed it reads the new tables and the
  bucket, and asks storage for an address and whether it takes a file from our page.
- **Deployed and LIVE:** *"Item 22, Import A: Manufacturers & Spec Books (2026-12-22)"* —
  its hash: `git log -2`.
- ⚠ **Rolled back** after an added manufacturer is on an estimate or an offer: the code
  before this cannot open that estimate, or count that offer. The documents are whole;
  come forward again. Nothing else of this reaches the code before it.
- **The live look:** to do — the book uploaded (⚠ the one step the sandbox could not
  prove: production's own storage), its 21 rows answered, Waypoint's multiplier and
  markup, Publish from a date.
- **Next: Import B** — Import from 2020 (§6.40). Needed from Garrett for it: a 2020
  Cabinet List with a quantity of 2, and its quote; whether an export is one file for a
  room or for the house; one job already priced from Waypoint. For Superior: Supabase's
  file size limit raised from 50 MB to 100 MB (its book is 71.5 MB).
- **The harness** (`harness-2026-12-22e.tar.gz`, its sha256 in `harness-2026-12-22e_tar_gz.sha256`, handed
  over together): `prove_ia.py`, `prove_spec_books_migration.py`, `tests/ia_*`,
  `ia_serve.sh`, `ia_browser.sh`, `mk_e4_0.sh`, `chain_import_a/`; storage in both
  stand-ins, and the database's over https, so the page's security policy is in force.

**The 2026-12-22 lessons (item 22, Import A):**
- **Look at the picture as well as the check.** On a phone, Save pricing ran past its
  card with every check green: the check asked whether the PAGE scrolled sideways. The
  cut-off manufacturer list was found the same way, in a picture taken for something else.
- **A second reader is worth more than a second look.** Two programs that share no code
  agreed on every price; where they differed, the book was wrong.

### 6.46 Item 22, Cabinet Pricing and Import 2020 Design: the scope changed, designed, decided and AS BUILT (2026-12-23)

**The scope changed.** Import B's matching against each maker's own book had grown to
reading 2020's catalog ZIPs, the PDF books' prices and reconciling the two. Garrett,
2026-12-23: *"After thinking through this further, I believe we are overcomplicating the
original objective… The ultimate goal is for a designer to finish a design in 2020, export
a CSV, upload it to the OMS and have a fully populated estimate ready for review within
seconds."* 2020 already prints the maker's list price on every line. So: list × multiplier
= dealer cost; × (1 + markup) = customer price; and nothing else is needed.

⚠ **PAUSED, AND KEPT** (*"Preserve the work already completed in case we need it later"*):
- the price books' page, live since §6.45: works at `/admin/spec-books`, linked from
  nowhere, read by no estimate;
- the catalog ZIP importer, the PDF prices and their reconciliation: built in part, never
  deployed. In the harness: `catalog_paused/catalog_import.patch` (over Import A's tree),
  its reader, its tests (`cat_*`) and what was learned of 2020's own files. ⚠ §6.40's
  Import B and C are superseded by this section.

**The design** (canvas *"Cabinet Pricing and 2020 import"*, six slides, 2026-12-23) was
approved — *"I approve the direction with the following adjustments and clarifications"* —
and these are in the build, his words where they decide something:

1. **Cabinet Pricing:** *"only authorized managers can access and modify these settings."*
2. **The numbers:** line items match the CSV's numbering, 1, 1.1, 1.2; *"Please preserve the
   original numbering even when an item is excluded. This should apply to the import
   preview, estimate builder and customer-facing Itemized estimate."*
3. **The three answers:** No charge — in the estimate at $0.00. Type a price — the LIST
   price, the usual pricing on it. Leave out — *"Completely exclude the item from the
   estimate, including its pricing, quantities and customer-facing documentation"*, and
   kept in the import history. Remember: for the maker, the catalog and the code, at $0.00
   only; *"If a future export includes an actual price, that price should take
   precedence."* Managers review and remove what is remembered.
4. **A wrong file:** the design let a Manager use an invalid price group; he took that out:
   *"The potential pricing discrepancy is too significant. The designer should correct the
   issue in 2020 and export the file again."* $99,999: availability confirmed and a price
   typed, or left out.
5. **Modifications:** under their cabinet; each with its number, words, quantity and
   pricing for the team; on the Itemized estimate one price on the cabinet and *"Included"*
   beside each. *"Modifications should never increase the cabinet count or be charged
   twice."* Panels, fillers, moldings and accessories exported on their own stay their own
   items. *"The other customer-facing estimate formats should remain unchanged."*
6. **Revised designs and recalculating:** *"Approved as shown."* Sent and accepted stay as
   §6.38 has them.
7. **Who sees what:** cost, multiplier, markup, gross profit, margin and the pricing page —
   Estimates Managers. List and customer prices — anyone with Estimates. The customer —
   their prices.
8. **Rounding:** *"I'm okay with rounding up… rounding up to the nearest cent to make sure
   everything add up correctly if someone manually add its."* And: *"since 2020 exports
   extended line pricing, ensure quantities are never multiplied against the imported line
   total a second time."*
9. Added while it was built: *"Make the item groups in the estimate builder expandable and
   collapsible… collapse all modifications for a clean overview, then expand individual
   cabinets when checking details against 2020."*

**The two one-cent differences he found on the slides:** 21,101.55 and 4,396.39 were each
line's cost rounded to the nearest cent, then added. A catalog's cost is now its list total
× the multiplier, rounded up once: 21,101.56 and 4,396.40, what a calculator gives.

**What 2020's file holds** — six real exports, all 238 lines read by hand and by two
readers: Waypoint ×2 and his first sample, Superior ×2, Primary; every catalog's own count
met. ⚠ The price is the LINE's (RO-L 330, 660, 990 for 1, 2, 3; BTK8 129 for 3). One export
can hold two catalogs, numbered through, each with its own price group: the same catalog
loaded twice in 2020 to draw two door styles (`…A`, `…B`). Two of the six were wrong and
looked right: Waypoint with every price $0.00, and Superior at "PRice1 N/A" — $15,494 for
21 cabinets that are $22,507 at their real group. ⚠ A file may name
its door (Superior, Primary) or its door and finish (Waypoint), or neither: what it leaves
out is typed in the preview.

**AS BUILT** — what the system does is OMS-STATE's "Cabinet Pricing, and Import 2020
Design"; this is the record.

- **The migration** (`2026-12-24-cabinet-pricing.sql`, sha256 `ded188a5…`; run before the
  deploy). Five tables new, RLS on, no policy; seven functions new; remade: version 4's
  check of an estimate's document, to take a 2020 line. No row that was there changed. It
  makes three lines — Waypoint (WPT), Superior (SCUS), Primary (PK) — with whatever
  multiplier and markup were saved on the price books' page, or none: then inactive.
- **The code** — 18 files new, 16 changed (the two docs among them).
- ⚠ **Estimates Managers without an admin's rights open Cabinet Pricing** from the sidebar:
  the page is not under `/admin`, where `proxy.ts` lets only admins in.
- **Beyond the slides:** a revised design asks about a price a Manager changed on the old
  one; "Add room" is the outline beside "Import 2020 design", as on slide 5; a new room's
  groups are in order, cabinets first; the Itemized PDF prints a modification's quantity
  only where it is not its cabinet's.
- **The proof** (`prove_csv.sh`, `proof_csv.txt`,
  `proof_cabinet_pricing_migration.txt`; none failed): the migration on the box's database
  with estimates in it (7 checks: twice, not a byte of 33 tables changed, every stored
  document judged as before, what a browser's key may touch: nothing); the parts alone
  (76), the six files against a second reader and exact fractions; ⚠ **one figure on
  every screen** — the preview's, the builder's, the record's, and the printed lines added
  up — for three real files; the routes (52): ⚠ no cost, multiplier or markup in any
  answer to a member or to the customers' address, in the PDF or in the email; the
  estimates' own suites as they were, on this code and on the code before it over the new
  tables; 102 PDFs of earlier estimates the same to the byte; the typecheck; **16
  faults planted, each caught**; `next build` served, Chrome (50), desktop, tablet and
  phone.
- **The chain:** as Import A's. Before anything is changed it reads the new tables.
- **Deployed:** *"Item 22: Cabinet Pricing, and Import 2020 Design (2026-12-23)"* — its
  hash: `git log -2`.
- ⚠ **Rolled back:** a draft holding a 2020 line opens on the code before this and cannot be
  saved there. The documents are whole; come forward again. A sent one opens as it did,
  without its numbers and with its modifications not listed.
- **The live look:** to do — Waypoint's and Superior's multipliers and markups set on
  Cabinet Pricing; one real design imported, looked over against 2020, revised and
  recalculated; an Itemized PDF.
- **Not made:** 2020 lines straight from a custom job's page; prices for lines added by
  hand (their cost is not known here, and the Managers' card says how many there are).
- **The harness** (`harness-2026-12-23b.tar.gz`, its sha256 in `harness-2026-12-23b_tar_gz.sha256`, handed over
  together): `csv/` (his six files, the customers' names taken out), `tests/csv_*`,
  `csv_plants.py`, `mk_e6_0.sh`, `prove_csv.sh`, `prove_cabinet_pricing_migration.sh`,
  `chain_cabinet_pricing/`, `catalog_paused/`.

**The 2026-12-23 lessons:**
- **Ask what the file already says before building what it could be checked against.** Two
  days went to the makers' own books. 2020 had printed the price on every line.
- **A wrong file can look right.** Only the price group's name gave Superior's away. What
  stops an import is what the file says of itself, never whether its prices look normal.
- **Round once, where it is printed.** Two costs a cent off were found by Garrett with a
  calculator. Every total is a sum of what is printed, or one product rounded once; the
  test adds up the printed page.

### 6.47 Item 22, the 2020 Quote imported: found, decided, AS BUILT (2026-12-23/28)

**Why.** Garrett, on his first live import (JK-EST-1007, 2026-12-23): *"the price is off by
a couple hundred dollars"*, and *"maple map"* for a finish. He sent the same design's Quote
and Cabinet List. All 42 lines of the List are in the Quote at the same price. ⚠ **THE
CABINET LIST LEAVES OUT WHAT IS NOT DRAWN**: scribe molding, a touch-up kit, All Plywood
Construction (10% of the island's cabinets), a sink. $522.76 of customer price here.

**Decided** (his words are in the harness, `q1/decisions_2026-12-23b.txt`): the Quote is the
file, the Cabinet List second with a warning; nearest cent, once a complete line; stop for
everyone when it does not add up; a percentage charge its own line, uncounted; an answer
that makes a percentage wrong is corrected in 2020; other products never at the cabinet
maker's rates; a designer types the selling price, a Manager the cost, and a missing cost is
never $0.00; three choices for an item typed already; Check against a Quote changes nothing;
a revised design at the estimate's own rates; a Manager's price changed by a Manager only,
reviewed before sending. Two deploys: this one is everything that touches a price. He
reviewed 12 screens (2026-12-24), asked for changes, saw 11 again and approved them
(2026-12-28).

**AS BUILT** — what the system does is OMS-STATE's "The 2020 Quote"; this is the record.

- **The migration** (`2026-12-24-quote-import.sql`, sha256 `2920e131…`; run before the deploy):
  `estimate_imports.report`, `estimate_import_lines.amount_cents` and three more answers, the
  table `estimate_line_costs`, two functions remade (`estimate_design_save`,
  `estimate_doc_problem_v4`). No row that was there changed (`proof_quote_migration.txt`).
- **The code** — 2 files new, 25 changed (the two docs among them).
- ⚠ **A FAULT THAT WAS LIVE, FIXED HERE** (found 2026-12-24): `sameSource` compared a line with
  its saved self as text. The database keeps fields in its own order, so an estimate with a
  Shopify price was refused on a later day (422 `catalogue_price`), and a designer's save
  after a Manager changed such a price (403). Proof on the code before: `tests/order_probe.ts`.
- **Dealer cost** is rounded up once for the whole design, no longer once a catalog: his
  28,320.20 × 0.388 = 10,988.24, where two catalogs rounded apart gave .25.
- **The proof** (`prove_quote.sh`, `proof_quote_2026-12-28.txt`; none failed): his Quote and
  List to the cent; the parts alone (77 new checks), the routes (45 new), every
  earlier suite as it was, on this code and on the live code over the new tables; 102 PDFs of
  earlier estimates the same to the byte; the typecheck; **30 faults planted, each
  caught**; Chrome (61 new, 44 as before), with an estimate made by the live code to
  stand for JK-EST-1007.
- **Deployed:** *"Item 22: the 2020 Quote imported, and dealer costs (2026-12-28)"* — its hash:
  `git log -2`.
- ⚠ **ROLLED BACK** (tested: `tests/roll_a.ts`, `roll_b.ts`): `kamal rollback` to *"Item 22:
  Cabinet Pricing, and Import 2020 Design (2026-12-23)"*. The migration STAYS; the older code
  works on it. Every estimate opens and saves, a kept PDF and a stored total do not move. But
  the older code knows neither a line's whole amount nor a review: ⚠ an estimate made from a
  Quote reads a few cents differently there (3¢ on his), and **a draft SAVED there loses its
  Manager reviews, so it could be sent**. Until it comes forward again, no draft made from a
  Quote is edited or sent; one that was is imported again.
- **The harness** (`harness-2026-12-28.tar.gz`, its sha256 in `harness-2026-12-28_tar_gz.sha256`, handed over
  together): `csv/quote1*.csv`, `csv/quote_superior.csv` (the customers' names taken out),
  `tests/quote_*`, `tests/roll_*`, `tests/sup_*`, `*_box` tests for the code before,
  `prove_quote.sh`, `prove_quote_migration.sh`, `quote_plants.py`, `chain_quote_import/`.

⚠ **SUPERIOR'S FIRST REAL QUOTE** (Garrett, 2026-12-28; 104 lines, three catalogs, $54,861.82).
Every line is read, and every item drawn has the price its Cabinet List has, which was matched
to Superior's own list on 2026-12-23: ✅ **a Superior Quote prints LIST prices.** ⚠ **THIS BUILD
STOPS IT**, adding nothing: 2020 adds up a subtotal before rounding its lines, and Superior's
square-foot panels have cents, so "Cabinets subtotal" prints 2¢ under its own lines (7,552.87;
7,552.89), while each catalog's total and the Quote's match to the cent. Also found:
- "Black Walnut PROMO", 1,132.93, is 15% of its catalog with no "%" in its words, so an answer
  that makes it wrong is not held. Its Cabinet List leaves it out: $776.79 of customer price;
- a size in the code leaves "- " before the words ("- Wall 2 Door");
- eleven more $0.00 lines that only say how the cabinets are made (standard front, dovetail
  drawer, maple print) are each asked about; the finish is one of them ("Accessible Beige
  5-Piece", "Spice on Black Walnut").

**Proposed to him, WAITING FOR HIS WORD, not in this build** (tried on a copy: the harness's
`superior_trial.patch`; the kitchen then reads whole, 29 cabinets, $36,947.45 before the
sink): a subtotal alone may be off by half a cent for each of its lines that has cents, where
every total matches; a percentage known by its arithmetic too; "- " taken off; those $0.00
lines in the history; the finish filled in. ⚠ Until then: no Superior Quote, and a Superior
Cabinet List is checked for a promo or an upcharge by hand. (✅ Decided and built the same
day: §6.48.)

**After it:** the second deploy (To be determined for a finish or door style, how a finish is
shown, modifications' words, a blank description, counts after a revised import, remembered
answers for Managers); a Primary Quote to try; later, a Missing Costs mark on the Estimates
list for Managers.

**The 2026-12-28 lessons:**
- **A file's own total is what it is held to, and a file can round its own subtotal
  otherwise.** The first maker's prices were all in whole dollars and hid it.
- **A rule learned from one maker's words ("%") is checked against the next maker's file
  before it is relied on.**

### 6.48 Item 22, the catalogs chosen, and Superior's Quote: found, decided, AS BUILT (2026-12-28)

**Why.** Garrett, the day §6.47 went live: *"Couldn't make any changes and didn't actually
show any lines … when submitting a superior kitchen csv"*; *"Picked up the Blanco catalog.
When importing, have a first popup of the catalogs included and have you check which you
would like to include"*; *"The questions just show Line?"*.

**Found.** (1) Superior's Quote was stopped by 2¢ of 2020's own rounding (§6.47). (2) His
TEST.csv is 2020's OTHER layout of the Quote: "Section Name:" over the sink and a line of its
features under it. The reader took both for items it could not read: nothing was missing.

**Decided** (Garrett, 2026-12-28, on the pictures):
- ⚠ **the rounding, with his four conditions:** half a cent for each contributing line of
  that subtotal; the catalog's total and the Quote's exact; nothing missing or unreadable
  passed over; the difference kept in the history;
- informational $0.00 charges in the history only, ⚠ *"legitimate included modifications,
  accessories and construction upgrades remain visible when they are part of the customer's
  selections"*;
- Superior's finish filled in from the Quote, staff may correct it;
- *"Island – Black Walnut Finish Upgrade"*, 2020's own words kept inside.

**Checked for him:** Superior's prices against Superior's own 2020 catalog (his zip,
SCUS261, version 37, the version the Quote names), read on his computer. All 79 priced lines
($53,886.82) are its list prices at groups 36 and 55, the two its own rules give Arizona in
MDF 5-piece and Black Walnut; seven panels are priced by the square foot ($117.00, $37.00),
to the cent. ⚠ **"Black Walnut PROMO" IS A CHARGE, NOT A DISCOUNT:** 15% of the cabinets,
where "Black Walnut" is 35%. When Superior ends it, a design exported again costs more:
$2,643.50 of list here in place of $1,132.93. (Its "Premium Promo" finishes do take 20% off;
none has been met in a Quote. One would be asked about, not added.)

**AS BUILT** — what it does is OMS-STATE's "The 2020 Quote". 0 files new, 13 changed
(this one among them). ⚠ **NO MIGRATION:** a catalog not chosen is in
`estimate_imports.sections[].skipped`, the notes in `sections[].notes`.
- **Deployed:** *"Item 22: catalogs chosen first, and Superior's Quote (2026-12-28)"* — its
  hash: `git log -2`.
- **The proof** (none failed): the parts 114 checks, the routes 63, Chrome 82 and 44, every
  earlier suite as it was; 102 PDFs of earlier estimates the same to the byte; **42
  faults planted, each caught**.
- ✅ **ROLLED BACK** (tested, `roll48.sh`): `kamal rollback` to *"Item 22: the 2020 Quote
  imported, and dealer costs (2026-12-28)"*. Estimates made here open, save, price again and
  print the same there; no cent moves. The older code asks for every catalog again.
- **The harness** (`harness-2026-12-28b.tar.gz`): `csv/quote1_sections.csv` (his TEST.csv, the name
  taken out), `chain_catalogs/`, and the tests above.

**The 2026-12-28 lessons, second part:**
- **One report has more than one layout.** The first file that broke the reader was the same
  kitchen printed another way.
- **A question that cannot say what it is about is a fault in the reader**, not a question.

### 6.49 Item 22, Room → Group → category: THE DESIGN AS AGREED (2026-12-28), built, PAUSED

⚠ **BUILT AND PROVED 2026-12-28, THEN PAUSED for the rebrand; not deployed.** Where its code is
and how to take it up again: `SESSION-HANDOFF-2026-12-31.md` §2.

Garrett: *"Rooms should be categorized and organized better … (Room->Applies to (Change this
to Group: Example would be "Island" so the room =Kitchen--> Group= island )->) -> then the
categories"*. Shown to him as a clickable picture (Design artifact "Rooms, groups and
categories"), approved the same day with his notes. ⚠ **He sees the finished screens before
any deploy.**

1. **A GROUP IS A ROOM'S FINISH ROW**, "Applies to" renamed "Group": its own name (chosen, or
   typed: Coffee bar, Butler's pantry), manufacturer, door style, finish, subtotal and
   categories. Groups are added, renamed and removed by designers.
2. **A CATEGORY BELONGS TO ONE GROUP** by its `finish_id`, whichever way it is priced; its
   lines carry the same. None: **Whole room** — the sink, hardware for the room, other shared
   items — last, and shown only when it holds something. Order: Cabinets, Panels & fillers,
   Molding & trim, Hardware, Accessories, Other.
3. **The import** lays each catalog in its group, a category for each kind; another product in
   the whole room, a sink under "Sink". Its screens say Group.
4. **DRAFTS ARE SORTED WHEN OPENED**, every price as it was: a category of two groups becomes
   one for each. ⚠ One whose discount covers two groups stays whole, under Whole room. A
   number typed for it becomes the room's. An estimate already sent is not touched.
5. **MOVING A LINE** to another group takes everything numbered under it. ⚠ Before it moves,
   the designer is told what it changes: the estimate's total (a discount on one group, an
   offer by manufacturer), another manufacturer, door style or finish than the group's, and a
   charge 2020 worked out from the cabinets it leaves, which stays as 2020 had it.
6. **THE ITEMIZED ESTIMATE, PDF and page, in the same order**, each group with its subtotal,
   2020's numbers and the indented modifications. ⚠ Category summary and Room totals as they
   are, to the byte. ⚠ Sent and accepted estimates print exactly as they were issued: the new
   order is only for a document that says it is `grouped`.
7. **A migration** (one function, `estimate_doc_problem_v4`): 12 categories a room becomes 60.

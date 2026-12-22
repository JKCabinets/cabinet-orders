# SESSION HANDOFF — 2026-09-15

⚠ **SUCCEEDED 2026-10-13 by `docs/SESSION-HANDOFF-2026-10-13.md`; since 2026-11-03 START AT `docs/SESSION-HANDOFF-2026-11-03.md`.**
This file stays as the detailed record: items 0–47, the decisions and the
process lessons are still true wherever that file does not say otherwise. Its
Open list CONTINUES there, re-sorted.

Covers work from 2026-09-09 through 2026-09-30. Where a date is given below
it is the date of the **decision**, taken from the commit trail; the
conversation that produced it may have run across a day boundary.

Successor to `docs/SESSION-HANDOFF-2026-09-08.md`.

**Read in this order before touching anything:**

1. `docs/OMS-STATE-2026-08-26.md` — the data model and the flows
2. `docs/OPERATIONS-2026-08-26.md` — the business rules, especially §12 and §13
3. this file

Then pull whole files for whatever you are about to edit. Do not work from
snippets; the last two sessions both lost time to a file that turned out to
differ from the assumption.

---

## The through-line of this session

Nearly everything below is one idea applied in different places: **a rule
should live in exactly one place, and the place should be the one that can
actually enforce it.**

A gate written in the client and again in the server is two gates that are free
to disagree — and they did, twice, on 09-08. A claim displayed in three places
and checked in none is not a feature. A comment describing a foreign-key
constraint that changed is worse than no comment, because someone trusts it.
A check that reports success while doing nothing is the worst of all, because
there is no failure to investigate.

That last one happened **four times today**, and it is the thing to watch for:

- the client gate stricter than its server (a refusal nobody could explain)
- `npx tsc --noEmit | grep` inverting its own exit code, so a failing check
  reported success and the deploy ran anyway
- the Shopify deletion webhook logging `removed` while deleting nothing, twice
- `override_ack` bypassing a gate and writing nothing to the trail

---

## ⚠ The standard: no quick fixes

**Neither the OMS nor the storefront is live.** There is no customer to
inconvenience and no pressure to patch around anything, so the right thing is
always to fix the cause. A workaround shipped now is a workaround that outlives
the reason for it — and this codebase already carries the scars of that: a stage
rule written twice, a dead component left in place for a year, a comment about
foreign keys that was wrong and sent an investigation to the wrong table.

What this means concretely, and what it cost when ignored:

- **Delete dead code, do not leave it unrendered.** `DateEditor` and
  `NextActionCard` were both removed rather than orphaned. A guard whose answer
  is always the same, or a component nobody renders, reads as live to the next
  person.
- **Fix the cause, not the symptom.** The webhook logged `removed` while
  deleting nothing; the fix was error checking on every delete, not special-casing
  SHO-1051.
- **Enforce on the server; the UI follows.** A rule that lives only in a
  component is a rule anyone with the API can ignore. Claims were enforced in
  the route BEFORE the buttons were hidden, deliberately and in that order.
- **Correct stale comments in place.** They cost more than missing ones, because
  they are trusted.
- **Say when something is not done.** Three commits today deliberately left a
  hole open — upload routes ungated until their routes enforced it, attachments
  absent from the realtime publication — because a half-enforced rule that looks
  whole is worse than a stated gap.

If a change seems to need a shortcut, that is the signal to ask rather than take
it.

---

## Pulling files

⚠ **Whole files, always.** Every session that worked from a grep or a snippet
lost time to it — including one that changed a shared signature after auditing
only the callers it happened to hold, and broke the build on a file that was
never pulled.

Garrett runs these from Git Bash on Windows, **not** from an ssh session on the
box. Two commands: check the sizes, then pull.

```bash
cd /c/Users/garre/Downloads
ssh garrett@5.78.220.153 "cd ~/cabinet-orders && wc -l PATH [PATH...]"
ssh garrett@5.78.220.153 "cd ~/cabinet-orders && tar -czf - PATH [PATH...]" > pullN.tar.gz
```

Then extract and **check the line counts against the `wc -l` output** before
reading — a truncated extraction reads like a file with something missing. One
command that does all of it and says so:

```bash
cd /c/Users/garre/Downloads
P="components/OrderModal.tsx lib/data.ts"      # quote bracket paths
ssh garrett@5.78.220.153 "cd ~/cabinet-orders && git log -1 --format='%H %s' && wc -l $P" > pull.remote-wc.txt \
  && ssh garrett@5.78.220.153 "cd ~/cabinet-orders && tar -czf - $P" > pull.tar.gz \
  && mkdir pull && tar -xzf pull.tar.gz -C pull \
  && (cd pull && eval "wc -l $P") > pull.local-wc.txt \
  && echo "PULLED — compare the two wc files"
```

The `git log -1` in the first line matters as much as the counts: it says WHICH
COMMIT the copy is of, and a patch written against a stale copy is the failure
this whole procedure exists to prevent.

⚠ **A grep is not a pull.** On 2026-09-24 a pattern of mine matched
`address_line` inside `address_line1`, reported a field as missing, and the
website team renamed a field on the strength of it. The field had been there all
along.

- **Quote paths containing brackets:** `'app/api/orders/[id]/route.ts'`.
- **Never leave a placeholder** like `YOUR_HOST` in a command. Derive it, or ask.
- **The tarballs land in Downloads, not the repo.** Run from the local shell; a
  redirect typed inside an ssh session writes a broken archive into the repo
  root, where it joins every `kamal deploy` build context.
- **Before changing a shared signature, find every caller ON THE BOX:**
  `git grep -n "functionName(" -- '*.ts' '*.tsx'`. Auditing the files you hold
  is not auditing the callers.

---

## Deploying

Every change goes the same way, and each step exists because a previous one was
skipped.

**1. Verify the script, both ends.** Hashes are computed by whoever wrote the
script, in the same step that published it — never quoted from memory:

```bash
cd /c/Users/garre/Downloads \
  && echo "<sha256>  patch_x.py" | sha256sum -c - \
  && scp patch_x.py garrett@5.78.220.153: \
  && ssh garrett@5.78.220.153 "echo '<sha256>  patch_x.py' | sha256sum -c -"
```

**2. Apply, typecheck, commit, deploy — one chain, `&&` throughout** so a
failure stops it:

```bash
cd ~/cabinet-orders \
  && test -z "$(git status --short)" \
  && python3 ~/patch_x.py . \
  && python3 ~/patch_docs_x.py . \
  && npx tsc --noEmit \
  && git add <the files the patch names> \
  && git diff --cached --stat \
  && git commit -m "..." \
  && git push origin main \
  && kamal deploy 2>&1 | tee kamal-deploy.log
```

⚠ **The scripts write before `tsc` runs.** A failed typecheck leaves the tree
modified; `git checkout -- <files>` is the undo. Do not hand-edit to make it
compile.

⚠ **Never `npx tsc --noEmit 2>&1 | grep "error TS"`.** `grep` exits 1 on no
match, so a clean typecheck looks like a failure and a failing one looks clean.
That inversion deployed a broken commit once already.

**3. Verify the deploy — the image tag IS the commit:**

```bash
cd ~/cabinet-orders \
  && HEAD_FULL=$(git rev-parse HEAD) \
  && git log -1 --format='HEAD %H %s' \
  && docker ps --filter label=service=cabinet-orders --format 'IMAGE {{.Image}}' \
  && docker ps --filter label=service=cabinet-orders --format '{{.Image}}' | grep -qF "$HEAD_FULL" \
  && echo "DEPLOYED" || echo "MISMATCH"
```

**4. Migrations run in Supabase by hand, and are verified by LISTING what they
made.** ⚠ "Success. No rows returned" is what the SQL editor says for a
statement that changed something, a statement that changed nothing, and a SELECT
that matched nothing. On 2026-09-16 a constraint migration reported it and had
added nothing; only the listing query showed that. A migration whose columns the
new code writes runs BEFORE the deploy.

⚠ **Run the deploy inside `tmux`** (`tmux new -As deploy`) if the connection is
unreliable: a dropped ssh session kills `kamal deploy` mid-run and leaves the
deploy lock held (`kamal lock release`).

## What shipped

### 1. The requirement table is the record of which flows Terms 12.3 governs

`lib/requirements.ts` gained a `gates` flag: does the SERVER refuse the
transition without this requirement? Distinct from `clocks`, which only means
an SLA timer runs. The delivery-proof gate now derives from the table on **both**
sides — the PATCH route in `app/api/orders/[id]/route.ts` and
`checkDeliveryProofGate` in `lib/stageGates.ts`, which now takes the row rather
than an id so it can ask.

This is the first slice of the PATCH-gates migration that OMS-STATE §4 lists as
pending. The remaining gates — acknowledgment-or-attachment, production start
date, tracking number — are still hand-written in the route with their own type
lists. Same pattern, one gate at a time, each independently testable.

**⚠ Verify behaviour-preserving changes by enumeration, not by reading.** The
delivery change was checked by enumerating all 23 `(type, stage)` pairs and
diffing the old type-list predicate against the new table-derived one: 22
identical, 1 intentionally different. Do that for the remaining gates too.

### 2. Custom jobs are outside our Terms — and that is why they are exempt

**This is the single most important thing in this document to preserve
verbatim.**

A custom customer signs a contract and a purchase order with their own terms.
Terms 12.3 — the 48-hour reporting window, the conditions precedent, the signed
proof of delivery that evidences them — is a **Shopify-checkout agreement** and
does not reach a custom job. The receipt gate that used to apply to custom was
therefore not merely unnecessary: **it was enforcing the wrong document.**

⚠ The reason matters more than the change. "Custom is exempt because it's
hand-driven" is a reason somebody reinstates the gate against the first time the
process tightens up. "Terms 12.3 does not apply to custom jobs" does not decay
that way. It is recorded on the `custom` block of `lib/requirements.ts`,
in the route comment, in OMS-STATE §3, and in OPERATIONS §13.

OPERATIONS §13 (chargeback evidence) now carries a scope line: the checklist is
built on our Terms, so a custom dispute is answered from the customer's contract
and PO instead. Without it, somebody assembling evidence for a custom dispute
pulls a checklist built for a different agreement and concludes the file is
incomplete.

### 3. "No gates" extends to the UI, not just the routes

Garrett, 2026-09-10: **custom has no gates, period — it is an organisation tool.**

That covers the interface as well as the API. No control may withhold itself
pending a custom job's date, and no copy may say a date unlocks a step. Three
did, all at At cross dock: the row's Confirm Delivery button, the "Awaiting
delivery date" status label, and the card's "Once set, you can confirm delivery
from the stage page". All three now ask the requirement table.

⚠ **A demand nothing enforces is worse than a gate.** There is no refusal to
search for — only a button that never appears.

### 4. The next-action slot

`components/NextActionPanel.tsx` replaces a hand-written branch per gate. The
checklist is generated from `requirementsFor(order)` — the same table the server
gate, `sla.ts` and the work queue read — so the modal and the queue agree by
construction rather than by coincidence. The dead `NextActionCard` in
`OrderModal` (defined once, rendered nowhere) is gone.

Rules the panel follows, each of them load-bearing:

- **Only a `gates` requirement disables the move.** Clock-only requirements are
  listed as outstanding with their field beside them, and the button stays live.
  Disabling on every unmet row would be a client gate stricter than its server.
- **Unknown renders as unmet**, and a gating unknown disables the move. Opposite
  of `lib/attention.ts`, deliberately: a queue that guesses sends somebody to
  redo finished work; a modal that guesses is corrected a second later by the
  person looking at it.
- **Where the field is the action, there is no button.** A tracking number makes
  a group Shipped; a production start date moves a cabinet order out of Entered.
  The server advances on the save.

**⚠ `dateControlsFor` is a different question from `requirementsFor`.** The
first asks "is the date the thing you came here to type", the second asks "is it
required". Conflating them left custom jobs — which require nothing, by
decision — with no date field at all and a prompt stranded below the fold.
`dateControlsFor` resolves the flow from `REQUIREMENTS` itself rather than from
`lib/data`, because **`lib/requirements.ts` deliberately keeps no runtime
dependency on `lib/data`** (see the boot-check comment). A post-condition in the
patch script fails if a third import ever appears.

### 5. Modal layout

Order info split into a 50/50 row: left card is what the order **is** (immutable
facts), right card is what its stages **run on** (the live fields). The right
card is `StageInputsCard`, named for its job and type-aware — "Carrier &
tracking" for hardware and samples, "Production & delivery" for cabinets and
custom. The old section was named after one flow's fields, which is exactly why
`DateEditor` returned null for the two types where the tracking number is the
whole answer.

`DateEditor` is **deleted**, not left unrendered. Its editing moved into the
card. The tracking editor is `TrackingEntry` — the same component the
next-action slot uses — so clearing, advance-on-save, and the re-sync when a
Shopify fulfilment writes underneath stay in one place.

**The button always says "Modify" and is always present.** The old prompts
appeared only while a field was empty, so a date could be entered and never
corrected.

Also: the claim moved into the header chip (it was displayed there as dead grey
text while the Team Member cell showed the same fact and was the only one you
could act on); card text brightness was raised at the shared `LABEL` constant,
since every field name in the modal inherits it.

### 6. The acknowledgment override is logged

`override_ack` was a bare boolean that wrote nothing — no reason, no name, no
activity row. It now takes a reason, refuses an empty one, and writes
`Acknowledgment gate overridden by <name> — <reason>`. Same contract as the
delivery override eight lines below it, which had been doing this correctly all
along.

⚠ The flag also sat **in the gate's condition** (`&& !body.override_ack`), so an
override skipped the check entirely — a row whose acknowledgment was green
recorded a bypass of a check that would have passed. The check runs first now.

### 7. Claims are enforced — server first, everywhere

**`requireOrderClaim(orderId, session, overrides, action?)` in `lib/auth.ts` is
the single answer.** Four routes call it: PATCH, attachment upload, attachment
delete, acknowledgment upload.

    unclaimed          -> allowed. Claiming is how you take a row, and requiring
                          a claim before any edit would make every first touch a
                          two-step on a queue full of unpicked work.
    claimed by you     -> allowed.
    claimed by another -> 409 `claimed_by_other`.
    ...unless admin    -> allowed, AND recorded for the activity trail.

⚠ **THE OVERRIDE REACHES THE TRAIL ONLY IF THE REQUEST SUCCEEDS** (item 12,
2026-09-16). Originally the guard inserted the row itself, so that four callers
would not each have to remember to — but it did so before the caller had
validated anything, and every refusal or failed write after the guard left a
row for an edit that never happened. It now records the override on a
`ClaimOverrideLog`; `withClaimOverrideLog` wraps each route handler and writes
the row on a 2xx. The guard requires the log and only the wrapper can make one,
so the original property holds at compile time. The `action` parameter is still
the verb, so the trail reads "Acknowledgment submitted by … (admin) while
claimed by another member".

⚠ **THE PATCH ROUTE WAS REFACTORED ONTO IT, not left alone.** It held the only
copy. Leaving one hand-written implementation beside three helper callers is
exactly how the client and server gates drifted apart on 09-08.

⚠ **OWNERSHIP RESOLVES THROUGH THE PROJECT.** `orders.claimed_by` is null on
every project-linked row since the claim moved up on 2026-08-25, so a check
reading it raw finds no owner on any Shopify purchase and enforces nothing on
the type with the most hands on it. `claimOwnerOf` does this once.

⚠ **ADMIN EXEMPTION IS SERVER-SIDE AND UNCONDITIONAL. THE "EDIT ORDER" TOGGLE
IS NOT ENFORCEMENT.** This surprised Garrett on 09-15 and will surprise the next
person harder. An admin's request succeeds whether or not the toggle has been
pressed; the toggle exists so that stepping into somebody else's work is a
*second, deliberate act* in the UI rather than a reflex, and it resets when the
modal points at a different group. Do not "fix" the server to require it —
an admin acting through the API, a script, or a stale tab must still be able to
act, and must still be logged.

**Where the UI follows:** the modal (next-action panel, stage-inputs card,
acknowledgment panel) hides controls a non-owner cannot use; the table's action
column refuses at every stage. Read-only is never blank — the checklist, stage,
dates and vendor reconciliation still render, because somebody who cannot act
still needs to see what the row is waiting on. That is how they tell the owner
instead of starting a second copy, which is the entire point of claims.

⚠ **NO ADMIN BYPASS IN THE TABLE**, deliberately. A live bypass in a list row
would make overriding a colleague's claim reflexive. An admin who needs to act
opens the row.

⚠ The table's check previously existed on **two branches out of twenty** —
`New` and `New claim`. A claimed row was protected until the moment somebody
started working it and open to everyone from Entered onward, which is backwards:
an unstarted row is cheap to duplicate, a row halfway through production is not.

### 8. Realtime on `projects`

The publication carried `orders` and `team_members` but not `projects`. Since
the claim lives on the project, **a claim taken by one person reached nobody
else's screen until they refreshed** — which defeats the entire purpose of
claims. The subscription in `lib/store.tsx` had been correct the whole time and
had nothing to receive. Recorded as `migrations/2026-09-14-realtime-projects.sql` — the filename is a
day early and stays that way, because renaming an applied migration is worse
than a filename that is off by one.

### 9. The Shopify deletion webhook

SHO-1051 was deleted twice — `orders/cancelled` and `orders/delete` — and the
handler logged `{"outcome":"removed","groups":2}` both times while removing
nothing. Six `.delete()` calls discarded their errors and the success log ran
unconditionally.

The blocker was `orders.about_order_id → orders`, **one of the two `NO ACTION`
edges** on these tables (item 14): `WRN-1051-1`, a warranty claim about `SHO-1051-CAB`.
A claim is standalone, so it is never among the group ids being deleted and
never gets cleared.

⚠ The comment above those deletes claimed every foreign key was `NO ACTION`.
They are all `CASCADE` today. **That stale comment sent this investigation to
the wrong table first.** Corrected in place.

A blocked deletion is now **refused and named**, not resolved: nulling
`about_order_id` orphans the claim, deleting it destroys real work because
somebody tidied up Shopify. A warranty claim is evidence and should outlive the
purchase record. Returns 200 (retrying cannot clear a claim) with
`blocked_by: [...]`. Real delete failures return 500 so Shopify retries.

SHO-1051 was cleaned up by hand; it could not be re-triggered because the
Shopify order was already gone.

### 10. The gates migration is finished

All four stage gates now derive from `lib/requirements`. OMS-STATE §4 can be
closed. Verified by enumerating every (type, from-stage) pair: **69 of 69
identical.**

⚠ **THE ack GATE'S TYPE LIST WAS DEAD WEIGHT.** `currentType !== "sample"` could
never fire — `New → Entered` exists only in the cabinets flow, because no other
type has an Entered stage at all. It read as a rule and decided nothing.

⚠ **THE TRACKING GATE IS DERIVED AT THE TYPE LEVEL, NOT THE STAGE LEVEL.** The
table lists `tracking_number` at the stage BEFORE Shipped (sample @ New,
hardware @ Ordered) because `requirementsFor` answers "what is the CURRENT stage
waiting on". That gate applies *whichever direction you come from*, so a
current-stage question would silently stop requiring the number on a backward
admin move from Delivered — exactly when somebody is fixing a mistake and it
matters. `typeEverRequires` asks the type-level question instead.

⚠ **`gates` IS DESCRIPTIVE, NOT EXECUTABLE.** The production gate still reads
the request body: `requirementsFor` answers from the STORED row, but the modal
sends the date and the stage in one PATCH, so deriving the whole check would
refuse the very request that satisfies it. The table can say a requirement
blocks a transition; it cannot say "and the request itself may supply it". Do
not try to finish the job by making the route fully table-driven.

### 11. In production names its own automatic move; dates read MM/DD/YYYY

A cabinets row In production with an estimated finish date moves itself —
`production-complete` advances anything whose finish date has arrived. The panel
said nothing about that, so the button looked like the only way forward and a
waiting row looked stalled. It now names the date, and the button reads **Manual
Push**, because pressing it takes the transition early rather than waiting.

⚠ **THE PROMISE IS ONLY MADE WHERE THE CRON WILL KEEP IT.** `lib/autoAdvance.ts`
holds the cron's own rule and BOTH import it: stage In production, not archived,
type on the ALLOWLIST, and a finish date actually set. Without the finish date
the cron's query never matches and the row sits there indefinitely, so the old
wording stays. A UI promising an automatic move on a row nothing is watching is
worse than silence — somebody waits for it.

⚠ **`formatMDY` PARSES THE STRING, IT DOES NOT USE `new Date()`.** These are
DATE columns: `new Date("2026-09-16")` is UTC midnight, which in Phoenix is 5pm
on the 15th, so every date would render a day early and look like a data bug.
Anything that is not plain ISO is returned untouched — `orders.date` and
`order_activity.time` are stored as DISPLAY strings ("Sep 14"), and reformatting
those means changing what is written at ingest, not the renderer.

### 12. Webhook outcomes persist

`logWebhook` wrote to `console.warn` and nowhere else, in a container replaced on
every deploy. That is how the SHO-1051 deletion bug survived two attempts: the
only evidence was log lines one more deploy would have erased. Every call site
now also writes a row to `webhook_events` (migration
`2026-09-15-webhook-events.sql`).

⚠ **THE INSERT IS NOT AWAITED, AND FALLS BACK TO stderr.** A handler must not
fail or slow because logging failed — Shopify retries on a non-2xx, so a logging
error would become a redelivery loop for a webhook that already did its work.
This runs in a long-lived container, so the promise settles after the response.
A log table that quietly stops recording would be the same shape as the bug it
replaces, hence the console fallback.

### 13. The activity trail arrives live

`order_activity` now publishes and `useRealtimeActivity` appends new entries
into the order they belong to. The store's own comment had named this gap: a row
the server wrote still needed a refetch, so a colleague's stage move, an admin
override or a cron advance reached nobody's open tab.

⚠ **INSERTS ONLY.** Nothing in the app updates or deletes an activity row — it
is append-only by design — so handling those events would imply they can happen.

⚠ **DEDUPED AGAINST THE OPTIMISTIC APPEND**, matched on text AND time. `time` is
a DAY string, so two identical texts on one day collapse to one in the display.
Dropping the optimistic append instead would put a round-trip in front of every
action's feedback.

⚠ **IT DID NOT WORK IN PRODUCTION UNTIL 2026-09-30.** Publishing the table was
checked; being able to READ it was not. Realtime delivers a row only to a role
that may SELECT it, and `order_activity`'s only policy, `no_direct_access`,
refuses everyone — so no browser received a single trail row. Only stage moves
and archiving add their row locally; every other row — notes, dates, claims,
overrides, a colleague's anything — waited for a refresh, which came to look
normal. Questioned when a room save's row needed one. Fixed by
`authenticated_read_all_activity`, SELECT only; see OMS-STATE §5.

### 14. The durable docs caught up

`OMS-STATE` and `OPERATIONS` were a week behind, and the worst of it was
describing fixed bugs as known-wrong — a reader budgets time for those.
`OMS-STATE` gained the requirement model's three questions, the closed gates
migration, claim enforcement, the archiving rule, a new §5 for realtime
(Monitoring moved to §6) and `webhook_events`. `OPERATIONS` gained the closed
override inconsistency, the archiving and claim rules in §10, the answered
warranty question in §12, and both 2026-09-15 incidents in §9.

⚠ **A SECOND READ-THROUGH FOUND FOUR THINGS THE FIRST PASS MISSED**, including
one stale since 2026-09-08: `OMS-STATE` still called the loose Entered gate "an
open question in OPERATIONS §12" when §12 had recorded it as decided. Do the
second pass.

⚠ **DATE DISCREPANCY, KNOWN AND LEFT.** The custom decisions read 2026-09-09 in
both docs and in `lib/requirements.ts`; the commit trail dates them 09-10.
Cosmetic, and correcting it means touching deployed code comments.

---

## Health and cron — already investigated, do not redo

⚠ **`webhook-health` IS A RECONCILIATION, NOT A HEARTBEAT, AND ITS FILE EXPLAINS
WHY.** An earlier version asked "do the webhook subscriptions exist?" and was
wrong in BOTH directions — green on 2026-08-20 while ingestion was completely
dead, and it would have gone red forever once obsolete subscriptions were
removed. It now asks the only question that matters: Shopify is the source of
truth for what orders exist, do we have them? **Read that file before touching
anything in this area.** On 2026-09-15 it was green hourly: `missing_count: 0`,
with `ORDERS_UPDATED` and `ORDERS_DELETE` both subscribed.

⚠ **IT CANNOT SEE THE REVERSE.** ⚠ **SUPERSEDED 2026-10-19: it can — it now asks
Shopify about every held purchase and removes one that is gone (OMS-STATE §3,
"A lost deletion is caught within the hour").** What follows was true until
then. It catches orders Shopify has that we lack. An
order WE have that Shopify has deleted is invisible to it — a poll of current
orders never notices an absence — so deletions depend entirely on the webhook
arriving. That is the 1051 shape. `webhook_events` now records deliveries, but
nothing reconciles deletions. Whether to add that is an open question.

⚠ **THERE IS NO delivery-complete CRON, AND THAT IS DELIBERATE.** Removed in
`2b479e6`: "delivery is human-confirmed". Same principle as fulfilment syncing to
Shipped rather than Delivered — a machine cannot know the customer has it. The
crontab kept the comment header after the job was deleted, which looks like a
lost job and is not.

⚠ **`~/cron-jobs/run-cron.sh` HAS TWICE HAD THE FAILURE THIS CODEBASE KEEPS
HAVING.** `|| true` swallowed a persistent HTTP 400 so the dead-man's switch was
dead for six days while every layer reported success; and `curl -f` discarded
the response body, so a failing health check logged "error: 500" and threw away
the route's own explanation of which order was missing. Both are fixed and
commented. Cron output goes to `~/cron-jobs/cron.log` — the script prints
nothing on success, so silence is not a result.

---

## Decisions — keep the reasoning, not just the outcome

| Decision | Reasoning that must survive |
|---|---|
| Custom exempt from the receipt gate | Terms 12.3 is a Shopify-checkout agreement and does not reach custom jobs. The gate was enforcing the wrong document. |
| Custom has no gates at all, UI included | It is an organisation tool. A demand nothing enforces is worse than a gate. |
| Cabinet delivery date stays a client-side nudge | Garrett, 09-10: effectively gated because the row withholds Confirm Delivery until a date is entered. Not a server rule. |
| Warranty claims cannot be raised against custom jobs — **decided by Garrett 2026-09-15** | Our warranty process is a Terms process — the 48-hour window, the conditions precedent, the evidence rules all derive from the checkout agreement a custom customer never accepted. It would also create a claim with no project, which the claim model assumes. The picker already excludes custom, so the behaviour is correct; only the comment saying why is missing. Recorded in OPERATIONS §12. |
| A warranty claim blocks deletion rather than being resolved | The claim is evidence; it should outlive the purchase record, and a person should decide. |
| Admin exemption is server-side and unconditional | The "Edit order" toggle is deliberateness in the UI, not enforcement. An admin acting through the API or a stale tab must still be able to act — and must still be logged. |
| Attachment DELETE gated the same as upload, not more strictly | Removing a signed receipt from another member's claimed row is precisely the crossed-wires case claims exist for. A second, stricter rule is a second thing to keep in sync for no gain. |
| Manual Push, not "Mark delivered anyway" | The stage page has always called it Manual Push. Two names for one action is how somebody concludes there are two. |
| A group-level archive request is refused in both directions | A restore sent for a group is the same second copy of the fact. Accepting it as a harmless no-op would report a success for something that was never allowed. |
| `/api/orders/archive` deleted, not given a refusal | Nothing had called it since the initial commit. A refusal added to a dead route is a guard nobody reaches, and it keeps a path that reads as live. |
| The store undoes one record, not a snapshot of the array | A snapshot taken inside a setState updater is filled in only when React runs the updater, so restoring it undoes other rows' changes that landed meanwhile, or blanks the board if the refusal beats the render. `moveStage` and `updateTeamMember` both did (item 10). |
| Undone fields are derived from the optimistic update, not listed | A hand-kept list of what `moveStage` writes is a second copy of the update; the first field added to one and not the other would stop being reverted with no error. |
| The admin-override row is written by a wrapper on 2xx, not by the guard | The guard wrote it before callers validated anything. Moving refusals above the guard relies on four routes keeping their order right and does nothing for failed writes. A required log that only the wrapper can create keeps "nobody has to remember" at compile time. |
| The override row follows the edit's own rows | It is written after the handler returns. On the trail it now comes after what it describes, which reads naturally; before, it preceded an edit that might not happen. |
| Payment status and its acknowledgement resolve through the project | Money lives on the project by design. Refreshing both copies on every update was the alternative, and it keeps the duplicate this whole session removed. |
| The client resolves payment once, in the store | Same reason archived purchases are hidden there once: the pill, the banner and the work queue each resolving "whose status" would be three copies of one rule. |
| The overnight run honours the refund hold | §10 is a business rule, not a route rule. A refunded order advanced overnight pushes a stage to Shopify; one waiting In production needs a person, which is correct. |
| The group copy is removed in a second commit | That change nulls data and adds a constraint, which needs its own verification, and it is only safe once nothing reads the copy — which the first commit makes true. |
| The payment constraint covers all three fields | A status and its acknowledgement are one fact. An acknowledgement left on a group would compare against a status that lives somewhere else. |
| The code is deployed before the migration runs | Until the webhook stops writing the group copy, the constraint fails every group update and every new checkout's group insert. Demonstrated against PostgreSQL. |
| The archiving constraint shipped with the payment one | Same table, same form, same migration — and the routes' refusal alone left every other writer able to recreate the SHO-1052 state. |
| `archived_at` is tied to `archived` by a CHECK, both tables | The Archive section sorts on the date and shows "—" for a missing one. With the constraint, a missing date can only mean "not archived", never "archived by a path that forgot". |
| `archived_at` is cleared on restore | It then means "non-null exactly while archived", which is one fact rather than two that can disagree. When something was archived previously is in the activity trail. |
| This migration runs BEFORE its deploy | The reverse of the payment one: the code writes the column, so the column has to exist first. A column nothing writes yet changes nothing. |
| The archive is its own section, not part of the projects hub | The projects hub is where active work lives. History that is browsed and restored is a different job, and mixing them makes one screen answer two questions. |
| The archived modal disables the stage rail rather than removing it | The rail is the answer to "where did this stop", not only a control. Removing it would take the information out with the action. |
| The archive is one line per purchase, not per group | A customer bought one thing; the groups exist so the backend can track parts that move at different speeds. History is the customer's view, and restoring one part was never possible anyway. |
| The archive gets its own table, not OrderTable | OrderTable renders order rows with claim chips and stage actions. An archive line is a purchase with its parts, and it offers exactly one action. |
| An archived row accepts exactly one request: its own restore | A whitelist of editable fields would grow with every new field and fail open on the one somebody forgot. "Nothing but the way out" cannot drift. |
| Deleting an archived row is refused too | The archive is the record of work that happened, and delete is the most final edit of all. Restore, then delete: two deliberate steps instead of one irreversible one. |
| `.kamal/secrets` stays tracked, and stays a loader | It holds no values, and tracking it is what recovered the 2026-08-03 config damage. Untracking it removed a safety net to solve a problem that did not exist. |
| The registry credential stays a classic PAT for now | GHCR's support for fine-grained tokens is unreliable, and a failed deploy is the wrong moment to discover that. Moving the build to Actions is the real answer and deserves its own decision. |
| `kamal secrets print` before any deploy that follows a secrets change | Both of 2026-09-16's failed deploys would have been caught by it: one name reading EMPTY, in a list of twenty. |
| Specs save one room at a time, through a database function (2026-09-30) | Every property of the whole-document save was proven wrong against the real panel. The merge and the unlink must be one transaction, and PostgREST has none; a function is the only place they can be one. |
| A revision per ROOM, inside the document | `updated_at` moves on any edit to the row; a document-wide counter makes Kitchen conflict with Bath. |
| `custom_specs` is v2 | Adding `rev` changes the shape, and a reader must not infer a shape from its keys. A stale tab shows no specs until reload and cannot save — accepted: one designer per custom job (Garrett). |
| PATCH refuses `custom_specs`; it does not ignore it | Ignoring it answers 200 to an old tab for a save that never happened. |
| An unreadable document is refused and named, never emptied | Emptying is what the old route did, silently. The migration names every such row and writes nothing. |
| Archived custom jobs are converted too | Read-only is about human edits; a v1 row left behind would violate the CHECK forever (Garrett, 2026-09-30). |
| The validator is `service_role`-only | A role without EXECUTE on a CHECK's function cannot write ANY row. RLS lets only `service_role` and the owner write `orders`, so nothing else needs it — and it stays off `/rpc`. |
| Rooms capped at 100, style groups at 50 | The uncapped validator was quadratic: 3.2 s of CPU at 8,000 rooms. |
| A refusal keeps the draft; a conflict replaces it | A network or claim refusal changed nothing, so the typing stays, marked unsaved. A conflict means someone else's version is the truth. |
| The specs panel is keyed by the job | It held drafts from mount; a re-pointed modal would have saved one job's rooms onto another. Latent today, closed anyway. |
| `order_activity` readable by `authenticated`, read-only (2026-09-30) | Realtime delivers only what the subscriber's role may read. `authenticated` is a signed-in session's 30-minute token and already reads all of `orders`; the trail is about those orders. Writes stay refused by `no_direct_access`. |
| One shared list of an order's files, every request ticketed (2026-09-30) | Two views that fetch for themselves disagree after any change, and step 4 adds a third. Only the newest ticket writes, so a slow answer cannot undo a change it predates — `ackStatus`'s way of doing it is proven to. |
| A view mounting refetches the list | Attachments do not publish over realtime. A cache kept until invalidated would never show a colleague's upload, not even on reopening. |
| Gates ask the server, not the shared list | A gate is a point-in-time check; a cache can be a second out of date. The server re-checks anyway. |
| Receipt offered only where `lib/requirements` asks for one | Only a cabinet group needs a signed receipt. The button on a custom job was a demand nothing enforces, which the custom rule forbids. |
| The attachments panel is read-only on somebody else's claim | Every other panel already was; a colleague was offered Upload and Delete and refused after the fact. |
| `spec_ref` checked at upload against the STORED specs; the race left open (2026-09-30) | A room nobody saved yet does not exist, and one removed is gone. A file that loses the race reads as the job's — never another room's, because ids are never reused. Closing it would mean inserting through a locking function. |
| The same bins wherever files are shown (Garrett, 2026-10-01) | Two views with different bins under the same labels are two lists. On a custom job the Files tab is the attachments panel itself, so they cannot drift. |
| Where an upload is filed is set by what opened the picker, and forgotten once read | The modal opens the picker for "a file" from a work-queue row; that must land on the job whichever room was last on screen. A target that carried over would file the next upload somewhere nobody chose. |
| The brand fonts are served from the repo, BOTH of them (Garrett, 2026-10-01) | A build that downloads fonts can fail for a reason no commit contains, and did. Moving only DM Sans would have left the build fetching Cormorant from Google. Built from Google's sources so they are the same designs, reproducibly. |
| A claim's reference is CR-1042, from an identity column (Garrett, 2026-10-01) | The submission id is a 36-character uuid, over the page's 32, and unreadable down a phone. CR, not WAR-: no claim exists until promotion. |
| The spam checks flag a claim; they do not drop it (Garrett, 2026-10-01) | Browsers autofill fields named "website". A customer told "received" whose claim was binned has lost the reporting window. Turnstile runs first, so the flagged are few. |
| Turnstile in one module, `lib/turnstile.ts` (Garrett, 2026-10-01) | Two forms, two copies of one check, is how checks drift apart. The quote route's answers are proven unchanged. |
| The claims check requires its action and a storefront hostname | Its own secret already fails a quote-form token, as the website asked; action and hostname also catch a misconfigured widget. |
| A scrubbed JPEG keeps its Orientation, and nothing else | Dropping it turned phone portraits sideways. The one fact kept says nothing about where or who. |
| A honeypot flag keeps what the field held, first 100 characters (2026-10-05) | CR-1003, a genuine claim, tripped the honeypot through Chrome's autofill. "Filled" cannot tell an autofilled company name from a bot's junk; the value can, and it is evidence for the website's fix. |
| Claims go to Help Scout AFTER the OMS records them (Garrett, 2026-10-05) | The website cannot post to Help Scout's API without a secret it cannot keep, so "Help Scout first" would mean email: no Turnstile, no scrubbing, no reference, no database timestamp for the reporting window, and two systems on the deadline path. |
| The conversation is the website's specification, to the letter | Their Help Scout workflow sends the confirmation, keyed on the tag and the subject. Any drift is a customer with no confirmation, or two. |
| A claim reaches a sender only through `claim_helpscout_lease()`; a sender searches before creating | The immediate send and the retry job overlap by design. A lease and a search make a second conversation impossible, even after a crash between creating one and recording it. |
| A claim submission is claimed like an order; promoting it claims it first (Garrett, 2026-10-06) | One person answers the customer and one claim is created. A claim alone does not stop the same person pressing twice, so promotion also takes a lease, in the same locked step. |
| An emailed claim's report date is typed by staff from the email (Garrett, 2026-10-06) | Entered by hand, nothing read out of the email. Recorded with who entered it; never in the future. |
| Photo checking and scrubbing live in ONE place, `lib/claimIntake` | Two routes now take claim photos. Two copies of a security step drift; the public route's answers were proven unchanged by the move. |
| An emailed claim ADOPTS its conversation (the website's item 7) | A second conversation is a second thread and a second confirmation for a claim the customer already sent. Tags are read and written back whole — the API has no add-one-tag call — so a tag added in that instant is lost. |
| Requests up to 64 MB reach the app; the claims route refuses more with a 413 (2026-10-07) | Next CUTS OFF a body past its proxy buffer instead of refusing it. 64 MB clears a claim's largest legitimate request; past it, a clear 413 beats an unreadable form. |
| Every claim refusal carries a machine key, and the file or field (the website's request, 2026-10-07) | The page can tell the customer exactly what to fix instead of offering the email route for everything. The Turnstile answers, which the page already acts on, are unchanged. |
| Every action is a pill; nothing clickable sits inside another (Garrett, 2026-10-07) | Underlined text is too easily missed. One look across the OMS, from the styles it already uses. |
| The Shopify product picker is removed from `NewOrderModal` (2026-10-07) | It only ever appeared on a custom job, which records choices room by room, and its catalogue was admin-only, so it listed nothing for the team. |
| A claim's progress is queued by a database TRIGGER, not sent from each route (2026-10-07) | A stage changes by more than one path — a person, a tracking number, and whatever comes later. The trigger sees every one; a note sent from each route would miss the one forgotten. |
| A claim's notes go strictly in order; a failed note holds its claim's later ones (2026-10-07) | A note saying Parts ordered landing before the one saying In review would mislead whoever answers the customer. Late is better than out of order. |
| Deleting a claim closes its Help Scout conversation; nothing in Help Scout is ever deleted (Garrett, 2026-10-07) | The conversation is the record of what the customer was told. Closing says the claim is gone; a reply reopens it. ⚠ Superseded 2026-10-13: a claim is closed, never deleted (item 44). |
| Next and eslint-config-next pinned EXACTLY, at 16.4.0 (Garrett, 2026-10-07) | A caret let `npm update` move the framework a minor version unasked. Pinned, every framework upgrade is a decision with its own proof. 16.4.0 over 16.3.8: both carry every fix; 16.4.0 passed the same tests. |
| Every PDF line shows its door style and colour codes; order issues are flagged on the PDF (Garrett, 2026-10-07) | Waypoint orders by the codes, so the person entering the order needs them on every line. A missing name, address, ZIP, phone or email stops a vendor order, so the PDF says so before it is sent. |
| Acknowledgment discrepancies are shown on the lines they are about, on Full Order and the PDF; the Overview keeps a count and a pill (Garrett, 2026-10-07) | A list apart from the lines makes somebody match them up by eye. On the line, the fix is where the problem is. |
| A wrong phone on the acknowledgment is RED (Garrett, 2026-10-07) | The delivery company contacts the customer on it; an order can sit waiting on a number nobody answers. |
| The fingerprint gains the phone for new acknowledgments; staleness accepts either recipe (2026-10-07) | Covering the phone everywhere at once would have read every green acknowledgment stale and blocked every cabinet order. |
| Terms consent is kept on the project as the four values Shopify sent, as text, and never cleared (2026-10-07) | It is evidence for chargebacks: what was sent is what counts, and nothing about it may fail or erase an order. |
| A missing consent is flagged, not blocked (Garrett, 2026-10-07) | Every website checkout requires it, so a missing one is a website fault to fix, not an order to stop. |
| A Shopify cancel or delete removes the order's files too (Garrett, 2026-10-13) | Once the rows are gone nothing in the OMS can show or reach those files; kept, they are cost and customer data with no use. |
| The storage sweep deletes only on a confirmed count from its own dry run (2026-10-13) | Deletion is final; a list that changed since it was read is not the list that was approved. |
| A warranty claim is closed — Approved or Denied — never deleted (Garrett, 2026-10-13) | It is the record of what a customer reported and what we decided; deleting it left its submission pointing at nothing. |
| A denied claim's files are removed, both copies; its details, notes and reason kept (Garrett, 2026-10-13) | A denial needs its reasons on record, not the customer's photos; promotion copied them, so one copy alone would keep them. |
| A claim keeps its own rules: its dates and tracking are a record, and it moves only by its button (Garrett, 2026-10-13) | A claim's Shipped is not a sample's: entering a tracking number for a replacement part is a note, not the shipment. |
| The production finish date is shown as "Ship from factory" on every type; the Shopify attribute keeps its name (2026-10-13) | It names what the date means in every case; the attribute is read outside the OMS. |
| Consent staff obtain is recorded against its Help Scout conversation, checked to be ours (2026-10-13) | The conversation holds the customer's own words; a record that points at it can be shown in a dispute, and one that cannot be checked is just a claim. |
| A standard Shopify order is removed in Shopify, never in the OMS (Garrett, 2026-10-13) | Shopify owns it; deleting it here left the purchase behind, and removing that too would have read as lost ingestion. One place to remove it, and the webhook follows. |
| A deleted claim's submission is unlinked, not left pointing at its number (2026-10-07) | Claim numbers are reused. A stale link would have sent a new claim's progress notes to another customer's conversation. ⚠ Since item 44 the app deletes no claim; this holds for one deleted outside it. |

---

## Open — not done, deliberately

⚠ **CONTINUED in `SESSION-HANDOFF-2026-10-13.md` §6** (2026-10-13), which holds
the open list from now on; the entries below are the record of each.

0. ✅ **PROJECTS HOLD THE TRUTH FOR ARCHIVING — decided 2026-09-15, deployed 2026-09-16 as `76115c7`.**

   `app/api/projects/[id]/route.ts` already documents this: "The GROUPS ARE NOT
   TOUCHED. `orders.archived` stays false on project-linked rows; a group is
   hidden because its project is archived... Writing both would be two copies of
   one fact." It was right, and until this was built nothing enforced it —
   `PATCH /api/orders/[id]` with `{archived: true}` set the duplicate flag on
   a project-linked row happily, and `/api/orders/bulk` did too.

   That is how SHO-1052 vanished: the project was archived AND the groups were
   archived individually. Restoring the project cleared the only flag that route
   owns, both groups kept `archived = true`, and the order stayed invisible in
   cabinet orders while showing in the projects hub. Fixed by hand:
   `update orders set archived = false where project_id = 'SHO-1052';`

   **Garrett's rule:** a project is the unit of archiving. Archive the project
   and both groups go with it; restore the project and both come back. It should
   not be possible to archive one group of a purchase on its own.

   The change:
   - `PATCH /api/orders/[id]` refuses `archived` when `project_id` is set, and
     says to use the project endpoint. Standalone rows — custom jobs, warranty
     claims, which have no project — keep order-level archiving.
   - `/api/orders/bulk` archive action: same refusal, or it is the bypass.
   - The Archive / Restore controls in `OrderModal` and `OrderTable` stop
     offering it for project-linked rows.

   ⚠ **RULE 3 IS ALREADY DONE.** "Block archiving until every part is in its
   last stage" is enforced in the projects route today: it refuses with
   `not_complete` and names the unfinished groups by id and stage, unless the
   project is refunded. Do not rebuild it.

   **Built** (`patch_archive_project_truth.py`):
   - `PATCH /api/orders/[id]` refuses `archived` in either direction on a
     project-linked row — 422 `archived_not_allowed`, naming the project —
     and refuses a non-boolean `archived` on any row. Above the claim guard,
     which at the time also kept it from leaving a phantom admin-override row;
     item 12 has since made that placement irrelevant to the trail.
   - `/api/orders/bulk` refuses each project-linked row first, before the
     permission and no-op checks, in the route's existing per-row shape.
   - `/api/orders/archive` **deleted**. `SECURITY.md`, the only thing that
     named it, is marked as a historical record.
   - `archivesAsOrder` in `lib/data` is the one client question. The modal
     button, the table's Delivered action and the bulk bar ask it; the modal
     button also requires `canEdit`, matching the table. A bulk selection
     with no applicable action says why instead of showing an empty bar.
   - The store's `archiveOrder`/`unarchiveOrder` revert a refusal on the one
     row and return it, and every caller toasts it. They used to discard it.
     The modal now waits for the answer before closing.
   - Two stale comments in `lib/data.ts` on the fields the rule keys on:
     `project_id` is null for custom jobs too, and order-level archiving
     covers warranty claims too.

   **Proved by enumeration**, compiling the real files before and after with
   identical stubs, under React 19:
   - PATCH: 960 cases. 480 identical; the other 480 are exactly the requests
     carrying `archived` on a project-linked row or a non-boolean `archived`,
     each now a 422 with no write. Before, a project-linked request wrote
     `orders.archived` unless a member ran into somebody else's claim, and an
     admin acting over a claim left an override row on the trail as well.
   - Bulk: 12 requests over 49 ids, each identical to "before, with every
     project-linked row refused and its write and activity row removed".
   - OrderTable: 1,656 renders. 1,592 identical; 64 lose only Archive Order,
     all on project-linked rows.
   - OrderModal: 644 renders. 90 lose the archive button — 70 project-linked,
     20 claim-locked with Edit order off. Every other button identical.
   - BulkActionBar: 60 renders, all as specified.
   - Store: 80 scenarios — success, 409, 422, non-JSON 500, network failure,
     with and without a queued or concurrent realtime write. Same request
     byte for byte; success identical; every failure undone exactly.

   **Not built:** a database constraint (item 11).


1. **`order_attachments` does not publish over realtime.** `order_activity`
   does (item 13, working since 2026-09-30). The client half for attachments
   now exists: `lib/attachments` (item 24 step 2) is one shared list per order,
   and a view mounting refetches, so a colleague's upload appears on reopening.
   What remains for LIVE: a subscriber that calls `refreshAttachments(orderId)`
   on a change, and a read policy for `authenticated` — a published table with
   no read policy delivers nothing (OMS-STATE §5). ⚠ Not `lib/ackStatus.ts`'s
   pattern, which this item used to recommend: its `invalidateAck` race is proven
   (Open 25).
2. **Rail timestamps** (mockup 2) need a real per-transition time. The activity
   trail's `time` is a display string — `"Aug 24"`, no clock time. Either the
   PATCH route starts writing a real timestamp per transition (better, and
   useful beyond the rail) or the rail shows dates only. Deferred by Garrett.
3. ✅ ~~**The warranty-vs-custom exclusion is not documented in the picker.**~~
   It is: `WarrantyClaimModal`'s picker says why above the line that excludes
   both (checked 2026-10-13).
   Decided and recorded in OPERATIONS §12; the picker's own comment is still
   missing, and an unexplained exclusion reads as an oversight.
4. **Orphaned claims are unchecked.** `projects.claimed_by` holds two id formats
   (`"1"` and `"member-…"`). Any project holding an id that no longer matches a
   `team_members.id` locks every non-admin out of it permanently, with the chip
   reading "Claimed" and no name:

   ```sql
   select p.id, p.claimed_by from projects p
   left join team_members t on t.id = p.claimed_by
   where p.claimed_by is not null and t.id is null;
   ```

5. **Nothing reconciles deletions** — see the health-and-cron section above.
6. **`orders.date` and `order_activity.time` are display strings, not ISO**, so
   they still read "Sep 14" while every real date column now reads MM/DD/YYYY.
   Fixing that means changing what is written at ingest.
7. **`fieldsToClearOnBackwardMove` is the last consumer not deriving from
   `lib/requirements`.** The PATCH gates were migrated 2026-09-15; this one was
   left because it is a behaviour change rather than a refactor — what a
   backward move clears is a decision, not a restatement of what a stage needs.
   Argue it on its own, and enumerate before and after like the gates were.
8. **Mockup parity is not finished.** Two structural differences remain between
   the deployed modal and the mockups: Next Action is a cell in a strip rather
   than a full-width band under the rail, and the mockup repeats the primary
   action in a sticky footer. Both are changes to the Overview's layout rather
   than to any panel, so they want their own commit. Everything else from the
   mockups — the split row, the card badges, the type scale, the control
   sizing, the claim chip — is done.
9. **`~/cron-jobs/cron.log` holds 196 non-zero `rc` runs and nobody has looked
   at how many are recent.** Most will be the 64-day outage and the six-day
   monitoring failure, both long closed. Worth one pass to confirm nothing is
   failing now:

   ```bash
   grep -E "rc=(22|[1-9])" ~/cron-jobs/cron.log | tail -10
   grep "2026-09" ~/cron-jobs/cron.log | grep -cE "rc=(22|[1-9])"
   ```

   Zero on the second command means it is all history.
10. ✅ **`moveStage` restored a stale snapshot on a refusal — fixed 2026-09-16.**
    ⚠ **CORRECTED.** This item first said a refused move empties every list
    until a reload. That was measured with the refusal arriving before React
    rendered, which a real network does not do. Re-tested under real
    scheduling, against the real `lib/store.tsx` under React 19, the defect
    was three things:
    - **The backward-move clearing never mirrored** on a store that had
      updated recently. `moveStage` looked its row up in a snapshot taken
      inside a setState updater, which React had not run yet, so it was
      still `[]`. 180 of 1,044 such scenarios produced a different optimistic
      row from the one the code intended — every one a backward move on a
      flow that clears.
    - **A refusal undid other rows' changes.** By the time the answer came
      back the updater had run, so the snapshot was the array as of that
      render; restoring it reverted anything that landed while the request
      was out, a colleague's realtime edit included. 464 of 464 scenarios
      with a concurrent write.
    - **Only if the refusal beat React's next render** did it restore `[]`.
    `updateTeamMember` had the same shape. Both now undo one record, field by
    field (`undoFields`), and `moveStage` computes its clearing inside the
    updater, from the row as it actually is (`patch_store_revert_one_record.py`).
    **Proved** over 2,088 `moveStage` scenarios — every type, every from/to
    pair in its flow, five server answers, a clean and a recently-updated
    store, with and without a concurrent write — and 30 `updateTeamMember`
    scenarios: requests and results identical; the optimistic row equal to
    the old code's whenever its snapshot worked; success identical; every
    refusal undone to the exact prior record, with concurrent writes left
    standing.
11. ✅ **The database backs the archiving rule — 2026-09-16.**
    `orders_archived_standalone_only CHECK ((archived = false) OR (project_id IS NULL))`,
    the same form as `orders_total_price_standalone_only`, added by the item 19
    migration. The route checks stay, so a caller gets a 422 that explains
    itself rather than a 500 naming a constraint.
12. ✅ **Phantom admin-override rows — fixed 2026-09-16.** `requireOrderClaim`
    wrote "… by X (admin) while claimed by another member" before the caller
    validated anything. Not just PATCH: all four callers could stop after it —
    PATCH with eleven refusals and a failed update, attachment upload with a
    failed storage write or row insert, attachment delete with a failed
    delete, acknowledgment upload with a failed insert.

    **Option A — move the refusals above the guard — was rejected.** Eleven
    reordered blocks in PATCH, each route keeping its order right forever; a
    member on somebody else's claim told to fix the tracking number before
    being told the row is claimed; and nothing for the failed writes.

    **Built (option B, `patch_claim_override_on_success.py`):** the guard
    records the override on a `ClaimOverrideLog` and `withClaimOverrideLog`,
    wrapping each of the four handlers, writes it only on a 2xx. The guard
    requires the log and only the wrapper creates one, so an unwrapped caller
    fails `tsc` — verified: restoring one route's old call in a patched tree
    gives TS2345.

    **Proved by enumeration** over all four routes, real route files and
    `lib/auth.ts`, before and after, 432 cases (admin and member × unclaimed,
    own and other's claim × project-linked and standalone × every outcome the
    stubs reach): responses identical in every case; writes identical except
    40 phantom override rows removed from failed requests and 24 override rows
    moved to after the edit's own writes on success. PATCH outcomes exercised
    for an admin over a claim: success, invalid stage, `stage_not_in_flow`,
    `admin_pin_required`, `payment_hold`, `total_price_not_allowed`, a bad
    total and a failed update. The attachment, production-date, tracking and
    delivery-proof gates were not reachable through the stubs; the wrapper
    keys on the response status, not on which refusal produced it.
13. ✅ **`/orders/archived` and the table's archive branches are gone —
    2026-09-16** (`patch_delete_archive_mode.py`, item 20 step 3b). The slug
    opened the cabinets hub in archive mode, and a cabinet group cannot be
    archived on its own, so it could never list a row. Removed with it:
    `ResolvedSlug.archive`, the hub's `archive` prop and its nine branches, and
    OrderTable's `"Archived"` branches — the Restore button, the status label,
    the hidden column, its colSpan arithmetic and the stage colour — plus the
    restore wrapper in `useRowActions` and the icon import it used.
14. ✅ **Dead code and stale text — cleared 2026-09-16**
    (`patch_dead_code_and_stale_comments.py`).
    - `app/sla/SLAClient.tsx`: `StageAgingRow`, `OverdueStageBlock`,
      `OverdueRow` and `BarRow` deleted — 384 lines that nothing rendered and
      nothing could, since none was exported — along with the `archiveOrder`
      and `moveStage` destructures and the five imports only they used. ⚠ The
      SLA page's "Archive" button lived in there, and a search for archive
      controls on 2026-09-16 counted this page as a live surface because of it.
      Dead code answers searches.
    - `app/api/orders/bulk/route.ts`: the foreign-key comment was wrong. **Read
      from the database 2026-09-16:** `damage_reports`,
      `order_acknowledgments`, `order_activity` and `order_attachments` all
      CASCADE from `orders`; the only NO ACTION edges are
      `orders.about_order_id -> orders` (a warranty claim blocks deleting the
      order it is about) and `orders.project_id -> projects`. The child deletes
      stay: they are what makes a failure reportable per row.
    - `components/BulkActionBar.tsx`: the delete warning said a job's project
      goes too. A custom job has no project; it now names what actually goes.

    **Proved by rendering:** the SLA page and the bulk bar, before and after,
    identical in every case (the bulk bar with the warning text normalised).

    What it replaced, for the record:
    - `app/sla/SLAClient.tsx`: `OverdueStageBlock`, `OverdueRow`,
      `StageAgingRow` and `BarRow` are defined and never rendered, and
      `archiveOrder` and `moveStage` are destructured and never used. The SLA
      page's Archive button lives in that dead code.
    - `app/api/orders/bulk/route.ts:244` says every child foreign key is
      `NO ACTION` (verified 2026-08-20). §9 of this file says they are all
      `CASCADE` now — the same stale comment that sent SHO-1051 to the wrong
      table.
    - `components/BulkActionBar.tsx:232` warns that deleting a custom job also
      removes its project. Custom jobs have no project.
15. ✅ **The pre-project order importer is gone — 2026-09-16**
    (`patch_remove_order_importer.py`). `/api/shopify/orders` wrote one
    `type: "order"` row per Shopify order with no project, and it was one click
    away as "Import orders" on `/admin/shopify`, a page an admin opens to sync
    SKUs. It had never run in this schema, and nothing is live — every order is
    a test order — so there was no backlog to import. Deleted, guarded by its
    hash; the button, its handler, its state and its result banner went from
    the page, and its entry from `proxy.ts`'s admin prefixes. OPERATIONS §12's
    "historic projects still need backfilling" is struck through.

    **What it freed up, done the same day:** it was the only writer that set
    `archived` without `archived_at`, so
    `migrations/2026-09-16-archived-at-matches.sql` now adds
    `orders_archived_at_matches` and `projects_archived_at_matches` — archived
    exactly when dated. No code changed with it: every remaining writer sets
    the two together. **Proved against real PostgreSQL:** archive with a date,
    restore clearing it, archive a purchase, insert with defaults — all
    accepted; archive without a date, clear the flag but keep the date, date a
    row that is not archived, insert archived with no date — all refused.
    Checked first: no row on either table disagreed at `d534e20`.

    **Left as records:** `SECURITY.md`, `docs/HANDOFF-2026-08-20-BUILD.md` and
    `migrations/2026-09-16-archived-at.sql` still name the route. They describe
    what was true when they were written. The system map did too, and was
    redrawn from scratch on 2026-09-22 — it describes the system as it is, so
    it does not get to keep an old fact.
16. ✅ **The overnight production run ignored the purchase — fixed 2026-09-16
    (commit 1 of 2).** `production-complete` and `productionAutoAdvance` read
    only the group's own `archived`, always false on a project-linked row, and
    neither read the refund hold at all — a refund blocks forward movement
    (OPERATIONS §10) and the cron is a forward move that pushes a stage to
    Shopify. Investigating it found that every hold check read the GROUP's copy
    of `payment_status`, and the acknowledgement was stored per group.

    ⚠ **THE HOLD WAS NOT DEAD, as was first believed.** The `orders/updated`
    handler writes `payment_status` onto every group as well as the project
    (webhook lines 889–946). Confirmed live on 2026-09-16: a note edited in
    Shopify reached both SHO-1052 groups and the project in one event, and a
    group row set to `refunded` by hand returned `409 payment_hold`. The real
    defects were two copies kept equal by two unchecked writes, a per-group
    acknowledgement, and a cron that read neither the hold nor the project.

    **Built** (`patch_payment_through_project.py`): `paymentRecordOf` in
    `lib/data` resolves payment through the project. PATCH reads the project and
    writes the acknowledgement there, refusing with `purchase_unavailable`
    (named `payment_status_unavailable` until step 2 of item 20)
    if the project cannot be read. The store resolves every row once, so the
    refund banner, the work queue and the payment pill follow.
    `productionAutoAdvanceSkip` is the one rule the cron and the modal's promise
    share: refunded, archived or unreadable purchases are not advanced, and the
    cron reports what it skipped. No group-level acknowledgements existed, so
    there was no data to lift.

    **Proved by enumeration**, real files before and after: PATCH 192 cases —
    standalone identical; project-linked identical to the old route with the
    group copy set equal to the project's, the acknowledgement written to the
    project instead; an unreadable project refused with nothing written. Cron
    over 469 rows — exactly the old advanced set minus 115 skips (42 payment
    hold, 72 archived purchase, 1 missing project), and nothing advanced when
    the projects cannot be read. `productionAutoAdvance` 2,736 cases; the work
    queue's hold reason 78 cases; the real store resolving rows, hiding archived
    purchases and keeping row identity as before.

    **Not in this commit:** the group copy itself — item 19. And `teams-digest`,
    which counted the groups of archived purchases as active work — ✅ fixed
    2026-09-21 (`patch_digest_skips_archived_purchases.py`): it loads the
    purchases of the rows it reads and drops anything `archivedVia` says is
    archived, the question the routes and the modal already ask. An unreadable
    projects table now fails the run (500, nothing posted) rather than posting
    a summary that cannot tell finished work from live work. **Proved** with
    the real route on a mixed dataset: active 6 → 4, cabinet orders 2 → 1,
    hardware 1 → gone — exactly the two groups of the archived purchase —
    with the unconfigured path identical and the failure path posting
    nothing. Still inert while `TEAMS_WEBHOOK_URL` is empty.
17. ✅ **The team page announced writes it had not waited for — fixed
    2026-09-16** (`patch_activity_dates_and_team_results.py`). Four buttons,
    not one: Reactivate, Delete, and Deactivate/Delete on the active list. Two
    of them had nothing to wait FOR — `deactivateTeamMember` and
    `deleteTeamMember` applied their change locally and discarded the server's
    answer, the same shape as the archive pair before item 10. Both now undo a
    refusal and return `{ ok, error }`; delete puts the member back at its old
    position, since there is no row left to mend. All four buttons wait, then
    say what actually happened. **Proved:** four store scenarios — success
    leaves the state exactly as before and returns `{ ok: true }`; a refusal is
    undone and reported, where the old code left the change standing.
18. ✅ **Activity rows are dated in Phoenix — fixed 2026-09-16.**
    `activityDate()` in `lib/data` is the one expression. Four writers lacked a
    timezone: the PATCH route, the claim-override row, the warranty route and
    the client's optimistic label. **Proved** at every hour of four dates
    including two month ends: `2026-09-17T00:30Z` is Sep 16 in Phoenix, and
    `2026-10-01T02:00Z` is Sep 30 — both of which the old code dated a day
    later. ⚠ **Eleven other writers still spell the option out inline.** They
    are correct, so this patch left the webhook and the crons alone; adopt the
    helper as each is next edited. ⚠ **Rows already written keep their date** —
    a row dated tomorrow cannot be told from one written tomorrow.
19. ✅ **The group copy of the payment fields is gone — 2026-09-16 (item 16,
    commit 2).** `patch_payment_group_copy_removed.py`: the webhook stops
    writing `payment_status` onto groups, at ingest and on `orders/updated`;
    `backfill-payment-status` walks and writes projects (a project-less
    Shopify row, item 15's shape, is no longer backfilled); and
    `migrations/2026-09-16-orders-standalone-payment-and-archive.sql` blanks the
    three payment fields on project-linked rows and adds
    `orders_payment_standalone_only` and `orders_archived_standalone_only`, in
    one transaction. The columns stay for custom jobs and warranty claims.

    ⚠ **CODE FIRST, THEN THE MIGRATION.** While the webhook still writes the
    group copy, the constraint makes every group update fail — notes, SKUs,
    tracking — and a new checkout's group insert fail and take its project
    with it. Checked beforehand: no trigger or function touches these columns
    (only `orders_updated_at` and `trg_orders_bump_stage_entered_at` exist), 2
    group rows carried a status, none an acknowledgement, none `archived`.

    **Proved against real PostgreSQL**, running the migration file verbatim on
    production-shaped data: the group copy blanked and standalone rows
    untouched; a second run changes nothing; afterwards the OLD webhook's group
    update and insert are refused by `orders_payment_standalone_only` while the
    NEW ones succeed; an acknowledgement on a group is refused and on a
    standalone row accepted; archiving a group is refused, restoring one and
    archiving a standalone row accepted; a stage move still runs its trigger.
    With a project-linked archived row present, the migration fails and the
    blanking rolls back with it — all or nothing. The backfill route, run
    before and after against a recording database, moved from writing a group
    and a project-less row to writing only projects.
20. **The Archive as its own section** (decided 2026-09-16; ✅ done). The
    projects hub is an ACTIVE-work hub; the archive is history and belongs
    somewhere else. Four tabs — All, Shopify Orders, Custom Orders, Warranty
    Orders — one line per archived PURCHASE showing its parts and the stage
    each stopped at, and one line per archived custom job or warranty claim.
    Restore puts a whole purchase back, at the stages its parts were already
    at; archiving never moved a stage, so this is the existing behaviour, not a
    new rule. An archived row opens a STRIPPED-DOWN modal: details, activity
    and attachments, no controls.

    Why a new table rather than OrderTable: that component renders order rows
    with claim chips and stage actions, and an archive line is a purchase with
    its parts. Item 13's deletion — the dead `/orders/archived` slug, the hub's
    `archive` prop and OrderTable's `"Archived"` branches — happens as part of
    this rather than on its own.

    Steps, each its own commit:
    1. ✅ `archived_at` (`patch_archived_at.py`, 2026-09-16) — the archive
       sorts by when something went in, which nothing recorded.
    2. ✅ **An archived row is read-only, on the server**
       (`patch_archived_read_only.py`, 2026-09-16). `lib/archived.ts` answers
       "archived on its own, or through its purchase", and six write paths ask
       it: PATCH, DELETE, the bulk delete path, both attachment routes and the
       acknowledgment upload, each refusing with 409 `archived_read_only`. The
       one request an archived row accepts is its own restore — PATCH
       `{archived: false}` and nothing else, on a standalone row. A group whose
       purchase is archived is refused even that; the projects route restores
       the purchase. The webhook and the crons never come through these routes,
       so Shopify's updates for an archived purchase keep landing.

       **Proved by enumeration**, 52 cases over the six routes before and
       after: 35 identical when nothing is archived, 17 newly refused, none
       unexpected. Restore still works; a restore carrying any other field does
       not; bulk archive and restore are untouched while bulk delete refuses
       and still writes its audit row; on a project-linked group the archiving
       rule answers first with its better message.

       ⚠ **One contract change:** PATCH now reads the purchase ONCE, at the top,
       for both this rule and the payment hold, and an unreadable purchase is
       refused there — 500 `purchase_unavailable`, renamed from
       `payment_status_unavailable` in item 16 and now raised before the
       ownership gate rather than after it.
    3. ✅ **The section itself** (`patch_archive_section.py`, 2026-09-16).
       `/archive` with the four tabs, one line per archived purchase showing its
       parts and the stage each stopped at, one per archived standalone row,
       newest first by `archived_at`. Restore per line: a purchase through the
       projects route, a standalone row through PATCH. The Sidebar points here
       and its count now includes warranty claims. The projects hub's Archived
       filter is gone — ⚠ **it was broken**: `groupsByProject` is built from
       `allOrders`, which hides the groups of an archived purchase, so that
       filter listed purchases with ZERO parts. Nothing had been archived until
       today, so nobody had seen it. The hub's control is archive-only now,
       since a restore branch there could not be reached.

       **Proved by rendering**: the archive lists exactly the archived things,
       newest first with the undated last, tabs count and filter, a purchase
       line shows its parts, and Restore calls `archiveProject(id, false)` for a
       purchase and `unarchiveOrder(id)` for a standalone row. The projects hub
       before and after: every other filter identical, Archived gone.
    3b. ✅ **The deletions** (item 13, `patch_delete_archive_mode.py`,
       2026-09-16). **Proved by enumeration:** 224 OrderTable renders over every
       type, every reachable stage, archived and not, select mode on and off,
       empty and populated — all byte-identical to before. `/orders/archived`
       now resolves to null, so the route 404s; every surviving slug resolves to
       the same type and stage it did.
    4a. ✅ **The panels take a `readOnly` prop** (`patch_panels_read_only.py`,
       2026-09-16). `AttachmentsPanel`, `AcknowledgmentPanel` and
       `DamageReportPanel` each carry their own write controls, so gating them
       from the modal alone would leave a button alive one file deeper.
       Defaults to false, so nothing changes until 4b passes it.
       `OrderDetails` already had the prop.

       In `readOnly`: attachments keep the list, the names, the sizes and
       Download, and lose upload, receipt upload, the drop zone and delete;
       damage reports keep the list and expansion and lose Report damage and
       the status buttons; the acknowledgment folds into the `canAct` gate it
       already had, which covers submit, resubmit and Manual Push in one
       answer. **Proved by rendering:** the default renders are identical to
       before, and in `readOnly` the attachments panel keeps exactly one
       control — Download — and no inputs at all. The acknowledgment panel's
       fold is typechecked rather than rendered; its gate is the existing one.
    4b. ✅ **The modal itself** (`patch_modal_read_only.py`, 2026-09-16).
       `archivedVia` moved to `lib/data` and `lib/archived.ts` re-exports it, so
       the modal hides precisely what the six routes refuse. Every write control
       is gone; the stage rail stays **disabled** because it is how you read
       where the work stopped, and notes and tracking stay as read-only fields.
       The header gains "Handled by …" and "Archived <date> · restore to make
       changes".

       **Proved by enumeration**, 144 renders over type × stage × admin × claim
       state × archived-by-row / by-purchase / not-archived: the 48 live renders
       are identical to before, and in all 96 archived renders NO enabled
       control matches a write verb, NO input is editable, and the header says
       both facts. What survives is the tab bar, the disabled rail, the three
       pane toggles and Close.
21. ✅ **The registry token is watched — 2026-09-16, option A.** It expired on
    2026-08-18 and again on 2026-09-16, and both times a failed deploy was how
    anyone found out. `~/cron-jobs/check-registry-token.sh` now runs weekly and
    alarms 14 days ahead, and every run logs the expiry date. Outside git, like
    `run-cron.sh`; installed copy sha256 `a6c2f3dd…67571a7`.

    **Option B — build in GitHub Actions — was declined.** Actions pushes with
    its own token, but the build needs fifteen secrets, all of which would move
    into GitHub; the box would still need an expiring token to PULL a private
    image; and deploys would stop being one command on the box. It trades one
    expiring credential for more secrets in more places.

    **Proved** against ten stubbed cases — valid, expiring in 5 days, no
    expiry, rejected, missing `write:packages`, an unparseable date, network
    down, no token, no mapping, a malformed ping URL — each logging the right
    reason and pinging the right URL, with the token in no log, no stderr and
    no command line. And once against the real GitHub API with a bogus token:
    `token REJECTED (HTTP 401)`.
    - ⚠ **`.kamal/secrets` is a loader and is tracked deliberately.** It holds
      no values, on any commit. It was untracked that evening on a mistaken
      reading and restored the same evening; the file's own `.gitignore`
      comment already said to keep it.
24. **Custom jobs become an attachment-led hub** (decided with Garrett,
    2026-09-24; mockup in hand). A custom job is specs and files, not SKUs. The
    designer owns it end to end: no gates, SLA still applies, claimed jobs show
    in My Work. The website form fills it in and everything stays editable.

    **The shape agreed:** `custom_specs` jsonb holding AREAS (Kitchen, Master
    Bath), each with one or more SETS (Perimeter, Island), each set carrying
    manufacturer, door style, colour and notes — one set is ONE combination, so
    a second style is a second set. Every area and set gets a generated id at
    creation, and `order_attachments` gains a nullable column pointing at one,
    so a file belongs to the job, an area or a set. Deleting an area or set
    UNLINKS its files rather than removing them; files change often. Fields are
    free text for now — no dropdowns. Nothing here reaches a customer.

    **Step 1 ✅ 2026-09-25** (`patch_custom_specs_schema.py`):
    `orders.custom_specs` jsonb, `order_attachments.spec_ref` text with an index
    on `(order_id, spec_ref)`, and the shape in `lib/data.ts` as types plus
    `readCustomSpecs` (total: an unknown `v` or a malformed document reads as no
    specs rather than throwing inside a modal) and `newSpecId`. **Proved against
    real PostgreSQL:** the nested document stores and reads back — area 2, set
    "Island", v 1 — a file links to a set, a job-level file keeps a null
    spec_ref, unlinking a set leaves both files in place, the index exists, and
    `door_style` stays NOT NULL DEFAULT ''.

    ⚠ **door_style and color were NOT made nullable.** Proposed on 2026-09-24
    and dropped: '' already means unset on every row, and null would add a
    second way to say it.

    **Step 2 ✅ 2026-09-25** (`patch_custom_specs_panel.py`):
    `components/CustomSpecsPanel.tsx` — rooms with Add Room / Group, style
    groups with Add Style Group, duplicate and remove on both, free-text fields,
    per-room explicit Save, and a revert to the last accepted document on
    refusal. The route accepts `custom_specs` for custom jobs only, normalises
    it server-side, refuses an archived row, and writes "Job specifications
    updated by X" to the trail. **Proved by driving the panel**: building a
    kitchen with two style groups sends one document with two distinct set ids
    and every field carried; a refused save leaves nothing changed on screen and
    surfaces the reason; read-only shows the specs with no editable input and no
    add, save, remove or duplicate anywhere. **And the route over eight cases**:
    a cabinet group and a warranty claim refused 422, a malformed document
    normalised rather than stored raw, an unknown version emptied, an archived
    job 409, other edits untouched.

    **Step 3a ✅ 2026-09-25** (`patch_quote_submission_panel.py`):
    `components/QuoteSubmissionPanel.tsx`, read-only, below the specs. **Proved
    against the document production actually stored** on 2026-09-28: every label
    rendered and no key leaked (`Raised Panel` not `raised_panel`, `$10,000 to
    $25,000` not `10k_25k`), the file name listed, the design-assistance line
    shown only when they asked, and zero buttons and zero inputs in the panel.
    **And over seven awkward shapes:** a null column, a string instead of a
    document, a submission with no choices, keys with no labels (falls back to
    the key rather than blank), a label array holding numbers, `files_meta` as a
    string, and design assistance "no".

    ⚠ **A correction to step 2's proof:** the typecheck target list never
    contained either panel — two edits to it had failed silently — so "typecheck
    clean" on 2026-09-25 did not cover `CustomSpecsPanel`. Both are in the list
    now and both compile with no errors. Check the list, not the exit code.

    **Step 3b (part 1) ✅ 2026-09-28** (`patch_retire_quote_info_panel.py`):
    `QuoteInfoPanel` retired. It parsed `notes` and showed keys — "10k_25k",
    ["raised_panel"] — which is what the screenshot on 2026-09-28 caught, and it
    REPLACED the customer-note textarea on any quote job, so a designer could not
    write a customer note on exactly the jobs they own. The preferences panel
    gained the contact block (name, phone, email, project address, read from the
    submission), because the order-details card carries only source, date, PO
    reference and type. **Proved:** the note field and its Save button are back,
    the function and its render site are gone with a note left where they were,
    the panel renders the contact plus the labels with no key leaking and no
    control, and the typecheck is clean.

    ⚠ **A bug in the patch engine, caught by that typecheck:** the range deletion
    took the LAST occurrence of its end anchor, so it swallowed everything to the
    file's final matching block, `StageInputsCard` included. It now takes the
    first occurrence AFTER the start. A deletion that removes more than it names
    is why the typecheck runs before the commit.

    ⚠ **A DATA-LOSS BUG, fixed 2026-09-28** (`patch_shape_order_carries_specs.py`).
    `shapeOrder` never mapped `custom_specs` or `quote_submission`, so both were
    `undefined` in the browser however full the columns were. The preferences
    panel rendered nothing — which is what the 09-28 screenshot showed — and the
    specs panel opened EMPTY on a job with specs, so pressing Save room would
    have written that emptiness over them. The stored specs survived; nobody
    saved from an empty panel. **Proved:** before the fix both fields come out
    undefined, after it a row's areas and its budget label arrive, a row without
    the columns carries nulls rather than junk, and nothing else in the shaping
    moved. ⚠ The type did not catch it and could not: both fields are optional,
    so a mapper that skips them compiles.

    ✅ **The customer note is the customer's again — 2026-09-28**
    (`patch_quote_notes_and_alignment.py`). The webhook stopped writing the
    submission prose into `notes`, and `migrations/2026-09-28-clear-quote-prose.sql`
    cleared it from the rows already written. The preferences panel also lost the
    top margin that pushed it out of line with the specs card beside it.
    **Proved:** the route before and after on the same payload — the note goes
    from a six-line dump to "Please call me Thursday." and nothing else, an empty
    message leaves an empty note, and the submission still carries the budget
    label. **And the cleanup against real PostgreSQL:** the customer's message
    survives, the prose goes, a row without `quote_submission` keeps its prose
    (for those it is the only copy), a designer's own note is untouched, and a
    second run changes nothing.

    ⚠ **Three variables in the webhook are now unused** — `extractedBudget`,
    `cabinetLine`, `doorStyle` — left in place because removing them means
    unpicking the legacy parse chain they come from. Worth doing when that
    parser is next touched.

    ✅ **The panel follows the form's own sections — 2026-09-28**
    (`patch_preferences_sections.py`): Contact, Project, Style and finish, Files
    and notes, in the order the customer filled them in, read from the Liquid
    rather than invented. A section with nothing in it is not drawn.

    ✅ **Customer and designer files are separate — 2026-09-28**
    (`patch_customer_vs_designer_files.py`). The quote webhook marks both of its
    inserts `kind: "customer_upload"` — ⚠ it had set no kind at all, so those
    rows took the default and were indistinguishable from a designer's packing
    slip. The Files pane shows two bins with counts, uploads only under
    Designer, and a per-bin empty state.

    ⚠ **AND IT BROKE CUSTOMER UPLOADS FOR TWO DAYS.**
    `order_attachments.kind` has a CHECK allowing only `general` and
    `proof_of_delivery`; nobody extended it, so every quote upload after the
    deploy was rejected — file in storage, no row, nothing in the pane. Found
    2026-09-30 by a real submission, named exactly by the webhook's own activity
    line ("uploaded but DB row failed: ... violates check constraint"). Fixed by
    hand the same day and committed as
    `migrations/2026-09-30-attachment-kind-customer-upload.sql`. ⚠ The rule: a
    new value in a constrained column is the writer AND the constraint, and only
    one of them is in the code.

    ⚠ **SHIPPED WITHOUT A TYPECHECK OR A RENDER TEST.** The container running
    the harnesses reset mid-build, so the evidence was structural only: anchors
    verified, applies twice, bins wired, rows read from the visible bin, both
    webhook inserts marked, brackets balanced. `npx tsc --noEmit` on the box was
    the backstop, and it runs before the commit. Worth re-testing the pane when
    the room bins land. Re-tested 2026-10-01: rendered and driven by step 2's
    suite and step 4's.

    **The Files work, decided 2026-09-30.** A custom job needs its own Files
    view; `ProjectFiles` stays for Shopify purchases, where it solves a problem
    custom jobs do not have (finding a receipt across a project's groups). Since
    step 2 it reads the shared list, and a group that failed to load says so.
    - Tabs: **Customer attachments**, **Designer attachments**, then ONE PER ROOM
      built from `custom_specs`, so bins appear as rooms are added.
    - A file attached to a STYLE GROUP shows under its ROOM's tab, labelled with
      the group name — otherwise a kitchen with four groups becomes five tabs and
      the point of bins is lost.
    - Upload lives in the tab and writes `spec_ref`; the attachment routes must
      ACCEPT and CLEAR it (second place — see the section above).
    - Deleting a room or style group UNLINKS its files (`spec_ref` to null) so
      they fall back to Designer. Files change often; losing a drawing to a
      renamed room is the worse failure.
    - The Overview attachments card STAYS: the acknowledgment flow reaches
      `AttachmentsPanel` through an imperative handle that must remain mounted.
      It shows the SAME bins as the Files tab (Garrett, 2026-10-01), and on a
      custom job the Files tab is that same panel. Built in step 4, Designer
      first, as the pane has been since 2026-09-28.

    **Not built yet:**
    moving a file to another room, and filing under a style group from a
    screen (the route already accepts a style group's id). The
    Shopify product picker in `NewOrderModal` was to go when room filing
    landed, and it has — ✅ removed in item 33, 2026-10-07. A custom
    job has no SKUs, and the picker reads an admin-only endpoint, so it shows
    an empty list to anyone else. Verified unused: the one manual row has zero
    sku_items.

    **The Files work, in order (agreed 2026-09-30), each step its own commit.**
    It could not start where this file said it could: the specs files would hang
    on were not safe to point at.
    1. ✅ **Specs save one room at a time** (`patch_specs_one_room.py`,
       migration `2026-09-30-custom-specs-rooms.sql`, run BEFORE the deploy).
       What it is: OMS-STATE §3. Why: OPERATIONS §10.
    2. ✅ **The attachments client** (`patch_attachments_shared.py`, 2026-09-30).
       `lib/attachments`: one list per order for every view, every request
       ticketed so only the newest writes, and a view mounting refetches.
       `AttachmentsPanel` reads it; a delete leaves the screen only on a 2xx; a
       failed load, a refused upload and a refused download each say why, in the
       route's words; read-only on somebody else's claim; Receipt only where
       `lib/requirements` ever asks for one. `ProjectFiles` reads it too. The one
       visible change beyond the fixes: a work-queue row that opens the modal to
       attach a file no longer pops the picker for somebody who could not upload
       — it used to, and the upload was refused. **Proved**, with the real
       module, panel, `ProjectFiles` and `lib/requirements` against a fake server
       answering as the routes do: two views mounting make one request and an
       upload in one is in the other; a refused delete stays in both with the
       claim's own message and no enrichment refetch; an accepted one leaves
       both; a stale list landing after an upload does not erase it; a 500 says
       so and Retry recovers; read-only offers nothing and the pickers are safe;
       Receipt on cabinet groups only; reopening shows a colleague's upload; two
       files with one refused, a refused download, a null date, and a project
       with one failed group. Typecheck strict over the new files, and with
       `OrderModal` against stubs; a planted error caught in each.
    3. ✅ **Upload accepts `spec_ref`** (`patch_spec_ref_upload.py`, 2026-09-30):
       custom jobs, `general` files, ids that resolve against the STORED specs,
       checked before a byte reaches storage; `specRefResolves` in `lib/data` is
       the one reading of a ref. The race left open — a room removed between the
       check and the insert — leaves the file reading as the job's; closing it
       would mean inserting through a locking function. **Proved** through the
       real route, `lib/auth`, `lib/archived` and `lib/data` against 17.6 with
       the step-1 functions: filed under a room and under a style group; none
       and empty both mean the job; a room the job lacks, a malformed id, a
       receipt, a Shopify group, somebody else's claim and an archived job each
       refused with its own reason and nothing written, row or object; removing
       Kitchen unlinked both its files, the style group's included; filing under
       it afterwards refused. `attachmentBin()` — one function deciding the bin
       for every view, an unresolvable ref falling back to the job — comes with
       step 4, where a view first reads `spec_ref`.
    4. ✅ **The Files view** (`patch_files_by_room.py`, 2026-10-01). A bin per
       room of the SAVED specs, in the Overview card and the Files tab alike —
       the same component; `attachmentBin` decides every file's bin.
       Uploading in a room's bin files it there; where an upload goes is set
       by whatever opened the picker and forgotten once read, so the modal's
       own calls always file under the job. **Proved** with two panels of one
       job against a fake server recording each `spec_ref`: identical bins and
       counts in both; a style group's file in its room's bin, tagged; an
       upload in Kitchen filed under Kitchen and in the other view's Kitchen;
       an empty room's dropzone names and files to it; Designer and the
       modal's picker file under the job even with Kitchen on screen; a target
       never carries over; Customer offers no upload; a room removed elsewhere
       falls back to Designer with its not-yet-unlinked file, and a rename
       shows at once; read-only says "Nothing filed under Pantry." and offers
       nothing; a cabinet order keeps two bins. Step 2's whole suite again,
       unchanged, against the new panel.
    5. ✅ **Promote writes `customer_upload`**, with the data fix by
       `uploaded_by = 'Customer (claim form)'` — done inside item 27, 2026-10-01.

    **Step 1 proved** on PostgreSQL 16 and on 17.6 — production's version, from
    the npm registry's binaries — with production's `orders` policies and grants:
    conversion keeps every document but `v` and the added `rev`; a second run
    changes nothing; four unreadable documents are named and nothing is written;
    every room operation, including a stale save, a different room right after, a
    dropped set unlinking its file, duplicate ids, archived, Shopify group and a
    missing order; two saves of one room at once serialize and the second gets
    409; anon can call none of the three functions. The reader over 1,502
    generated documents and 25 malformed ones: every accepted one read back field
    for field, every malformed one refused, the reader never threw. The route,
    through the real `lib/auth` and `lib/archived` to the real functions: 20
    cases, among them an admin's override row written after the room row on
    success and not at all on a conflict, an old tab's PATCH refused, and a
    notes-only PATCH unchanged. The panel, through the route to the database: 11
    scenarios. The patch: apply, re-run, changed anchor, partial tree, and a panel
    differing from the copy read — the last three write nothing. A type error
    planted in each of the six files was caught six times.

    ⚠ **PRODUCTION HAD NO SPECS TO CONVERT.** 2026-09-30: one custom job,
    `count(custom_specs) = 0`, no `spec_ref` ever set. `CST-1788985171138`, believed
    this session to hold a real Kitchen/Island document, was deleted through the
    app on 2026-09-24 at 22:23 UTC by `battles45` — the day BEFORE the column
    existed; the Kitchen/Island shape is step 1's own proof, run on a test
    database. The migration was proved against production's real state instead:
    nothing changed, and the job's first room saved as v2, rev 1.

    ⚠ **UNVERIFIED:** the 2026-09-28 data-loss note above says the panel "opened
    EMPTY on a job with specs" and "the stored specs survived". No production row
    has specs, and no code can null the column. A test database or a job deleted
    since — do not cite it as production fact.
23. ⚠ **The public quote endpoint was open, and is now guarded — 2026-09-24.**
    `POST /api/webhooks/quote-form` takes a customer's details and up to five
    files from anyone on the internet. Its only check was a shared `secret`
    written `if (secret) { ... }` — and `QUOTE_WEBHOOK_SECRET` was EMPTY in
    production, so nothing was checked. Confirmed by posting with no secret and
    getting a 201. **The website team found it**, in a note dated 2026-09-24,
    after we told them the path used HMAC. It does not, and never did.

    **Done the same day:** `QUOTE_WEBHOOK_SECRET` set (401 without it,
    verified); Cloudflare Turnstile verified server-side before any validation,
    upload or row (`patch_quote_form_turnstile.py`); file caps down from 10 × 20
    MB to **5 × 10 MB**, matching the form. **Proved** with the real route over
    seven cases: a valid token still returns 201 and writes its two rows; a
    missing token 400, a rejected one 403, an unreachable or 500-ing Cloudflare
    503 — each writing nothing; the shared-secret and honeypot paths unchanged;
    and a missing `TURNSTILE_SECRET_KEY` refuses with 503 rather than skipping
    the check.

    ✅ **Finished the same day** (`patch_quote_capture.py`): `quote_submission`
    jsonb and `submission_id` with a partial unique index; the whole payload
    kept instead of flattened into `notes`; a retry returns the first job and
    writes nothing; stored filenames generated (`<uuid>.<ext>` from the SNIFFED
    type, the sender's name kept only as the label); JPEG metadata stripped by
    `lib/stripExif.ts`, which walks the marker structure and drops Exif, XMP,
    IPTC and comments without re-encoding or adding a dependency; and
    `door_style`/`color` no longer written from the form. **Proved:** a
    hand-built JPEG loses its Exif and comment while keeping JFIF and its pixel
    bytes, a PNG and an unparseable file come back untouched, and the real route
    keeps every field, generates the path, refuses to duplicate a retry, and
    leaves the designer's columns empty. Spec sent to the website team as
    `oms-to-website-turnstile-2026-09-24.md`.

    ⚠ **The lesson is not "add Turnstile".** An optional check with an empty
    key looks identical to a working one from inside the code, and identical to
    an open door from outside. `if (secret)` is the shape to distrust — the
    same shape that let the payment hold read a copy nobody wrote.
22. **Customer-facing claim and stage wording, to match the website** (from
    the website team, 2026-09-21). Their copy dropped freight terms:
    "missing pieces or short shipment" → "anything missing from the order",
    "concealed damage and defects" → "damage found after unpacking, or
    defects", "ships to a local cross dock" → "ships to a local delivery
    depot". The ask: wherever a message a CUSTOMER reads describes a claim type
    in words, use the new wording. **Nothing in the contract moved** — the form
    still sends `shortage` and `concealed` to `POST /api/public/claims`, the
    `website` and `elapsed_ms` fields stand, and database values, internal
    names and staff-facing labels do not change. Not urgent before the claims
    endpoint; worth doing before the first real claim.

    ✅ **Checked 2026-09-21, nothing to change.** All five customer-facing
    files read whole:
    - `lib/customerFacing.ts` is the only place a stage becomes customer words.
      No claim-type wording at all, and "At cross dock" already reads "Arrived
      at our delivery partner" — with a comment insisting on "our delivery
      partner, never 'we'".
    - `app/api/public/claims`: `shortage` and `concealed` appear ONLY as
      accepted values. Every message a customer can see is generic — "the type
      of claim", the photo-count, size and format errors, "We could not record
      your claim." On success it redirects to the website's own
      `claim-received` page, so that confirmation's wording is the website's.
    - `app/api/public/lookup` takes its labels from `customerFacing.ts`.
    - `app/api/claim-submissions` and its promote route are staff-facing.

    So the OMS never describes a claim type in words to a customer, and never
    says "cross dock" to one either. **Decision:** the website says "delivery
    depot" and we say "Arrived at our delivery partner"; both avoid the
    internal term, which was the ask, and the two are close enough that no
    customer is misled — left as they are. ⚠ **The rule to keep:** a
    customer-visible string describing a claim type or that place belongs in
    `lib/customerFacing.ts`, not inline in a route, so the next person changing
    wording has one file to read.
25. **Found 2026-09-30, outside item 24, NOT fixed.**
    - ✅ ~~A customer's HEIC, WEBP or GIF keeps its metadata, GPS included~~ —
      fixed 2026-10-05 by narrowing: the quote form takes JPEG, PNG and PDF, as
      the website's own form already did, so nothing is stored that cannot be
      scrubbed, and nothing under a wrong `.pdf` name. Item 27 step 6.
    - ✅ ~~The quote route tells a customer "(max 20 MB)"~~ — the message reads
      the limit from its constant since 2026-10-05.
    - ✅ ~~The quote route leaves the storage object when its row insert
      fails~~ — removed with its failed row since item 43 (2026-10-13); the
      sweep clears the 09-28→30 orphans.
    - ✅ ~~`promote` writes a customer's claim photos as `general`~~ — fixed in
      item 27, with the rows already written.
    - ✅ **The metadata scrubber dropped a JPEG's Orientation** with the rest of
      its Exif, from 2026-09-24: a phone's portrait photo then displayed on its
      side. And it scrubbed nothing from a PNG, GPS included. Both proven
      against the real function and fixed in item 27; HEIC, WEBP and GIF were
      accepted unscrubbed on the QUOTE form until item 27's step 6 (2026-10-05).
    - ✅ ~~`AttachmentsPanel`: delete ignores the answer; not claim-aware;
      Receipt on custom jobs.~~ Fixed in item 24 step 2, with the Files tab's
      "Project tab" copy.
    - ✅ ~~`lib/ackStatus`'s `invalidateAck` race~~ — fixed with tickets in item
      37 (2026-10-07), reproduced against the real module before the fix.
    - A Shopify project's Files tab (`ProjectFiles`) lists files it cannot open:
      no download. (A custom job's Files tab is the panel, Download included.)
    - ✅ ~~`xlsx` installs from `cdn.sheetjs.com/xlsx-latest/xlsx-latest.tgz`~~
      — pinned to 0.20.3 in item 36 (2026-10-07). OMS-STATE §7.
    - **Held back 2026-10-07, each its own project:** Tailwind 4 (it alone
      clears the last nine audit entries — `braces`, `micromatch`,
      `postcss-selector-parser` and friends, all build-time, none shipped);
      TypeScript 7 (a new compiler); ESLint 10 (ESLint 9 is out of support,
      dev only); lucide-react 1.x (icon renames).
    - Take Next **16.4.1** when it is released: 16.4.0 is pinned exactly and was
      a day old when taken. Same proof as item 38.
    - ✅ ~~`NewOrderModal` styles one input with `var(--font-geist-mono,
      monospace)`~~ — the input was the picker's SKU search, removed with it in
      item 33 (2026-10-07).
    - `NewOrderModal` keeps a WARRANTY branch (the "about which order" search)
      that nothing can reach: the dashboard opens it for custom jobs only, and
      the orders hub opens `WarrantyClaimModal` for claims. Dead code, left in
      place by item 33 to keep that change to the picker.
    - ✅ ~~Check after the fonts deploy~~ — done 2026-10-01: production serves
      `DMSans_wght300_600-s.p.0roqa3ab3xhnr.woff2`, the exact content-hashed name
      the verified build produced, and Garrett checked the screens by eye. No
      pixel comparison was run.
    - ✅ ~~Deleting an order leaves its files in storage~~ — every delete path
      removes them first since item 43 (2026-10-13).
    - ✅ ~~Two near-simultaneous promotes both create a claim~~ — fixed in item
      29 (2026-10-06). Shown first: two presses at once through the deployed
      route created TWO warranty claims; through the new one, one.
    - The attachment DELETE skips its archived check if its `orders` read fails.
    - Stale comments: ~~the upload route's `ATTACHMENT_KINDS` "MUST match" the
      CHECK~~ (fixed in item 24 step 3, with the caps comment beside it);
      `archivedVia`'s doc comment sits above `activityDate`;
      `isStageOfferedForType` says samples run New → Entered → Delivered;
      ~~`ProjectFiles` sends people to a "Project tab" labelled Overview~~
      (fixed in item 24 step 2).
    - The quote webhook has SEVEN unused variables, not three: add `color`,
      `city`, `state`, `zip`.
    - `app/api/realtime-token` says a username "IS the user id"; `lib/auth` says
      the id is the immutable `team_members.id` and a username can be changed.
      It matters the day a policy filters on `sub`.
    - `lib/useRealtimeOrders.ts` opens by saying it feeds `setOrders` /
      `setWarranties`, which no longer exist.
26. ✅ **Documents known wrong, found 2026-09-30 — all corrected 2026-10-13**
    — each wanted its own look rather than a line in somebody else's commit.
    - ✅ ~~OPERATIONS §5: `QUOTE_WEBHOOK_SECRET` "Deliberately EMPTY"~~ —
      corrected 2026-10-01, the table row and the empty-by-design list both.
    - ✅ ~~OPERATIONS §2 says `POST /api/public/lookup` is "not built yet", and §12
      that the warranty question "blocks the public intake work".~~ Corrected
      2026-10-13; both routes exist.
    - ✅ ~~OPERATIONS §2 disagreed with `lib/customerFacing.ts`~~ — corrected
      2026-10-01 from the code: Entered → "Order has been processed", At cross
      dock → "Arrived at our delivery partner".
    - ✅ ~~"Four checks … of eleven" (OMS-STATE §6, OPERATIONS §3 and §6)~~ —
      corrected 2026-10-13 against the crontab and the account: six checks of
      thirteen; OPERATIONS §7 has the registry-token and helpscout-sync rows.
    - ✅ ~~OPERATIONS §5 puts the Graph secret in `.env.kamal`~~ — checked
      2026-10-13, it is not on the box; §5 corrected, §12 was right.
    - ✅ ~~Item 9 and OPERATIONS §9 say "the one NO ACTION edge"~~ — both name
      it one of item 14's two since 2026-10-13.
    - ✅ ~~Item 20 still reads "in progress"~~ — done, 2026-10-13. The "see
      below" had already been corrected: Open item 5 reads "above".
27. **The claims endpoint, to the website's 2026-10-01 contract**
    (`website-to-oms-open-items-2026-10-01.md`; the only item left on the
    website's critical path to launch). Decisions, all Garrett's, 2026-10-01: a
    short reference; flagged submissions kept, not dropped; Help Scout handles
    every reply and the OMS sends no email; Turnstile in one shared module;
    email claims entered as submissions; quote uploads narrowed to JPG, PNG and
    PDF.
    1. ✅ **The endpoint** (`patch_claims_contract.py`, migration
       `2026-10-01-claim-submissions-ref.sql`, run BEFORE the deploy). What it
       is: OMS-STATE §2. **Proved** through the real route, `lib/auth`,
       `lib/turnstile`, the new scrubber and `lib/fileValidation` against 17.6
       with both claims migrations: a genuine claim answers 201 `CR-1004` with
       CORS and every field stored; both storefront hosts, and no CORS for any
       other; the secret sent to Cloudflare is the CLAIMS widget's, never the
       quote form's; no token, a quote-form token, the wrong action, another
       host and Cloudflare down each give exactly the answer the page acts on,
       and only the missing token's 400 says "turnstile"; seven photos, 11 MB, a
       GIF, a missing name and an unreadable form are refused as "anything
       else"; none of those writes a row or a photo; the secret missing answers
       503 and logs it; a filled honeypot and a 0.8 s send are kept, flagged;
       the eleventh request in a minute gets 429 with CORS and Retry-After.
       Stored photos: a rotated GPS-tagged JPEG keeps Orientation 6 and loses
       its location and camera, a PNG loses its eXIf and text, both
       pixel-identical to the upload. The migration: refs given to existing rows,
       a second run changes nothing, a bad flag and a hand-set number refused.
       The quote route against its own old self through all eight Turnstile
       outcomes: status, body, CORS and log lines identical. Promotion, through
       the real route and database: the photos filed `customer_upload`, the
       notes opening with the reference, the report date carried.
    2. ✅ **The claims widget's secret** — set 2026-10-05, a production key
       (`0x`), length 35 in the running app; a post without a token now answers
       400 `turnstile_missing`.
    3. **The reply to the website**, by number, once deployed.
    4. ✅ **The joint test** (their item 10), 2026-10-05: a genuine claim from the
       live page answered 201 and the received page showed `CR-1003`; it arrived
       with every field and its photo, and promoted to `WRN-1052-1` with the
       reference in its notes and the photo filed `customer_upload`. ⚠ **It came
       in flagged `honeypot`**: Garrett filled the form with Chrome's autofill,
       which filled the hidden field labelled "Company website". Kept, as
       decided — the old route would have binned it. From 2026-10-05 the flag
       keeps what the field held (`patch_screening_value.py`). **The website's
       to fix:** a name and label autofill does not recognise, or no honeypot,
       since Turnstile runs first and is the control.
    5. ✅ **Email claims entered as submissions** — item 30, 2026-10-06.
    6. ✅ **Quote uploads narrowed to JPG, PNG and PDF**
       (`patch_quote_types_note_label.py`, 2026-10-05). The website's form had
       already narrowed in its picker and its own check, so nothing it offers is
       refused. **Proved** through the real quote route before and after: a HEIC
       accepted, then refused 415 naming "JPEG, PNG or PDF"; an 11 MB JPEG's
       message "max 20 MB", then "max 10 MB"; a JPEG accepted both times. The
       `.pdf` naming is exact with only these three.
    7. ✅ **The customer-note label** says "written to the Shopify order" only
       on an order with a `shopify_id` (same script, 2026-10-05). The website
       asked where a customer could see a claim's note; the answer was nowhere —
       the PATCH route writes notes to Shopify only for a row with a Shopify
       order, the public lookup never returns notes — but the label said so on
       every order. `Order` gained `shopify_id` for it: GET /api/orders always
       sent the column, and `shapeOrder` dropped it.
28. **Claims to Help Scout** (`patch_claims_to_helpscout.py`, migration
    `2026-10-05-claim-helpscout.sql`, run BEFORE the deploy). Decided by
    Garrett 2026-10-05: the OMS first, then Help Scout; only claims from then
    on; a 15-minute retry. Inbox `373175` (JK Cabinets 2 You, info@). The
    conversation is the website's specification (their note of 2026-10-05,
    items 3 to 8). What it is: OMS-STATE §2.
    **Proved** against 17.6 with every claims migration and a fake Help Scout
    API built from its documentation, through the real claims route, job and
    client: a claim sent the moment it is recorded, with the exact subject, the
    one tag, type `email`, status `active`, the inbox, no `autoReply` or
    `imported`, the customer's name split, the claim's own arrival as
    `createdAt`, the form's labels, the customer's text escaped, an internal
    note, and its scrubbed photo on the customer thread; Help Scout down at
    arrival, then sent by the job; an attempt that died before recording its
    conversation, found and not repeated; an expired token, one fresh token;
    four failed attempts, the job answering 500 naming the claim; earlier rows
    never sent; not configured, claims kept and the job saying why; two
    senders at once, one conversation; CR-2003 never matching CR-20030; a
    refused photo, the conversation standing and the card naming the photo; a
    wrong cron secret, 401. The migration: existing rows `skipped`, new ones
    `pending`, the lease handing a claim to one caller only, both constraints,
    no access for a signed-in session. The card in every state. A STRICT
    typecheck against the real store types, every file proven read, and a
    misuse of `projects` proven caught.
    **After the deploy (Garrett):** the crontab line
    `*/15 * * * * /home/garrett/cron-jobs/run-cron.sh /api/cron/helpscout-sync`;
    a healthchecks.io check named `helpscout-sync` (period 15 minutes, grace
    30); its line in `~/cron-jobs/healthchecks.map`, typed on the box. Then one
    live claim, to confirm the real API — notably that Help Scout takes a
    10 MB photo, which its documentation does not bound.
    **Verified live 2026-10-06:** CR-1004 became conversation #17 with the
    subject, the tag, the form's labels, all four photos and the internal
    note, and the website's workflow sent one confirmation within a minute.
    Two Help Scout settings passed to the website team: Outlook flags the
    confirmation as unverified ("via helpscout.net" — jkcabinets2you.com needs
    Help Scout's DKIM and SPF records — ⚠ in place since: both DKIM records
    in DNS and passing at Yahoo, checked 2026-12-22, 11-06 §6.43), and Help Scout's "How would you rate my
    reply?" sits under an automatic message. **The website removed its
    honeypot from both forms on 2026-10-06** (Chrome autofilled it with the
    company name, as CR-1004's stored value showed): the OMS check stays and
    finds nothing; `elapsed_ms` still flags.
29. **Claim submissions are claimed like orders**
    (`patch_claim_submission_claims.py`, migration
    `2026-10-06-claim-submission-claims.sql`, run BEFORE the deploy). Garrett,
    2026-10-06: once claimed, locked to that person. What it is: OMS-STATE §2.
    **Proved** on 17.6: every path through `claim_submission()`,
    `release_submission()` and `begin_promotion()`; two concurrent sessions,
    the second waiting on the first's lock and then refused `promoting`.
    Through the real routes: an unclaimed submission promoted and claimed for
    the promoter; someone else's claim refusing a member AND an admin, with no
    claim created; two presses at once, one claim (the deployed route, as a
    control: two); a failed create releasing the lease at once and a corrected
    retry succeeding; every claim-route answer. The card rendered in each
    state, someone else's not opening, Claim and Release each sending one
    request. A strict typecheck against the deployed store's real types.
30. **Emailed claims** (Garrett, 2026-10-06): staff enter everything by hand —
    the details, the date and time the customer's email arrived (which the
    claim is judged against), and JPEG or PNG photos, scrubbed; PDFs and every
    other type refused. They paste the Help Scout conversation's link, checked
    to be a real conversation in inbox 373175 not used by another claim; the
    entry is claimed by whoever made it, and the push adopts that conversation
    — `oms-claim` added to its tags, the subject set — instead of creating
    one. The website's workflow should fire when the tag arrives; a live test
    with the website team proves it, and they hold a manual fallback.
    ✅ **Built** (`patch_emailed_claims.py`, migration
    `2026-10-06-claim-emailed.sql`, run BEFORE the deploy). **Proved** on 17.6:
    the migration's three constraints and one-per-conversation index refusing
    each bad row. The public route, refactored onto `lib/claimIntake`, run
    through the whole 2026-10-01 claims suite against the DEPLOYED route:
    22 cases, identical output, the stored photos byte-identical. Through the
    real staff route, push and promotion against a fake Help Scout: an emailed
    claim recorded with its source, enterer, conversation, claim and exact
    time (2:05 pm Arizona = 21:05 UTC), its conversation adopted — tags kept
    plus `oms-claim`, subject set, the note — with no conversation created;
    the same email twice, another inbox, no such conversation, a bare number,
    a future time, February 30, no time, a PDF, seven photos, Help Scout down
    (nothing written), Help Scout unconfigured, signed out: each refused with
    its reason; a merged conversation's link followed to the one it became;
    tags already carrying ours not rewritten; two entries of one email at
    once, one row and a 409; promotion's notes saying "by email, entered by"
    with the entered time as the report date. The form and band rendered and
    driven. A strict typecheck against the real store types.
    ✅ **Verified live 2026-10-07** (Garrett): an emailed claim entered from its
    conversation's link became an OMS claim, adopted that conversation —
    subject, `oms-claim`, note — and the website's workflow sent its
    confirmation once, in the customer's own thread. So the workflow DOES fire
    on a tag added later through the API; the website's manual fallback is not
    needed.
31. **Requests over 10 MB were cut off; claim refusals are keyed**
    (`patch_request_size_and_error_keys.py`, 2026-10-07). The website reported
    a 400, not mentioning Turnstile, for a claim with one 8 MB photo. The
    proxy logged it as 15,009,757 bytes, and Next logged "Request body exceeded
    10MB for /api/public/claims": `proxy.ts` runs on every route, Next buffers
    each body for it up to `experimental.proxyClientMaxBodySize`, 10 MB by
    default, and CUTS OFF the rest, so the form could not be read. The same cap
    broke quotes and staff uploads over 10 MB. **Fixed:** 64 MB, and the claims
    route refuses anything larger with 413 `photos_too_large_total` before
    reading it. **Proved** on real Next 16.2.12 with a `proxy.ts` on every
    route: a 15 MB form failed to parse under the default and logged the same
    line, and was read whole with the setting; a 70 MB form was still cut off,
    which is why the route checks the declared size first. The claims route
    driven through every refusal, each key, field and file read back; the
    Turnstile answers unchanged; the emailed-claims suite rerun, all 12 cases
    identical. **The website's own question:** one 8 MB photo arrived as a 15 MB
    request — as if sent twice. Passed to them to check; CR-1003 earlier sent
    one photo and stored one. **Their answer, 2026-10-07:** the page cannot send
    a file twice — that test most likely carried more than one photo. Their
    10 MB and ours are the same number, 10,485,760 bytes, and ours refuses only
    a file LARGER than that. Error keys are live on their page. Larger photos
    confirmed working through the page and the OMS after the deploy. And
    info@ now forwards into Help Scout — before 2026-10-07 an emailed claim
    never reached the inbox at all.
32. **Every action is a pill** (`patch_pill_actions.py`, 2026-10-07; Garrett's
    rule, OMS-STATE §1). The warranty band's four underlined actions — Claim
    from an email, In Help Scout, Claim, Release — and the email form's
    borderless Cancel became pills in the OMS's own styles. "In Help Scout"
    moved out of the card, which is itself a button, into the claim row.
    **Proved:** no class list in either file underlines anything; the band and
    the form rendered and driven, every action still doing what it did.
    Screens not yet pulled were not checked; a repository-wide search lists
    any underlined action left. It found four, all on the admin mappings page
    — made pills in item 33.
33. **The Shopify product picker is gone from `NewOrderModal`; the mappings
    page's actions are pills** (`patch_picker_removed_map_pills.py`,
    2026-10-07). The modal is only ever opened for a custom job — the
    dashboard passes `custom`; the orders hub offers create for custom jobs
    and claims only and opens `WarrantyClaimModal` for claims; the server
    creates nothing else by hand (`MANUAL_CREATABLE_TYPES`). So the picker
    showed in exactly the place it did not belong, and listed nothing for
    anyone but an admin (`/api/shopify/sync` is `requireAdmin`). Removed: its
    state, the catalogue fetch on open, the vendor list, the four handlers, the
    "SKUs & quantities" block, and `sku`, `sku_items` and `vendor` from what is
    sent — the route defaults all three to what an empty picker sent.
    `/api/shopify/sync` and the admin Shopify page are untouched. **Proved:**
    old and new modals rendered for a custom job — the old fetched the
    catalogue, showed the picker and sent the three fields; the new does none
    of it and sends every other field identically, door style and colour kept.
    The admin mappings page's four underlined buttons (dismiss, try again, not
    needed, undo) are neutral pills; no class list on it underlines anything.
    A strict typecheck of both against the real store types.
34. **A claim's progress as Help Scout notes** (`patch_claim_progress_notes.py`,
    migration `2026-10-07-claim-helpscout-notes.sql`, run BEFORE the deploy;
    Help Scout part 2). What it is: OMS-STATE §2; the decision: OPERATIONS §10.
    **Proved** on 17.6, every statement as `service_role` on a database with no
    hand-made grants: the trigger queued a creation, a move and a tracked move
    to Shipped, and ignored a notes-only edit, a cabinet order's move and a
    move to the same stage; the lease handed out only a claim's oldest note.
    Through the real promote route (its `createWarranty` stand-in INSERTING the
    row, so the trigger fired) and the real sweep, against a fake Help Scout:
    the "created" note sent at once; three moves each sent at once, in order,
    the tracking number on Shipped only; two moves during an outage held, then
    sent in order; a claim logged by hand waiting ten minutes, then skipped; a
    claim whose submission was not yet in Help Scout waiting; four failed
    sweeps raising the alarm, naming the claim and the stage. The claimer's
    name read from a real `team_members` table. **Not driven:** the PATCH route
    itself — five of its modules were not pulled. Its hook was typechecked
    against the route's real variables (a misnamed one fails), and makes the
    exact call the tests drove. The first live stage move proves it.
    ✅ **Verified live 2026-10-07:** CR-1009 promoted to WRN-1053-1 got its
    "created" note at 1:29 pm and its move to In review at 1:30 pm, both `sent`
    after one attempt — the PATCH route's part, proven in production.
35. **Deleting a claim closes its Help Scout conversation**
    (`patch_claim_delete_closes.py`, migration
    `2026-10-07-claim-helpscout-close.sql`, run BEFORE the deploy). What it is:
    OMS-STATE §2; the decision: OPERATIONS §10. **Proved** on 17.6, as
    `service_role`: only a claim with a conversation queued a close; a claim
    logged by hand and a cabinet order queued nothing; the deleted claim's
    unsent notes went with it; its submission was unlinked with the reason;
    the number reused got NO link; existing links to deleted claims unlinked
    by the migration. Against a fake Help Scout: a deletion closed the
    conversation after its last note, the conversation still there; a
    conversation deleted in Help Scout skipped, its later notes and its close
    too, without piling up; a deletion during an outage retried, then closed;
    a reused number sending nothing to the old conversation; the sweep clean.
    The part-2 suite rerun on the new code: 7 of 7, identical. Strict
    typecheck. **Not driven:** the DELETE route — the same five modules; its
    hook typechecked, the exact call the tests made.
    ✅ **Verified live 2026-10-07:** deleting WRN-1053-1 closed CR-1009's
    conversation after its note, `sent` on the first attempt. The migration
    unlinked EIGHT submissions (CR-1001 to CR-1008) already pointing at deleted
    test claims.
36. **`xlsx` pinned to 0.20.3** (2026-10-07, with item 37; the URL replaced by
    a counted `sed`, the docs by `patch_docs_xlsx_and_ack.py`). The box hashed the
    lockfile's expectation, the versioned file and "latest": all three
    `sha512-oLDq3jw7…`, so the same bytes. `npm ci` on the box, which checks
    the integrity against the new URL, passed before the commit. OMS-STATE §7.
37. **The acknowledgment verdict race is fixed** (`patch_ack_tickets.py`,
    2026-10-07). `invalidateAck` started a second request without stopping the
    first, and whichever ANSWERED last won — so after an upload the panel could
    show the verdict from before it, on the gate that decides whether an order
    may advance; the first request's cleanup also deleted the second's
    in-flight marker. Now every request takes a ticket and only the newest may
    write, as `lib/attachments`; its cache-until-invalidated behaviour is kept.
    **Proved** against the real module, old and new: a slow red answer landing
    after a fast green one replaced it in the old (green, then red) and was
    dropped in the new (green stays); loading, two views sharing one request,
    invalidating, caching, a server error and no network gave identical output
    from both. The public functions are unchanged, so no caller changed.
    `lib/attachments`' header, which said ackStatus did not take tickets, is
    corrected. Strict typecheck of both.
38. **Dependencies upgraded; Next 16.4.0, pinned exactly** (2026-10-07; the
    lockfile by `npm`, the docs by `patch_docs_deps_upgrade.py`). Why and what:
    OMS-STATE §7. **Proved before committing:** on real Next 16.4.0 (and 16.3.8,
    the alternative), a `proxy.ts` on every route with the 64 MB setting read a
    15 MB form whole and cut a 70 MB one at 64 MB, no deprecation; the three
    brand fonts compiled from the repo. On the box: the typecheck clean with
    every upgrade; `npm audit --omit=dev` 0; `xlsx` still pinned; and the IMAGE
    built from the working tree with its secrets —
    `( set -a; . ./.env.kamal; set +a; ... docker build --secret id=X,env=X ...
    -t cabinet-orders:upgrade-test . )` — because kamal builds from the last
    commit. Two of my commands misled on the way: `npm install next@16.3.8`
    recorded a caret and `npm update` then took 16.4.0; and `npm audit fix`
    exits non-zero while anything remains, which stopped a `&&` chain.
39. **The vendor PDF, redesigned** (`patch_vendor_pdf_design.py`, 2026-10-07;
    Garrett's mockup and tweaks). What it shows: OMS-STATE §3. **Proved**
    through the REAL route — its decoder, vendor lookup and data helpers; only
    the database, sign-in and the mapping tables stood in — printed by
    Chromium 141 under the route's own content-security policy (no refusals;
    the inline logo drawn): SHO-1053 as the mockup; a 28-line, three-page order
    (column heads repeat; no row split; every modifier visible); a combined PDF
    without a vendor; an order with every issue, each flagged and the clean one
    flagging none. Lato chosen by printing it beside DM Sans against the
    mockup. Caught on the way: a footer fixed to the page HID a row at the foot
    of page 2 (moved into the page margin); a rounded first header cell left a
    pale seam (the table is rounded instead); the ZIP check passed every address
    with a five-digit house number (moved to the end); the footer's time was
    UTC. Strict typecheck.
40. **Acknowledgment discrepancies on their lines; Full Order gets the PDF's
    header** (`patch_discrepancies_full_order.py`, 2026-10-07; Garrett). What
    it is: OMS-STATE §3. **Proved:** the real export route with a red
    acknowledgment of every kind — a quantity, the modifications, a line
    missing, a line extra, a misspelt name — each on its line, the extra in its
    own section, the name under the customer's, the banner counting five, and
    "Keyed By" a NAME for a claimed order (it printed the id); the clean order
    flags nothing. Printed under the route's policy. On screen, rendered with
    the same acknowledgment through the real `useAckStatus`: Full Order's
    header, banner, notes and extra line; the Overview's count, NO breakdown,
    the pill calling the modal's handler, Manual Push kept. Strict typecheck of
    all seven files; the modal, among stand-ins for its unrelated imports,
    raises exactly the three errors the DEPLOYED modal raises among the same
    stand-ins — a control proving the change adds none.
41. **Discrepancies explained; the phone a red check; a tag on Full Order**
    (`patch_ack_explained_phone.py`, 2026-10-07; Garrett, after SHO-1054 was
    acknowledged in the wrong colour and showed every cabinet "wrong"). What
    it is: OMS-STATE §3. **Proved** with the real reconciler, display module
    and fingerprint on SHO-1054 as it happened — six lines in Painted Linen
    acknowledged in Painted Harbor, a wrong phone written with +1: ONE
    headline, a colour note on each line, nothing "extra", the phone flagged
    and the address not; a right phone written five ways green; an older
    acknowledgment's phone split from its address; a door-style change named;
    a real extra cabinet kept; addresses without a phone green. The
    fingerprint: the old recipe reproduced exactly without the phone; neither
    old nor new acknowledgments stale on an unchanged order; a phone change
    stales only new ones. On screen and on the PDF through the real routes.
    Strict typecheck of eleven files; the deployed-modal control again; a
    caller without the phone FAILS (TS2741). ⚠ Before deploying, a query
    showed no order has a phone in its own address, so no fingerprint moved.
    Left: an acknowledgment phone written with an extension ("ext 4") leaves
    that text in the address, which then differs — shown, not hidden.
42. **Terms consent kept with every order** (`patch_terms_consent.py`,
    migration `2026-10-07-project-terms-consent.sql`, run BEFORE the deploy;
    the website team's request). What it is: OMS-STATE §3. **Proved:** the
    real webhook driven with signed payloads — a create with consent stores all
    four as sent; without, nothing, and logs `no_terms_consent` for that order
    alone; an update without consent leaves it and writes no consent column;
    an update adding it records it (names in any case, values trimmed); a blank
    `Terms agreed` is none. The migration twice on PostgreSQL 16 (corrected
    2026-10-13: this said 17.6, production's version) over an existing
    project. On screen: recorded (21:15 UTC shown as 2:15 PM Arizona, the v1
    wording readable), missing (pill, banner, row), before the cut-off and a
    custom job (nothing). Strict typecheck; the control against the deployed
    webhook and modal raises the same errors. **Confirmed live** (2026-10-13):
    SHO-1057 to SHO-1059, both routes, all four values as sent. **The cut-off,
    set from the orders** (`patch_consent_cutoff.py`): at first midnight
    2026-10-07 Arizona, it flagged SHO-1054 to SHO-1056 — placed before the
    website's update (Garrett). SHO-1056 arrived at 21:39:32 UTC on 2026-10-08
    and SHO-1057's customer agreed at 21:56:42, so the update went live between
    them: `CONSENT_REQUIRED_FROM` is 21:40 UTC on 2026-10-08. Staff record
    consent they obtain by email since item 46.
43. **Files go with their order; the storage sweep** (`patch_order_files.py`,
    migration `2026-10-13-storage-orphans.sql`, run BEFORE the deploy). What it
    is: OMS-STATE §3. **The orphan rule checked against production first:**
    32 of 36 attachment files unreferenced; all 4 live attachments matched
    their file, none was missing one, no orphan sat in the folder of a living
    order; claim photos had none. **Proved:** the helper (230 files in batches
    of 100, a URL skipped, both failures reported); the single delete (files,
    then activity, then the order; storage failing: 500, the order kept); bulk
    (an archived job refused before storage is touched); a Shopify cancel
    through the real webhook (files before every row; storage failing: a
    retryable 500 and no row touched); claim photos not recorded (removed, all
    reported); the sweep (403 for a member; the dry run removes nothing; no
    confirm 400; a stale count 409; confirmed, each bucket's own). The function
    on PostgreSQL 16: exactly the orphans — live files, an upload minutes old
    and avatars kept — with `photo_paths` as jsonb or text[], twice, callable
    by `service_role` only. Strict typecheck: the same 17 stand-in errors as
    the deployed files, none new.
    **Afterwards (2026-10-13, by hand):** the ten test claim submissions,
    CR-1001 to CR-1010 — each `promoted` with its claim deleted, invisible —
    were deleted (nothing references `claim_submissions`: checked first) and
    the sweep removed their 26 photos. Storage: `claim-photos` 0,
    `order-attachments` 4 (the live orders'), `team-avatars` 1.
44. **A claim is closed, never deleted** (`patch_claim_close.py`, migration
    `2026-10-13-claim-close.sql`, run BEFORE the deploy; Garrett, after the
    test claims left their submissions pointing at nothing). What it is:
    OMS-STATE §3. **Proved:** the migration over the two claim Help Scout
    migrations, twice, on PostgreSQL 16 — a denial without a reason and an
    outcome on a custom job refused by the constraint; closing queues
    `closed` with outcome, reason and who, restoring `reopened` with what it
    had been; a stage move unchanged; the old delete path intact. The routes,
    recorded in order: approved touches no file; denied removes the claim's 2
    files, then the submission's 3 originals, then the rows, then closes;
    storage failing leaves it open; a claim somebody else holds is refused
    before any file; already closed, not a claim, no outcome refused; DELETE
    and a bare archive of a claim refused; a restore clears every closing
    field; bulk skips the claim. The sender through its queue: the DENIED and
    APPROVED notes set Closed, the reopened note sets Active, a stage note
    unchanged. The dialog: a denial needs its reason, trimmed; a refusal shown,
    the dialog kept. Strict typecheck against the REAL store: the same 13
    stand-in errors as the deployed files, none new; all ten read.
45. **A claim's next actions; "Ship from factory"** (`patch_claim_next_actions.py`;
    Garrett, after WRN-1059-1 at Parts ordered had a sentence and no way on).
    What it is: OMS-STATE §3. **Proved**, the panel rendered: a claim at Parts
    ordered gets the sentence, Enter dates and Move to Shipped, the fields
    read Production starts → Ship from factory, the ship-from-factory date
    alone saves, then "Ready to move to Shipped"; at Shipped, Enter dates
    opens tracking and delivery date, the tracking number alone saves
    (trimmed), then "Ready to move to Resolved"; a sample about to ship and
    cabinets at Entered UNCHANGED. The real order PATCH: a claim's tracking
    number saved at both stages with the stage untouched; a custom job still
    refused; a sample still shipped by its number. Strict typecheck with the
    real categories and requirements: the same 11 stand-in errors as the
    deployed files, none new. ⚠ Open: a claim's Help Scout "Shipped" note
    carries tracking only if it was entered BEFORE the move — usually after.
46. **Consent staff obtain by email, recorded** (`patch_record_consent.py`,
    migration `2026-10-13-project-consent-evidence.sql`, run BEFORE the deploy).
    What it is: OMS-STATE §3. **Proved:** the shared readers — real links in
    every shape, look-alikes refused, 15:05 Arizona as 22:05 UTC, Feb 30,
    10:75 and 25:00 refused (the claims route's copy read 10:75 as 11:15:
    tightened when moved). The route: every refusal — not Help Scout, no
    time, the future, no purchase, consent already there (left untouched),
    Help Scout unconfigured or down, no conversation, another inbox —
    writing nothing; recorded: the time, v1, email, who, the conversation,
    the project returned, each group's activity. On screen: Missing with the
    button; the dialog shows the wording, needs both fields, keeps a refusal
    open; recorded shows who and the link, no button, no banner. The
    migration twice over website consent, untouched. Strict typecheck: the
    same 7 stand-in errors as the deployed files, none new.
47. **Shopify orders are removed in Shopify; webhook-health skips cancels**
    (`patch_shopify_removal.py`; Garrett, after deleting SHO-1054 to SHO-1056
    in the OMS left their purchase records behind). What it is: OMS-STATE §3.
    **Proved:** the real delete — cabinets, samples and hardware refused
    `shopify_owned` touching nothing, a claim still `claims_are_closed`, a
    custom job deleted with its file first. webhook-health against a Shopify
    of three settled orders — one cancelled with no project, one with its
    project, one MISSING its project: the deployed job failed naming the
    cancelled #1070 as lost ingestion beside the real #1072 (the control: the
    false alarm is real); the fixed job named #1072 alone and skipped one
    cancel; with every project present, green. Strict typecheck: the same 11
    stand-in errors as the deployed files, none new.

---

## Process — what cost time today, and what to do instead

**⚠ A DELETION NEEDS A MARK, or the patch script thinks it is already applied.**
These scripts decide state per edit: `new` present once means applied, `old`
present once means pending. That works for an insertion, where `new` contains
`old`. It is wrong for a DELETION, where `new` is a SUBSET of `old` — the
replacement text is already in the file before the edit runs, so the script
reports PARTIAL and refuses. An empty `new` is worse: `count("")` is the length
of the file, so the edit looks applied every time. Both bit on 2026-09-16.
**Give every deletion a short comment saying what went and when.** It makes the
replacement unique, and it leaves the reason where the code used to be.

**⚠ THE FULL RULE, since fixing deletions broke insertions the same day:** an
edit is APPLIED when `new` is present once AND `old` is either gone or contained
in `new`. "`new` present" alone misreads a deletion; "`old` gone" alone misreads
an insertion, where `old` stays in place by design. The script's own second run
caught the second mistake as PARTIAL — which is what the second run is for.

**⚠ "SUCCESS. NO ROWS RETURNED" IS NOT EVIDENCE A MIGRATION APPLIED.** The
Supabase SQL editor shows it for a statement that changed something, a statement
that changed nothing, and a SELECT that matched nothing. On 2026-09-16 a
constraint migration reported it and had added nothing; only the listing query
showed that. **After every migration, run the query that lists what it should
have created, and read the rows.**

**⚠ ASK THE SQL EDITOR QUESTIONS THAT ALWAYS RETURN A ROW.** The same message
answers a SELECT that matched nothing. On 2026-09-30 it was the first sign that
the specs this session believed in did not exist, and it could not say so. Wrap a
check in `count(*)` or `coalesce(json_agg(...), '[]')`, so empty is a visible 0 or
`[]`. The editor also shows only the LAST statement's result: one query per run.

**⚠ A CHECK'S FUNCTION MUST BE EXECUTABLE BY EVERY ROLE THAT WRITES THE TABLE**,
or that role cannot write ANY row — Postgres checks the permission before the
constraint's own `is null` short-circuits (proven 2026-09-30). Which roles write
is decided by RLS: read `pg_policies` before choosing the grant.

**⚠ THE `grep` EXIT CODE BIT A TEST RUNNER TOO** (2026-09-30): a clean fixture
load printed nothing, `grep -v` exited 1, and the `&&` chain skipped the seed —
the first run tested an empty table, and passed. A proof prints the row counts of
every database it creates.

**⚠ PUBLISHED IS NOT DELIVERED.** A table in the realtime publication reaches a
browser only if the browser's role may SELECT it. 2026-09-15 checked the
publication and not the policy, and for two weeks every trail row but a stage
move or an archive needed a refresh — which came to look like how it worked.
Verify a realtime change with a SECOND TAB that did not make the change.

**⚠ A MIGRATION ENDS WITH ITS OWN CHECK.** On 2026-09-30 the specs migration
took three runs to land in the SQL editor. The first two did not apply, and why
was never established; the one that did answered only "Success. No rows
returned" — the words a run that does nothing also gives. Put the verifying
SELECT last in the file, so one run answers with the evidence. Prefer `if not
exists` to DROP: the editor may stop to question a DROP, which is one unconfirmed
explanation for the two runs that did not apply.

**⚠ A BUILD THAT FETCHES FROM A THIRD PARTY FAILS FOR REASONS NO COMMIT HOLDS.**
2026-10-01: the deploy of `e027ee9` failed in `next/font/google`'s download of
DM Sans, and a retry of the same commit built. How that was told apart from a
code fault: the same commit, the same unchanged lockfile under `npm ci
--frozen-lockfile` (so the same packages), and nothing the commit touched
anywhere near the error — leaving only what Google answered. **Read the build
log's error and its import trace before reverting anything.** The fonts are in
the repo now (OMS-STATE §7), and `xlsx` is pinned (item 36).

**⚠ A FIXTURE CARRIES PRODUCTION'S GRANTS, OR IT TESTS SOMETHING ELSE.**
2026-10-01: the claims route answered 500 in the proof, because the test database
lacked Supabase's default grant of a new table to `service_role`. Read the grants
production actually has (`information_schema.role_table_grants`) and give the
fixture the same.

**⚠ AN ASSERTION CHECKS THE TYPE FIRST.** The same day, "the reference fits the
page" passed on `undefined`: the regex matched the string "undefined". Assert
`typeof x === "string"` before what the string looks like.

**⚠ A CHECK CONSTRAINT PASSES WHEN ITS EXPRESSION IS NULL.** 2026-10-05: `check
(value is null or (screening = 'honeypot' and ...))` let a value in with NO flag,
because with `screening` null the comparison is NULL, not false. A constraint
refuses only on false. Compare a nullable column with `is not distinct from`, and
test the row the constraint exists to refuse.

**⚠ A TYPECHECK THROUGH AN `any` STUB CHECKS NOTHING THAT FLOWS FROM IT.**
2026-10-05: the first build of the note-label fix read `liveOrder.shopify_id`,
which `Order` did not declare. The proof passed, because its stand-in store
returned `any`, and `liveOrder` derives from the store. The box's `npx tsc
--noEmit` refused it before the commit, as the deploy chain is built to. A
stand-in must carry the real TYPES of what flows from it; prove it by making
the change that failed on the box fail locally first.

**⚠ A HAND-WRITTEN STAND-IN TYPE CAN BE WRONG; COPY THE REAL ONE.** The typed
stand-in written for that fix declared `projects` as an array; the real store
says `Record<string, Project>`. It passed only because that run relaxed implicit
`any`. From the Help Scout push on, the stand-in is `StoreCtx` copied verbatim
from `lib/store.tsx`, the typecheck is strict with nothing relaxed, and a
deliberate misuse of a store field is shown to fail.

**⚠ A COMPARISON OF TWO CRASHES PROVES NOTHING.** 2026-10-06: the first
"deployed route vs refactored" diff of the claims suite came back IDENTICAL —
because both runs died at the second case, unable to find a test photo. Before
reading a diff, count what ran and look for errors.

**⚠ A STAND-IN MUST PASS THE DATABASE'S ERROR CODES THROUGH.** The same day,
two entries of one email answered 201 and 500, not 409: the route turns a
unique-index violation (SQLSTATE 23505) into a clear 409, and the test's
Supabase stand-in dropped the code that PostgREST sends. Fixed in the
stand-in, not the route.

**⚠ A FRAMEWORK DEFAULT IS A LIMIT TOO.** 2026-10-07: the claims route allowed
six 10 MB photos, and Next silently allowed 10 MB in total, cutting off the
rest because `proxy.ts` runs on every route. Nothing in the repo said 10 MB.
When a request fails below its stated limits, read what the proxy and the app
logged about it — here the request's real size, and Next's own warning.

**⚠ A TRIGGER RUNS AS WHOEVER WRITES THE ROW.** 2026-10-07: the notes queue was
first created relying on Supabase's default privileges for `service_role`. The
trigger that fills it runs as the role updating `orders` — the API's
`service_role` — so had those defaults been missing, every stage change on a
warranty claim would have FAILED, not merely gone unnoted. Found because the
test database has no such defaults. Grant a trigger's tables outright.

**⚠ A STAND-IN'S MISSING CALL LOOKS LIKE A REAL FAILURE.** 2026-10-07: the
notes sender's lookup moved to `.order().limit()`, which the Supabase
stand-in did not have. The sender caught the TypeError and recorded a failed
note — a plausible outcome, so the test read like a behaviour. When a test
fails where it should not, check first that the stand-in supports every call.

**⚠ ACCOUNT FOR EVERY COUNT.** 2026-10-07: two test cases each counted one
discrepancy more than expected. Chasing that one found `phoneKey` falling back
to an address's loose digits — house number and ZIP make ten — which would have
turned every acknowledgment with such an address red. A number you cannot
explain is a bug until it is explained.

**⚠ A STAND-IN GENERATOR MUST NEVER TOUCH A REAL DECLARATION.** The same day a
loosened condition appended `any` stand-ins onto the store's and the mappings'
real types; `skipLibCheck` hid the duplicates, and the typecheck would have
quietly checked less. Restored, and the generator skips any module that has one.

**⚠ `npx tsc --noEmit 2>&1 | grep -E "error TS"` inverts the exit code.** `grep`
exits 1 when it finds nothing, so a **clean** typecheck looks like failure and a
**failing** one looks like success. Chained with `&&`, this deployed a broken
commit. Use bare `npx tsc --noEmit` and chain everything with `&&`:

```bash
cd ~/cabinet-orders \
  && python3 ~/patch_x.py . \
  && npx tsc --noEmit \
  && git add <files> \
  && git diff --cached --stat \
  && git commit -m "..." \
  && git push origin main \
  && kamal deploy 2>&1 | tee kamal-deploy.log
```

**⚠ `git diff --cached --stat` before every commit.** The build compiles what is
**committed**; `tsc` on the box checks the **working tree**. A file left
unstaged passed locally and failed the build — twice.

**⚠ Changing a shared signature means `git grep` on the box first.** Auditing
callers in the files you happen to hold is not auditing callers.
`components/OrderEntryActions.tsx` was not in the pulled set, and its call broke
the build.

**⚠ `components/OrderModal.tsx` cannot be typechecked in isolation** without
every component it imports. Three failures today were symbol *availability* in
that file — a prop type too narrow, a `useEffect` referencing a `const` declared
110 lines below it. Be slower about anchor placement there specifically.

**⚠ A patch must not check for the symbol it removes.** One script's
prerequisite looked for `claimOverride` — the very thing it deleted — so its
second run refused its own work. Prerequisite checks should accept either state:
the marker it needs, *or* the marker it leaves behind.

**⚠ Post-condition counts are guesses until measured.** Nearly every patch in
this session failed its own post-conditions on the first run because an
identifier appeared in a doc comment, twice in one condition, or twice on an
import line (`import { X } from "./X"`). That is the check working. Measure,
then set the number — never relax the check to make it pass.

**⚠ Verify the deployed image, every time — from inside the repo:**

```bash
cd ~/cabinet-orders \
  && HEAD_FULL=$(git rev-parse HEAD) \
  && test -n "$HEAD_FULL" \
  && git log -1 --format='HEAD %H %s' \
  && docker ps --filter label=service=cabinet-orders --format 'IMAGE {{.Image}}' \
  && docker ps --filter label=service=cabinet-orders --format '{{.Image}}' | grep -qF "$HEAD_FULL" \
  && echo "DEPLOYED" || echo "MISMATCH (or a step above failed)"
```

⚠ **AN EMPTY HEAD PASSED THE OLD CHECK.** Run outside the repo, `git
rev-parse` fails, `HEAD_FULL` is empty, and `grep -q ""` matches every line: on
2026-09-16 it printed DEPLOYED while the running image was five commits behind
and nothing had been deployed. `test -n` refuses the empty value, and the printed
HEAD and IMAGE lines let a person see what was compared.

---

## ⚠ The shape of every bug on 2026-09-28 to 09-30

Three in three days, all the same shape: **a change with a second place that
also had to change, and only one of them was checked.**

| The change | The second place | How it showed |
|---|---|---|
| `custom_specs` and `quote_submission` added to the `Order` type | `shapeOrder`, which maps columns field by field | Both `undefined` in every browser; the specs panel opened empty and a Save would have overwritten real specs |
| Two panels added to the repo | the typecheck target list, which is a literal array | "typecheck clean" reported twice on files that were never compiled |
| The webhook started writing `kind: "customer_upload"` | the CHECK constraint listing allowed values | Every customer upload rejected for two days — file in storage, no row, nothing in the pane |

**Before claiming a change works, ask what else has to know about it.** A type
does not enforce a mapper. A test list does not update itself. A column accepts
what its constraint allows, not what the code writes. Each of these is one query
or one `grep -c` away from being certain instead of assumed.

**2026-09-30 found four more of the same shape**, three before they shipped:
`rev` added to the specs document, and `readCustomSpecs`, which copies field by
field, would have dropped it in every browser; the specs moved to their own
route, and PATCH would have answered 200 for them had the field merely been
deleted; a CHECK calling a function, and every role that writes the table needs
EXECUTE on it. The fourth was live until 2026-10-05: the quote form accepted
HEIC, WEBP and GIF, which `stripImageMetadata` cannot scrub (Open 25; item 27
step 6 narrowed it). **And a fifth**, live since
2026-09-15 and found after the step-1 deploy: `order_activity` added to the
realtime publication, and the read policy Realtime also needed.

## The patch scripts

Changes ship as idempotent Python scripts in `~/`, not as diffs. Each validates
every anchor before writing a byte, writes nothing if any anchor misses, asserts
post-conditions on the result, and reports `ALREADY APPLIED` on a second run.
New components ship whole, with a `shasum -a 256` to check against.

If a script prints `MISS`, the file on the box differs from the copy it was
written against. **Do not hand-edit to make it apply** — send the miss back and
get a corrected script, or the box and the record diverge.

Scripts applied today, in dependency order:

```
patch_delivery_gate_terms.py
patch_next_action_panel.py
patch_custom_no_date_prompt.py
patch_next_action_dates_layout.py
patch_claim_header_full_width.py
patch_claimchip_userid_type.py
patch_split_order_info.py
patch_card_heading_icons.py
patch_override_ack_audit.py
patch_entry_actions_override.py
patch_claim_enforced_server.py
patch_claim_lock_modal.py
patch_webhook_delete_errors.py
patch_claim_lock_table.py
patch_claim_guard_uploads.py
patch_claim_lock_ack_panel.py
patch_gates_from_table.py
patch_auto_advance_and_dates.py
patch_webhook_events_table.py
patch_realtime_activity.py
patch_docs_2026_09_15.py
patch_archive_project_truth.py
patch_docs_archive_enforced.py
patch_store_revert_one_record.py
patch_docs_store_revert.py
patch_claim_override_on_success.py
patch_docs_claim_override.py
patch_payment_through_project.py
patch_docs_payment_through_project.py
patch_payment_group_copy_removed.py
patch_docs_payment_group_copy_removed.py
patch_archived_at.py
patch_docs_archived_at.py
patch_docs_registry_and_loader.py
patch_archived_read_only.py
patch_docs_archived_read_only.py
patch_archive_section.py
patch_docs_archive_section.py
patch_panels_read_only.py
patch_docs_panels_read_only.py
patch_modal_read_only.py
patch_docs_modal_read_only.py
patch_delete_archive_mode.py
patch_docs_delete_archive_mode.py
patch_dead_code_and_stale_comments.py
patch_docs_dead_code.py
patch_activity_dates_and_team_results.py
patch_docs_dates_and_team.py
patch_remove_order_importer.py
patch_docs_remove_order_importer.py
patch_archived_at_matches.py
patch_docs_registry_check.py
patch_digest_skips_archived_purchases.py
patch_docs_digest_and_wording.py
patch_docs_claim_wording_checked.py
patch_quote_form_turnstile.py
patch_docs_quote_form_turnstile.py
patch_quote_capture.py
patch_docs_quote_capture.py
patch_custom_specs_schema.py
patch_custom_specs_panel.py
patch_docs_custom_specs_panel.py
patch_quote_submission_panel.py
patch_docs_quote_submission_panel.py
patch_retire_quote_info_panel.py
patch_docs_retire_quote_info.py
patch_shape_order_carries_specs.py
patch_docs_shape_order.py
patch_quote_notes_and_alignment.py
patch_docs_quote_notes.py
patch_preferences_sections.py
patch_customer_vs_designer_files.py
patch_docs_file_bins.py
patch_attachment_kind_constraint.py
patch_system_map_redrawn.py
patch_docs_handoff_next_session.py
patch_specs_one_room.py
patch_docs_specs_one_room.py
patch_activity_readable.py
patch_docs_activity_readable.py
patch_attachments_shared.py
patch_docs_attachments_shared.py
patch_spec_ref_upload.py
patch_docs_spec_ref_upload.py
patch_files_by_room.py
patch_docs_files_by_room.py
patch_brand_fonts_local.py
patch_docs_brand_fonts_local.py
patch_claims_contract.py
patch_docs_claims_contract.py
patch_screening_value.py
patch_docs_screening_value.py
patch_quote_types_note_label.py
patch_docs_quote_types_note_label.py
patch_claims_to_helpscout.py
patch_docs_claims_to_helpscout.py
patch_claim_submission_claims.py
patch_docs_claim_submission_claims.py
patch_emailed_claims.py
patch_docs_emailed_claims.py
patch_request_size_and_error_keys.py
patch_docs_request_size_and_error_keys.py
patch_pill_actions.py
patch_docs_pill_actions.py
patch_picker_removed_map_pills.py
patch_docs_picker_removed_map_pills.py
patch_claim_progress_notes.py
patch_docs_claim_progress_notes.py
patch_claim_delete_closes.py
patch_docs_claim_delete_closes.py
patch_ack_tickets.py
patch_docs_xlsx_and_ack.py
patch_docs_deps_upgrade.py
patch_vendor_pdf_design.py
patch_docs_vendor_pdf_design.py
patch_discrepancies_full_order.py
patch_docs_discrepancies_full_order.py
patch_ack_explained_phone.py
patch_docs_ack_explained_phone.py
patch_terms_consent.py
patch_docs_terms_consent.py
patch_consent_cutoff.py
patch_docs_consent_cutoff.py
patch_order_files.py
patch_docs_order_files.py
patch_claim_close.py
patch_docs_claim_close.py
patch_claim_next_actions.py
patch_docs_claim_next_actions.py
patch_record_consent.py
patch_docs_record_consent.py
patch_shopify_removal.py
patch_docs_shopify_removal.py
patch_docs_handoff_2026_10_13.py
patch_created_row_once.py
patch_docs_created_row_once.py
patch_claim_tracking_note.py
patch_docs_claim_tracking_note.py
patch_activity_real_changes.py
patch_docs_activity_real_changes.py
patch_source_label_warranty.py
patch_docs_source_label_warranty.py
patch_attachment_delete_fail_closed.py
patch_docs_attachment_delete_fail_closed.py
patch_project_files_download.py
patch_docs_project_files_download.py
patch_reconcile_shopify_deletions.py
patch_docs_reconcile_shopify_deletions.py
patch_member_claims.py
patch_docs_member_claims.py
patch_dates_from_created_at.py
patch_docs_dates_from_created_at.py
patch_designer_color_and_ack.py
patch_docs_designer_color_and_ack.py
patch_kept_for_claims.py
patch_docs_kept_for_claims.py
patch_backward_clear_decision.py
patch_docs_backward_clear_decision.py
patch_docs_cron_log_reviewed.py
patch_docs_sla_and_lookup.py
patch_card_not_a_button.py
patch_docs_card_not_a_button.py
patch_claim_functions_as_live.py
patch_docs_claim_functions_as_live.py
patch_upload_read_fails.py
patch_docs_upload_read_fails.py
patch_claim_modal_save_guard.py
patch_docs_claim_modal_save_guard.py
patch_note_alarm_wording.py
patch_docs_note_alarm_wording.py
patch_shopify_writeback_changed.py
patch_docs_shopify_writeback_changed.py
patch_autoadvance_writeback.py
patch_docs_autoadvance_writeback.py
patch_docs_claim_note_order.py
patch_housekeeping_20_21.py
patch_docs_housekeeping_20_21.py
patch_neworder_no_claim_branch.py
patch_docs_neworder_no_claim_branch.py
patch_ack_phone_ext.py
patch_docs_ack_phone_ext.py
patch_favicon.py
patch_docs_favicon.py
patch_dashboard_unused.py
patch_docs_dashboard_unused.py
patch_health_deploys_row.py
patch_docs_health_deploys_row.py
patch_deploys_row_ghcr.py
patch_docs_graph_expiry.py
patch_digest_one_poster.py
patch_docs_digest_one_poster.py
patch_docs_lookup_and_wording.py
patch_create_modal_pills.py
patch_docs_create_modal_pills.py
patch_docs_alerts_and_digest_wiring.py
patch_attachments_realtime.py
patch_docs_attachments_realtime.py
patch_stage_events.py
patch_docs_stage_events.py
patch_stage_panel.py
patch_docs_stage_panel.py
patch_next_action_band.py
patch_docs_next_action_band.py
patch_one_stage_palette.py
patch_docs_one_stage_palette.py
patch_overview_columns.py
patch_docs_overview_columns.py
patch_details_card.py
patch_docs_details_card.py
patch_production_rows.py
patch_docs_production_rows.py
patch_notes_card.py
patch_docs_notes_card.py
patch_file_groups.py
patch_docs_file_groups.py
patch_attach_card.py
patch_docs_attach_card.py
patch_ack_files.py
patch_docs_ack_files.py
patch_ack_rule.py
patch_docs_ack_rule.py
patch_ack_in_use.py
patch_docs_ack_in_use.py
patch_files_delete.py
patch_docs_files_delete.py
patch_files_tab.py
patch_docs_files_tab.py
patch_specs_files_warning.py
patch_docs_specs_files_warning.py
patch_website_prefs.py
patch_docs_website_prefs.py
patch_specs_restyle.py
patch_docs_specs_restyle.py
patch_room_file_groups.py
patch_docs_room_file_groups.py
patch_removed_variants.py
patch_docs_removed_variants.py
patch_notes_confirmed.py
patch_docs_notes_confirmed.py
patch_file_delete_order.py
patch_docs_file_delete_order.py
patch_dead_code.py
patch_docs_dead_code.py
patch_delete_order.py
patch_docs_delete_order.py
patch_docs_sku_builder.py
patch_discontinued_colours.py
patch_docs_discontinued_colours.py
patch_keep_backorders.py
patch_docs_keep_backorders.py
patch_docs_handoff_2026_10_29.py
patch_docs_review_2026_10_29.py
```

⚠ **The list above is checked, not remembered.** On 2026-09-30 a pass over it
found `patch_system_map_redrawn.py` missing — the patch that redrew the map had
updated an item and never added itself here. Search this file for a script's
name before assuming it is recorded.

Outside git, in `~/cron-jobs/`: `check-registry-token.sh` (sha256
`a6c2f3dda6a95976eaa2e04bffa0a19d7583c0fdc883c61781f7c8eb267571a7`).

⚠ A prerequisite check keyed on a **CSS class** rather than on an interface once
refused a panel for being *newer*. Check props and exported symbols, not
styling.

---

## Housekeeping

- `pull*.tar.gz` files accumulate in the repo root and end up in every
  `kamal deploy` build context. `mv ~/cabinet-orders/pull*.tar.gz ~/`.
- Commit `c029fc1` carries the wrong message (it holds the dates-and-layout
  change under the custom-prompt commit's message). Left alone — it is pushed,
  and a follow-up commit is safer than rewriting shared history.

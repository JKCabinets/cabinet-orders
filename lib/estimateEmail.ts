/**
 * ⚠ THE ESTIMATE EMAIL (2026-12-19, item 18 part 1c; SESSION-HANDOFF-2026-11-06.md
 * §6.33 point 5; from part 1d, §6.36 point 3). Sent through Help Scout as the
 * sender's reply.
 *
 * ⚠ IT CARRIES NO ESTIMATE (Garrett, 2026-12-21: "This would avoid customers
 * getting scams"; his choices 1A and 2A): no attachment and NO AMOUNT ANYWHERE --
 * the number, the rooms in words, Valid through and who prepared it. The estimate
 * is on the customer's own page, one tap away, with its PDF to download; the
 * security line says so. An email that reaches the wrong person shows a first name,
 * a number and the rooms, and its link can be revoked.
 *
 * Branded as the order confirmation is (its logo and photo, its colours and type) --
 * the draft test's version 2, which Garrett saw delivered (2026-12-18). ⚠ Its two
 * pictures are OURS, from the customer host, beside the link they stand
 * over (§6.43 point 7): from Shopify's CDN they were a mark against it as spam.
 *
 * ⚠ INLINE STYLES ONLY CARRY THE LAYOUT. Help Scout strips layout attributes
 * (align, valign, width, height, bgcolor) from what it sends: version 1 of the
 * draft test arrived in Yahoo with its card left and its figures unaligned. Each
 * attribute here has its style twin (margin:0 auto, text-align, vertical-align,
 * width); the attributes stay for mail apps that read only them.
 *
 * ⚠ NO PERSONAL PHONE NUMBER (Garrett, 2026-12-18): the card signs with the
 * sender's name and title; Help Scout's inbox signature, added below every
 * reply, gives the company's phone and hours. The From name is the inbox's
 * ("Sagewood & Brass"; it was renamed in Help Scout on launch day, not made again).
 *
 * ⚠ THE LOGO IS WIDE NOW (2026-12-31): 140 px, and the number beside it smaller and
 * free to wrap. The mark before it was 64 px, and held on one line the two together
 * would push the whole email sideways on a phone.
 *
 * Pure: no clock, no network -- the proof renders it as Help Scout would deliver it.
 */
import { BRAND } from "@/lib/brand";
import { EMAIL_LOGO, EMAIL_PHOTO } from "@/lib/customerHost";
import { escapeHtml as esc } from "@/lib/helpscout";
import { longDate, roomCents } from "@/lib/estimateMath";
import { estimateRef, type EstimateDoc } from "@/lib/estimateDoc";

const STORE = BRAND.store;

export interface EstimateEmail {
  ref: string;
  firstName: string;
  /** "kitchen and bathroom"; "" -- "cabinet". */
  rooms: string;
  validThrough: string;
  /** The revision this one replaces ("JK-EST-1042"), once one was sent before it; else null. */
  replaces: string | null;
  link: string;
  sender: { name: string; title: string };
}

/** The default subject of a new conversation: "Your Cabinet Estimate | JK-EST-1042-R1". */
export const estimateSubject = (number: number, revision: number): string => `Your Cabinet Estimate | ${estimateRef(number, revision)}`;

/** The rooms in words: the priced rooms' names, lower case, up to three; else "". */
export function roomsWords(doc: EstimateDoc): string {
  const names = doc.rooms.filter((r) => roomCents(r) > 0).map((r) => r.name.trim().toLowerCase()).filter(Boolean);
  const unique = Array.from(new Set(names));
  if (unique.length === 0 || unique.length > 3) return "";
  return unique.length === 1 ? unique[0] : `${unique.slice(0, -1).join(", ")} and ${unique[unique.length - 1]}`;
}

/** What the email says, from the revision as it was sent. `replaced`: the revision sent before it (lib/estimateRevisions replacedBy). */
export function emailFacts(doc: EstimateDoc, number: number, revision: number, replaced: number | null): Pick<EstimateEmail, "ref" | "rooms" | "validThrough" | "replaces"> {
  return { ref: estimateRef(number, revision), rooms: roomsWords(doc), validThrough: longDate(doc.valid_until), replaces: replaced === null ? null : estimateRef(number, replaced) };
}

/** Where every estimate is, in plain text under the button and in the security line (Garrett's 2A) -- and its two pictures. */
const SITE = BRAND.estimates;
const LOGO = `https://${SITE}${EMAIL_LOGO}`, HERO = `https://${SITE}${EMAIL_PHOTO}`;

// ── The parts ──────────────────────────────────────────────────────────────
const F = "font-family:'DM Sans',Arial,Helvetica,sans-serif;";
const SERIF = "font-family:'Cormorant Garamond',Georgia,'Times New Roman',serif;";
const T = `role="presentation" cellpadding="0" cellspacing="0" border="0"`;
// ⚠ The kicker's words may wrap (no nowrap): "ESTIMATE JK-EST-1042-R1" and its 90 px rule are wider than a phone's
// card less its padding, and held on one line they pushed the whole email sideways at 390 px (measured, 2026-12-19).
const kicker = (t: string) => `<table ${T} style="border-collapse:collapse;"><tr><td style="${F}font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#3A4239;padding:0 14px 0 0;vertical-align:middle;">${t}</td><td valign="middle" style="width:90px;vertical-align:middle;"><div style="height:1px;line-height:1px;font-size:1px;border-top:1px solid #A7AFA6;width:90px;">&nbsp;</div></td></tr></table>`;
const rule = `<tr><td style="padding:0 24px;"><div style="border-top:1px solid #DDD6CC;line-height:1px;font-size:1px;">&nbsp;</div></td></tr>`;
const step = (n: number, title: string, text: string) => `<tr><td valign="top" width="48" style="width:48px;padding:14px 0 0;vertical-align:top;"><div style="width:34px;height:34px;line-height:34px;border:1px solid #576257;border-radius:18px;background-color:#E6EAE2;text-align:center;${SERIF}font-size:18px;color:#3A4239;">${n}</div></td><td valign="top" style="padding:14px 0 4px 0;vertical-align:top;${F}font-size:13px;line-height:1.6;color:#4A4F48;text-align:left;"><div style="margin:8px 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:bold;color:#3A4239;">${title}</div><div>${text}</div></td></tr>`;
const row = (label: string, value: string) => `<tr><td style="padding:6px 0;${F}font-size:14px;color:#4A4F48;text-align:left;vertical-align:middle;">${label}</td><td align="right" style="padding:6px 0;${F}font-size:14px;color:#1A1A18;text-align:right;vertical-align:middle;">${value}</td></tr>`;
const pill = (href: string, label: string) => `<table ${T} style="border-collapse:separate;"><tr><td align="center" bgcolor="#576257" style="background-color:#576257;border-radius:30px;text-align:center;"><a href="${href}" style="display:inline-block;padding:16px 36px;white-space:nowrap;${F}font-size:13px;line-height:1.2;letter-spacing:3px;text-transform:uppercase;color:#FFFFFF;text-decoration:none;">${label}</a></td></tr></table>`;

/** The email's HTML, as Help Scout is given it. */
export function estimateEmailHtml(e: EstimateEmail): string {
  const ref = esc(e.ref), link = esc(e.link), title = e.sender.title.trim();
  const what = e.rooms ? `${esc(e.rooms)} estimate` : "cabinet estimate";
  const replaces = e.replaces ? `<p style="margin:0 0 12px;">This is a revised estimate. It replaces <span style="white-space:nowrap;">${esc(e.replaces)}</span> and needs your acceptance.</p>` : "";
  return `<table ${T} width="100%" bgcolor="#F0ECE4" style="width:100%;background-color:#F0ECE4;border-collapse:collapse;"><tr><td align="center" style="padding:24px 12px;text-align:center;">
<table ${T} width="600" bgcolor="#FBFAF7" style="width:100%;max-width:600px;margin:0 auto;background-color:#FBFAF7;border-radius:8px;border-collapse:separate;text-align:left;">
<tr><td style="padding:20px 40px;"><table ${T} width="100%" style="width:100%;border-collapse:collapse;"><tr>
  <td valign="middle" style="vertical-align:middle;text-align:left;"><a href="${STORE}" style="text-decoration:none;"><img src="${LOGO}" width="140" height="46" alt="${esc(BRAND.name)}" style="display:block;border:0;width:140px;height:46px;"></a></td>
  <td valign="middle" align="right" style="vertical-align:middle;text-align:right;padding-left:8px;${F}font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#3A4239;">${ref}</td>
</tr></table></td></tr>
<tr><td style="padding:0;line-height:0;font-size:0;"><img src="${HERO}" width="600" alt="" style="display:block;border:0;width:100%;max-width:600px;height:auto;"></td></tr>
<tr><td style="padding:34px 40px 8px;text-align:left;">
  ${kicker(`Estimate <span style="white-space:nowrap;">${ref}</span>`)}
  <h1 style="margin:16px 0 18px;${SERIF}font-weight:normal;font-size:38px;line-height:1.15;color:#1A1A18;text-align:left;">Your cabinet estimate is ready</h1>
  <div style="${F}font-size:15px;line-height:1.65;color:#4A4F48;text-align:left;">
    <p style="margin:0 0 12px;">Hi ${esc(e.firstName.trim() || "there")},</p>
    <p style="margin:0 0 12px;">Your ${what} is ready to view. Pricing is valid through ${esc(e.validThrough)}.</p>
    ${replaces}<p style="margin:0;">Accept it on your estimate page when you're ready, or ask us anything. We'll confirm the layout and measurements with you before placing the order.</p>
  </div>
  <div style="margin:26px 0 0;">${pill(link, "View your estimate &nbsp;&rarr;")}</div>
  <div style="margin:10px 0 0;${F}font-size:13px;line-height:1.4;color:#6B6F69;text-align:left;">${SITE}</div>
  <div style="margin:16px 0 4px;"><a href="${link}#ask" style="${F}font-size:12px;line-height:1.4;letter-spacing:2px;text-transform:uppercase;font-weight:bold;color:#3A4239;text-decoration:underline;">Ask a question or request changes &rarr;</a></div>
</td></tr>
<tr><td style="padding:22px 40px 0;">
  <table ${T} width="100%" bgcolor="#F3EEE8" style="width:100%;background-color:#F3EEE8;border-radius:10px;border-collapse:separate;"><tr><td style="padding:18px 20px;">
    <table ${T} width="100%" style="width:100%;border-collapse:collapse;">
      ${row("Estimate", ref)}${row("Valid through", esc(e.validThrough))}${row("Prepared by", esc(e.sender.name))}
    </table>
    <div style="margin-top:10px;border-top:1px solid #CFC7BB;padding-top:10px;${F}font-size:12px;line-height:1.5;color:#4A4F48;text-align:left;">For your security, we don't attach estimates to email. Yours is always at ${SITE}.</div>
  </td></tr></table>
</td></tr>
<tr><td style="padding:26px 0 0;font-size:0;line-height:0;">&nbsp;</td></tr>
${rule}
<tr><td style="padding:24px 40px 0;">${kicker("What happens next")}</td></tr>
<tr><td style="padding:6px 40px 28px;"><table ${T} width="100%" style="width:100%;border-collapse:collapse;">
  ${step(1, "Review your estimate", "Your estimate page shows each room, its selections and pricing, with the PDF to download.")}
  ${step(2, "Accept or ask", "Accept it on your estimate page, or ask a question or request changes there. You can also reply to this email.")}
  ${step(3, "We confirm the details", "We'll confirm the final layout and measurements with you before placing the order. Contract details and payment are handled separately.")}
</table></td></tr>
${rule}
<tr><td style="padding:22px 40px 28px;${F}font-size:14px;line-height:1.6;color:#4A4F48;text-align:left;">
  <div style="margin:0 0 4px;">Thank you,</div>
  <div style="${SERIF}font-size:22px;line-height:1.2;color:#1A1A18;">${esc(e.sender.name)}</div>
  <div style="font-size:13px;color:#6B6F69;">${title ? `${esc(title)}, ` : ""}${esc(BRAND.name)}</div>
</td></tr>
<tr><td bgcolor="#3A4239" style="background-color:#3A4239;border-radius:0 0 8px 8px;padding:26px 40px 28px;text-align:left;">
  <div style="${F}font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#FFFFFF;margin:0 0 8px;">Have a question?</div>
  <div style="${F}font-size:13px;line-height:1.6;color:#E6EAE2;margin:0 0 18px;">If you have any questions, reply to this email or contact us at <a href="mailto:${BRAND.email}" style="color:#FFFFFF;text-decoration:underline;">${BRAND.emailShown}</a></div>
  <table ${T} style="border-collapse:separate;"><tr><td align="center" style="border:1px solid #FFFFFF;border-radius:30px;text-align:center;"><a href="${STORE}/pages/faqs" style="display:inline-block;padding:13px 26px;white-space:nowrap;${F}font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#FFFFFF;text-decoration:none;">Read our FAQs &nbsp;&rarr;</a></td></tr></table>
</td></tr>
</table>
<div style="${F}font-size:11px;line-height:1.5;color:#6B6F69;padding:14px 12px 0;max-width:600px;margin:0 auto;text-align:center;">This is an estimate, not a contract or purchase order.</div>
</td></tr></table>`;
}

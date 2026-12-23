"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  LayoutDashboard, LineChart, ShieldCheck, Archive, Settings, LogOut,
  Calendar, ChevronDown, Menu, X, PackageX, FileText, Package,
  Inbox, Layers, Boxes, Wrench, AlertTriangle, Ruler, Calculator, SlidersHorizontal, Percent,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useEstimatesAccess } from "@/lib/useEstimatesAccess";
import { Order, OrderType, STAGE_LIST_BY_TYPE } from "@/lib/data";
import { attentionFor, attentionForProject } from "@/lib/attention";
import { rollupBackorders } from "@/lib/backorders";
import clsx from "clsx";

import { OnlineUsersInSidebar } from "./OnlineUsersInSidebar";
import { AvatarWithProfile } from "./AvatarWithProfile";

interface SidebarProps {
  /** Mobile drawer open state */
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { allOrders, orders, customs, samples, warranties, hardware, projects, team, onlineUsers } = useStore();
  const currentUserId = (session?.user as { id?: string } | undefined)?.id ?? null;
  const user = session?.user as { name?: string; role?: string } | undefined;
  const isAdmin = user?.role === "admin";
  // Estimates shows only to those with access (2026-12-17, item 18); the
  // routes check it again themselves.
  const estimatesAccess = useEstimatesAccess();

  const activeOrders = orders.filter(o => !o.archived);

  /**
   * Category badges count rows AT THE FIRST STAGE OF THEIR OWN FLOW.
   *
   * Not the total. A badge reading 40 on Cabinets tells you nothing you can
   * act on -- most of those are moving along fine. A badge reading 6 means six
   * orders are sitting unentered, which is a thing somebody does today.
   *
   * "First stage" rather than "New" as a string: hardware starts at Ordered
   * and warranty at New claim. One rule, read from STAGE_LIST_BY_TYPE, so a
   * sixth type gets a correct badge without anyone remembering to add it.
   */
  const atFirstStage = (list: Order[]) => list.filter(o => {
    if (o.archived) return false;
    const flow = STAGE_LIST_BY_TYPE[o.type as OrderType] as readonly string[] | undefined;
    return !!flow && flow.length > 0 && o.stage === flow[0];
  }).length;

  /**
   * LIVE rows: not archived, not at the terminal stage of their own flow.
   *
   * ⚠ THE BADGE USED TO COUNT FIRST-STAGE ROWS ONLY, so Cabinets read 6 while a
   * seventh sat at cross dock -- an order very much in flight reading as gone.
   * The headline number answers "how much is in the pipeline"; the green badge
   * beside it answers "how much has not been started". Two questions, two
   * numbers, neither one standing in for the other.
   */
  const liveCount = (list: Order[]) => list.filter(o => {
    if (o.archived) return false;
    const flow = STAGE_LIST_BY_TYPE[o.type as OrderType] as readonly string[] | undefined;
    return !flow || flow.length === 0 || o.stage !== flow[flow.length - 1];
  }).length;

  const cabinetCount  = liveCount(orders);
  const hardwareCount = liveCount(hardware);
  const sampleCount   = liveCount(samples);
  const customCount   = liveCount(customs);
  const warrantyCount = liveCount(warranties);

  /**
   * ⚠ THE BADGE COUNTS WHAT IS LATE. One meaning, everywhere in this sidebar.
   *
   * It was briefly a green "N new" -- how much had not been started. That is
   * only sometimes interesting, and a second badge meaning made the sidebar
   * two languages at once. Terracotta with a caution icon says the same thing
   * beside every item: THIS MANY ARE PAST SLA. Zero means nothing is late,
   * which is a fact worth being able to read at a glance.
   *
   * The bare number beside it stays "how much is live". Two numbers, two
   * questions, neither standing in for the other.
   */
  const lateCount = (list: Order[]) => list.filter(
    o => !o.archived && attentionFor(o).some(r => r.kind === "sla_breached")).length;

  /**
   * New orders across every LIVE project -- the badge on Projects.
   *
   * ⚠ COUNTS ORDERS AT THEIR FIRST STAGE, claimed or not. Garrett's call: what
   * matters on the page people open to pick work up is how much has not been
   * started, and a purchase somebody already owns can still have an untouched
   * order in it.
   *
   * Counts ORDERS, not projects, because that is the thing sitting undone. A
   * project with one new order and two moving along is not "one new project"
   * -- it is one new order inside a live purchase.
   */
  const projectNewCount = (() => {
    // ⚠ COUNTS PROJECTS, NOT ORDERS. It counted orders at their first stage and
    // read "8 new" beside a list of 7 projects -- a number that does not match
    // the thing it sits on is a number people stop trusting. A purchase with
    // two untouched orders is still ONE purchase waiting for somebody.
    const withNew = new Set<string>();
    for (const o of allOrders) {
      if (o.archived || !o.project_id) continue;
      const p = projects[o.project_id];
      if (!p || p.archived) continue;
      const flow = STAGE_LIST_BY_TYPE[o.type as OrderType] as readonly string[] | undefined;
      if (flow && flow.length > 0 && o.stage === flow[0]) withNew.add(o.project_id);
    }
    return withNew.size;
  })();

  const cabinetLate  = lateCount(orders);
  const hardwareLate = lateCount(hardware);
  const sampleLate   = lateCount(samples);
  const customLate   = lateCount(customs);
  const warrantyLate = lateCount(warranties);

  /**
   * My Work: rows I have claimed that need something doing.
   *
   * Straight from the attention engine, so this badge and the /work queue
   * cannot disagree -- the number you see here is the number of rows you find
   * when you click it. Counting "claimed by me" alone would be a workload
   * figure, which is a different question and not one a badge should answer.
   */
  /**
   * What you own, and how much of it is late.
   *
   * ⚠ OWNERSHIP IS THE COUNT. This used to count only what NEEDED something,
   * so it read 0 with two purchases claimed -- correct, and useless, because
   * the tab is a hub for your work and a number that ignores most of your work
   * is not a number about your work.
   *
   * Lateness went to the badge, which is what every other item's badge means.
   */
  const [myOwnedCount, myLateCount] = useMemo(() => {
    if (!currentUserId) return [0, 0] as const;
    const byProject = new Map<string, Order[]>();
    let owned = 0, late = 0;
    for (const o of allOrders) {
      if (o.archived) continue;
      if (o.project_id) {
        const l = byProject.get(o.project_id) ?? [];
        l.push(o);
        byProject.set(o.project_id, l);
      } else if (o.claimed_by === currentUserId) {
        owned++;
        if (attentionFor(o).some(r => r.kind === "sla_breached")) late++;
      }
    }
    for (const [id, group] of byProject) {
      const p = projects[id];
      if (!p || p.archived || p.claimed_by !== currentUserId) continue;
      owned++;
      if (attentionForProject(p, group).some(r => r.kind === "sla_breached")) late++;
    }
    return [owned, late] as const;
  }, [allOrders, projects, currentUserId]);

  /** Anything breached or coming due, across every type. */
  const slaCount = allOrders.filter(o =>
    attentionFor(o).some(r => r.kind === "sla_breached" || r.kind === "sla_due_soon")).length;

  const backorderCount = rollupBackorders(activeOrders).length;

  /**
   * Archived PROJECTS, not archived orders.
   *
   * Archiving moved up to the project on 2026-08-25: a Shopify checkout is
   * archived as a whole purchase and its groups are hidden by lookup, never by
   * their own flag. Counting `orders.archived` here would read zero forever
   * for Shopify work and only ever see standalone custom jobs.
   */
  const archivedCount =
    Object.values(projects).filter(p => p.archived).length
    + customs.filter(o => o.archived).length
    + warranties.filter(o => o.archived).length;

  const [ordersOpen, setOrdersOpen] = useState(true);
  const [overviewOpen, setOverviewOpen] = useState(true);
  const [altOpen, setAltOpen] = useState(true);
  const [otherOpen, setOtherOpen] = useState(true);

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/50 animate-fade-in"
          onClick={onClose}
          aria-hidden
        />
      )}

      <aside
        className={clsx(
          // Mobile: full-height slide-in drawer. Desktop: fixed sidebar.
          // Use inset-y-3 + left-3 instead of h-full + margin so the panel
          // doesn't overflow the viewport when the margin is applied.
          "fixed top-3 bottom-3 left-3 z-40 w-[232px]",
          "transition-transform duration-300 ease-out",
          open ? "translate-x-0" : "-translate-x-[calc(100%+1rem)] lg:translate-x-0",
        )}
      >
        <div className="h-full glass-sage rounded-panel flex flex-col overflow-hidden">

          {/* Logo + close (mobile) */}
          <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 border-[1.5px] border-cream/90 rounded flex flex-col items-center justify-center leading-none">
                <span className="text-[9px] font-medium tracking-wider text-cream">JK</span>
              </div>
              <span className="font-serif text-base text-cream tracking-tight">
                Cabinets <em className="not-italic font-serif italic-storm">OMS</em>
              </span>
            </div>
            <button
              onClick={onClose}
              className="lg:hidden p-1 rounded-md hover:bg-white/10 transition-colors"
              aria-label="Close menu"
            >
              <X className="w-4 h-4 text-cream/70" />
            </button>
          </div>

          {/* Nav */}
          <nav className="flex-1 overflow-y-auto px-2 py-3 flex flex-col gap-0.5">

            {/* ── Overview ── */}
            <SidebarSection
              label="Overview"
              open={overviewOpen}
              onToggle={() => setOverviewOpen(v => !v)}
            >
              <NavItem href="/dashboard" icon={<LayoutDashboard className="w-3.5 h-3.5" />} label="Dashboard" pathname={pathname} />
              {/* My Work above everything else that is not the dashboard.
                  Groups are claimed independently -- a cabinet group and a
                  sample group of one checkout belong to different people -- so
                  "what have I got" is the question most often asked. */}
              {/* ⚠ TWO NUMBERS, MATCHING EVERY OTHER ITEM: how much you own,
                  and how much of it is late.

                  The count used to be "purchases you own that need something",
                  which read 0 while two purchases were claimed -- technically
                  true and useless, because My Work is a HUB for what you own.
                  Ownership is the count; lateness is the badge. */}
              <NavItem href="/work" icon={<Inbox className="w-3.5 h-3.5" />} label="My Work" count={myOwnedCount} lateCount={myLateCount} pathname={pathname} />
              {/* No "All Work". Everything unclaimed is a tab inside My Work,
                  and everything else is the Projects page -- a third list of the
                  same rows is a third place for them to disagree. The ?scope=all
                  route still resolves, so an old bookmark lands on My work
                  rather than 404ing. */}
              {/* Backorders surfaces only when there's something to act on.
                  When the count drops to zero the link disappears — keeps
                  the sidebar quiet on calm days. */}
              {backorderCount > 0 && (
                <NavItem
                  href="/backorders"
                  icon={<PackageX className="w-3.5 h-3.5" />}
                  label="Backorders"
                  count={backorderCount}
                  pathname={pathname}
                />
              )}
            </SidebarSection>

            {/* ── Shopify ──
                Everything under here arrives by ingest. Projects first: a
                checkout is the purchase, and the orders beneath it are how it
                gets worked.

                The five cabinet STAGES used to live in this sidebar. They moved
                into the Cabinets hub as stage cards, so the pipeline is visible
                where the orders are rather than in the navigation. */}
            <SidebarSection
              label="Shopify"
              open={ordersOpen}
              onToggle={() => setOrdersOpen(v => !v)}
            >
              {/* ⚠ THE ONLY GREEN BADGE. Projects is where people go to grab
                  and claim, so the number that matters here is what is
                  AVAILABLE, not what is late -- and one meaning per row means
                  nobody has to parse two signals to decide where to start. */}
              <NavItem href="/projects" icon={<Layers className="w-3.5 h-3.5" />} label="Projects" newCount={projectNewCount} pathname={pathname} />
              <NavItem href="/orders/cabinets" icon={<Boxes className="w-3.5 h-3.5" />} label="Cabinets" count={cabinetCount} lateCount={cabinetLate} pathname={pathname} />
              <NavItem href="/orders/hardware" icon={<Wrench className="w-3.5 h-3.5" />} label="Hardware" count={hardwareCount} lateCount={hardwareLate} pathname={pathname} />
              <NavItem href="/samples" icon={<Package className="w-3.5 h-3.5" />} label="Samples" count={sampleCount} lateCount={sampleLate} pathname={pathname} />
              {/* ⚠ MEASURING VISITS (2026-12-16, item 19): booked and paid in
                  Shopify, so they arrive by ingest -- but a booking is no work
                  order, so it has no stage, no SLA and no count here. */}
              <NavItem href="/measuring" icon={<Ruler className="w-3.5 h-3.5" />} label="Measuring" pathname={pathname} />
            </SidebarSection>

            {/* ── Offline / service ──
                Neither of these comes from Shopify. A custom job is contract
                work carrying no Shopify products; a warranty claim is ABOUT a
                purchase rather than part of one. Both are standalone rows with
                no project, which is exactly why they are not above. */}
            <SidebarSection
              label="Offline / service"
              open={altOpen}
              onToggle={() => setAltOpen(v => !v)}
            >
              <NavItem href="/custom" icon={<FileText className="w-3.5 h-3.5" />} label="Custom Jobs" count={customCount} lateCount={customLate} pathname={pathname} />
              {/* ⚠ ESTIMATES (2026-12-17, item 18): after Custom Jobs, the work
                  they price. No count: an estimate has no SLA here. Estimate
                  settings beneath it (1b, §6.28 point 6): everyone with access
                  reads them; a Manager changes them. */}
              {estimatesAccess && (
                <>
                  <NavItem href="/estimates" icon={<Calculator className="w-3.5 h-3.5" />} label="Estimates" pathname={pathname} />
                  <NavItem href="/estimates/settings" icon={<SlidersHorizontal className="w-3.5 h-3.5" />} label="Estimate settings" pathname={pathname} />
                  {/* ⚠ Cost and markup (§6.46): an Estimates Manager's alone. */}
                  {estimatesAccess === "manager" && <NavItem href="/estimates/cabinet-pricing" icon={<Percent className="w-3.5 h-3.5" />} label="Cabinet Pricing" pathname={pathname} />}
                </>
              )}
              <NavItem href="/warranty" icon={<ShieldCheck className="w-3.5 h-3.5" />} label="Warranty Claims" count={warrantyCount} lateCount={warrantyLate} pathname={pathname} />
            </SidebarSection>

            {/* ── Other ── */}
            <SidebarSection
              label="Operations"
              open={otherOpen}
              onToggle={() => setOtherOpen(v => !v)}
            >
              <NavItem href="/sla" icon={<LineChart className="w-3.5 h-3.5" />} label="SLA & Exceptions" count={slaCount} pathname={pathname} />
              <NavItem href="/calendar" icon={<Calendar className="w-3.5 h-3.5" />} label="Calendar" pathname={pathname} />
              {/* ⚠ ITS OWN SECTION SINCE 2026-09-16. Archived purchases and
                  archived standalone rows are two different shapes, and the
                  projects hub -- where this used to point -- is for active
                  work. The count above is what /archive lists. */}
              <NavItem
                href="/archive"
                icon={<Archive className="w-3.5 h-3.5" />}
                label="Archive"
                count={archivedCount}
                pathname={pathname}
              />
              {isAdmin && (
                <>
                  <NavItem href="/admin/team" icon={<ShieldCheck className="w-3.5 h-3.5" />} label="Team" pathname={pathname} />
                  <NavItem href="/admin" icon={<Settings className="w-3.5 h-3.5" />} label="Admin" pathname={pathname} />
                </>
              )}
            </SidebarSection>
          </nav>

          {/* Online team members */}
          <OnlineUsersInSidebar />

          {/* User footer */}
          <UserFooter session={session} team={team} onlineUsers={onlineUsers} />
        </div>
      </aside>
    </>
  );
}

/**
 * Bottom-of-sidebar user pill. Looks up the signed-in user's full team
 * member row so the Avatar can render their photo + OOO ring. Falls back
 * to a colored initials disc when the team row isn't loaded yet.
 */
function UserFooter({
  session,
  team,
  onlineUsers,
}: {
  session: ReturnType<typeof useSession>["data"];
  team: import("@/lib/data").TeamMember[];
  onlineUsers: string[];
}) {
  const user = session?.user as { name?: string; role?: string; username?: string } | undefined;
  const me = user?.username ? team.find((m) => m.username === user.username) : undefined;
  const meId = (session?.user as { id?: string } | undefined)?.id;
            const isOnline = meId ? onlineUsers.includes(meId) : false;

  return (
    <div className="px-3 py-3 border-t border-white/10 flex items-center gap-2.5">
      {me ? (
        <AvatarWithProfile member={me} size="sm" />
      ) : (
        <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-medium border border-terracotta/45 bg-terracotta/20 text-terracotta">
          {user?.name?.[0]?.toUpperCase() ?? "?"}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="text-xs text-cream truncate">{user?.name ?? "Guest"}</div>
        <div className="text-[10px] text-cream/55 capitalize">{user?.role ?? "—"}</div>
      </div>
      <button
        onClick={() => signOut({ callbackUrl: "/login" })}
        className="p-1.5 rounded-md hover:bg-white/10 transition-colors"
        title="Sign out"
      >
        <LogOut className="w-3.5 h-3.5 text-cream/65" />
      </button>
    </div>
  );
}

/* ─── Subcomponents ─────────────────────────────────────────────────── */

function SidebarSection({
  label, open, onToggle, children,
}: {
  label: string; open: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5 mb-1.5">
      <button
        onClick={onToggle}
        className="flex items-center justify-between px-3 pt-2 pb-1 text-[10px] uppercase tracking-[0.16em] text-cream/45 hover:text-cream/65 transition-colors"
      >
        <span>{label}</span>
        <ChevronDown
          className={clsx(
            "w-3 h-3 transition-transform duration-200",
            !open && "-rotate-90",
          )}
        />
      </button>
      {open && <div className="flex flex-col gap-0.5">{children}</div>}
    </div>
  );
}

function NavItem({
  href, label, icon, dot, count, lateCount, newCount, pathname, comingSoon = false,
}: {
  href: string;
  label: string;
  icon?: React.ReactNode;
  dot?: string;
  count?: number;
  /**
   * How many are PAST SLA. Rendered as a terracotta caution badge.
   *
   * Separate from `count` because they answer different questions: one is how
   * much is live, this is how much is late. Merging them made the headline
   * number wrong when it was tried the other way round.
   */
  lateCount?: number;
  /**
   * How many are still at the FIRST stage of their flow -- work nobody has
   * started. Rendered as a green badge.
   *
   * ⚠ ON PROJECTS ONLY, and that is what keeps the sidebar readable. Green and
   * terracotta on the same row would be two competing signals at the moment
   * somebody is deciding where to start. Projects is where people go to GRAB
   * work, so there the useful number is what is available; everywhere else it
   * is what is late.
   */
  newCount?: number;
  pathname: string;
  comingSoon?: boolean;
}) {
  // Match exact path or path with trailing segment (so /orders/new doesn't match /orders/new-claim)
  const active = pathname === href;

  if (comingSoon) {
    return (
      <div
        className="flex items-center gap-2.5 px-3 py-1.5 rounded-md text-xs text-cream/35 cursor-not-allowed"
        title="Coming soon"
      >
        {icon}
        {dot && <span className="w-1.5 h-1.5 rounded-full" style={{ background: dot }} />}
        <span className="flex-1">{label}</span>
        <span className="text-[9px] uppercase tracking-wider text-cream/30">Soon</span>
      </div>
    );
  }

  return (
    <Link
      href={href}
      className={clsx(
        "flex items-center gap-2.5 px-3 py-1.5 rounded-md text-xs transition-all",
        active
          ? "bg-cream/12 text-cream"
          : "text-cream/65 hover:text-cream hover:bg-white/8",
      )}
    >
      {icon}
      {dot && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: dot }} />}
      <span className="flex-1 truncate">{label}</span>
      {typeof newCount === "number" && newCount > 0 && (
        <span
          className="text-[9px] tabular-nums px-1.5 py-px rounded-full flex-shrink-0"
          style={{
            background: "rgba(143,190,112,0.18)",
            border: "0.5px solid rgba(143,190,112,0.45)",
            color: "#a0cc7a",
          }}
          title={`${newCount} new order${newCount === 1 ? "" : "s"} waiting`}
        >
          {newCount} new
        </span>
      )}
      {typeof lateCount === "number" && lateCount > 0 && (
        <span
          className="flex items-center gap-0.5 text-[9px] tabular-nums px-1.5 py-px rounded-full flex-shrink-0"
          style={{
            background: "rgba(184,130,106,0.22)",
            border: "0.5px solid rgba(184,130,106,0.55)",
            color: "#d9a888",
          }}
          title={`${lateCount} past SLA`}
        >
          <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0" />
          {lateCount}
        </span>
      )}
      {typeof count === "number" && (
        <span
          className={clsx(
            "text-[10px] tabular-nums",
            active ? "text-cream/75" : "text-cream/45",
          )}
        >
          {count}
        </span>
      )}
    </Link>
  );
}

/* ─── Mobile menu trigger (used in page headers) ─────────────────────── */

export function SidebarMobileTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="lg:hidden p-2 rounded-md hover:bg-white/10 transition-colors"
      aria-label="Open menu"
    >
      <Menu className="w-5 h-5 text-cream/85" />
    </button>
  );
}

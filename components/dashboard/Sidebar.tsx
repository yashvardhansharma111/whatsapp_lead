"use client";

import { BrandMark } from "@/components/BrandMark";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Ban, BarChart2, IndianRupee, Wallet, BookOpen, Bot, Building2, CreditCard, FileText, Filter, LayoutDashboard, LayoutTemplate, LogOut, Megaphone, MessageSquare, Palette, Phone, Settings, Smartphone, Sparkles, Target, Ticket, UserCheck, UserCog, Users, X, Package, ScrollText, UserCircle,} from "lucide-react";
import type { PlanFeatures } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui";
import { BusinessSwitcher } from "@/components/dashboard/BusinessSwitcher";
import { WorkspaceSwitcher } from "@/components/dashboard/WorkspaceSwitcher";
import { useHandoverWaiting } from "@/hooks/useHandovers";
import { useMobileNav } from "@/components/dashboard/MobileNav";

/** Grouped so eleven links don't read as one undifferentiated wall. */
const NAV = [
  {
    section: null,
    items: [
      { href: "/inbox", label: "Inbox", icon: MessageSquare, permission: "conversations.view" },
      { href: "/calls", label: "Calls", icon: Phone, permission: "conversations.view", feature: "callingEnabled" as keyof PlanFeatures },
      { href: "/contacts", label: "Contacts", icon: Users, permission: "contacts.view" },
      { href: "/leads", label: "Leads", icon: Target, permission: "contacts.view" },
    ],
  },
  {
    section: "Automate",
    items: [
      // Out of Settings, where it was one tab among nine. A number is connected, tested,
      // renamed, given a catalogue and made default — and when one stops receiving, this
      // is the screen someone needs to reach at once, not remember the tab for.
      { href: "/numbers", label: "WhatsApp numbers", icon: Smartphone, permission: "settings.manage" },
      { href: "/campaigns", label: "Campaigns", icon: Megaphone, permission: "campaigns.view" },
      { href: "/segments", label: "Segments", icon: Filter, permission: "contacts.view" },
      { href: "/templates", label: "Templates", icon: FileText, permission: "campaigns.view" },
      { href: "/catalogue", label: "Catalogue", icon: Package, permission: "conversations.view" },
      { href: "/chatbot", label: "Chatbot", icon: Bot, permission: "settings.manage" },
      { href: "/ai-settings", label: "AI Settings", icon: Sparkles, permission: "settings.manage" },
      { href: "/knowledge-base", label: "Knowledge Base", icon: BookOpen, permission: "settings.manage" },
    ],
  },
  {
    section: "Manage",
    items: [
      { href: "/tickets", label: "Tickets", icon: Ticket, permission: "conversations.view" },
      // The badge shows how many people are waiting on a person right now.
      { href: "/handovers", label: "Transfers", icon: UserCheck, permission: "conversations.view", badge: "handovers" as const },
      { href: "/analytics", label: "Analytics", icon: BarChart2, permission: "reports.view" },
      { href: "/activity", label: "Activity log", icon: ScrollText, permission: "reports.view" },
      { href: "/profile", label: "My profile", icon: UserCircle },
      { href: "/blacklist", label: "Blacklist", icon: Ban, permission: "blacklist.view" },
      { href: "/team", label: "Team", icon: UserCog, permission: "users.manage" },
      { href: "/billing", label: "Billing & Plan", icon: CreditCard, permission: "billing.manage" },
      // The wallet page existed and nothing linked to it, so the only way in was a
      // "Top up" button on the reseller branding screen. The plan switch is what decides
      // whether it is shown — a wallet that cannot be filled is worse than none.
      { href: "/wallet", label: "Wallet", icon: Wallet, permission: "billing.manage", feature: "walletEnabled" as keyof PlanFeatures },
      // Open to every member: the page always has their own account and notification
      // preferences on it. Each tab inside gates itself.
      { href: "/settings", label: "Settings", icon: Settings, permission: undefined },
    ],
  },
];

/**
 * A reseller account manages client accounts and never works inside one, so it
 * gets its own menu — no inbox, contacts or campaigns (the API refuses those too).
 */
const RESELLER_NAV = [
  {
    section: null,
    items: [
      { href: "/reseller", label: "Overview", icon: LayoutDashboard, permission: "reseller.clients.view" },
      { href: "/reseller/clients", label: "Clients", icon: Building2, permission: "reseller.clients.view" },
      // The page was built and never linked, so a reseller could not reach the one
      // screen that says what they have earned.
      { href: "/reseller/commissions", label: "Commissions", icon: IndianRupee, permission: "reseller.commissions.view" },
      { href: "/reseller/plans", label: "Plans", icon: CreditCard, permission: "reseller.plans.manage" },
      { href: "/billing", label: "Billing & Plan", icon: CreditCard, permission: "billing.manage" },
      { href: "/reseller/payments", label: "Payments", icon: Wallet, permission: "whitelabel.manage", whiteLabelOnly: true },
      { href: "/reseller/branding", label: "Branding", icon: Palette, permission: "whitelabel.manage", whiteLabelOnly: true },
      { href: "/reseller/website", label: "Website", icon: LayoutTemplate, permission: "whitelabel.manage", whiteLabelOnly: true },
    ],
  },
  {
    section: "Manage",
    items: [
      { href: "/team", label: "Team", icon: UserCog, permission: "users.manage" },
      { href: "/settings", label: "Settings", icon: Settings, permission: undefined },
    ],
  },
];

/**
 * A link appears only if the server would actually serve the page behind it.
 *
 * This replaced per-item role lists: a workspace owner can now grant or revoke any of
 * these individually, and the nav follows the grant rather than the role name. Fails
 * closed while permissions are still loading — a brief empty group beats offering a page
 * that 403s.
 */
function canSeeNavItem(permissions: string[] | undefined, required: string | undefined) {
  if (!required) return true;
  return Array.isArray(permissions) && permissions.includes(required);
}

/** Items tied to a plan feature stay hidden until the tenant's plan switches it on. */
function planAllows(item: { href: string; feature?: keyof PlanFeatures }, features: PlanFeatures | null | undefined) {
  return !item.feature || Boolean(features?.[item.feature]);
}

export interface SidebarUser {
  name?: string | null;
  role?: string | null;
  avatar?: string | null;
  tenantName?: string | null;
  plan?: string | null;
  accountType?: string | null;
  resellerType?: string | null;
  features?: PlanFeatures | null;
  permissions?: string[];
}

/** The brand shown in the sidebar — the platform's, or a white-label reseller's. */
export interface SidebarBrand {
  name: string;
  logoUrl: string | null;
  /** Behind the initials when there is no logo. */
  primaryColor?: string | null;
}

function prettyRole(role?: string | null) {
  if (!role) return "";
  return role
    .toLowerCase()
    .split("_")
    .map((w) => (w[0]?.toUpperCase() ?? "") + w.slice(1))
    .join(" ");
}

export function Sidebar({ user, brand }: { user: SidebarUser; brand: SidebarBrand }) {
  const pathname = usePathname();
  // Shared with the top bar, which owns the button that opens this.
  const { open: mobileOpen, setOpen: setMobileOpen } = useMobileNav();
  // Only asked for when the person can see the queue at all.
  const { data: waiting = 0 } = useHandoverWaiting();
  const isReseller = user.accountType === "RESELLER";
  const groups = isReseller
    ? RESELLER_NAV.map((g) => ({
        ...g,
        items: g.items.filter((i) => !("whiteLabelOnly" in i && i.whiteLabelOnly) || user.resellerType === "WHITE_LABEL"),
      }))
    : NAV;

  // Two copies, not one element shared by the rail and the drawer. Sharing it
  // meant opening the drawer stole the rail's links, and closing on click
  // destroyed the link before the navigation ran.
  const renderNav = () => (
    <>
      <div className="flex h-16 shrink-0 items-center gap-2.5 px-5">
        <BrandMark
          name={brand.name}
          logoUrl={brand.logoUrl}
          color={brand.primaryColor ?? undefined}
          className="h-8 w-8 shrink-0 rounded-lg shadow-sm"
          logoClassName="h-9 w-auto max-w-[150px] shrink-0"
        />
        {!brand.logoUrl && (
          <span className="truncate text-[15px] font-semibold tracking-tight text-slate-900">{brand.name}</span>
        )}
        <button
          onClick={() => setMobileOpen(false)}
          className="ml-auto rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="scrollbar-slim flex-1 overflow-y-auto px-3 pb-3">
        {groups.map((group, gi) => {
          const items = group.items.filter(
            (item) => canSeeNavItem(user.permissions, item.permission) && planAllows(item, user.features),
          );
          if (items.length === 0) return null;
          return (
          <div key={group.section ?? gi} className={cn(gi > 0 && "mt-5")}>
            {group.section && (
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.section}
              </p>
            )}
            <div className="space-y-0.5">
              {items.map((item) => {
                const { href, label, icon: Icon } = item;
                const count = "badge" in item && item.badge === "handovers" ? waiting : 0;
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => { if (active) setMobileOpen(false); }}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
                      active
                        ? "bg-emerald-50 font-semibold text-emerald-700"
                        : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                    )}
                  >
                    {/* The rail is what makes the active row read instantly at a glance. */}
                    {active && (
                      <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-emerald-600" />
                    )}
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0 transition",
                        active ? "text-emerald-600" : "text-slate-400 group-hover:text-slate-500",
                      )}
                    />
                    <span className="truncate">{label}</span>
                    {count > 0 && (
                      <span className="ml-auto shrink-0 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                        {count > 99 ? "99+" : count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-slate-100 p-3">
        <div className="flex items-center gap-2.5">
          <Avatar name={user.name} src={user.avatar} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{user.name ?? "User"}</p>
            <p className="truncate text-xs text-slate-500">{prettyRole(user.role)}</p>
          </div>
          <button
            onClick={() => signOut({ redirect: false }).then(() => { window.location.href = "/login"; })}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        {/* Workspaces this person belongs to — their own plus any they were invited to.
            Renders nothing when there is only one. */}
        <div className="-mx-3 mt-2.5">
          <WorkspaceSwitcher />
        </div>

        {/* Businesses are WhatsApp workspaces inside one account; a reseller has none. */}
        {!isReseller && (
          <div className="mt-2.5">
            <BusinessSwitcher />
          </div>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* The button that opens this lives in the top bar — see MobileNav.tsx for why
          it cannot float over the page. */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200/70 bg-white lg:flex">
        {renderNav()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <aside className="relative flex h-full w-64 flex-col bg-white shadow-xl">{renderNav()}</aside>
        </div>
      )}
    </>
  );
}

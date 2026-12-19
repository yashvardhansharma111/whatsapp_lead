import type { ReactNode } from "react";
import { PlanDueBanner } from "@/components/billing/PlanDueBanner";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { Topbar } from "@/components/dashboard/Topbar";
import { MobileNavProvider } from "@/components/dashboard/MobileNav";
import { ViewAsBanner } from "@/components/dashboard/ViewAsBanner";
import { OnboardingWrapper } from "@/components/onboarding/OnboardingWrapper";
import { brandMetadata, brandStyle, getBrandForTenant } from "@/lib/branding";
import { BrandProvider } from "@/components/BrandProvider";
import { ToastProvider } from "@/components/ui/toast";
import { RealtimeProvider } from "@/hooks/useRealtime";
import { NotificationProvider } from "@/components/notifications/NotificationProvider";
import { CallProvider } from "@/components/calls/CallProvider";
import { canUseAdminPanel } from "@/lib/adminAccess";
import { getNestToken } from "@/lib/server/nestToken";

/**
 * The plan shown in the sidebar.
 *
 * Minted per render rather than taken off the session: `session.nestToken` is issued once
 * at sign-in and the backend signs it for seven days, while a browser session lasts
 * thirty — so for the last three weeks of every login this call came back Unauthorized
 * and the plan name simply vanished from the menu with nothing to say why.
 */
async function getPlanName(userId: string, email: string): Promise<string | null> {
  const base = process.env.BACKEND_INTERNAL_URL ?? process.env.NEXT_PUBLIC_BACKEND_URL;
  const nestToken = await getNestToken(userId, email, null);
  if (!base || !nestToken) return null;
  try {
    const res = await fetch(`${base}/account/plan-name`, {
      headers: { Authorization: `Bearer ${nestToken}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = await res.json();
    const data = body.data !== undefined ? body.data : body;
    return typeof data === "string" ? data : null;
  } catch {
    return null;
  }
}

/**
 * The brand's own tab icon and share card, for the hours people spend in here.
 *
 * It was set on the sign-in page and nowhere else, so a reseller's customer saw their
 * brand while logging in and the platform's blank tab for the rest of the day.
 */
export async function generateMetadata(): Promise<Metadata> {
  const session = await auth();
  if (!session?.user) return {};
  const brand = await getBrandForTenant(session.user.tenantId);
  return { title: brand.name, ...brandMetadata(brand) };
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  // The Super Admin works in the admin panel, and comes in here only to view an
  // account (lib/viewAs.ts) — then the session already carries that account.
  const viewing = session.user.viewAs ? session.user.tenantName : null;
  // Only people who can actually use the admin panel are sent to it. Being on the
  // platform account is not enough: it is an ordinary workspace too, with its own inbox
  // and contacts, and most of its people work in them. Redirecting on the account alone
  // pushed its owner out of here into a panel that refused them, then to login, then
  // back — a blank page and an endless loop.
  if (!viewing && canUseAdminPanel(session.user)) redirect("/dashboard");

  const isReseller = session.user.accountType === "RESELLER";
  // A white-label reseller and its clients see the reseller's brand; its colour
  // re-points the app's emerald palette for everything below (lib/branding.ts).
  const [plan, brand] = await Promise.all([
    isReseller
      ? Promise.resolve(null)
      : getPlanName(session.user.id, session.user.email ?? ""),
    getBrandForTenant(session.user.tenantId),
  ]);

  return (
    <BrandProvider
      brand={{
        name: brand.name,
        logoUrl: brand.logoUrl,
        primaryColor: brand.primaryColor,
        supportEmail: brand.supportEmail,
        isWhiteLabel: brand.isWhiteLabel,
      }}
    >
    <ToastProvider>
    <RealtimeProvider>
    <NotificationProvider>
    <CallProvider>
    {/* Taken out of the document's flow on purpose.
        *
        * As an in-flow element exactly one viewport tall, anything that made the body
        * even slightly taller gave the document its own scrollbar on top of the one
        * <main> already has — and scrolling that one drags the whole fixed-height shell
        * up, leaving blank space below it that scrolls like part of the page.
        *
        * Fixed, the shell is always exactly the viewport and contributes no height at
        * all, so there is nothing for the document to scroll. Anchored at the top with
        * h-dvh rather than inset-0 so a phone's shrinking toolbar still works.
        *
        * overflow-clip, not overflow-hidden. Hidden still creates a scroll container,
        * and focusing a clipped file input (the upload control) makes the browser
        * scroll that container until the sidebar and page are above the clip — the
        * person is left with this background and nothing else. Clip cannot be scrolled. */}
      {/* The drawer and the button that opens it sit in different components. */}
      <MobileNavProvider>
      <div
        className="fixed inset-x-0 top-0 flex h-dvh overflow-clip bg-[#f6f7f9]"
        style={brandStyle(brand)}
      >
      <Sidebar
        user={{
          name: session.user.name,
          role: session.user.role,
          avatar: session.user.avatar,
          tenantName: session.user.tenantName,
          plan,
          accountType: session.user.accountType,
          resellerType: session.user.resellerType,
          features: session.user.features ?? null,
          permissions: session.user.permissions ?? [],
        }}
        brand={{ name: brand.name, logoUrl: brand.logoUrl, primaryColor: brand.primaryColor }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {viewing && (
          <ViewAsBanner
            tenantName={viewing}
            reseller={isReseller}
            actingAs={
              session.user.viewAs?.user
                ? {
                    name: session.user.viewAs.user.name ?? session.user.viewAs.user.email,
                    role: session.user.viewAs.user.role,
                  }
                : null
            }
          />
        )}
        {/* A reseller is billed for the white-label fee, not a plan, and the Super
            Admin viewing an account is not the person who would renew it. */}
        {!isReseller && !viewing && <PlanDueBanner />}
        <Topbar
          tenantName={session.user.tenantName}
          plan={plan}
          reseller={isReseller}
        />
        <main className="scrollbar-slim min-h-0 flex-1 overflow-auto p-4 lg:p-6">{children}</main>
      </div>

      {/* WhatsApp onboarding is for client accounts; resellers never connect a number. */}
      {!isReseller && !viewing && <OnboardingWrapper tenantId={session.user.tenantId} tenantName={session.user.tenantName} />}
    </div>
    </MobileNavProvider>
    </CallProvider>
    </NotificationProvider>
    </RealtimeProvider>
    </ToastProvider>
    </BrandProvider>
  );
}

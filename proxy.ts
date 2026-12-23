import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";
import { isPlatformHost } from "@/lib/hosts";
import { canUseAdminPanel } from "@/lib/adminAccess";

// Built from the edge-safe config, NOT from lib/auth.ts — importing that here
// drags Prisma and the pg driver into the Edge bundle, which cannot load them.
const { auth } = NextAuth(authConfig);

/**
 * Every route under app/(marketing), and the only list that decides what a signed-out
 * visitor can see.
 *
 * IT FAILS CLOSED, which is correct — an unlisted route redirects to /login rather
 * than leaking a dashboard — but it means ADDING A MARKETING PAGE IS TWO EDITS: the
 * `page.tsx`, and this array. Miss the second and the new page silently bounces
 * everyone to the login screen, which looks like a broken link rather than a missing
 * permission and is therefore reported as one.
 *
 * Matching is exact-or-prefix (`/blog` also covers `/blog/:slug`), so nested routes
 * need only their root listed here.
 */
const PUBLIC_ROUTES = [
  "/",
  // Product
  "/features",
  "/solutions",
  "/industries",
  "/pricing",
  "/portfolio",
  "/resources",
  // Company
  "/about",
  "/why-choose-us",
  "/become-a-partner",
  "/careers",
  "/contact",
  // Developers
  "/documentation",
  "/api-docs",
  "/api-reference",
  "/blog",
  "/site-map",
  // Legal
  "/privacy-policy",
  "/terms",
  "/refund-policy",
  "/security",
  "/cookies",
];
const AUTH_ROUTES = ["/login", "/register", "/forgot-password", "/reset-password"];
const ADMIN_ROUTE_PREFIX = "/admin";

/** Agents only get ops surfaces — not Team / Settings / Automate admin. */
const AGENT_ALLOWED_PREFIXES = ["/inbox", "/contacts", "/leads", "/tickets", "/recordings"];
const AGENT_BLOCKED_PREFIXES = [
  "/team",
  "/settings",
  "/campaigns",
  "/segments",
  "/contact-lists",
  "/broadcast",
  "/blacklist",
  "/wallet",
  "/chatbot",
  "/ai-settings",
  "/knowledge-base",
  "/analytics",
  "/templates",
  "/businesses",
];

/**
 * What a RESELLER account's users may reach. Fail-closed allowlists: a reseller
 * manages client accounts and never acts inside one, so every client feature —
 * inbox, contacts, campaigns, templates, chatbot, analytics, search, media — is
 * off-limits, including ones added later that nobody remembers to list here.
 *
 * This is the first of several layers: getBusinessScope() refuses reseller
 * accounts from the database, and requirePermission() caps them by account type.
 * The session's accountType is refreshed from the database every few minutes.
 */
const RESELLER_PAGE_PREFIXES = ["/reseller", "/team", "/settings", "/billing", "/wallet"];
const RESELLER_API_PREFIXES = [
  "/api/reseller", "/api/team", "/api/settings", "/api/billing", "/api/wallet", "/api/account", "/api/auth",
  // A white-label reseller edits its own brand's homepage through the same CMS endpoints
  // the platform uses. Which rows it reaches is decided by the backend from who is
  // asking, not by the path — this only stops the proxy refusing it on sight.
  "/api/admin/cms",
];
/** Client-only corners inside otherwise-allowed API areas. */
const RESELLER_API_BLOCKED = ["/api/settings/whatsapp"];

const matches = (pathname: string, prefixes: string[]) =>
  prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`) || pathname.startsWith(`${p}-`));

/** Where a signed-in user lands. */
function homeFor(user: { role?: string; accountType?: string } | undefined): string {
  if (user?.role === "SUPER_ADMIN") return "/dashboard";
  if (user?.accountType === "RESELLER") return "/reseller";
  return "/inbox";
}

export default auth((req) => {
  const { nextUrl } = req;
  const session = req.auth;
  const pathname = nextUrl.pathname;

  /**
   * The origin the browser actually used.
   *
   * `nextUrl` is not it. NextAuth's wrapper pins the request URL to AUTH_URL, so on a
   * reseller's own domain every URL built from `nextUrl` came out as the platform's:
   * the rewrite of `/` to the brand site read `https://waboxa.com/site`, Next saw a
   * cross-origin rewrite and turned it into a redirect, and a visitor to the reseller's
   * domain landed on ours. The same would have happened to every `/api/*` call, which
   * is rewritten the same way.
   *
   * Taken from the forwarded headers instead, which is what the reverse proxy sets and
   * what the rest of the app — branding, sign-up attribution — already reads.
   */
  const origin =
    `${req.headers.get("x-forwarded-proto") ?? nextUrl.protocol.replace(":", "")}://` +
    `${req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? nextUrl.host}`;
  const here = (path: string) => new URL(path, origin);
  const isLoggedIn = !!session?.user;
  const isReseller = session?.user?.accountType === "RESELLER" && session.user.role !== "SUPER_ADMIN";

  // Anything served straight from `public/`, plus Next's own build output.
  //
  // The page rules below fail closed, which is right for pages and wrong for a file the
  // browser fetches on its own: `/manifest.webmanifest` was being redirected to the
  // login page, so the browser parsed an HTML document as JSON and reported the manifest
  // as a syntax error at line 1. The same applies to the service worker, the icons and
  // the sample downloads — none of them are secrets, and none of them can follow a
  // redirect to a sign-in form.
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    // The home-screen icon, which a browser fetches on its own exactly like the favicon
    // and the manifest — being sent to a sign-in form, it saved the login page as the
    // icon.
    pathname === "/apple-icon" ||
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/sounds/") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|pdf|csv|xlsx|txt|woff2?)$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    // A call the rewrite below has already sent to the backend comes back through here
    // as `/api/nest/<rest>`, because a rewrite re-enters the proxy. Judged as written, a
    // reseller's own `/api/reseller/overview` arrived on the second pass as
    // `/api/nest/reseller/overview`, matched nothing in their allowlist and was refused —
    // so every screen in the reseller panel answered 403, including the one that lists
    // their clients.
    //
    // Folded back to what the caller actually asked for, so the allowlist still reads
    // the way it is written, and a hand-made request to `/api/nest/contacts` is judged
    // as `/api/contacts` rather than slipping past under a different name.
    const NEST_PREFIX = "/api/nest/";
    const apiPath = pathname.startsWith(NEST_PREFIX)
      ? `/api/${pathname.slice(NEST_PREFIX.length)}`
      : pathname;

    if (isReseller && (!matches(apiPath, RESELLER_API_PREFIXES) || matches(apiPath, RESELLER_API_BLOCKED))) {
      // Naming the path matters: a console full of requests all refused with the same
      // sentence says nothing about which rule caught which call.
      return NextResponse.json(
        {
          success: false,
          error: `Reseller accounts can't access client data or send messages (${apiPath})`,
        },
        { status: 403 },
      );
    }

    // Routes that must stay in Next.js. Anything not listed here is rewritten to the
    // NestJS proxy, so a route handler that exists only in this app — one that reads the
    // session or sets an httpOnly cookie, which the backend cannot do — has to be named
    // or it is forwarded to a backend path that does not exist and answers 404.
    const NEXTJS_ONLY_API = [
      "/api/auth",
      "/api/webhook/",   // Meta webhook — keep in Next.js (inbound message processing)
      "/api/workers",
      "/api/cron",
      "/api/nest",
      "/api/v1",
      "/api/ping",
      "/api/debug",      // debug endpoints — never proxy to NestJS
      "/api/test/",     // the flow API-step test fixture, which lives in this app
      "/api/cms",        // clears the cached homepage content after a save
      "/api/realtime",   // mints the Socket.IO handshake ticket from the session
      "/api/workspace",  // switches workspace and rewrites the business cookie
      "/api/businesses/switch", // sets the active department cookie after backend validation
      "/api/admin/view-as", // sets the signed cookie that opens another account
      "/api/flow-webhook", // secret URL handler for custom chatbot-flow triggers
    ];
    const stayInNext = NEXTJS_ONLY_API.some((p) => pathname.startsWith(p));

    // Forward everything else to the NestJS backend via the /api/nest proxy route
    // Only active when NEXT_PUBLIC_BACKEND_URL is set (i.e. NestJS is running)
    if (!stayInNext && process.env.NEXT_PUBLIC_BACKEND_URL) {
      const url = here(pathname.replace(/^\/api\//, "/api/nest/"));
      url.search = nextUrl.search;
      return NextResponse.rewrite(url);
    }

    return NextResponse.next();
  }

  if (pathname.startsWith(ADMIN_ROUTE_PREFIX)) {
    if (!isLoggedIn) return NextResponse.redirect(here("/login"));
    // The same test the admin layout applies. This asked for SUPER_ADMIN instead, which
    // quietly undid delegation for the two screens that live under /admin: an admin who
    // had been given "Manage admins" or "Platform branding" was bounced from the very
    // screen the permission names.
    if (!canUseAdminPanel(session?.user)) return NextResponse.redirect(here(homeFor(session?.user)));
    return NextResponse.next();
  }

  if (AUTH_ROUTES.some((r) => pathname.startsWith(r))) {
    if (isLoggedIn) return NextResponse.redirect(here(homeFor(session?.user)));
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-pathname", pathname);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  const whiteLabelHost = !isPlatformHost(req.headers.get("host") ?? "");

  // The brand site (landing + legal pages) exists only on white-label hosts, where it is
  // reached through the rewrites below. On the platform's own host it doesn't exist.
  // The brand site is served by rewriting "/" (the address bar stays on the root).
  // "/site" itself must not stay in the address bar: on the platform it already
  // redirects home, and a custom domain has to do the same or the public URL
  // becomes domain/site.
  if (pathname === "/site" || pathname.startsWith("/site/")) {
    if (!whiteLabelHost) return NextResponse.redirect(here("/"));
    // The homepage rewrite lands here with this header. Redirecting it would
    // send the visitor back to "/" and the two rules would chase each other.
    if (req.headers.get("x-brand-internal") === "1") return NextResponse.next();
    if (pathname === "/site/terms") return NextResponse.redirect(here("/terms"));
    if (pathname === "/site/privacy") return NextResponse.redirect(here("/privacy-policy"));
    return NextResponse.redirect(here("/"));
  }

  if (PUBLIC_ROUTES.some((r) => pathname === r || pathname.startsWith(r + "/"))) {
    // Any host that isn't the platform's is a white-label reseller's domain or subdomain:
    // it serves that brand's own site (app/(brand)/site, branded by lib/branding.ts)
    // instead of the platform's marketing pages.
    if (whiteLabelHost) {
      const internal = (path: string) => {
        const headers = new Headers(req.headers);
        headers.set("x-brand-internal", "1");
        return NextResponse.rewrite(here(path), { request: { headers } });
      };
      if (pathname === "/") {
        if (isLoggedIn) return NextResponse.redirect(here(homeFor(session?.user)));
        return internal("/site");
      }
      if (pathname === "/terms") return internal("/site/terms");
      if (pathname === "/privacy-policy") return internal("/site/privacy");
      const home = here("/");
      if (pathname === "/pricing") home.hash = "pricing";
      return NextResponse.redirect(home);
    }
    return NextResponse.next();
  }

  if (!isLoggedIn) {
    const loginUrl = here("/login");
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isReseller && !matches(pathname, RESELLER_PAGE_PREFIXES)) {
    return NextResponse.redirect(here("/reseller"));
  }
  // The reseller panel is for reseller accounts only (its APIs refuse everyone else too).
  // The Super Admin may open it while viewing a reseller account (lib/viewAs.ts); the
  // page layout and the reseller APIs check the account itself.
  if (!isReseller && session?.user?.role !== "SUPER_ADMIN" && matches(pathname, ["/reseller"])) {
    return NextResponse.redirect(here(homeFor(session?.user)));
  }

  if (session?.user?.role === "AGENT") {
    const blocked = AGENT_BLOCKED_PREFIXES.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    );
    const allowed = AGENT_ALLOWED_PREFIXES.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`),
    );
    if (blocked || !allowed) {
      return NextResponse.redirect(here("/inbox"));
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|public/).*)" ],
};

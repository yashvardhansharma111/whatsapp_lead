import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";

/**
 * A stand-in for a customer's own system, so a flow's API Call step can be tested
 * end to end without waiting for one to exist.
 *
 * It takes whatever the flow posts, mints a reference, and hands it back — which is the
 * shape of nearly every integration anyone asks for: send us the enquiry, give us back
 * an id we can quote to the customer.
 *
 * Deliberately open and deliberately dull. It reads nothing, writes nothing and stores
 * nothing, so there is nothing here to abuse: the only output is a random string and the
 * time it was made. Anything real belongs behind the authenticated API, not here.
 */

export const dynamic = "force-dynamic";

/** CB-7F3K9Q2M — short enough to read out on a phone call, long enough not to collide. */
function reference(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I/O/0/1, which get misread
  const bytes = randomBytes(8);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return `CB-${out}`;
}

export async function POST(request: Request) {
  // The body is read so a caller can see their own fields echoed back while testing, and
  // a malformed one is not an error worth failing a flow over.
  let received: unknown = null;
  try {
    received = await request.json();
  } catch {
    received = null;
  }

  const name =
    received && typeof received === "object" && "name" in received
      ? String((received as Record<string, unknown>).name ?? "").slice(0, 80)
      : "";

  return NextResponse.json({
    ok: true,
    token: reference(),
    name,
    receivedAt: new Date().toISOString(),
  });
}

/** So the URL can be opened in a browser to check it is live. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    hint: "POST here with any JSON body and you get back { token }.",
  });
}

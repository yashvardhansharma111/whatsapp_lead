/** How many businesses a public plan allows, and whether message prices should be shown. */

export interface PublicPlanFacts {
  /** Platform master switch. Off means nobody is charged per message. */
  walletEnabled: boolean;
  /** Plan display name, lowercased, to its business cap. 0 means unlimited. */
  businessesByName: Record<string, number>;
}

export function businessLimitLabel(count: number): string {
  if (count <= 0) return "Unlimited businesses";
  return count === 1 ? "1 business" : `${count.toLocaleString("en-IN")} businesses`;
}

export async function loadPublicPlanFacts(): Promise<PublicPlanFacts> {
  const base = process.env.BACKEND_INTERNAL_URL ?? "http://localhost:4000";
  const empty: PublicPlanFacts = { walletEnabled: false, businessesByName: {} };
  try {
    const res = await fetch(`${base}/billing/plans/public`, { cache: "no-store" });
    if (!res.ok) return empty;
    const json = await res.json();
    const data = json?.data ?? json;
    const plans = Array.isArray(data?.plans) ? data.plans : [];
    const businessesByName: Record<string, number> = {};
    for (const plan of plans) {
      const count = Number(plan?.maxBusinesses);
      if (!Number.isFinite(count)) continue;
      for (const name of [plan.displayName, plan.name]) {
        if (typeof name === "string" && name.trim()) businessesByName[name.trim().toLowerCase()] = count;
      }
    }
    return { walletEnabled: data?.walletEnabled === true, businessesByName };
  } catch {
    return empty;
  }
}

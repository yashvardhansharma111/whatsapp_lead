import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

/** The gateway to pay with, and where the customer is, from usePaymentMethod(). */
export interface PayWith { provider?: string; origin: string }

export interface UsageMetric {
  label: string;
  used: number;
  limit: number;
}

export function useRenewSubscription() {
  return useMutation({
    mutationFn: (pay: PayWith) => post("/api/billing/renew", pay),
  });
}

export interface BillingSummary {
  planId: string | null;
  planName: string;
  priceMonthly: number;
  status: string;
  renewsAt: string | null;
  cancelAtPeriodEnd: boolean;
  trialEndsAt: string | null;
  hasStripe: boolean;
  hasRazorpay: boolean;
  /** What happens now the period has ended, and how long is left of it. */
  grace?: {
    lapsed: boolean;
    inGrace: boolean;
    graceDays: number;
    behaviour: string;
    endsAt: string | null;
    daysLeft: number | null;
  };
  usage: {
    contacts: UsageMetric;
    messages: UsageMetric;
    agents: UsageMetric;
    campaigns: UsageMetric;
    storage: UsageMetric;
    ai: UsageMetric;
  };
  invoices: {
    id: string;
    number: string;
    date: string;
    amount: number;
    status: string;
    url: string | null;
    pdf: string | null;
  }[];
}

export interface PlanDTO {
  id: string;
  name: string;
  displayName: string;
  description: string | null;
  priceMonthly: number;
  priceAnnual: number;
  maxContacts: number;
  maxMsgPerMonth: number;
  maxAgents: number;
  maxBusinesses: number;
  maxCampaigns: number;
  maxStorageMb: number;
  aiCredits: number;
  stripePriceId: string | null;
  features: string[];
  sortOrder: number;
  /** PRIVATE marks a custom tier. Only ever this tenant's own — see lib/billing/plans.ts. */
  visibility: "PUBLIC" | "PRIVATE";
}

export interface PlansResponse {
  plans: PlanDTO[];
  currentPlanId: string | null;
  status: string | null;
  billingEnabled: boolean;
  /** Why paying is not possible, when it is not. */
  paymentsNote: string | null;
  /** The period is over, so the current plan can be bought again. */
  lapsed: boolean;
}

export function useBilling() {
  return useQuery<BillingSummary>({
    queryKey: ["billing"],
    queryFn: async () => {
      const res = await fetch("/api/billing");
      if (!res.ok) throw new Error(`Failed to load billing (${res.status})`);
      return res.json();
    },
    retry: false,
  });
}

export function useBillingPlans() {
  return useQuery<PlansResponse>({
    queryKey: ["billing-plans"],
    queryFn: async () => {
      const res = await fetch("/api/billing/plans");
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error ?? "Failed to load plans");
      return json.data as PlansResponse;
    },
  });
}

async function post(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error((json as { error?: string }).error ?? "Request failed");
  }
  return json.data ?? json;
}

/** Start checkout (paid → returns a payment order; free → assigned directly). */
export function useCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, pay }: { planId: string; pay: PayWith }) => post("/api/billing/checkout", { planId, ...pay }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      queryClient.invalidateQueries({ queryKey: ["billing-plans"] });
    },
  });
}

/**
 * What a plan change costs and what it results in, priced by the server.
 *
 * Every figure here is computed in /api/billing/change from the plans and the
 * subscription in the database. Nothing in this shape is recalculated in the
 * browser — a price worked out client-side is a price that can disagree with the
 * one actually charged, and the customer would be right to believe the screen.
 */
export interface PlanChangeQuote {
  kind: "UPGRADE" | "DOWNGRADE";
  currentPlan: { id: string; displayName: string };
  targetPlan: { id: string; displayName: string };
  /** Payable now, in rupees, already rounded by the server. */
  amountDue: number;
  amountDueMinor: number;
  /** Unused value of the current plan, credited against the change. */
  credit: number;
  currency: string;
  periodStart: string;
  periodEnd: string;
  /** Days the carried-over value buys on the cheaper plan. Downgrades only. */
  grantedDays: number | null;
  requiresPayment: boolean;
}

/** Error thrown when the server refuses to quote a plan change (not a network error). */
export class QuoteRefusalError extends Error {
  constructor(msg: string, public readonly refusalReason: string) {
    super(msg);
    this.name = "QuoteRefusalError";
  }
}

/** Ask the server to price a move onto `planId`. Read-only — changes nothing. */
export async function fetchPlanChangeQuote(planId: string): Promise<PlanChangeQuote> {
  const res = await fetch(`/api/billing/change?planId=${encodeURIComponent(planId)}`);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const reason = (json as { refusalReason?: string }).refusalReason;
    const msg = (json as { error?: string }).error ?? "Could not price this change";
    if (reason) throw new QuoteRefusalError(msg, reason);
    throw new Error(msg);
  }
  return json.data as PlanChangeQuote;
}

export function useChangePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, pay }: { planId: string; pay: PayWith }) => post("/api/billing/change", { planId, ...pay }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      queryClient.invalidateQueries({ queryKey: ["billing-plans"] });
    },
  });
}

export function useBillingPortal() {
  return useMutation({ mutationFn: () => post("/api/billing/portal") });
}

export function useCancelSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => post("/api/billing/cancel"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["billing"] }),
  });
}

export function useResumeSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => post("/api/billing/resume"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["billing"] }),
  });
}

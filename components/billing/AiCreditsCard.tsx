"use client";

/**
 * AI credits: what is left, and how to buy more.
 *
 * A plan includes a number of AI replies per period and stopped dead at it — the guard
 * said "AI credits exhausted for this billing period" and that was the end of the matter.
 * There was nothing to buy and nowhere to ask, so an account that ran out simply had no
 * AI until the period rolled over.
 *
 * Bought credits are a separate balance: they are spent only once the plan's own
 * allowance is gone, and they do not expire when the period does. That is why this shows
 * two numbers rather than one bar — folding them together would say neither thing.
 */

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkles } from "lucide-react";
import { Card } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { openRazorpay } from "./razorpayCheckout";
import { cn, formatCompact } from "@/lib/utils";

interface AiCreditsData {
  packs: { id: string; credits: number; priceMinor: number }[];
  aiEnabled: boolean;
  /** Zero is the unlimited sentinel on every plan cap, this one included. */
  unlimited: boolean;
  /** The plan's own allowance for this period. */
  included: number;
  /** How much of that allowance has been spent. */
  used: number;
  /** Bought credits still unspent. These carry over. */
  extra: number;
  /** Null on an unlimited plan, where there is no number to count down. */
  remaining: number | null;
  hasRazorpay: boolean;
}

async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(url, {
    ...rest,
    ...(json !== undefined
      ? { body: JSON.stringify(json), headers: { "Content-Type": "application/json", ...(rest.headers ?? {}) } }
      : {}),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.success === false) throw new Error(body?.error ?? "Request failed");
  return (body?.data ?? body) as T;
}

const rupees = (minor: number) =>
  `₹${(minor / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export function AiCreditsCard() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [buying, setBuying] = useState<string | null>(null);

  const { data, isLoading } = useQuery<AiCreditsData>({
    queryKey: ["ai-credits"],
    queryFn: () => api<AiCreditsData>("/api/billing/ai-credits"),
  });

  const buy = useMutation({
    mutationFn: async (packId: string) => {
      const order = await api<{
        orderId: string; amount: number; currency: string; keyId: string; credits: number;
      }>("/api/billing/ai-credits/order", { method: "POST", json: { packId } });

      const paid = await openRazorpay({
        keyId: order.keyId,
        orderId: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "AI credits",
        description: `${formatCompact(order.credits)} AI replies`,
      });
      if (!paid) return null;

      return api<{ credits?: number; remaining: number | null }>("/api/billing/ai-credits/order", {
        method: "PUT",
        json: paid,
      });
    },
    onSuccess: (result) => {
      if (!result) return;
      queryClient.invalidateQueries({ queryKey: ["ai-credits"] });
      queryClient.invalidateQueries({ queryKey: ["billing"] });
      showToast(
        result.remaining == null
          ? "Credits added."
          : `Credits added. ${formatCompact(result.remaining)} AI replies available.`,
        "success",
      );
    },
    onError: (e: Error) => showToast(e.message, "error"),
    onSettled: () => setBuying(null),
  });

  if (isLoading || !data || !data.aiEnabled) return null;

  // An unlimited plan has nothing to count down and nothing worth buying, so the card
  // says so and stops. Showing packs here would be selling someone what they already have.
  if (data.unlimited) {
    return (
      <Card className="p-5">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden />
          AI credits
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Your plan includes unlimited AI replies, so there is nothing to run out of.
        </p>
      </Card>
    );
  }

  const left = Math.max(0, data.included - data.used);
  const pct = Math.min(100, Math.round((data.used / data.included) * 100));
  const tone = pct >= 90 ? "bg-rose-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500";
  const remaining = data.remaining ?? 0;
  const dry = remaining === 0;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden />
            AI credits
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            One credit is one AI reply or one answer drafted from your knowledge base.
          </p>
        </div>
        <p className={cn("text-right text-sm font-semibold tabular-nums", dry ? "text-rose-600" : "text-slate-900")}>
          {formatCompact(remaining)}
          <span className="block text-xs font-normal text-slate-400">available now</span>
        </p>
      </div>

      <div className="mt-3">
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className={cn("h-full rounded-full transition-all", tone)} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {formatCompact(left)} of your plan&apos;s {formatCompact(data.included)} left this period
          {data.extra > 0 && <>, plus {formatCompact(data.extra)} bought credits that carry over</>}.
        </p>
      </div>

      {data.hasRazorpay ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {data.packs.map((pack) => (
            <button
              key={pack.id}
              type="button"
              disabled={buy.isPending}
              onClick={() => { setBuying(pack.id); buy.mutate(pack.id); }}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40 disabled:opacity-50"
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium text-slate-900">
                  {formatCompact(pack.credits)} replies
                </span>
                <span className="block text-xs text-slate-500">{rupees(pack.priceMinor)}</span>
              </span>
              {buying === pack.id && buy.isPending && (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-600" aria-hidden />
              )}
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-xs text-slate-500">
          Online payment is not set up on this installation, so extra credits have to be
          added by your provider.
        </p>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
        Bought credits never expire. They are used only after your plan&apos;s monthly
        allowance runs out, and whatever is left stays with you next month.
      </p>
    </Card>
  );
}

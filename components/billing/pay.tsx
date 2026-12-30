"use client";

// Paying for something, with whichever gateway this account's provider has connected.
//
// The server decides who is paid, how much and for what; this only shows the payment
// window and reports back that it closed.

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/toast";
import { api } from "@/components/reseller/shared";
import { cn } from "@/lib/utils";
import { openRazorpay } from "./razorpayCheckout";

export type PaymentProvider = "razorpay" | "stripe";

export const PROVIDER_LABEL: Record<string, string> = { razorpay: "Razorpay", stripe: "Stripe" };

export interface PaymentOrder {
  provider: PaymentProvider;
  orderId: string;
  amount: number;
  currency: string;
  keyId: string | null;
  url: string | null;
  description: string;
}

export interface PaymentConfirmation {
  purpose: string;
  /** Paid, but the provider still has to release it. */
  held: boolean;
  amountMinor: number;
}

const confirmPayment = (json: unknown) =>
  api<{ data: PaymentConfirmation }>("/api/billing/confirm", { method: "POST", json }).then((r) => r.data);

/** Resolves once the payment is confirmed, or null if the window was closed without paying. */
export async function payOrder(
  order: PaymentOrder,
  brand: { name: string; primaryColor?: string | null },
): Promise<PaymentConfirmation | null> {
  if (order.provider === "stripe") {
    if (!order.url) throw new Error("Couldn't open the payment page.");
    window.location.assign(order.url);
    // The page is leaving; <PaymentReturn> picks it up when the customer comes back.
    return new Promise(() => {});
  }
  const paid = await openRazorpay({
    keyId: order.keyId ?? "",
    orderId: order.orderId,
    amount: order.amount,
    currency: order.currency,
    name: brand.name,
    description: order.description,
    color: brand.primaryColor ?? undefined,
  });
  return paid ? confirmPayment(paid) : null;
}

export const HELD_MESSAGE = "Payment received. Your provider will add it to your account shortly.";

/** How this account can pay, which way is chosen, and what to send with an order. */
export function usePaymentMethod() {
  const { data } = useQuery({
    queryKey: ["payment-methods"],
    queryFn: () => api<{ data: { methods: PaymentProvider[]; note: string | null } }>("/api/billing/methods").then((r) => r.data),
  });
  const [chosen, setChosen] = useState<PaymentProvider | null>(null);
  const methods = data?.methods ?? [];
  const provider = chosen && methods.includes(chosen) ? chosen : methods[0];
  return {
    methods,
    note: data?.note ?? null,
    provider,
    setProvider: setChosen,
    payWith: () => ({ provider, origin: window.location.origin }),
  };
}

/** Nothing to choose, nothing shown. */
export function PaymentMethodPicker({
  methods, provider, setProvider, className,
}: {
  methods: PaymentProvider[];
  provider: PaymentProvider | undefined;
  setProvider: (p: PaymentProvider) => void;
  className?: string;
}) {
  if (methods.length < 2) return null;
  return (
    <div role="radiogroup" aria-label="Pay with" className={cn("flex flex-wrap items-center gap-2 text-sm", className)}>
      <span className="text-slate-500">Pay with</span>
      {methods.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={provider === m}
          onClick={() => setProvider(m)}
          className={cn(
            "rounded-lg px-3 py-1.5 font-medium ring-1 ring-inset transition",
            provider === m ? "bg-emerald-50 text-emerald-700 ring-emerald-300" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50",
          )}
        >
          {PROVIDER_LABEL[m]}
        </button>
      ))}
    </div>
  );
}

const DONE_MESSAGE: Record<string, string> = {
  plan: "Your plan is now active.",
  renewal: "Your plan was renewed.",
  plan_change: "Your plan was changed.",
  wallet_topup: "Top-up successful.",
  ai_credits: "Credits added.",
};

/** Finishes a Stripe payment when the customer lands back on the page. */
export function PaymentReturn() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    const session = new URLSearchParams(window.location.search).get("stripe_session");
    if (!session) return;
    // Removed first, so a refresh does not confirm it again.
    window.history.replaceState(null, "", window.location.pathname);
    confirmPayment({ stripe_session: session })
      .then((r) => showToast(r.held ? HELD_MESSAGE : DONE_MESSAGE[r.purpose] ?? "Payment received.", "success"))
      .catch((e: Error) => showToast(e.message, "error"))
      .finally(() => {
        for (const key of ["billing", "billing-plans", "wallet", "wallet-spend", "ai-credits"]) {
          queryClient.invalidateQueries({ queryKey: [key] });
        }
      });
  }, [showToast, queryClient]);

  return null;
}

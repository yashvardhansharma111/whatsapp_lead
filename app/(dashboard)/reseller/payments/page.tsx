"use client";

// Reseller → Payments (white-label resellers): connect your own Razorpay or Stripe
// account, and see what clients have paid into it.

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IndianRupee } from "lucide-react";
import {
  Badge, Button, Card, DEFAULT_PAGE_SIZE, EmptyState, PageHeader, Pagination,
} from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { GatewaySettings } from "@/components/billing/GatewaySettings";
import { PROVIDER_LABEL } from "@/components/billing/pay";
import { api, money } from "@/components/reseller/shared";
import { formatDate } from "@/lib/utils";

interface Received {
  id: string; provider: string; providerPaymentId: string | null; purpose: string; amountMinor: number;
  status: "PAID" | "HELD"; paidAt: string; tenant: { id: string; name: string };
}

const PURPOSE_LABEL: Record<string, string> = {
  plan: "Plan", renewal: "Renewal", plan_change: "Plan change", wallet_topup: "Wallet top-up", ai_credits: "AI credits",
};

export default function ResellerPaymentsPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments"
        description="Connect your own Razorpay or Stripe account. Your clients then pay you directly."
      />
      <GatewaySettings
        endpoint="/api/reseller/payments/gateways"
        noneActive="Your clients cannot pay online until you connect and switch on at least one gateway."
      />
      <Card className="space-y-1.5 p-4 text-sm text-slate-600 sm:p-5">
        <p className="font-semibold text-slate-900">What happens to the money</p>
        <p>Plans and renewals are paid into your account in full.</p>
        <p>
          Wallet top-ups and AI credits are also paid to you, and the same amount is taken from your wallet here to
          fund them. If your wallet is too low, clients cannot buy them.
        </p>
      </Card>
      <ReceivedPayments />
    </div>
  );
}

function ReceivedPayments() {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const { data } = useQuery({
    queryKey: ["reseller", "payments", page, pageSize],
    queryFn: () => api<{ data: Received[]; pagination: { total: number } }>(`/api/reseller/payments?page=${page}&limit=${pageSize}`),
    placeholderData: keepPreviousData,
  });
  const release = useMutation({
    mutationFn: (id: string) => api(`/api/reseller/payments/${id}/release`, { method: "POST" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["reseller", "payments"] }); showToast("Released to the client.", "success"); },
    onError: (e: Error) => showToast(e.message, "error"),
  });
  if (!data) return null;

  return (
    <Card className="overflow-hidden">
      <h2 className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-900">Received from clients</h2>
      {data.data.length === 0 ? (
        <EmptyState icon={IndianRupee} title="No payments yet" description="Payments your clients make online appear here." />
      ) : (
        <div className="scrollbar-slim overflow-x-auto">
          <table className="w-full min-w-2xl text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {["Date", "Client", "For", "Paid with", "Amount", "Status"].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.data.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap px-4 py-2 text-slate-600">{formatDate(p.paidAt)}</td>
                  <td className="px-4 py-2 text-slate-900">{p.tenant.name}</td>
                  <td className="px-4 py-2 text-slate-600">{PURPOSE_LABEL[p.purpose] ?? p.purpose}</td>
                  <td className="px-4 py-2 text-slate-600">
                    {PROVIDER_LABEL[p.provider] ?? p.provider}
                    <span className="block font-mono text-xs text-slate-400">{p.providerPaymentId}</span>
                  </td>
                  <td className="px-4 py-2 tabular-nums text-slate-900">{money(p.amountMinor)}</td>
                  <td className="px-4 py-2">
                    {p.status === "HELD" ? (
                      <div className="space-y-1">
                        <Button size="sm" variant="secondary" disabled={release.isPending} onClick={() => release.mutate(p.id)}>Release</Button>
                        <p className="text-xs text-amber-700">Waiting: your wallet was too low</p>
                      </div>
                    ) : (
                      <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-600/20">Paid</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={pageSize} total={data.pagination.total} onPage={setPage} onPageSize={setPageSize} />
    </Card>
  );
}

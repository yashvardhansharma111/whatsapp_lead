"use client";

// A reseller's earnings: what is in the wallet, what can be withdrawn, and past requests.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
import { Badge, Button, Card, Field, Modal, inputClass } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { api, money, STATUS_TONE, Tile } from "@/components/reseller/shared";
import { formatDate } from "@/lib/utils";

export interface PayTo { method: "upi" | "bank"; name: string; upiId?: string; accountNumber?: string; ifsc?: string }

export interface Withdrawal {
  id: string; amountMinor: number; payTo: PayTo; status: "REQUESTED" | "PAID" | "REJECTED";
  reference: string | null; note: string | null; createdAt: string; decidedAt: string | null;
}

export const WITHDRAWAL_LABEL: Record<Withdrawal["status"], string> = { REQUESTED: "Waiting", PAID: "Paid", REJECTED: "Rejected" };

export function PayToLines({ payTo }: { payTo: PayTo }) {
  return (
    <>
      {payTo.name}
      <span className="block font-mono text-xs text-slate-500">
        {payTo.method === "upi" ? payTo.upiId : `${payTo.accountNumber} · ${payTo.ifsc}`}
      </span>
    </>
  );
}

interface Overview { balanceMinor: number; withdrawableMinor: number; minimumMinor: number; withdrawals: Withdrawal[] }

export function Withdrawals() {
  const [open, setOpen] = useState(false);
  const { data } = useQuery({
    queryKey: ["reseller", "withdrawals"],
    queryFn: () => api<{ data: Overview }>("/api/reseller/withdrawals").then((r) => r.data),
  });
  if (!data) return null;
  const enough = data.withdrawableMinor >= data.minimumMinor;

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-900">Your wallet</h2>
        <Button className="h-10 sm:h-9" disabled={!enough} onClick={() => setOpen(true)}>
          <Banknote className="h-4 w-4" /> Withdraw
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Tile label="Can be withdrawn" value={money(data.withdrawableMinor)} tone="emerald" />
        <Tile label="Wallet balance" value={money(data.balanceMinor)} />
      </div>
      <p className="text-xs text-slate-500">
        Commission is added to your wallet as soon as a client pays. Only commission can be withdrawn, from {money(data.minimumMinor)}.
      </p>

      {data.withdrawals.length > 0 && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100 text-sm">
          {data.withdrawals.map((w) => (
            <li key={w.id} className="flex flex-wrap items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="font-medium tabular-nums text-slate-900">{money(w.amountMinor)} <span className="font-normal text-slate-500">· {formatDate(w.createdAt)}</span></p>
                <div className="text-slate-600"><PayToLines payTo={w.payTo} /></div>
              </div>
              <div className="text-right">
                <Badge className={STATUS_TONE[w.status === "REQUESTED" ? "PENDING" : w.status] ?? ""}>{WITHDRAWAL_LABEL[w.status]}</Badge>
                {w.reference && <p className="mt-0.5 text-xs text-slate-500">Reference {w.reference}</p>}
                {w.note && <p className="mt-0.5 text-xs text-slate-500">{w.note}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {open && <WithdrawModal overview={data} onClose={() => setOpen(false)} />}
    </Card>
  );
}

function WithdrawModal({ overview, onClose }: { overview: Overview; onClose: () => void }) {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const last = overview.withdrawals[0]?.payTo;
  const [amount, setAmount] = useState(String(overview.withdrawableMinor / 100));
  const [payTo, setPayTo] = useState<PayTo>(last ?? { method: "upi", name: "" });
  const set = (k: keyof PayTo) => (e: React.ChangeEvent<HTMLInputElement>) => setPayTo((p) => ({ ...p, [k]: e.target.value }));
  const field = (k: "name" | "upiId" | "accountNumber" | "ifsc", label: string, placeholder?: string) => (
    <Field label={label} htmlFor={`w-${k}`}>
      <input id={`w-${k}`} value={payTo[k] ?? ""} onChange={set(k)} className={inputClass} placeholder={placeholder} required />
    </Field>
  );

  const request = useMutation({
    mutationFn: () => api("/api/reseller/withdrawals", { method: "POST", json: { amountMinor: Math.round(Number(amount) * 100), payTo } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reseller", "withdrawals"] });
      showToast("Withdrawal requested. You will be told when it is paid.", "success");
      onClose();
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });

  return (
    <Modal open onClose={onClose} title="Withdraw commission" description={`Up to ${money(overview.withdrawableMinor)}. It leaves your wallet now and comes back if the request is rejected.`}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); request.mutate(); }}>
        <Field label="Amount (₹)" htmlFor="w-amount">
          <input
            id="w-amount" type="number" step="0.01" min={overview.minimumMinor / 100} max={overview.withdrawableMinor / 100}
            value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} required
          />
        </Field>
        <div className="flex gap-4 text-sm text-slate-700">
          {(["upi", "bank"] as const).map((m) => (
            <label key={m} className="flex items-center gap-2">
              <input type="radio" name="w-method" checked={payTo.method === m} onChange={() => setPayTo((p) => ({ ...p, method: m }))} />
              {m === "upi" ? "UPI" : "Bank account"}
            </label>
          ))}
        </div>
        {field("name", "Name on the account")}
        {payTo.method === "upi" ? field("upiId", "UPI ID", "name@bank") : (
          <div className="grid gap-4 sm:grid-cols-2">
            {field("accountNumber", "Account number")}
            {field("ifsc", "IFSC code", "HDFC0001234")}
          </div>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={request.isPending}>{request.isPending ? "Sending…" : "Request withdrawal"}</Button>
        </div>
      </form>
    </Modal>
  );
}

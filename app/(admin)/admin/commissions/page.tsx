"use client";

// Super admin → reseller commissions: every commission, and marking payouts.

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IndianRupee, Info } from "lucide-react";
import {
  AdminBadge,
  AdminButton,
  AdminEmptyState,
  AdminPageHeader,
  AdminSkeletonRows,
  AdminTable,
  tdClass,
  thClass,
} from "@/components/admin/ui";
import { adminSelectClass } from "@/components/admin/ui";
import { DEFAULT_PAGE_SIZE, Modal, Pagination } from "@/components/ui";
import { cn, formatDate } from "@/lib/utils";

interface Row {
  id: string; baseMinor: number; amountMinor: number; rate: number; currency: string;
  status: "PENDING" | "PAID" | "CANCELLED"; createdAt: string; paidAt: string | null; note: string | null;
  reseller: { id: string; name: string };
  client: { id: string; name: string };
  payment: { provider: string; providerPaymentId: string; purpose: string };
}

const money = (minor: number, currency = "inr") =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: currency.toUpperCase() }).format(minor / 100);

export default function AdminCommissionsPage() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Row | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "commissions", status, page, pageSize],
    queryFn: async () => {
      const res = await fetch(`/api/admin/commissions?page=${page}&limit=${pageSize}${status ? `&status=${status}` : ""}`);
      if (!res.ok) throw new Error("Failed to load commissions");
      return (await res.json()) as { data: Row[]; totals: Record<string, number>; pagination: { page: number; totalPages: number; total: number } };
    },
    placeholderData: keepPreviousData,
  });

  const mark = useMutation({
    mutationFn: async (v: { id: string; status: Row["status"] }) => {
      setPendingId(v.id);
      const res = await fetch(`/api/admin/commissions/${v.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: v.status }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Update failed");
    },
    onSettled: () => setPendingId(null),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "commissions"] }),
  });

  const rows = data?.data ?? [];
  const totals = data?.totals ?? {};

  return (
    <>
      <AdminPageHeader
        title="Reseller commissions"
        description={`Added to wallets ${money(totals.PAID ?? 0)} · Cancelled ${money(totals.CANCELLED ?? 0)}`}
        action={
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={cn(adminSelectClass, "w-40")} aria-label="Filter by status">
            <option value="PENDING">Pending</option>
            <option value="PAID">In wallet</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="">All</option>
          </select>
        }
      />
      {/* How commission rates work */}
      <div className="mb-5 flex items-start gap-3 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
        <span>
          Commission rates are set per reseller.{" "}
          <a href="/tenants" className="font-medium underline underline-offset-2 hover:text-blue-900">
            Open a reseller&apos;s profile in Customers
          </a>{" "}
          → Account hierarchy → set their commission % (e.g. 20%). Each time one of their clients pays, the commission goes straight into the reseller&apos;s wallet, and they ask for it under Withdrawals.
        </span>
      </div>

      {mark.isError && <p className="mb-3 text-xs text-rose-700">{(mark.error as Error).message}</p>}
      {isLoading ? (
        <AdminSkeletonRows rows={6} />
      ) : rows.length === 0 ? (
        <AdminEmptyState icon={IndianRupee} title="No commissions" description="Commissions appear when a referred client pays." />
      ) : (
        <AdminTable>
          <thead>
            <tr>
              <th className={thClass}>Date</th>
              <th className={thClass}>Reseller</th>
              <th className={thClass}>Client</th>
              <th className={thClass}>Payment</th>
              <th className={thClass}>Commission</th>
              <th className={thClass}>Status</th>
              <th className={thClass} />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={tdClass}>{formatDate(r.createdAt)}</td>
                <td className={tdClass}>{r.reseller.name}</td>
                <td className={tdClass}>{r.client.name}</td>
                <td className={tdClass}>
                  {money(r.baseMinor, r.currency)}
                  <span className="block text-[11px] text-slate-400">{r.payment.provider} · {r.payment.purpose.replaceAll("_", " ")}</span>
                </td>
                <td className={cn(tdClass, "font-medium")}>{money(r.amountMinor, r.currency)} <span className="text-xs text-slate-400">({r.rate}%)</span></td>
                <td className={tdClass}>
                  <AdminBadge tone={r.status === "PAID" ? "emerald" : r.status === "PENDING" ? "amber" : "slate"}>{r.status === "PAID" ? "IN WALLET" : r.status}</AdminBadge>
                  {r.paidAt && <span className="ml-1 text-[11px] text-slate-400">{formatDate(r.paidAt)}</span>}
                </td>
                <td className={cn(tdClass, "text-right")}>
                  {r.status === "PENDING" && (
                    <span className="inline-flex gap-1">
                      <AdminButton size="sm" disabled={pendingId === r.id} onClick={() => mark.mutate({ id: r.id, status: "PAID" })}>Add to wallet</AdminButton>
                      <AdminButton size="sm" variant="ghost" disabled={pendingId === r.id} onClick={() => mark.mutate({ id: r.id, status: "CANCELLED" })}>Cancel</AdminButton>
                    </span>
                  )}
                  {r.status !== "PENDING" && (
                    <AdminButton size="sm" variant="ghost" disabled={pendingId === r.id} onClick={() => setConfirm(r)}>{r.status === "PAID" ? "Cancel" : "Restore"}</AdminButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      )}
      {data && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={data.pagination.total ?? 0}
          onPage={setPage}
          onPageSize={setPageSize}
          className="mt-4 border-slate-200"
        />
      )}

      {confirm && (
        <Modal
          open
          onClose={() => setConfirm(null)}
          title={confirm.status === "PAID" ? "Cancel this commission?" : "Restore this commission?"}
          description={confirm.status === "PAID"
            ? `${money(confirm.amountMinor)} is taken back from ${confirm.reseller.name}'s wallet. Use this when the client was refunded.`
            : `${money(confirm.amountMinor)} is added to ${confirm.reseller.name}'s wallet again.`}
        >
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              onClick={() => setConfirm(null)}
              className="min-h-10 rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 sm:min-h-0"
            >
              Go back
            </button>
            <button
              onClick={() => {
                mark.mutate({ id: confirm.id, status: confirm.status === "PAID" ? "CANCELLED" : "PAID" });
                setConfirm(null);
              }}
              className="min-h-10 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-amber-700 sm:min-h-0"
            >
              {confirm.status === "PAID" ? "Cancel commission" : "Restore"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

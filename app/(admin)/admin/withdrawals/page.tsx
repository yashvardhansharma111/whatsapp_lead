"use client";

// Super admin → Withdrawals: resellers asking for their commission. The transfer is made
// from the bank; this records it, or sends the money back to the reseller's wallet.

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
import {
  AdminBadge, AdminButton, AdminEmptyState, AdminPageHeader, AdminSkeletonRows, AdminTable, adminSelectClass, tdClass, thClass,
} from "@/components/admin/ui";
import { Button, DEFAULT_PAGE_SIZE, Field, Modal, Pagination, inputClass } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { api, money } from "@/components/reseller/shared";
import { PayToLines, WITHDRAWAL_LABEL, type Withdrawal } from "@/components/reseller/withdrawals";
import { cn, formatDate } from "@/lib/utils";

type Row = Withdrawal & { tenant: { id: string; name: string } };

export default function AdminWithdrawalsPage() {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [status, setStatus] = useState("REQUESTED");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [deciding, setDeciding] = useState<{ row: Row; status: "PAID" | "REJECTED" } | null>(null);
  const [text, setText] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "withdrawals", status, page, pageSize],
    queryFn: () => api<{ data: Row[]; pagination: { total: number } }>(
      `/api/admin/withdrawals?page=${page}&limit=${pageSize}${status ? `&status=${status}` : ""}`,
    ),
    placeholderData: keepPreviousData,
  });

  const decide = useMutation({
    mutationFn: (d: { row: Row; status: "PAID" | "REJECTED" }) =>
      api(`/api/admin/withdrawals/${d.row.id}`, {
        method: "PATCH",
        json: d.status === "PAID" ? { status: d.status, reference: text } : { status: d.status, note: text },
      }),
    onSuccess: (_, d) => {
      setDeciding(null);
      qc.invalidateQueries({ queryKey: ["admin", "withdrawals"] });
      showToast(d.status === "PAID" ? "Marked as paid." : "Rejected. The money is back in the reseller's wallet.", "success");
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });

  const open = (row: Row, next: "PAID" | "REJECTED") => { setText(""); setDeciding({ row, status: next }); };
  const paying = deciding?.status === "PAID";

  return (
    <>
      <AdminPageHeader
        title="Withdrawals"
        description="Send the money from your bank first, then mark the request paid with its transaction reference."
        action={
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={cn(adminSelectClass, "w-40")} aria-label="Filter by status">
            <option value="REQUESTED">Waiting</option>
            <option value="PAID">Paid</option>
            <option value="REJECTED">Rejected</option>
            <option value="">All</option>
          </select>
        }
      />
      {error ? (
        <p className="text-sm text-rose-700">{(error as Error).message}</p>
      ) : isLoading || !data ? (
        <AdminSkeletonRows rows={6} />
      ) : data.data.length === 0 ? (
        <AdminEmptyState icon={Banknote} title="No requests" description="Resellers' withdrawal requests appear here." />
      ) : (
        <AdminTable>
          <thead>
            <tr>
              {["Date", "Reseller", "Amount", "Pay to", "Status", ""].map((h) => <th key={h} className={thClass}>{h}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.data.map((r) => (
              <tr key={r.id}>
                <td className={tdClass}>{formatDate(r.createdAt)}</td>
                <td className={tdClass}>{r.tenant.name}</td>
                <td className={cn(tdClass, "font-medium tabular-nums")}>{money(r.amountMinor)}</td>
                <td className={tdClass}><PayToLines payTo={r.payTo} /></td>
                <td className={tdClass}>
                  <AdminBadge tone={r.status === "PAID" ? "emerald" : r.status === "REQUESTED" ? "amber" : "slate"}>{WITHDRAWAL_LABEL[r.status]}</AdminBadge>
                  {(r.reference ?? r.note) && <span className="block text-xs text-slate-400">{r.reference ?? r.note}</span>}
                </td>
                <td className={cn(tdClass, "text-right")}>
                  {r.status === "REQUESTED" && (
                    <span className="inline-flex gap-1">
                      <AdminButton size="sm" onClick={() => open(r, "PAID")}>Mark paid</AdminButton>
                      <AdminButton size="sm" variant="ghost" onClick={() => open(r, "REJECTED")}>Reject</AdminButton>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      )}
      {data && (
        <Pagination page={page} pageSize={pageSize} total={data.pagination.total} onPage={setPage} onPageSize={setPageSize} className="mt-4 border-slate-200" />
      )}

      {deciding && (
        <Modal
          open
          onClose={() => setDeciding(null)}
          title={paying ? "Mark as paid?" : "Reject this request?"}
          description={paying
            ? `Only after you have sent ${money(deciding.row.amountMinor)} to ${deciding.row.tenant.name}.`
            : `${money(deciding.row.amountMinor)} goes back to ${deciding.row.tenant.name}'s wallet.`}
        >
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); decide.mutate(deciding); }}>
            <Field label={paying ? "Transaction reference (UTR)" : "Reason (the reseller sees this)"} htmlFor="w-text">
              <input id="w-text" value={text} onChange={(e) => setText(e.target.value)} className={inputClass} required maxLength={200} />
            </Field>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" onClick={() => setDeciding(null)}>Cancel</Button>
              <Button type="submit" variant={paying ? "primary" : "danger"} disabled={!text.trim() || decide.isPending}>
                {paying ? "Mark paid" : "Reject"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

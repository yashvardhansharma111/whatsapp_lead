"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, ScrollText, Search } from "lucide-react";
import {
  AdminButton,
  AdminEmptyState,
  AdminPageHeader,
  AdminPanel,
  AdminSkeletonRows,
  AdminTable,
  tdClass,
  thClass,
} from "@/components/admin/ui";
import { DEFAULT_PAGE_SIZE, Pagination, inputClass } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { cn, formatDate, timeAgo } from "@/lib/utils";

type LogEntry = {
  id: string;
  action: string;
  resource: string;
  resourceId: string | null;
  createdAt: string;
  tenant: { name: string; slug: string } | null;
  user: { name: string; email: string } | null;
};

function useAuditLogs(search: string, page: number, pageSize: number) {
  return useQuery<{ data: LogEntry[]; total: number }>({
    queryKey: ["admin", "audit-logs", search, page, pageSize],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (search) params.set("q", search);
      const r = await fetch(`/api/admin/audit-logs?${params}`);
      if (!r.ok) throw new Error("Failed to load audit logs");
      const j = await r.json();
      return j.data ?? { data: [], total: 0 };
    },
    retry: false,
    staleTime: 30_000,
  });
}

const ACTION_COLOR: Record<string, string> = {
  CONTACT_DELETED: "text-rose-700",
  LEAD_CREATED: "text-emerald-700",
  TICKET_CREATED: "text-sky-700",
  AI_QUALIFICATION: "text-violet-700",
  USER_INVITED: "text-amber-700",
};

export default function AuditLogsPage() {
  const [inputValue, setInputValue] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { data, isLoading } = useAuditLogs(search, page, pageSize);

  const logs = data?.data ?? [];
  const total = data?.total ?? 0;
  const { showToast } = useToast();
  const [exporting, setExporting] = useState(false);

  /** The rows the search is showing, not just this page of them. */
  async function exportCsv() {
    setExporting(true);
    try {
      const res = await fetch(`/api/admin/audit-logs/export${search ? `?q=${encodeURIComponent(search)}` : ""}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Couldn't export the audit log");
      }
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "audit-logs.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Audit Logs"
        description="Every action across all workspaces, in chronological order."
        action={
          <AdminButton variant="secondary" onClick={() => void exportCsv()} disabled={exporting || total === 0}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {exporting ? "Exporting…" : "Export CSV"}
          </AdminButton>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-56 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={inputValue}
            onChange={(e) => {
              const val = e.target.value;
              setInputValue(val);
              if (debounceRef.current) clearTimeout(debounceRef.current);
              debounceRef.current = setTimeout(() => { setSearch(val); setPage(1); }, 400);
            }}
            placeholder="Search by action or user…"
            className={cn(inputClass, "border-slate-200 bg-white pl-9 text-slate-900 placeholder:text-slate-400 focus:ring-[#0B6E4F]")}
          />
        </div>
        {total > 0 && (
          <span className="shrink-0 text-sm text-slate-500">{total.toLocaleString()} entries</span>
        )}
      </div>

      <AdminPanel title="Log entries" bodyClassName="p-0">
        {isLoading ? (
          <div className="p-5"><AdminSkeletonRows rows={10} /></div>
        ) : logs.length === 0 ? (
          <AdminEmptyState
            icon={ScrollText}
            title="No audit logs yet"
            description="Actions taken by users across all workspaces will appear here."
          />
        ) : (
          <AdminTable>
            <thead className="border-b border-slate-200 bg-[#FAFAFA]">
              <tr>
                <th className={thClass}>Timestamp</th>
                <th className={thClass}>Action</th>
                <th className={thClass}>Resource</th>
                <th className={thClass}>User</th>
                <th className={thClass}>Workspace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {logs.map((log) => (
                <tr key={log.id} className="transition hover:bg-slate-50">
                  <td className={tdClass}>
                    <span className="text-slate-500" title={log.createdAt}>
                      {timeAgo(new Date(log.createdAt))}
                    </span>
                    <span className="ml-2 hidden text-xs text-slate-400 lg:inline">
                      {formatDate(log.createdAt)}
                    </span>
                  </td>
                  <td className={tdClass}>
                    <code className={cn("text-xs font-mono", ACTION_COLOR[log.action] ?? "text-slate-700")}>
                      {log.action}
                    </code>
                  </td>
                  <td className={tdClass}>
                    <span className="text-slate-500">{log.resource}</span>
                    {log.resourceId && (
                      <span className="ml-1.5 font-mono text-xs text-slate-400">
                        #{log.resourceId.slice(-6)}
                      </span>
                    )}
                  </td>
                  <td className={tdClass}>
                    {log.user ? (
                      <div>
                        <p className="text-sm text-slate-900">{log.user.name}</p>
                        <p className="text-xs text-slate-500">{log.user.email}</p>
                      </div>
                    ) : <span className="text-slate-400">—</span>}
                  </td>
                  <td className={tdClass}>
                    {log.tenant ? (
                      <span className="text-slate-700">{log.tenant.name}</span>
                    ) : <span className="text-slate-400">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
        )}
      </AdminPanel>

      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPage={setPage}
        onPageSize={setPageSize}
        className="mt-4 border-slate-200"
      />
    </>
  );
}
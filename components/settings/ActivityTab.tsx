"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, ScrollText } from "lucide-react";
import { Button, Card, DEFAULT_PAGE_SIZE, EmptyState, Pagination, Skeleton } from "@/components/ui";
import { SettingsIntro } from "@/components/settings/SettingsPrimitives";
import { timeAgo } from "@/lib/utils";

type AuditLog = {
  id: string;
  action: string;
  actor: string | null;
  actorRole: string | null;
  details: string | null;
  ip: string | null;
  createdAt: string;
};

type AuditResponse = {
  logs: AuditLog[];
  total: number;
  page: number;
};

const ACTION_COLOR: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-700",
  UPDATE: "bg-sky-50 text-sky-700",
  DELETE: "bg-rose-50 text-rose-700",
  LOGIN:  "bg-violet-50 text-violet-700",
  EXPORT: "bg-amber-50 text-amber-700",
};

function actionTone(action: string) {
  const prefix = action.split("_")[0];
  return ACTION_COLOR[prefix] ?? "bg-slate-100 text-slate-600";
}

function prettyAction(action: string) {
  return action.toLowerCase().replace(/_/g, " ");
}

export function ActivityTab() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<number>(DEFAULT_PAGE_SIZE);

  const { data, isLoading } = useQuery<AuditResponse>({
    queryKey: ["account-audit-logs", page, limit],
    queryFn: async () => {
      const r = await fetch(`/api/account/audit-logs?page=${page}&limit=${limit}`);
      const j = await r.json();
      if (!r.ok || j.success === false) throw new Error(j.error ?? "Failed to load");
      // A paginated list comes back as { data: [...], pagination: {...} }: the rows are
      // the envelope's data, and the counts sit beside them rather than within.
      return {
        logs:  Array.isArray(j.data) ? j.data : (j.data?.logs ?? []),
        total: j.pagination?.total ?? j.data?.total ?? 0,
        page:  j.pagination?.page  ?? j.data?.page  ?? page,
      };
    },
    staleTime: 30_000,
  });

  async function download() {
    const collected: AuditLog[] = [];
    for (let p = 1; p <= 20; p++) {
      const r = await fetch(`/api/account/audit-logs?page=${p}&limit=100`);
      const j = await r.json();
      const logs: AuditLog[] = Array.isArray(j.data) ? j.data : (j.data?.logs ?? []);
      collected.push(...logs);
      const total = j.pagination?.total ?? j.data?.total ?? collected.length;
      if (collected.length >= total || logs.length === 0) break;
    }
    const cell = (v: unknown) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      ["when", "action", "by", "details"].join(","),
      ...collected.map((row) => [row.createdAt, row.action, row.actor, row.details].map(cell).join(",")),
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "activity.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="secondary" size="sm" onClick={() => { void download(); }}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>
      <SettingsIntro icon={ScrollText} title="Who did what, and when" storageKey="activity">
        Every change anyone on the team made in this workspace, newest first — useful when a setting
        is not what you remember leaving it as.
      </SettingsIntro>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : !data || data.logs.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="No activity yet"
            description="Actions in this workspace will appear here."
          />
        ) : (
          <>
            <div className="scrollbar-slim overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Action</th>
                    <th className="px-5 py-3 font-medium">By</th>
                    <th className="px-5 py-3 font-medium">Details</th>
                    <th className="px-5 py-3 font-medium text-right">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <span className={`rounded px-2 py-0.5 text-xs font-medium ${actionTone(log.action)}`}>
                          {prettyAction(log.action)}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        <span className="font-medium">{log.actor ?? "System"}</span>
                        {log.actorRole && (
                          <span className="ml-1 text-xs text-slate-400">({log.actorRole.toLowerCase()})</span>
                        )}
                      </td>
                      <td className="max-w-xs px-5 py-3 text-slate-500">
                        <span className="line-clamp-1">{log.details ?? "—"}</span>
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-slate-400" title={log.createdAt}>
                        {timeAgo(new Date(log.createdAt))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              pageSize={limit}
              total={data.total}
              busy={isLoading}
              onPage={setPage}
              onPageSize={setLimit}
              className="px-5"
            />
          </>
        )}
      </Card>
    </div>
  );
}

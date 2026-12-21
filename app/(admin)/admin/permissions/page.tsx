"use client";

// Super admin → role permissions: the matrix for client and reseller accounts.
// Cells outside an account type's ceiling are locked (e.g. no reseller role can
// ever read chats or send messages); the rest can be granted or revoked, or
// reset to the default.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Lock, Minus } from "lucide-react";
import { AdminButton, AdminPageHeader, AdminSkeletonRows, Segmented } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

interface Cell { permission: string; available: boolean; byDefault: boolean; override: boolean | null; effective: boolean }
interface Matrix {
  permissions: string[];
  matrix: { accountType: "CLIENT" | "RESELLER"; roles: { role: string; permissions: Cell[] }[] }[];
}

const ROLE_LABEL: Record<string, string> = {
  TENANT_OWNER: "Owner", ADMIN: "Admin", MANAGER: "Manager", MARKETING_USER: "Marketing", AGENT: "Agent",
};

export default function AdminPermissionsPage() {
  const qc = useQueryClient();
  const [accountType, setAccountType] = useState<"CLIENT" | "RESELLER">("CLIENT");
  // Clicks stay here until Save. The key is `${role}:${permission}`.
  const [drafts, setDrafts] = useState<Record<string, Record<string, boolean | null>>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "permissions"],
    queryFn: async () => {
      const res = await fetch("/api/admin/permissions");
      if (!res.ok) throw new Error("Failed to load permissions");
      return (await res.json()).data as Matrix;
    },
  });

  const pending = drafts[accountType] ?? {};
  const dirtyCount = Object.keys(pending).length;

  const save = useMutation({
    mutationFn: async (body: { accountType: "CLIENT" | "RESELLER"; changes: { role: string; permission: string; allowed: boolean | null }[] }) => {
      const res = await fetch("/api/admin/permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Update failed");
    },
    onSuccess: (_data, body) => {
      setDrafts((d) => ({ ...d, [body.accountType]: {} }));
      qc.invalidateQueries({ queryKey: ["admin", "permissions"] });
    },
  });

  const cycle = (role: string, permission: string, serverOverride: boolean | null) => {
    const key = `${role}:${permission}`;
    const current = key in pending ? pending[key] : serverOverride;
    const next = current === null ? true : current ? false : null;
    setDrafts((d) => {
      const bucket = { ...(d[accountType] ?? {}) };
      if (next === serverOverride) delete bucket[key];
      else bucket[key] = next;
      return { ...d, [accountType]: bucket };
    });
  };

  const view = data?.matrix.find((m) => m.accountType === accountType);
  // Only permissions that exist for this account type are worth a row.
  const rows = (data?.permissions ?? []).filter((p) => view?.roles.some((r) => r.permissions.find((c) => c.permission === p)?.available));

  return (
    <>
      <AdminPageHeader
        title="Role permissions"
        description="What each staff role can do, per account type. Click a cell to cycle: default → allowed → denied → default. Nothing is stored until you save."
        action={
          <Segmented
            value={accountType}
            onChange={setAccountType}
            options={[{ value: "CLIENT", label: "Client accounts" }, { value: "RESELLER", label: "Reseller accounts" }]}
          />
        }
      />
      {accountType === "RESELLER" && (
        <p className="mb-4 flex items-center gap-1.5 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5" /> Reseller accounts can never read client chats, see contacts or send messages — those permissions don&apos;t exist for them.
        </p>
      )}
      {dirtyCount > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950 ring-1 ring-amber-200">
          <span>{dirtyCount} unsaved {dirtyCount === 1 ? "change" : "changes"}. The live permissions stay as they are until you save.</span>
          <span className="flex gap-2">
            <AdminButton variant="secondary" size="sm" onClick={() => setDrafts((d) => ({ ...d, [accountType]: {} }))} disabled={save.isPending}>
              Discard
            </AdminButton>
            <AdminButton size="sm" onClick={() => save.mutate({
              accountType,
              changes: Object.entries(pending).map(([key, allowed]) => {
                const splitAt = key.indexOf(":");
                return { role: key.slice(0, splitAt), permission: key.slice(splitAt + 1), allowed };
              }),
            })} disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </AdminButton>
          </span>
        </div>
      )}
      {save.isError && <p className="mb-3 text-xs text-rose-700">{(save.error as Error).message}</p>}
      {isLoading || !view ? (
        <AdminSkeletonRows rows={10} />
      ) : (
        <div className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
          <div className="scrollbar-slim overflow-x-auto">
          <table className="w-full min-w-2xl text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-2.5 text-left font-medium shadow-[1px_0_0_0_var(--color-slate-200)]">Permission</th>
                {view.roles.map((r) => <th key={r.role} className="px-3 py-2.5 font-medium">{ROLE_LABEL[r.role] ?? r.role}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((permission) => (
                <tr key={permission}>
                  <td className="sticky left-0 z-10 max-w-[45vw] break-all bg-white px-3 py-2 font-mono text-xs text-slate-700 shadow-[1px_0_0_0_var(--color-slate-200)] sm:max-w-none sm:break-normal sm:px-4">{permission}</td>
                  {view.roles.map((r) => {
                    const cell = r.permissions.find((c) => c.permission === permission)!;
                    const key = `${r.role}:${permission}`;
                    const unsaved = key in pending;
                    const shown = unsaved ? pending[key] : cell.override;
                    const effective = shown === null ? cell.byDefault : shown;
                    return (
                      <td key={r.role} className="px-3 py-2 text-center">
                        <button
                          type="button"
                          disabled={!cell.available || save.isPending}
                          onClick={() => cell.available && cycle(r.role, permission, cell.override)}
                          title={unsaved ? "Unsaved — click Save when you are done" : shown === null ? "Default" : "Overridden — click to change"}
                          className={cn(
                            "inline-flex h-7 w-7 items-center justify-center rounded-md ring-1 ring-inset transition",
                            effective ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-50 text-slate-400 ring-slate-200",
                            shown !== null && "ring-2 ring-amber-400",
                            unsaved && "ring-sky-500",
                            !cell.available && "cursor-not-allowed opacity-40",
                          )}
                          aria-label={`${permission} for ${ROLE_LABEL[r.role] ?? r.role}: ${effective ? "allowed" : "denied"}`}
                        >
                          {effective ? <Check className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <p className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400">Amber outline = different from the role default. A blue outline is a click that is not saved yet.</p>
        </div>
      )}
    </>
  );
}

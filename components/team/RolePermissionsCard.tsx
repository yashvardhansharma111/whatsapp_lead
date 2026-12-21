"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Minus } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { cn } from "@/lib/utils";

interface Cell { permission: string; byDefault: boolean; override: boolean | null }
interface Matrix { permissions: string[]; matrix: { role: string; permissions: Cell[] }[] }

const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Admin", MANAGER: "Manager", MARKETING_USER: "Marketing", AGENT: "Agent",
};

const PERM_LABEL: Record<string, string> = {
  "contacts.view": "View contacts",
  "contacts.manage": "Edit contacts",
  "contacts.delete": "Delete contacts",
  "contacts.import": "Import contacts",
  "contacts.export": "Export contacts",
  "conversations.view": "View inbox",
  "messages.send": "Send messages",
  "campaigns.view": "View campaigns",
  "campaigns.send": "Send campaigns",
  "templates.manage": "Manage templates",
  "blacklist.view": "View blacklist",
  "blacklist.manage": "Manage blacklist",
  "reports.view": "View reports",
  "users.manage": "Manage team",
  "billing.manage": "Manage billing",
  "settings.manage": "Manage settings",
  "reseller.clients.view": "View clients",
  "reseller.clients.manage": "Manage clients",
  "reseller.plans.manage": "Manage plans",
  "reseller.commissions.view": "View commissions",
  "whitelabel.manage": "White-label settings",
};

/**
 * What each role in this workspace may do.
 *
 * The platform sets the starting point. Clicks stay on the page until Save, then one
 * write stores this account's own grants and denials. The owner is absent on purpose:
 * they keep every permission, so this screen cannot lock the account out.
 */
export function RolePermissionsCard() {
  const qc = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, boolean | null>>({});

  const { data, isLoading, isError } = useQuery({
    queryKey: ["team-role-permissions"],
    queryFn: async () => {
      const res = await fetch("/api/team/role-permissions");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load role permissions");
      return (json.data ?? json) as Matrix;
    },
  });

  const dirtyCount = Object.keys(drafts).length;
  const save = useMutation({
    mutationFn: async (changes: { role: string; permission: string; allowed: boolean | null }[]) => {
      const res = await fetch("/api/team/role-permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changes }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Save failed");
    },
    onSuccess: () => {
      setDrafts({});
      qc.invalidateQueries({ queryKey: ["team-role-permissions"] });
      qc.invalidateQueries({ queryKey: ["team-permissions"] });
    },
  });

  const cycle = (role: string, permission: string, serverOverride: boolean | null) => {
    const key = `${role}:${permission}`;
    const current = key in drafts ? drafts[key] : serverOverride;
    const next = current === null ? true : current ? false : null;
    setDrafts((d) => {
      const bucket = { ...d };
      if (next === serverOverride) delete bucket[key];
      else bucket[key] = next;
      return bucket;
    });
  };

  return (
    <Card className="mt-5 overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Role permissions</h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            What Admin, Manager, Marketing and Agent can do in this workspace. The owner always has every permission.
            Click a cell to cycle default, allowed, denied — then save once.
          </p>
        </div>
      </div>

      {dirtyCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950 sm:px-5">
          <span>{dirtyCount} unsaved {dirtyCount === 1 ? "change" : "changes"}.</span>
          <span className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setDrafts({})} disabled={save.isPending}>Discard</Button>
            <Button size="sm" disabled={save.isPending} onClick={() => save.mutate(
              Object.entries(drafts).map(([key, allowed]) => {
                const splitAt = key.indexOf(":");
                return { role: key.slice(0, splitAt), permission: key.slice(splitAt + 1), allowed };
              }),
            )}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </span>
        </div>
      )}
      {save.isError && <p className="px-4 py-2 text-sm text-rose-700 sm:px-5">{(save.error as Error).message}</p>}

      {isLoading ? (
        <p className="px-4 py-8 text-sm text-slate-400 sm:px-5">Loading permissions…</p>
      ) : isError || !data ? (
        <p className="px-4 py-8 text-sm text-rose-700 sm:px-5">Couldn&apos;t load role permissions.</p>
      ) : (
        <div className="scrollbar-slim overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-2.5 text-left font-medium">Permission</th>
                {data.matrix.map((r) => (
                  <th key={r.role} className="px-3 py-2.5 font-medium">{ROLE_LABEL[r.role] ?? r.role}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.permissions.map((permission) => (
                <tr key={permission}>
                  <td className="sticky left-0 z-10 bg-white px-4 py-2 text-slate-700">{PERM_LABEL[permission] ?? permission}</td>
                  {data.matrix.map((r) => {
                    const cell = r.permissions.find((c) => c.permission === permission);
                    if (!cell) return <td key={r.role} />;
                    const key = `${r.role}:${permission}`;
                    const unsaved = key in drafts;
                    const shown = unsaved ? drafts[key] : cell.override;
                    const effective = shown === null ? cell.byDefault : shown;
                    return (
                      <td key={r.role} className="px-3 py-2 text-center">
                        <button
                          type="button"
                          disabled={save.isPending}
                          onClick={() => cycle(r.role, permission, cell.override)}
                          title={unsaved ? "Unsaved" : shown === null ? "Platform default" : "Set for this workspace"}
                          className={cn(
                            "inline-flex h-7 w-7 items-center justify-center rounded-md ring-1 ring-inset",
                            effective ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-50 text-slate-400 ring-slate-200",
                            shown !== null && "ring-2 ring-amber-400",
                            unsaved && "ring-sky-500",
                          )}
                          aria-label={`${PERM_LABEL[permission] ?? permission} for ${ROLE_LABEL[r.role] ?? r.role}`}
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
          <p className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400">
            Amber outline = different from the platform default. A person&apos;s own Permissions button can still override their role.
          </p>
        </div>
      )}
    </Card>
  );
}

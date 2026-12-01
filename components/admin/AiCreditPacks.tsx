"use client";

/**
 * The packs of extra AI replies on sale, and what they cost.
 *
 * These were a constant in the source: changing a price meant a developer and a release,
 * which is the wrong shape for a commercial decision. Rows are edited in place because
 * there are only ever a handful and each is two numbers — a modal per pack would be more
 * clicks than the thing is worth.
 *
 * Plans are where the *included* monthly allowance is set, on the plan form, where every
 * other cap lives. These are only the top-ups a customer buys when that runs out.
 */

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button, Card, Skeleton, inputClass } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { cn, formatCompact } from "@/lib/utils";

interface Pack {
  id: string;
  credits: number;
  priceMinor: number;
  isActive: boolean;
  sortOrder: number;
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

export function AiCreditPacks() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [credits, setCredits] = useState("");
  const [price, setPrice] = useState("");

  const { data: packs = [], isLoading } = useQuery<Pack[]>({
    queryKey: ["admin-ai-credit-packs"],
    queryFn: () => api<Pack[]>("/api/admin/ai-credit-packs"),
  });

  const done = (msg: string) => {
    queryClient.invalidateQueries({ queryKey: ["admin-ai-credit-packs"] });
    showToast(msg, "success");
  };
  const failed = (e: Error) => showToast(e.message, "error");

  const add = useMutation({
    mutationFn: () =>
      api<Pack>("/api/admin/ai-credit-packs", {
        method: "POST",
        json: {
          credits: Number(credits),
          // Typed in rupees, stored in paise — nobody prices anything in paise.
          priceMinor: Math.round(Number(price) * 100),
          sortOrder: packs.length,
        },
      }),
    onSuccess: () => { setCredits(""); setPrice(""); done("Pack added."); },
    onError: failed,
  });

  const save = useMutation({
    mutationFn: ({ id, ...patch }: Partial<Pack> & { id: string }) =>
      api<Pack>(`/api/admin/ai-credit-packs/${id}`, { method: "PATCH", json: patch }),
    onSuccess: () => done("Saved."),
    onError: failed,
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/api/admin/ai-credit-packs/${id}`, { method: "DELETE" }),
    onSuccess: () => done("Pack removed."),
    onError: failed,
  });

  const canAdd = Number(credits) > 0 && Number(price) > 0 && !add.isPending;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden />
            Extra AI credit packs
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            What a customer can buy when their plan&apos;s monthly AI allowance runs out.
            Bought credits never expire. The allowance itself is set on each plan.
          </p>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="mt-4 h-24 rounded-lg" />
      ) : (
        <div className="mt-4 space-y-2">
          {packs.length === 0 && (
            <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
              Nothing set up yet, so customers are offered the built-in defaults
              (500 / 2,000 / 10,000 replies). Add a pack below to replace them.
            </p>
          )}

          {packs.map((pack) => (
            <div
              key={pack.id}
              className={cn(
                "flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2.5",
                pack.isActive ? "border-slate-200" : "border-dashed border-slate-200 bg-slate-50",
              )}
            >
              <label className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="sr-only">Replies in this pack</span>
                <input
                  type="number"
                  min={1}
                  defaultValue={pack.credits}
                  onBlur={(e) => {
                    const v = Math.trunc(Number(e.target.value));
                    if (v > 0 && v !== pack.credits) save.mutate({ id: pack.id, credits: v });
                  }}
                  className={cn(inputClass, "w-28 tabular-nums")}
                />
                replies
              </label>

              <label className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>₹</span>
                <span className="sr-only">Price in rupees</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  defaultValue={pack.priceMinor / 100}
                  onBlur={(e) => {
                    const minor = Math.round(Number(e.target.value) * 100);
                    if (minor > 0 && minor !== pack.priceMinor) save.mutate({ id: pack.id, priceMinor: minor });
                  }}
                  className={cn(inputClass, "w-28 tabular-nums")}
                />
              </label>

              <span className="text-xs text-slate-400">
                ≈ ₹{(pack.priceMinor / 100 / Math.max(1, pack.credits)).toFixed(2)} per reply
              </span>

              <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={pack.isActive}
                  onChange={(e) => save.mutate({ id: pack.id, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                On sale
              </label>

              <button
                type="button"
                aria-label={`Remove the ${formatCompact(pack.credits)} reply pack`}
                onClick={() => remove.mutate(pack.id)}
                disabled={remove.isPending}
                className="rounded p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-slate-200 pt-3">
        <label className="text-xs text-slate-500">
          <span className="mb-1 block font-medium text-slate-700">Replies</span>
          <input
            type="number"
            min={1}
            value={credits}
            onChange={(e) => setCredits(e.target.value)}
            placeholder="2000"
            className={cn(inputClass, "w-32 tabular-nums")}
          />
        </label>
        <label className="text-xs text-slate-500">
          <span className="mb-1 block font-medium text-slate-700">Price (₹)</span>
          <input
            type="number"
            min={1}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="1699"
            className={cn(inputClass, "w-32 tabular-nums")}
          />
        </label>
        <Button size="sm" onClick={() => add.mutate()} disabled={!canAdd}>
          {add.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
          Add pack
        </Button>
      </div>
    </Card>
  );
}

"use client";

/**
 * Per-number switch for the product catalogue.
 *
 * This used to be its own screen with a box asking for a "Catalogue ID from Commerce
 * Manager" — a number an ordinary business owner has no way to produce, and no reason to
 * know exists. Meta already knows which catalogues the number's WhatsApp account holds,
 * so the switch asks Meta and connects the one it finds. An account with several shows a
 * list to pick from; one with none says so, and says where to make one.
 *
 * It lives on the number's own card because that is where connecting happens — the same
 * place the number, its calling and its credentials are.
 */

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Loader2, Package } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui";

interface Available {
  catalogues: { id: string; name: string | null }[];
  error: string | null;
  /** The catalogue this number is pointed at, as stored. */
  connected?: string | null;
  /** Meta's own answer: is this number showing a catalogue to its customers? */
  liveAtMeta?: boolean | null;
  cartEnabled?: boolean | null;
}

const COMMERCE_MANAGER = "https://business.facebook.com/commerce";

async function readJson<T>(res: Response, fallback: string): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? fallback);
  return (json?.data ?? json) as T;
}

export function CatalogueToggle({ integrationId, disabled }: { integrationId: string; disabled?: boolean }) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [pick, setPick] = useState("");

  const key = ["catalogue-available", integrationId];
  const { data, isLoading } = useQuery<Available>({
    queryKey: key,
    queryFn: async () =>
      readJson<Available>(
        await fetch(`/api/catalogue/available?integrationId=${encodeURIComponent(integrationId)}`),
        "Couldn't ask Meta about this account's catalogues",
      ),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: key });
    queryClient.invalidateQueries({ queryKey: ["catalogue-status"] });
  };

  const connect = useMutation({
    mutationFn: async (catalogId?: string) =>
      readJson(
        await fetch("/api/catalogue/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ integrationId, ...(catalogId ? { catalogId } : {}) }),
        }),
        "Couldn't connect the catalogue",
      ),
    onSuccess: () => {
      refresh();
      showToast("Catalogue connected. Customers can now be sent products in chat.", "success");
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });

  const disconnectIt = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/catalogue/connect?integrationId=${encodeURIComponent(integrationId)}`, {
          method: "DELETE",
        }),
        "Couldn't disconnect",
      ),
    onSuccess: () => {
      refresh();
      showToast("Catalogue disconnected. The products themselves are untouched.", "success");
    },
    onError: (e: Error) => showToast(e.message, "error"),
  });

  const catalogues = data?.catalogues ?? [];
  const on = Boolean(data?.connected);
  const busy = isLoading || connect.isPending || disconnectIt.isPending;
  const none = !isLoading && !data?.error && catalogues.length === 0;
  const choosing = catalogues.length > 1;
  const chosen = catalogues.find((c) => c.id === data?.connected);

  // Somebody who connected their catalogue in Commerce Manager by hand has a working
  // catalogue and should be told so, even on the path where we cannot list it. Saying
  // only "not approved" reads as "your catalogue is broken", which it is not.
  const liveHint = data?.liveAtMeta
    ? `Your catalogue is live: customers can open it from the catalogue icon in their chat${
        data.cartEnabled ? ' and add items to a basket' : ''
      }. `
    : '';

  const hint = data?.error
    ? liveHint + data.error
    : on
      ? `Connected to ${chosen?.name ?? chosen?.id ?? "a catalogue"}. Products can be sent from the inbox.`
      : none
        ? "This WhatsApp account has no catalogue yet. Create one in Meta Commerce Manager, then switch this on."
        : choosing
          ? `This account has ${catalogues.length} catalogues — pick one, then switch it on.`
          : "Switch on to show your products in chats. We find the catalogue on this account ourselves.";

  function toggle() {
    if (on) {
      disconnectIt.mutate();
      return;
    }
    connect.mutate(choosing ? pick || catalogues[0].id : undefined);
  }

  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Package className={cn("mt-0.5 h-4 w-4 shrink-0", on ? "text-emerald-600" : "text-slate-400")} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-800">Product catalogue</p>
            <p className="text-xs text-slate-500">{hint}</p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Product catalogue"
          disabled={disabled || busy || (!on && (none || (Boolean(data?.error) && catalogues.length === 0)))}
          onClick={toggle}
          className={cn(
            "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50",
            on ? "bg-emerald-600" : "bg-slate-300",
          )}
        >
          {busy ? (
            <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin text-white" aria-hidden />
          ) : (
            <span
              className={cn(
                "inline-block h-5 w-5 rounded-full bg-white shadow transition",
                on ? "translate-x-5" : "translate-x-0.5",
              )}
            />
          )}
        </button>
      </div>

      {/* Only an account with more than one catalogue has a decision to make. */}
      {choosing && !on && (
        <select
          aria-label="Which catalogue"
          className={cn(inputClass, "mt-2.5")}
          value={pick || catalogues[0].id}
          disabled={disabled || busy}
          onChange={(e) => setPick(e.target.value)}
        >
          {catalogues.map((c) => (
            <option key={c.id} value={c.id}>{c.name ?? c.id}</option>
          ))}
        </select>
      )}

      {none && (
        <a
          href={COMMERCE_MANAGER}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
        >
          Open Meta Commerce Manager
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      )}
    </div>
  );
}

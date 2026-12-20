"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Package, Search, Settings2 } from "lucide-react";
import { Card, EmptyState, PageHeader, Skeleton, inputClass } from "@/components/ui";
import { useNumberFilter } from "@/hooks/useWhatsAppNumbers";
import { cn } from "@/lib/utils";

interface NumberStatus {
  id: string;
  displayName: string | null;
  phoneNumber: string | null;
  catalogId: string | null;
  connected: boolean;
  isDefault: boolean;
  /** Meta's own answer: is this number showing a catalogue to its customers? */
  liveAtMeta: boolean | null;
  cartEnabled: boolean | null;
}
interface Product {
  id: string;
  retailerId: string;
  name: string;
  description: string | null;
  price: string | null;
  currency: string | null;
  availability: string | null;
  imageUrl: string | null;
}

async function readJson<T>(res: Response, fallback: string): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? fallback);
  return (json?.data ?? json) as T;
}

/**
 * The WhatsApp product catalogue.
 *
 * Products are read from Meta's Commerce Manager rather than kept here, so this page
 * shows what customers would actually be shown, and which of your numbers can show them.
 *
 * Connecting a number is not done here. It is one switch on the number's own card in
 * Settings, beside the number itself — this page used to ask for a Catalogue ID typed out
 * of Commerce Manager, which is a thing most people cannot find and should not have to.
 */
export default function CataloguePage() {
  const [search, setSearch] = useState("");

  const { data: numbers = [], isLoading } = useQuery<NumberStatus[]>({
    queryKey: ["catalogue-status"],
    queryFn: async () => readJson<NumberStatus[]>(await fetch("/api/catalogue"), "Failed to load"),
  });

  // Follow the number chosen in the top bar, the way every other screen does. This took
  // the first connected number it found, so a workspace with a catalogue on two numbers
  // could only ever look at one of them — and which one depended on row order.
  const { numberId } = useNumberFilter();
  const connected =
    numbers.find((n) => n.connected && n.id === numberId) ??
    numbers.find((n) => n.connected) ??
    null;

  const { data: catalogue, isLoading: productsLoading } = useQuery<{ products: Product[] }>({
    queryKey: ["catalogue-products", connected?.id, search],
    enabled: Boolean(connected),
    queryFn: async () => {
      const q = new URLSearchParams({ integrationId: connected!.id });
      if (search.trim()) q.set("search", search.trim());
      return readJson<{ products: Product[] }>(
        await fetch(`/api/catalogue/products?${q}`),
        "Couldn't read the catalogue",
      );
    },
  });

  return (
    <div>
      <PageHeader
        title="Product catalogue"
        description="Products come from your Meta Commerce Manager, so what you see here is what customers see."
      />

      <Card className="mb-4 p-5">
        <h2 className="text-sm font-semibold text-slate-900">Connected numbers</h2>
        {isLoading ? (
          <Skeleton className="mt-3 h-20 rounded-lg" />
        ) : numbers.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No active WhatsApp number in this department.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {numbers.map((n) => (
              <div
                key={n.id}
                className={cn(
                  "flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2.5",
                  n.connected || n.liveAtMeta
                    ? "border-emerald-200 bg-emerald-50/50"
                    : "border-slate-200",
                )}
              >
                <Package
                  className={cn(
                    "h-4 w-4 shrink-0",
                    n.connected || n.liveAtMeta ? "text-emerald-600" : "text-slate-400",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {n.displayName || n.phoneNumber}
                  </p>
                  {/* "No catalogue connected" was a statement about our own database, and
                      it was wrong for anybody who connected theirs in Commerce Manager by
                      hand — their customers were being shown a catalogue the whole time.
                      Meta's answer comes first; ours is the fallback. */}
                  <p className="text-xs text-slate-500">
                    {n.connected
                      ? `Catalogue ${n.catalogId}`
                      : n.liveAtMeta
                        ? `Live for customers${n.cartEnabled ? " · basket on" : ""}`
                        : n.liveAtMeta === false
                          ? "Not shown to customers"
                          : "No catalogue connected"}
                  </p>
                </div>
                {/* Connecting happens on the number's own card in Settings, next to the
                    number, its calling and its credentials. It used to happen here, from
                    a box asking for a Catalogue ID out of Commerce Manager — a number an
                    ordinary business owner has no way to produce. */}
                <Link
                  href="/numbers"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300"
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden />
                  {n.connected || n.liveAtMeta ? "Manage" : "Switch it on"}
                </Link>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Products are created and managed in Meta Commerce Manager. Switching a number on
          happens on <b>WhatsApp numbers</b>: open the number and turn on
          Product catalogue. Nothing to type — we ask Meta which catalogue the account has.
        </p>
      </Card>

      {connected && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">Products</h2>
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>

          {productsLoading ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-lg" />)}
            </div>
          ) : (catalogue?.products ?? []).length === 0 ? (
            <EmptyState
              icon={Package}
              title="No products"
              description="Add products in Meta Commerce Manager and they appear here."
            />
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {catalogue!.products.map((p) => (
                <div key={p.id} className="flex gap-3 rounded-lg border border-slate-200 p-3">
                  {p.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded object-cover" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.price ?? "—"}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">{p.retailerId}</p>
                    {p.availability && p.availability !== "in stock" && (
                      <p className="mt-0.5 text-[11px] text-amber-700">{p.availability}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

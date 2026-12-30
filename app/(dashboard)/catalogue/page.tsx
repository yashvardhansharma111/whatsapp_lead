"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, Pencil, Plus, RefreshCw, Search, Settings2 } from "lucide-react";
import { Button, Card, EmptyState, Modal, PageHeader, Skeleton, inputClass } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useNumberFilter } from "@/hooks/useWhatsAppNumbers";
import { uploadTemplateMedia } from "@/hooks/useTemplates";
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
  review?: "approved" | "pending" | "rejected" | "outdated" | "not_reviewed";
  reviewLabel?: string;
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
  const [status, setStatus] = useState<Product["review"] | "all">("all");
  const [editing, setEditing] = useState<Product | null | "new">(null);
  const qc = useQueryClient();
  const { showToast } = useToast();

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

  const { data: catalogue, isLoading: productsLoading, isFetching: productsFetching, isError: productsFailed, error: productsError, refetch: refetchProducts } = useQuery<{ products: Product[] }>({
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

  const products = (catalogue?.products ?? []).filter((p) => status === "all" || p.review === status);

  return (
    <div>
      <PageHeader
        title="Product catalogue"
        description="Saved to this number’s WhatsApp catalogue. Customers see a product after Meta finishes reviewing it."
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
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={productsFetching}
                onClick={() => {
                  void refetchProducts().then((result) => {
                    if (result.isError) {
                      showToast("Couldn't refresh the catalogue.", "error");
                      return;
                    }
                    const count = result.data?.products?.length ?? 0;
                    showToast(
                      count === 0
                        ? "Checked with Meta. No products came back."
                        : `Checked with Meta. ${count} product${count === 1 ? "" : "s"}.`,
                      "success",
                    );
                  });
                }}
              >
                <RefreshCw className={cn("h-3.5 w-3.5", productsFetching && "animate-spin")} />
                {productsFetching && !productsLoading ? "Syncing…" : "Sync"}
              </Button>
              <Button type="button" size="sm" onClick={() => setEditing("new")}>
                <Plus className="h-3.5 w-3.5" /> Add product
              </Button>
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
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            The label on each product is Meta’s own status. Sync checks it again without reloading the page. Only Approved shows in WhatsApp.
            A new or edited product usually takes a few minutes, and can take up to a day.
            Until then the shop in the chat can disappear.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatus(f.id)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-medium",
                  status === f.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {productsLoading ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-lg" />)}
            </div>
          ) : productsFailed ? (
            <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {(productsError as Error)?.message || "The catalogue could not be read."}
            </p>
          ) : (catalogue?.products ?? []).length === 0 ? (
            <EmptyState
              icon={Package}
              title="No products"
              description="Add a product here. It appears in WhatsApp once Meta marks it Approved."
              action={<Button type="button" size="sm" onClick={() => setEditing("new")}><Plus className="h-3.5 w-3.5" /> Add product</Button>}
            />
          ) : products.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No products with this status.</p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <div key={p.id} className="flex gap-3 rounded-lg border border-slate-200 p-3">
                  {p.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded object-cover" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">{p.name}</p>
                      <span className={cn("shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium", reviewClass(p.review))}>
                        {p.reviewLabel ?? "Not reviewed"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{p.price ?? "—"}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">{p.retailerId}</p>
                    {p.availability && p.availability !== "in stock" && (
                      <p className="mt-0.5 text-[11px] text-amber-700">{p.availability}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:text-emerald-800"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {connected && editing && (
        <ProductEditor
          integrationId={connected.id}
          product={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            qc.invalidateQueries({ queryKey: ["catalogue-products", connected.id] });
          }}
        />
      )}
    </div>
  );
}

const STATUS_FILTERS: { id: Product["review"] | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "approved", label: "Approved" },
  { id: "pending", label: "Pending" },
  { id: "outdated", label: "Reviewing again" },
  { id: "not_reviewed", label: "Not reviewed" },
  { id: "rejected", label: "Rejected" },
];

function reviewClass(review: Product["review"]): string {
  switch (review) {
    case "approved": return "bg-emerald-100 text-emerald-800";
    case "rejected": return "bg-rose-100 text-rose-800";
    case "pending":
    case "outdated": return "bg-amber-100 text-amber-800";
    default: return "bg-slate-100 text-slate-600";
  }
}

const CURRENCIES = ["INR", "USD", "AED", "EUR", "GBP"];

function amountOf(price: string | null): string {
  if (!price) return "";
  const match = price.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  return match?.[1] ?? "";
}

function ProductEditor({
  integrationId,
  product,
  onClose,
  onSaved,
}: {
  integrationId: string;
  product: Product | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(amountOf(product?.price ?? null));
  const [currency, setCurrency] = useState(product?.currency && /^[A-Za-z]{3}$/.test(product.currency) ? product.currency : "INR");
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState(product?.description ?? "");
  const [code, setCode] = useState(product?.retailerId ?? "");
  const [availability, setAvailability] = useState(product?.availability === "out of stock" ? "out of stock" : "in stock");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        integrationId,
        name: name.trim(),
        price: price.trim(),
        currency,
        imageUrl: imageUrl.trim(),
        url: url.trim(),
        description: description.trim(),
        availability,
        ...(product ? {} : { retailerId: code.trim() }),
      };
      const path = product ? `/api/catalogue/products/${product.id}` : "/api/catalogue/products";
      return readJson(await fetch(path, {
        method: product ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }), "WhatsApp did not save this product.");
    },
    onSuccess: onSaved,
    onError: (e: Error) => setError(e.message),
  });

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const uploaded = await uploadTemplateMedia(file);
      if (!uploaded.url) {
        setError("The file uploaded, but there is no public link for it. Paste an https image link instead.");
        return;
      }
      setImageUrl(uploaded.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The upload failed. Try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={product ? "Edit product" : "Add product"}
      description="Saved to the WhatsApp catalogue for this number."
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          save.mutate();
        }}
      >
        <label className="block text-xs font-medium text-slate-600">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-1`} maxLength={200} required />
        </label>
        <div className="grid grid-cols-[1fr_7rem] gap-2">
          <label className="block text-xs font-medium text-slate-600">
            Price
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="499" className={`${inputClass} mt-1`} required />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            Currency
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={`${inputClass} mt-1`}>
              {!CURRENCIES.includes(currency) && <option value={currency}>{currency}</option>}
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <label className="block text-xs font-medium text-slate-600">
          Availability
          <select value={availability} onChange={(e) => setAvailability(e.target.value)} className={`${inputClass} mt-1`}>
            <option value="in stock">In stock</option>
            <option value="out of stock">Out of stock</option>
          </select>
        </label>
        {!product && (
          <label className="block text-xs font-medium text-slate-600">
            Product code
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Leave blank to generate one" className={`${inputClass} mt-1`} maxLength={100} />
          </label>
        )}
        <label className="block text-xs font-medium text-slate-600">
          Image
          <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" className={`${inputClass} mt-1`} required />
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-emerald-700">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={uploading}
            onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }}
          />
          {uploading ? "Uploading…" : "Or choose an image"}
        </label>
        <label className="block text-xs font-medium text-slate-600">
          Product link <span className="font-normal text-slate-400">(optional)</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className={`${inputClass} mt-1`} />
        </label>
        <label className="block text-xs font-medium text-slate-600">
          Description <span className="font-normal text-slate-400">(optional)</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={5000} className={`${inputClass} mt-1`} />
        </label>
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={save.isPending || uploading}>{save.isPending ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </Modal>
  );
}

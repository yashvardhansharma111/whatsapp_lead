"use client";

// Connecting Razorpay and Stripe. The super admin uses it for the platform's accounts and
// a white-label reseller for their own. Saved secrets never come back to the browser.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, Loader2, Save, Trash2 } from "lucide-react";
import { Badge, Button, Card, Field, Modal, SkeletonRows, inputClass } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { PROVIDER_LABEL, type PaymentProvider } from "@/components/billing/pay";
import { api } from "@/components/reseller/shared";

interface Gateway {
  provider: PaymentProvider;
  connected: boolean;
  isActive: boolean;
  keyId: string | null;
  hasWebhookSecret: boolean;
  testMode: boolean;
  webhookPath: string | null;
}

const API_URL = (process.env.NEXT_PUBLIC_BACKEND_URL ?? "").replace(/\/+$/, "");

const HELP: Record<PaymentProvider, { keys: string; webhook: string; events: string }> = {
  razorpay: {
    keys: "Razorpay Dashboard → Account & Settings → API Keys.",
    webhook: "Razorpay Dashboard → Account & Settings → Webhooks → Add. Choose any secret there and enter the same one here.",
    events: "payment.authorized, payment.captured, order.paid",
  },
  stripe: {
    keys: "Stripe Dashboard → Developers → API keys → Secret key.",
    webhook: "Stripe Dashboard → Developers → Webhooks → Add endpoint. Stripe then shows a signing secret; enter it here.",
    events: "checkout.session.completed, checkout.session.async_payment_succeeded",
  },
};

export function GatewaySettings({ endpoint, noneActive }: { endpoint: string; noneActive: string }) {
  const queryKey = ["gateways", endpoint];
  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: () => api<{ data: Gateway[] }>(endpoint).then((r) => r.data),
  });

  if (isLoading) return <SkeletonRows rows={6} />;
  if (error || !data) {
    return <Card className="p-6 text-sm text-rose-700">{(error as Error)?.message ?? "Couldn't load payment settings."}</Card>;
  }
  return (
    <div className="space-y-5">
      {!data.some((g) => g.isActive) && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">{noneActive}</p>
      )}
      <p className="text-sm text-slate-500">
        Only one gateway is on at a time. Connecting or switching on one switches the other off; its keys stay saved.
      </p>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {data.map((g) => <GatewayCard key={g.provider} gateway={g} url={`${endpoint}/${g.provider}`} queryKey={queryKey} />)}
      </div>
    </div>
  );
}

/** One provider: its keys, its webhook, and the switch that offers it at checkout. */
function GatewayCard({ gateway: g, url, queryKey }: { gateway: Gateway; url: string; queryKey: string[] }) {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const name = PROVIDER_LABEL[g.provider];
  const help = HELP[g.provider];
  const [keyId, setKeyId] = useState(g.keyId ?? "");
  const [secret, setSecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [removing, setRemoving] = useState(false);

  const refresh = () => qc.invalidateQueries({ queryKey });
  const onError = (e: Error) => showToast(e.message, "error");

  const save = useMutation({
    mutationFn: () => api(url, { method: "PUT", json: { keyId, secret, webhookSecret } }),
    onSuccess: () => { setSecret(""); setWebhookSecret(""); refresh(); showToast(`${name} is connected.`, "success"); },
    onError,
  });
  const toggle = useMutation({
    mutationFn: (isActive: boolean) => api(url, { method: "PUT", json: { isActive } }),
    onSuccess: (_, on) => { refresh(); showToast(on ? `${name} is on. Customers now pay with it.` : `${name} is off.`, "success"); },
    onError,
  });
  const remove = useMutation({
    mutationFn: () => api(url, { method: "DELETE" }),
    onSuccess: () => { setRemoving(false); setKeyId(""); refresh(); showToast(`${name} was disconnected.`, "success"); },
    onError,
  });

  const webhookUrl = g.webhookPath ? `${API_URL}${g.webhookPath}` : null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl ?? "");
      showToast("Webhook address copied.", "success");
    } catch {
      showToast("Couldn't copy. Select the address and copy it.", "error");
    }
  };
  const id = (field: string) => `${g.provider}-${field}`;

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          {name}
          {g.connected && (
            <Badge className={g.isActive ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20" : "bg-slate-100 text-slate-500 ring-slate-400/20"}>
              {g.isActive ? "On" : "Off"}
            </Badge>
          )}
          {g.connected && g.testMode && <Badge className="bg-amber-50 text-amber-800 ring-amber-600/20">Test mode</Badge>}
        </h2>
        {g.connected && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={g.isActive}
              disabled={toggle.isPending}
              onChange={(e) => toggle.mutate(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Switched on
          </label>
        )}
      </div>

      <form className="space-y-4" autoComplete="off" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="text-xs text-slate-500">Find these in {help.keys}</p>
        {g.provider === "razorpay" && (
          <Field label="Key ID" htmlFor={id("key")}>
            <input id={id("key")} value={keyId} onChange={(e) => setKeyId(e.target.value)} className={inputClass} placeholder="rzp_live_…" required />
          </Field>
        )}
        <Field label={g.provider === "razorpay" ? "Key Secret" : "Secret key"} htmlFor={id("secret")}>
          <input
            id={id("secret")} type="password" autoComplete="new-password" className={inputClass} required={!g.connected}
            value={secret} onChange={(e) => setSecret(e.target.value)}
            placeholder={g.connected ? "Saved. Leave empty to keep it" : g.provider === "stripe" ? "sk_live_…" : ""}
          />
        </Field>

        {webhookUrl ? (
          <div className="space-y-3 rounded-lg bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
            <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
              {g.hasWebhookSecret && <CheckCircle2 className="h-4 w-4 text-emerald-600" />} Webhook
            </p>
            <p className="text-xs text-slate-500">
              Needed so a payment still counts if the customer closes the page too early. {help.webhook}
            </p>
            <div className="flex items-center gap-1.5 rounded-md bg-white px-2 py-1.5 ring-1 ring-inset ring-slate-200">
              <span className="min-w-0 flex-1 break-all font-mono text-xs text-slate-800">{webhookUrl}</span>
              <button type="button" onClick={copy} aria-label="Copy webhook address" className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">Events: <span className="font-mono">{help.events}</span></p>
            <Field label="Webhook secret" htmlFor={id("webhook")}>
              <input
                id={id("webhook")} type="password" autoComplete="new-password" className={inputClass}
                value={webhookSecret} onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder={g.hasWebhookSecret ? "Saved. Leave empty to keep it" : g.provider === "stripe" ? "whsec_…" : ""}
              />
            </Field>
          </div>
        ) : (
          <p className="text-xs text-slate-500">After you connect, the webhook address to add in {name} appears here.</p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {g.connected && (
            <Button type="button" variant="ghost" className="h-10 text-rose-600 hover:bg-rose-50 sm:h-9" onClick={() => setRemoving(true)}>
              <Trash2 className="h-4 w-4" /> Disconnect
            </Button>
          )}
          <Button type="submit" className="h-10 sm:h-9" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {g.connected ? "Save" : `Connect ${name}`}
          </Button>
        </div>
      </form>

      <Modal
        open={removing}
        onClose={() => setRemoving(false)}
        title={`Disconnect ${name}?`}
        description="The saved keys are deleted and customers can no longer pay with it. A payment being made right now would not be recorded. To pause it instead, untick “Switched on”."
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setRemoving(false)}>Keep it</Button>
          <Button variant="danger" onClick={() => remove.mutate()} disabled={remove.isPending}>Disconnect</Button>
        </div>
      </Modal>
    </Card>
  );
}

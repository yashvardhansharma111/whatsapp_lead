"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Coins } from "lucide-react";
import { cn } from "@/lib/utils";

type Spend = {
  days: number;
  calls: number;
  tokens: number;
  estimatedRupees: number;
  leads: number;
  perLead: { tokens: number; estimatedRupees: number } | null;
  byPurpose: Record<string, { calls: number; tokens: number }>;
};

const PURPOSE_LABELS: Record<string, string> = {
  AUTO_REPLY: "Auto-replies",
  FLOW_AI: "AI steps in flows",
  ANSWER_CHECK: "Answer checks",
  QUALIFY: "Lead scoring",
  MANUAL: "Agent tools",
};

const WINDOWS = [7, 30, 90];

const fmt = (n: number) => n.toLocaleString("en-IN");

/**
 * What the model costs, and what that works out to per enquiry.
 *
 * The question was "how many tokens does one lead cost us", which had no answer at all:
 * AI was metered as one credit per request and the token count the provider returns on
 * every reply was thrown away. The average here is the plain one a business would work
 * out by hand — everything the model cost over the enquiries opened in the same window —
 * because per-lead attribution is honest for a single lead and misleading as an average.
 */
export function AiSpendBar() {
  const [days, setDays] = useState(30);

  const { data, isLoading } = useQuery({
    queryKey: ["leads-ai-spend", days],
    queryFn: async () => {
      const res = await fetch(`/api/leads/ai-spend?days=${days}`);
      if (!res.ok) return null;
      const json = await res.json();
      return (json?.data ?? json) as Spend;
    },
  });

  if (isLoading || !data || data.calls === 0) return null;

  const purposes = Object.entries(data.byPurpose)
    .sort((a, b) => b[1].tokens - a[1].tokens);

  return (
    <div className="mb-5 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <Coins className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-800">
              {data.perLead
                ? <>About <span className="tabular-nums">{fmt(data.perLead.tokens)}</span> AI tokens per enquiry</>
                : <>No enquiries opened in this window</>}
              {data.perLead && (
                <span className="ml-1.5 text-slate-500">
                  (~₹{data.perLead.estimatedRupees.toFixed(2)} each, estimated)
                </span>
              )}
            </p>
            <p className="text-xs text-slate-500">
              {fmt(data.tokens)} tokens across {fmt(data.calls)} model call
              {data.calls === 1 ? "" : "s"} · {fmt(data.leads)} enquir
              {data.leads === 1 ? "y" : "ies"} · ~₹{data.estimatedRupees.toFixed(2)} in total
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {WINDOWS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setDays(w)}
              aria-pressed={days === w}
              className={cn(
                "rounded-md px-2 py-1 text-xs font-medium transition",
                days === w
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:bg-slate-100",
              )}
            >
              {w}d
            </button>
          ))}
        </div>
      </div>

      {purposes.length > 1 && (
        <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-2.5">
          {purposes.map(([purpose, row]) => (
            <span key={purpose} className="text-xs text-slate-500">
              {PURPOSE_LABELS[purpose] ?? purpose}:{" "}
              <span className="font-medium tabular-nums text-slate-700">{fmt(row.tokens)}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

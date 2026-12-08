"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type Conflict = {
  code: string;
  severity: "error" | "warning";
  message: string;
  flowIds: string[];
};

/**
 * Live flows that get in each other's way, said out loud before it costs anybody.
 *
 * Only one flow runs per inbound message, so two listening for the same word means one
 * of them silently never fires — and two that each open an enquiry is how one customer
 * ends up with three. Neither was visible anywhere: you found out from the pipeline,
 * after a customer had already been asked everything twice.
 */
export function FlowConflicts() {
  const { data } = useQuery({
    queryKey: ["chatbot-flow-conflicts"],
    queryFn: async () => {
      const res = await fetch("/api/chatbot/flows/conflicts");
      if (!res.ok) return { conflicts: [] as Conflict[] };
      const json = await res.json();
      return { conflicts: (json?.data?.conflicts ?? json?.conflicts ?? []) as Conflict[] };
    },
  });

  const conflicts = data?.conflicts ?? [];
  if (conflicts.length === 0) return null;

  const worst = conflicts.some((c) => c.severity === "error") ? "error" : "warning";

  return (
    <div
      className={cn(
        "mb-4 rounded-xl border px-4 py-3",
        worst === "error"
          ? "border-amber-300 bg-amber-50"
          : "border-slate-200 bg-slate-50",
      )}
    >
      <div className="flex items-start gap-2.5">
        {worst === "error" ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        ) : (
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        )}
        <div className="min-w-0">
          <p
            className={cn(
              "text-sm font-medium",
              worst === "error" ? "text-amber-900" : "text-slate-800",
            )}
          >
            {conflicts.length === 1
              ? "Two live flows overlap"
              : `${conflicts.length} overlaps between live flows`}
          </p>
          <ul className="mt-1 space-y-1">
            {conflicts.map((c, i) => (
              <li
                key={`${c.code}-${i}`}
                className={cn(
                  "text-xs leading-snug",
                  c.severity === "error" ? "text-amber-800" : "text-slate-600",
                )}
              >
                {c.message}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

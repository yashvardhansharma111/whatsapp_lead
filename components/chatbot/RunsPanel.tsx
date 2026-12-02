"use client";

/**
 * What this flow actually did, the last few times a customer went through it.
 *
 * This is the question the builder gets asked every time something does not work — did
 * the answer reach the step that needed it, which way did the menu send them, why is the
 * message blank — and until now the only place it could be answered was the database. A
 * canvas that cannot show you a run is a canvas you debug by guessing.
 *
 * Picking a run also lights up the steps it touched on the canvas, so the path a customer
 * took is something you look at rather than reconstruct.
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, ChevronRight, Clock, Loader2, PauseCircle, UserCheck, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FlowRunStep {
  nodeId?: string;
  label?: string | null;
  chose?: string | null;
}

export interface FlowRunRow {
  id: string;
  status: "IN_PROGRESS" | "COMPLETED" | "HANDOFF" | "ABANDONED";
  startedAt: string;
  endedAt: string | null;
  contact: { name: string; phone: string } | null;
  lastNodeId: string | null;
  lastNodeLabel: string | null;
  steps: FlowRunStep[];
  variables: Record<string, string>;
}

const STATUS: Record<FlowRunRow["status"], { label: string; icon: typeof CheckCircle2; tone: string }> = {
  COMPLETED:   { label: "Finished",      icon: CheckCircle2, tone: "text-emerald-600" },
  IN_PROGRESS: { label: "Still going",   icon: Loader2,      tone: "text-sky-600" },
  HANDOFF:     { label: "Went to a person", icon: UserCheck, tone: "text-amber-600" },
  ABANDONED:   { label: "Stopped replying", icon: PauseCircle, tone: "text-slate-400" },
};

function when(iso: string): string {
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return d.toLocaleDateString();
}

export function RunsPanel({
  flowId,
  localOnly,
  selectedRunId,
  onSelectRun,
  onFocusNode,
  onClose,
}: {
  flowId: string;
  localOnly: boolean;
  selectedRunId: string | null;
  onSelectRun: (run: FlowRunRow | null) => void;
  onFocusNode: (nodeId: string) => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState<string | null>(selectedRunId);

  const { data: runs = [], isLoading, error } = useQuery<FlowRunRow[]>({
    queryKey: ["flow-runs", flowId],
    enabled: !localOnly,
    // A run that is still going changes while this is open, and nobody thinks to reload a
    // debugging panel.
    refetchInterval: 15_000,
    queryFn: async () => {
      const res = await fetch(`/api/chatbot/flows/${encodeURIComponent(flowId)}/runs`);
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Could not read this flow's runs");
      return (json?.data ?? json) as FlowRunRow[];
    },
  });

  const pick = (run: FlowRunRow) => {
    const next = open === run.id ? null : run.id;
    setOpen(next);
    onSelectRun(next ? run : null);
  };

  return (
    <aside className="scrollbar-slim absolute inset-x-0 bottom-0 z-20 flex max-h-[70%] flex-col overflow-y-auto rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl md:static md:z-auto md:max-h-none md:w-80 md:shrink-0 md:rounded-none md:border-t-0 md:border-l md:shadow-none">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">Recent runs</p>
          <p className="text-[11px] text-slate-500">Pick one to light up the path it took.</p>
        </div>
        <button onClick={onClose} aria-label="Close runs" className="rounded p-2 text-slate-400 md:p-1 hover:bg-slate-100 hover:text-slate-600">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 p-3">
        {localOnly ? (
          <p className="py-6 text-center text-xs text-slate-500">
            Save this flow first — runs are recorded against a saved flow.
          </p>
        ) : isLoading ? (
          <p className="py-6 text-center text-xs text-slate-400">Loading…</p>
        ) : error ? (
          <p className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {(error as Error).message}
          </p>
        ) : runs.length === 0 ? (
          <div className="py-6 text-center">
            <Clock className="mx-auto h-5 w-5 text-slate-300" aria-hidden />
            <p className="mt-2 text-xs text-slate-500">
              Nobody has been through this flow yet. Publish it and message the number, and
              every run shows up here.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {runs.map((run) => {
              const meta = STATUS[run.status] ?? STATUS.COMPLETED;
              const Icon = meta.icon;
              const isOpen = open === run.id;
              const answers = Object.entries(run.variables);
              return (
                <li key={run.id} className={cn("rounded-xl border transition", isOpen ? "border-slate-300 bg-slate-50/60" : "border-slate-200")}>
                  <button
                    type="button"
                    onClick={() => pick(run)}
                    aria-expanded={isOpen}
                    className="flex w-full items-start gap-2 px-3 py-2.5 text-left"
                  >
                    <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", meta.tone, run.status === "IN_PROGRESS" && "animate-spin")} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">
                        {run.contact?.name || run.contact?.phone || "Someone"}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {meta.label} · {when(run.startedAt)}
                        {run.lastNodeLabel ? ` · stopped at ${run.lastNodeLabel}` : ""}
                      </span>
                    </span>
                    <ChevronRight className={cn("mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform", isOpen && "rotate-90")} aria-hidden />
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-200 px-3 py-2.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        What it collected
                      </p>
                      {answers.length === 0 ? (
                        <p className="mt-1 text-[11px] italic text-slate-400">Nothing was stored on this run.</p>
                      ) : (
                        <dl className="mt-1 space-y-1">
                          {answers.map(([k, v]) => (
                            <div key={k} className="flex gap-2 text-[11px]">
                              <dt className="shrink-0 font-mono text-slate-500">{k}</dt>
                              <dd className="min-w-0 flex-1 break-words text-slate-800">{String(v)}</dd>
                            </div>
                          ))}
                        </dl>
                      )}

                      {run.steps.length > 0 && (
                        <>
                          <p className="mt-3 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            What each step did
                          </p>
                          <ol className="mt-1 space-y-1">
                            {run.steps.map((st, i) => (
                              <li key={i}>
                                <button
                                  type="button"
                                  onClick={() => st.nodeId && onFocusNode(st.nodeId)}
                                  className="w-full rounded-md px-1.5 py-1 text-left text-[11px] transition hover:bg-white"
                                >
                                  <span className="font-medium text-slate-700">{st.label || "Step"}</span>
                                  {st.chose ? <span className="text-slate-500"> — {st.chose}</span> : null}
                                </button>
                              </li>
                            ))}
                          </ol>
                        </>
                      )}

                      {run.lastNodeId && (
                        <button
                          type="button"
                          onClick={() => onFocusNode(run.lastNodeId!)}
                          className="mt-2 text-[11px] font-medium text-emerald-700 hover:underline"
                        >
                          Go to where it stopped
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}

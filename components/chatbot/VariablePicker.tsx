"use client";

/**
 * Pick a detail to drop into a field, instead of typing {{braces}} from memory.
 *
 * The old version was a row of bare names under two of the ten fields that take them —
 * so the name of a thing was there but not where it came from, and the fields that most
 * needed it (a URL, a request body) had nothing at all. Someone building a flow had to
 * remember that `stream` came from the menu and `token` from the API step, and type both
 * by hand into JSON.
 *
 * This groups them by the step that produces them, says what each one holds, and can be
 * dragged as well as clicked — dropping onto a field inserts at the cursor rather than at
 * the end, because appending to the middle of a sentence is not what anyone means.
 */

import { useState } from "react";
import { Braces, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FlowVariable } from "@/lib/chatbot/variables";

export const VARIABLE_MIME = "application/x-waboxa-variable";

/** Insert `token` into `el` at the cursor, and tell the caller the new value. */
export function insertAtCursor(
  el: HTMLInputElement | HTMLTextAreaElement | null,
  current: string,
  token: string,
): string {
  if (!el || el.selectionStart === null) return `${current}${token}`;
  const start = el.selectionStart;
  const end = el.selectionEnd ?? start;
  const next = `${current.slice(0, start)}${token}${current.slice(end)}`;
  // Put the cursor after what was just inserted, so typing carries on in the right place.
  requestAnimationFrame(() => {
    el.focus();
    const at = start + token.length;
    el.setSelectionRange(at, at);
  });
  return next;
}

/**
 * A field that takes variables: the input itself plus the picker under it.
 *
 * `render` hands back the props the input needs, so a one-line input and a textarea can
 * share the drop handling without this component caring which it is.
 */
export function WithVariables({
  variables,
  value,
  onChange,
  children,
  label = "Click or drag a detail into the field",
  compact,
}: {
  variables: FlowVariable[];
  value: string;
  onChange: (next: string) => void;
  /** The input or textarea. It must carry the ref and the drop props given to it. */
  children: (props: {
    ref: (el: HTMLInputElement | HTMLTextAreaElement | null) => void;
    onDragOver: (e: React.DragEvent) => void;
    onDrop: (e: React.DragEvent) => void;
  }) => React.ReactNode;
  label?: string;
  compact?: boolean;
}) {
  const [el, setEl] = useState<HTMLInputElement | HTMLTextAreaElement | null>(null);

  const drop = (e: React.DragEvent) => {
    const token = e.dataTransfer.getData(VARIABLE_MIME);
    if (!token) return;
    e.preventDefault();
    e.stopPropagation();
    // Dropping aims at a place in the text, so the caret is moved there first.
    const target = e.target as HTMLInputElement | HTMLTextAreaElement;
    if (target === el && typeof target.selectionStart === "number") {
      onChange(insertAtCursor(el, value, token));
      return;
    }
    onChange(`${value}${token}`);
  };

  return (
    <>
      {children({
        ref: setEl,
        onDragOver: (e) => {
          if (e.dataTransfer.types.includes(VARIABLE_MIME)) e.preventDefault();
        },
        onDrop: drop,
      })}
      <VariablePicker
        variables={variables}
        label={label}
        compact={compact}
        onInsert={(token) => onChange(insertAtCursor(el, value, token))}
      />
    </>
  );
}

export function VariablePicker({
  variables,
  onInsert,
  label = "Click or drag a detail into the field",
  compact,
}: {
  variables: FlowVariable[];
  onInsert: (token: string) => void;
  label?: string;
  compact?: boolean;
}) {
  // Collapsed by default on the crowded forms, open on the simple ones: a list of twelve
  // chips above a JSON body is noise, and below a single message box it is the point.
  const [open, setOpen] = useState(!compact);
  if (!variables.length) return null;

  const groups = ["Always available", "From this flow"] as const;

  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center gap-1 text-[11px] font-medium text-slate-500 transition hover:text-slate-800"
      >
        <Braces className="h-3 w-3" aria-hidden />
        {open ? label : `Insert a detail (${variables.length})`}
        <ChevronDown className={cn("h-3 w-3 transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div className="mt-1 space-y-1.5">
          {groups.map((group) => {
            const rows = variables.filter((v) => v.group === group);
            if (!rows.length) return null;
            return (
              <div key={group}>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{group}</p>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {rows.map((v) => (
                    <button
                      key={v.name}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(VARIABLE_MIME, `{{${v.name}}}`);
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      onClick={() => onInsert(`{{${v.name}}}`)}
                      title={`${v.from}${v.hint ? ` — ${v.hint}` : ""}. Inserts {{${v.name}}}`}
                      className="group inline-flex max-w-full cursor-grab items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-800 active:cursor-grabbing"
                    >
                      <span className="truncate font-mono">{v.name}</span>
                      <span className="shrink-0 text-[10px] text-slate-400 group-hover:text-emerald-600">
                        {v.from}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

"use client";

/**
 * The API Call step, built for somebody who does not write JSON.
 *
 * It used to be a raw body textarea — `{"name":"{{student_name}}","phone":"{{contactPhone}}"}`
 * typed by hand, braces and all — and a "take this field" box filled in from memory,
 * because there was no way to see what the other end actually answers. That is developer
 * work, and this is a screen a counselling centre is meant to use.
 *
 * So: the body is a list of fields, each value picked from what earlier steps collected;
 * the call can be run from here; and the answer comes back as a list of its own fields,
 * one click to choose which one to keep. Raw JSON is still available for the cases a
 * key/value list genuinely cannot express.
 */

import { useState } from "react";
import { Check, Loader2, Plus, Send, Trash2 } from "lucide-react";
import { Button, Field, inputClass } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { ApiHeader, ApiNodeData } from "@/lib/chatbot/types";
import type { FlowVariable } from "@/lib/chatbot/variables";
import { VariablePicker, WithVariables } from "./VariablePicker";

type Setter = (patch: Partial<ApiNodeData>) => void;

interface TestResult {
  ok: boolean;
  status: number;
  ms: number;
  body: string;
  error?: string;
  fields: { path: string; value: string }[];
  sent?: { url: string; method: string; body: string | null };
}

/** Body rows ↔ the JSON string the engine sends. */
type BodyRow = { key: string; value: string };

function rowsFromJson(raw: string | undefined): BodyRow[] | null {
  const text = (raw ?? "").trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    // Only a flat object of simple values survives the round trip; anything nested stays
    // as raw JSON rather than being flattened into something that would not go back.
    const rows: BodyRow[] = [];
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (v !== null && typeof v === "object") return null;
      rows.push({ key: k, value: String(v ?? "") });
    }
    return rows;
  } catch {
    return null;
  }
}

function jsonFromRows(rows: BodyRow[]): string {
  const out: Record<string, string> = {};
  for (const r of rows) {
    const k = r.key.trim();
    if (k) out[k] = r.value;
  }
  return Object.keys(out).length ? JSON.stringify(out, null, 2) : "";
}

export function ApiFields({
  data,
  set,
  variables = [],
  flowId,
}: {
  data: ApiNodeData;
  set: Setter;
  variables?: FlowVariable[];
  flowId: string;
}) {
  const headers = data.headers ?? [];
  const updateH = (i: number, patch: Partial<ApiHeader>) =>
    set({ headers: headers.map((h, idx) => (idx === i ? { ...h, ...patch } : h)) });
  const addH = () => set({ headers: [...headers, { key: "", value: "" }] });
  const removeH = (i: number) => set({ headers: headers.filter((_, idx) => idx !== i) });

  const parsedRows = rowsFromJson(data.body);
  // Raw mode is forced when the stored body is not a flat object, because showing it as
  // rows would silently throw half of it away on the next edit.
  const [raw, setRaw] = useState(parsedRows === null);
  const rows = parsedRows ?? [];

  const setRows = (next: BodyRow[]) => set({ body: jsonFromRows(next) });

  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);

  const sendsBody = (data.method ?? "GET") !== "GET";

  // Default is to keep everything: an integration almost always wants more than one
  // field, and naming each by hand is the thing this step was being complained about.
  const capture = data.capture ?? (data.pick?.trim() ? "one" : "all");
  const kept = new Set(data.fields ?? []);
  const prefix = data.saveAs?.trim();
  const varName = (path: string) => (prefix ? `${prefix}.${path}` : path);

  // What the steps below will actually see, from the last test or from what was ticked.
  const names = (
    capture === "some" ? [...kept] : (result?.fields.map((f) => f.path) ?? data.responseFields ?? [])
  ).map(varName);

  async function sendTest() {
    setTesting(true);
    setResult(null);
    try {
      // Sample values so the call is shaped like a real one — the point is the response,
      // and an API that validates its input would reject a body full of empty strings.
      const sample: Record<string, string> = {};
      for (const v of variables) sample[v.name] = `sample_${v.name}`;

      const res = await fetch(`/api/chatbot/flows/${encodeURIComponent(flowId)}/test-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: data.url, method: data.method, headers: data.headers,
          body: data.body, timeout: data.timeout, variables: sample,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? json?.message ?? "The test could not be sent");
      const answer = (json?.data ?? json) as TestResult;
      setResult(answer);
      // Kept on the step so the steps below can list these names without calling the API
      // again every time somebody opens their panel.
      if (answer.fields.length) set({ responseFields: answer.fields.map((f) => f.path) });
    } catch (e) {
      setResult({ ok: false, status: 0, ms: 0, body: "", fields: [], error: (e as Error).message });
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">Method</span>
        <select
          className={inputClass}
          value={data.method ?? "GET"}
          onChange={(e) => set({ method: e.target.value as ApiNodeData["method"] })}
        >
          {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      <Field label="URL" htmlFor="np-url">
        <WithVariables
          variables={variables}
          value={data.url ?? ""}
          onChange={(next) => set({ url: next })}
          compact
        >
          {(p) => (
            <input
              id="np-url"
              ref={p.ref as React.Ref<HTMLInputElement>}
              onDragOver={p.onDragOver}
              onDrop={p.onDrop}
              className={inputClass}
              value={data.url ?? ""}
              onChange={(e) => set({ url: e.target.value })}
              placeholder="https://api.example.com/enquiry"
            />
          )}
        </WithVariables>
      </Field>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">Headers</span>
        <div className="space-y-2">
          {headers.map((h, i) => (
            <div key={i} className="flex gap-2">
              <input
                className={cn(inputClass, "h-8 text-xs")}
                value={h.key}
                onChange={(e) => updateH(i, { key: e.target.value })}
                placeholder="Authorization"
              />
              <input
                className={cn(inputClass, "h-8 text-xs")}
                value={h.value}
                onChange={(e) => updateH(i, { value: e.target.value })}
                onDragOver={(e) => { if (e.dataTransfer.types.includes("application/x-waboxa-variable")) e.preventDefault(); }}
                onDrop={(e) => {
                  const t = e.dataTransfer.getData("application/x-waboxa-variable");
                  if (!t) return;
                  e.preventDefault();
                  updateH(i, { value: `${h.value ?? ""}${t}` });
                }}
                placeholder="Bearer …"
              />
              <button
                type="button"
                onClick={() => removeH(i)}
                aria-label="Remove header"
                className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <Button variant="secondary" size="sm" onClick={addH}>
            <Plus className="h-3.5 w-3.5" />
            Add header
          </Button>
        </div>
      </div>

      {sendsBody && (
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-slate-700">What to send</span>
            <button
              type="button"
              onClick={() => setRaw((v) => !v)}
              disabled={!raw && parsedRows === null}
              className="text-[11px] font-medium text-slate-500 transition hover:text-slate-800 disabled:opacity-40"
            >
              {raw ? "Use the simple list" : "Write JSON myself"}
            </button>
          </div>

          {raw ? (
            <>
              <WithVariables
                variables={variables}
                value={data.body ?? ""}
                onChange={(next) => set({ body: next })}
                compact
              >
                {(p) => (
                  <textarea
                    id="np-body"
                    ref={p.ref as React.Ref<HTMLTextAreaElement>}
                    onDragOver={p.onDragOver}
                    onDrop={p.onDrop}
                    rows={5}
                    className={cn(inputClass, "resize-y font-mono text-xs")}
                    value={data.body ?? ""}
                    onChange={(e) => set({ body: e.target.value })}
                    placeholder={'{\n  "name": "{{student_name}}"\n}'}
                  />
                )}
              </WithVariables>
              {parsedRows === null && (data.body ?? "").trim() !== "" && (
                <p className="mt-1 text-[11px] text-amber-700">
                  This is nested or not valid JSON, so the simple list cannot show it
                  without losing part of it.
                </p>
              )}
            </>
          ) : (
            <div className="space-y-2">
              {rows.length === 0 && (
                <p className="text-[11px] text-slate-400">
                  Nothing is sent yet. Add a field — the name is what the other end expects,
                  the value is what we fill in.
                </p>
              )}
              {rows.map((r, i) => (
                <div key={i} className="rounded-lg border border-slate-200 p-2">
                  <div className="flex gap-2">
                    <input
                      className={cn(inputClass, "h-8 text-xs")}
                      value={r.key}
                      onChange={(e) => setRows(rows.map((x, idx) => (idx === i ? { ...x, key: e.target.value } : x)))}
                      placeholder="Field name"
                      aria-label={`Field ${i + 1} name`}
                    />
                    <button
                      type="button"
                      onClick={() => setRows(rows.filter((_, idx) => idx !== i))}
                      aria-label={`Remove field ${i + 1}`}
                      className="shrink-0 rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-1.5">
                    <WithVariables
                      variables={variables}
                      value={r.value}
                      onChange={(next) => setRows(rows.map((x, idx) => (idx === i ? { ...x, value: next } : x)))}
                      compact
                      label="Click or drag what goes in this field"
                    >
                      {(p) => (
                        <input
                          ref={p.ref as React.Ref<HTMLInputElement>}
                          onDragOver={p.onDragOver}
                          onDrop={p.onDrop}
                          className={cn(inputClass, "h-8 text-xs")}
                          value={r.value}
                          onChange={(e) => setRows(rows.map((x, idx) => (idx === i ? { ...x, value: e.target.value } : x)))}
                          placeholder="{{student_name}} or a fixed value"
                          aria-label={`Field ${i + 1} value`}
                        />
                      )}
                    </WithVariables>
                  </div>
                </div>
              ))}
              <Button variant="secondary" size="sm" onClick={() => setRows([...rows, { key: "", value: "" }])}>
                <Plus className="h-3.5 w-3.5" />
                Add field
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Running it from here is what replaces guessing. Until this existed the only way
          to learn the shape of the answer was to publish, message the bot and read the
          database. */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-800">Try it now</p>
            <p className="text-[11px] text-slate-500">
              Sends a real request with sample values and shows what comes back.
            </p>
          </div>
          <Button size="sm" onClick={sendTest} disabled={testing || !data.url?.trim()}>
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            {testing ? "Sending…" : "Send test"}
          </Button>
        </div>

        {result && (
          <div className="mt-3">
            <p className={cn("text-xs font-medium", result.ok ? "text-emerald-700" : "text-rose-700")}>
              {result.error
                ? result.error
                : `${result.ok ? "Answered" : "Refused"} with ${result.status} in ${result.ms}ms`}
            </p>

            {result.fields.length > 0 && (
              <div className="mt-2">
                <p className="text-[11px] font-medium text-slate-600">
                  {capture === "one"
                    ? "Which single value should this step keep?"
                    : capture === "some"
                      ? "Tick the fields to keep. Each becomes a variable under its own name."
                      : "Every one of these becomes a variable under the API's own name."}
                </p>
                <div className="mt-1 space-y-1">
                  {result.fields.map((f) => {
                    const chosen =
                      capture === "one" ? (data.pick ?? "") === f.path
                      : capture === "some" ? kept.has(f.path)
                      : true;
                    return (
                      <button
                        key={f.path}
                        type="button"
                        disabled={capture === "all"}
                        onClick={() => {
                          if (capture === "one") {
                            set({ pick: chosen ? "" : f.path });
                            return;
                          }
                          const next = new Set(kept);
                          if (next.has(f.path)) next.delete(f.path); else next.add(f.path);
                          set({ capture: "some", fields: [...next] });
                        }}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md border px-2 py-1 text-left text-[11px] transition",
                          chosen
                            ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                            : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300",
                          capture === "all" && "cursor-default",
                        )}
                      >
                        <span className="shrink-0 font-mono">{varName(f.path)}</span>
                        <span className="min-w-0 flex-1 truncate text-slate-400">{f.value}</span>
                        {chosen && <Check className="h-3 w-3 shrink-0 text-emerald-600" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {result.body && result.fields.length === 0 && (
              <pre className="mt-2 max-h-40 overflow-auto rounded-md bg-white p-2 font-mono text-[11px] text-slate-600">
                {result.body.slice(0, 1200)}
              </pre>
            )}
          </div>
        )}
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-700">What to keep from the answer</span>
        <select
          className={inputClass}
          value={capture}
          onChange={(e) => set({ capture: e.target.value as ApiNodeData["capture"] })}
        >
          <option value="all">Everything — each field becomes a variable</option>
          <option value="some">Only the fields I tick</option>
          <option value="one">A single value</option>
        </select>
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          {capture === "one"
            ? "For an API that answers with one thing. Everything else in the response is dropped."
            : "The API's own field names are used, so a response with \u201ctoken\u201d gives the steps below {{token}} — nothing to name by hand."}
        </p>
      </div>

      {capture === "one" ? (
        <>
          <Field label="Keep it as" htmlFor="np-saveas">
            <input
              id="np-saveas"
              className={inputClass}
              value={data.saveAs ?? ""}
              onChange={(e) => set({ saveAs: e.target.value.replace(/[^\w]/g, "") })}
              placeholder="reference"
            />
            <p className="mt-1 text-[11px] leading-snug text-slate-400">
              Later steps use it as{" "}
              <span className="font-mono">{"{{"}{data.saveAs || "reference"}{"}}"}</span>.
            </p>
          </Field>
          <Field label="Which field of the answer" htmlFor="np-pick">
            <input
              id="np-pick"
              className={cn(inputClass, "font-mono text-sm")}
              value={data.pick ?? ""}
              onChange={(e) => set({ pick: e.target.value })}
              placeholder="token"
            />
            <p className="mt-1 text-[11px] leading-snug text-slate-400">
              Easier to press <b>Send test</b> above and pick it from the answer. Left
              empty, the whole response is kept as text.
            </p>
          </Field>
        </>
      ) : (
        <>
          {names.length > 0 && (
            <div className="rounded-lg border border-slate-200 p-2.5">
              <p className="text-[11px] font-medium text-slate-600">
                The steps below this one will have:
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {names.map((n) => (
                  <span key={n} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                    {"{{"}{n}{"}}"}
                  </span>
                ))}
              </div>
            </div>
          )}

          <Field label="Put a word in front of each name (optional)" htmlFor="np-prefix">
            <input
              id="np-prefix"
              className={inputClass}
              value={data.saveAs ?? ""}
              onChange={(e) => set({ saveAs: e.target.value.replace(/[^\w]/g, "") })}
              placeholder="crm"
            />
            <p className="mt-1 text-[11px] leading-snug text-slate-400">
              Only needed when two API steps in this flow return the same field name.
              {data.saveAs?.trim()
                ? <> With this, <span className="font-mono">token</span> becomes <span className="font-mono">{data.saveAs.trim()}.token</span>.</>
                : " Left empty, the API's own names are used as they come."}
            </p>
          </Field>
        </>
      )}

      <Field label="Give up after (seconds)" htmlFor="np-timeout">
        <input
          id="np-timeout"
          type="number"
          min={1}
          max={30}
          className={inputClass}
          value={data.timeout ?? 15}
          onChange={(e) => set({ timeout: Number(e.target.value) })}
        />
      </Field>

      {variables.length > 0 && !sendsBody && (
        <VariablePicker
          variables={variables}
          onInsert={(t) => set({ url: `${data.url ?? ""}${t}` })}
          label="Details you can put in the URL"
          compact
        />
      )}
    </>
  );
}

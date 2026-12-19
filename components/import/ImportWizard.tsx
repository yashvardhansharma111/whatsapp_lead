"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { cn } from "@/lib/utils";
import { loadWorkbook, type Workbook } from "@/lib/spreadsheet";
import {
  IMPORT_MAX_ROWS,
  autoMapHeaders,
  type ColumnMapping,
  type ImportField,
  type ImportMode,
  type ImportResult,
  type RawRow,
  type ValidatedRow,
  type ValidationSummary,
} from "@/lib/import";

/**
 * Everything an entity needs to drive the shared import flow. Contacts and Leads each
 * supply their own fields, validation and batch-import call; the wizard owns the UI —
 * upload, column mapping, validated preview, batched import with progress, and report.
 */
/** Identifies one import run across its client batches and the history record it produces. */
export interface ImportBatchMeta {
  importId: string;
  fileName: string;
  sheetName: string;
}

export interface ImportWizardConfig<T> {
  title: string;
  description: string;
  /** Mappable columns for this entity. */
  fields: ImportField[];
  /**
   * Map + validate parsed rows (file-level rules) into the preview model. `extraColumns`
   * lists spreadsheet headers the user chose to keep as custom fields (see `customFields`).
   */
  validate: (rows: RawRow[], mapping: ColumnMapping, extraColumns?: string[]) => ValidationSummary<T>;
  /** One client batch → server. `dryRun` reports the new/existing split without writing. */
  importBatch: (payload: T[], mode: ImportMode, dryRun: boolean, meta: ImportBatchMeta) => Promise<ImportResult>;
  /** Offer to carry unmapped spreadsheet columns through as custom fields. */
  customFields?: boolean;
  /** Optional loading gate (e.g. Leads waiting on stage/user lists). */
  busy?: boolean;
  /** Optional guidance rendered under the mapping grid. */
  mappingHint?: ReactNode;
  /** Sample files offered as downloads in the upload step. */
  sampleFiles?: { label: string; href: string }[];
  /**
   * Column format guide shown as a mini-table in the upload step so users know
   * exactly what headers and values to use before they build their file.
   */
  columnGuide?: { header: string; example: string; required?: boolean }[];
  /**
   * Controls shown on the preview step, just before the import runs.
   *
   * For choices that apply to the whole file rather than to a column — a label to put on
   * every row, say. It belongs on preview rather than upload because that is where
   * someone can see what they are about to bring in and decide how to mark it.
   */
  preImportControls?: ReactNode;
  /**
   * Run once after every batch has gone, before the report is shown.
   *
   * For work that only makes sense if rows actually landed — saving a segment for the
   * labels this file was given, say. It is deliberately not part of `importBatch`, which
   * runs once per five hundred rows; anything here happens once, and not at all if the
   * import threw partway.
   */
  onImported?: (result: ImportResult) => Promise<void> | void;
}

type Step = "upload" | "sheet" | "map" | "preview" | "importing" | "done";

/** Batch size for the client → server import loop; drives the real progress bar. */
const CLIENT_BATCH = 500;
// Extensions alone leave files greyed out in some phone pickers (iOS Files, Android
// Drive), which match on MIME type — so list both.
const ACCEPT = [
  ".xlsx",
  ".xls",
  ".csv",
  "text/csv",
  "text/comma-separated-values",
  "application/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
].join(",");

/**
 * The mapping grid's two columns, the other way round.
 *
 * The grid fills row by row, so each pair of fields is one row and swapping the pair
 * swaps the columns. It matters because Phone is the one required field and it was
 * sitting on the right of the first row, below and across from Name — the asterisk the
 * whole step depends on was the second thing read, not the first.
 *
 * An odd field out stays where it is; there is no column to swap it with.
 */
function swapColumns<T>(fields: T[]): T[] {
  const out = [...fields];
  for (let i = 0; i + 1 < out.length; i += 2) {
    [out[i], out[i + 1]] = [out[i + 1], out[i]];
  }
  return out;
}

/** Footer row: stacked full-width buttons on phones, a split row from `sm` up. */
const FOOTER = "flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between [&>button]:w-full sm:[&>button]:w-auto";

export function ImportWizard<T>({
  open,
  onClose,
  config,
}: {
  open: boolean;
  onClose: () => void;
  config: ImportWizardConfig<T>;
}) {
  if (!open) return null;
  return <ImportFlow onClose={onClose} config={config} />;
}

function ImportFlow<T>({ onClose, config }: { onClose: () => void; config: ImportWizardConfig<T> }) {
  const [step, setStep] = useState<Step>("upload");
  const [fileName, setFileName] = useState("");
  const [workbook, setWorkbook] = useState<Workbook | null>(null);
  const [sheetName, setSheetName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<RawRow[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [keepExtra, setKeepExtra] = useState(false);
  const [mode, setMode] = useState<ImportMode>("skip");
  const [importId, setImportId] = useState("");
  const [dbSplit, setDbSplit] = useState<{ newCount: number; existingCount: number } | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [running, setRunning] = useState(false);

  const fileInputId = useId();

  // Headers no field claims — offered as custom fields when the entity supports them.
  const extraColumns = useMemo(() => {
    if (!mapping) return [];
    const used = new Set(Object.values(mapping).filter(Boolean));
    return headers.filter((h) => !used.has(h));
  }, [headers, mapping]);

  // Validation is derived from the file + mapping, so it updates live as columns are remapped.
  const validation = useMemo(
    () => (mapping ? config.validate(rows, mapping, keepExtra ? extraColumns : []) : null),
    [rows, mapping, config, keepExtra, extraColumns],
  );
  const validPayload = useMemo(
    () => validation?.rows.filter((r) => r.isValid).map((r) => r.payload) ?? [],
    [validation],
  );

  /** Reads one sheet into the mapping step; returns false (with an error shown) if it's unusable. */
  function loadSheet(wb: Workbook, name: string): boolean {
    const { headers: h, rows: r } = wb.parse(name);
    if (h.length === 0 || r.length === 0) {
      setError(
        wb.sheetNames.length > 1
          ? `Sheet "${name}" has no rows we can read. Check it has a header row and at least one data row.`
          : "That file has no rows we can read. Check it has a header row and at least one data row.",
      );
      return false;
    }
    if (r.length > IMPORT_MAX_ROWS) {
      setError(`This sheet has ${r.length.toLocaleString()} rows — the limit is ${IMPORT_MAX_ROWS.toLocaleString()} per import.`);
      return false;
    }
    setError(null);
    setSheetName(name);
    setHeaders(h);
    setRows(r);
    setMapping(autoMapHeaders(config.fields, h));
    setKeepExtra(false);
    return true;
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setParsing(true);
    try {
      const wb = await loadWorkbook(file);
      if (wb.sheetNames.length === 0) {
        setError("That file has no sheets we can read.");
        return;
      }
      setFileName(file.name);
      setWorkbook(wb);
      if (wb.sheetNames.length > 1) {
        setSheetName(wb.sheetNames[0]);
        setStep("sheet");
        return;
      }
      if (loadSheet(wb, wb.sheetNames[0])) setStep("map");
    } catch {
      setError("Couldn't read that file. Supported formats are .xlsx, .xls and .csv.");
    } finally {
      setParsing(false);
    }
  }

  function setField(field: string, header: string) {
    setMapping((m) => (m ? { ...m, [field]: header || null } : m));
  }

  const meta = (): ImportBatchMeta => ({ importId, fileName, sheetName });

  async function goToPreview() {
    setError(null);
    setRunning(true);
    try {
      const preview = await config.importBatch(validPayload, mode, true, meta());
      setDbSplit({ newCount: preview.newCount ?? 0, existingCount: preview.existingCount ?? 0 });
      setStep("preview");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
    }
  }

  async function runImport() {
    setError(null);
    setStep("importing");
    setProgress({ done: 0, total: validPayload.length });

    // One id for the whole run so every batch lands on the same history record.
    const runId = crypto.randomUUID();
    setImportId(runId);
    const runMeta: ImportBatchMeta = { importId: runId, fileName, sheetName };

    const acc: ImportResult = { total: 0, created: 0, updated: 0, skipped: 0, failed: 0, errors: [] };
    try {
      for (let i = 0; i < validPayload.length; i += CLIENT_BATCH) {
        const batch = validPayload.slice(i, i + CLIENT_BATCH);
        const r = await config.importBatch(batch, mode, false, runMeta);
        acc.total += r.total;
        acc.created += r.created;
        acc.updated += r.updated;
        acc.skipped += r.skipped;
        acc.failed += r.failed;
        if (acc.errors.length < 50) acc.errors.push(...r.errors.slice(0, 50 - acc.errors.length));
        setProgress({ done: Math.min(i + batch.length, validPayload.length), total: validPayload.length });
      }
      // A failure here must not lose the report — the rows are already in.
      try {
        await config.onImported?.(acc);
      } catch (e) {
        setError((e as Error).message || "The contacts were imported, but a follow-up step failed.");
      }
      setResult(acc);
      setStep("done");
    } catch (e) {
      setError((e as Error).message || "Import failed partway through. Some rows may have been imported.");
      setResult(acc);
      setStep("done");
    }
  }

  // A required field is one the entity marked required; the primary key we gate "continue" on.
  const requiredField = config.fields.find((f) => f.required);
  const requiredMapped = !requiredField || Boolean(mapping?.[requiredField.key]);

  return (
    <Modal open onClose={onClose} title={config.title} description={config.description} className="max-w-3xl">
      {error && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {step === "upload" && (
        <div>
          {/* A <label> for the input rather than a button calling input.click(): the
              native tap-to-pick works on every phone browser, including in-app ones. */}
          <label
            htmlFor={fileInputId}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              // The file input covers this label, so the browser also fires its
              // change event for the same drop. Handling it here as well imported twice.
            }}
            className="relative flex w-full cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition hover:border-emerald-400 hover:bg-emerald-50/40 sm:px-6 sm:py-12 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-emerald-600"
          >
            <input
              id={fileInputId}
              type="file"
              accept={ACCEPT}
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              disabled={parsing}
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {parsing ? (
              <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-emerald-600 ring-1 ring-slate-200">
                <Upload className="h-6 w-6" />
              </span>
            )}
            <span className="text-sm font-medium text-slate-800">
              {parsing ? (
                "Reading file…"
              ) : (
                <>
                  <span className="sm:hidden">Tap to choose a file</span>
                  <span className="hidden sm:inline">Click to choose a file, or drag it here</span>
                </>
              )}
            </span>
            <span className="text-xs text-slate-500">Excel (.xlsx, .xls) or CSV · up to {IMPORT_MAX_ROWS.toLocaleString()} rows</span>
          </label>
          {/* Column format guide */}
          {config.columnGuide && config.columnGuide.length > 0 && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
                <p className="text-xs font-semibold text-slate-700">
                  Expected column format
                  <span className="ml-1.5 font-normal text-slate-400">
                    (<span className="text-rose-500">*</span> = required)
                  </span>
                </p>
                {config.sampleFiles && config.sampleFiles.length > 0 && (
                  <div className="flex gap-2">
                    {config.sampleFiles.map((f) => (
                      <a
                        key={f.href}
                        href={f.href}
                        download
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 transition"
                      >
                        <Download className="h-3 w-3" />
                        {f.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
              <div className="scrollbar-slim overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500">
                      {config.columnGuide.map((col) => (
                        <th key={col.header} className="whitespace-nowrap px-3 py-1.5 font-medium">
                          {col.header}
                          {col.required && <span className="ml-0.5 text-rose-500">*</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-slate-100 text-slate-500">
                      {config.columnGuide.map((col) => (
                        <td key={col.header} className="whitespace-nowrap px-3 py-2 font-mono text-[11px]">
                          {col.example}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Fallback download links if no column guide */}
          {!config.columnGuide && config.sampleFiles && config.sampleFiles.length > 0 && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[11px] text-slate-500">Download sample:</span>
              {config.sampleFiles.map((f) => (
                <a
                  key={f.href}
                  href={f.href}
                  download
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 transition"
                >
                  <Download className="h-3 w-3" />
                  {f.label}
                </a>
              ))}
            </div>
          )}

          {config.mappingHint && <div className="mt-3 text-xs text-slate-500">{config.mappingHint}</div>}
        </div>
      )}

      {step === "sheet" && workbook && (
        <div className="space-y-4">
          <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500">
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="min-w-0 truncate font-medium text-slate-700">{fileName}</span>
            <span className="shrink-0">· {workbook.sheetNames.length} sheets</span>
          </div>

          <p className="text-sm text-slate-600">
            This workbook has more than one sheet. Pick the one with your {config.title.toLowerCase().replace(/^import\s+/, "")}.
          </p>

          <div role="radiogroup" aria-label="Sheet" className="grid gap-2 sm:grid-cols-2">
            {workbook.sheetNames.map((name) => {
              const { headers: h, rows: r } = workbook.parse(name);
              const usable = h.length > 0 && r.length > 0;
              return (
                <label
                  key={name}
                  className={cn(
                    "flex cursor-pointer gap-2.5 rounded-lg border p-3 transition",
                    sheetName === name ? "border-emerald-500 bg-emerald-50/50 ring-1 ring-emerald-500" : "border-slate-200 hover:border-slate-300",
                    !usable && "opacity-60",
                  )}
                >
                  <input
                    type="radio"
                    name="import-sheet"
                    value={name}
                    checked={sheetName === name}
                    onChange={() => setSheetName(name)}
                    className="mt-0.5 accent-emerald-600"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-800">{name}</span>
                    <span className="block text-xs text-slate-500">
                      {usable ? `${r.length.toLocaleString()} rows · ${h.length} columns` : "Empty sheet"}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>

          <div className={FOOTER}>
            <Button variant="ghost" onClick={() => setStep("upload")}>
              <ArrowLeft className="h-4 w-4" />
              Choose another file
            </Button>
            <Button onClick={() => { if (loadSheet(workbook, sheetName)) setStep("map"); }} disabled={!sheetName}>
              Use this sheet
            </Button>
          </div>
        </div>
      )}

      {step === "map" && mapping && validation && (
        <div className="space-y-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-slate-500">
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="min-w-0 truncate font-medium text-slate-700">{fileName}</span>
            {workbook && workbook.sheetNames.length > 1 ? (
              <select
                value={sheetName}
                onChange={(e) => loadSheet(workbook, e.target.value)}
                aria-label="Sheet"
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-emerald-500 focus:outline-none"
              >
                {workbook.sheetNames.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            ) : null}
            <span className="shrink-0">· {rows.length.toLocaleString()} rows · {headers.length} columns</span>
          </div>

          <p className="text-sm text-slate-600">
            Match your spreadsheet columns to fields. We&apos;ve guessed based on the headers — adjust anything that&apos;s off.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {swapColumns(config.fields).map((field) => (
              <label key={field.key} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                <span className="text-sm font-medium text-slate-700 sm:w-28 sm:shrink-0">
                  {field.label}
                  {field.required && <span className="ml-0.5 text-rose-500">*</span>}
                </span>
                <select
                  value={mapping[field.key] ?? ""}
                  onChange={(e) => setField(field.key, e.target.value)}
                  aria-label={`Column for ${field.label}`}
                  className="w-full min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-base sm:py-1.5 sm:text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="">— Not mapped —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          {config.customFields && extraColumns.length > 0 && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-3 transition hover:border-slate-300">
              <input
                type="checkbox"
                checked={keepExtra}
                onChange={(e) => setKeepExtra(e.target.checked)}
                className="mt-0.5 accent-emerald-600"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-slate-800">
                  Keep the {extraColumns.length} unmapped column{extraColumns.length === 1 ? "" : "s"} as custom fields
                </span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {extraColumns.map((h) => (
                    <span key={h} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">{h}</span>
                  ))}
                </span>
              </span>
            </label>
          )}

          {config.mappingHint && <div className="text-xs text-slate-500">{config.mappingHint}</div>}
          {config.preImportControls}

          {!requiredMapped && requiredField && (
            <p className="text-xs font-medium text-rose-600">Map a {requiredField.label} column to continue.</p>
          )}

          <SummaryTiles validation={validation} />

          <div className={FOOTER}>
            <Button variant="ghost" onClick={() => setStep("upload")}>
              <ArrowLeft className="h-4 w-4" />
              Choose another file
            </Button>
            <Button onClick={goToPreview} disabled={!requiredMapped || validation.valid === 0 || running || config.busy}>
              {running ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Preview {validation.valid.toLocaleString()} row{validation.valid === 1 ? "" : "s"}
            </Button>
          </div>
        </div>
      )}

      {step === "preview" && validation && dbSplit && (
        <div className="space-y-4">
          <SummaryTiles validation={validation} dbSplit={dbSplit} mode={mode} />

          <fieldset className="rounded-xl border border-slate-200 p-3">
            <legend className="px-1 text-xs font-medium text-slate-500">When a record already exists</legend>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              {(
                [
                  { value: "skip", title: "Skip duplicates", desc: "Only add new records. Existing ones are left unchanged." },
                  { value: "update", title: "Update existing", desc: "Overwrite matching records with the imported details." },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.value}
                  className={cn(
                    "flex cursor-pointer gap-2.5 rounded-lg border p-3 transition",
                    mode === opt.value ? "border-emerald-500 bg-emerald-50/50 ring-1 ring-emerald-500" : "border-slate-200 hover:border-slate-300",
                  )}
                >
                  <input type="radio" name="import-mode" value={opt.value} checked={mode === opt.value} onChange={() => setMode(opt.value)} className="mt-0.5 accent-emerald-600" />
                  <span>
                    <span className="block text-sm font-medium text-slate-800">{opt.title}</span>
                    <span className="block text-xs text-slate-500">{opt.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <IssuesTable rows={validation.rows} />

          <div className={FOOTER}>
            <Button variant="ghost" onClick={() => setStep("map")}>
              <ArrowLeft className="h-4 w-4" />
              Back to mapping
            </Button>
            <Button onClick={runImport} disabled={validation.valid === 0}>
              Import {validation.valid.toLocaleString()} row{validation.valid === 1 ? "" : "s"}
            </Button>
          </div>
        </div>
      )}

      {step === "importing" && (
        <div className="flex flex-col items-center gap-4 py-8">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
          <p className="text-sm font-medium text-slate-700">
            Importing {progress.done.toLocaleString()} of {progress.total.toLocaleString()}…
          </p>
          <div className="h-2 w-full max-w-sm overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%` }} />
          </div>
        </div>
      )}

      {step === "done" && result && (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <p className="text-base font-semibold text-slate-900">Import complete</p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <ReportTile label="Created" value={result.created} tone="emerald" />
            <ReportTile label="Updated" value={result.updated} tone="sky" />
            <ReportTile label="Skipped (already saved)" value={result.skipped} tone="slate" />
            <ReportTile label="Failed" value={result.failed} tone="rose" />
          </div>

          {(validation?.duplicateInFile ?? 0) > 0 && (
            <p className="text-center text-xs text-amber-700">
              {validation!.duplicateInFile} duplicate row{validation!.duplicateInFile === 1 ? "" : "s"} in the
              file {validation!.duplicateInFile === 1 ? "was" : "were"} skipped — each number is imported once.
            </p>
          )}

          {result.errors.length > 0 && (
            <div className="rounded-lg border border-slate-200">
              <p className="border-b border-slate-100 px-3 py-2 text-xs font-medium text-slate-500">
                First {result.errors.length} issue{result.errors.length === 1 ? "" : "s"}
              </p>
              <ul className="scrollbar-slim max-h-40 divide-y divide-slate-100 overflow-y-auto text-xs">
                {result.errors.map((err, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-x-2 px-3 py-1.5 text-slate-600">
                    <span className="font-mono text-slate-400">{err.ref ?? "—"}</span>
                    <span className="text-rose-600">{err.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end border-t border-slate-200 pt-4">
            <Button onClick={onClose} className="w-full sm:w-auto">Done</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ─── Bits ─────────────────────────────────────────────────────────────────────

function SummaryTiles<T>({
  validation,
  dbSplit,
  mode,
}: {
  validation: ValidationSummary<T>;
  dbSplit?: { newCount: number; existingCount: number };
  mode?: ImportMode;
}) {
  const tiles: { label: string; value: number; tone: Tone }[] = [
    { label: "Total rows", value: validation.total, tone: "slate" },
    { label: "Valid", value: validation.valid, tone: "emerald" },
    { label: "Invalid", value: validation.invalid, tone: "rose" },
    { label: "Duplicates in file", value: validation.duplicateInFile, tone: "amber" },
  ];
  if (dbSplit) {
    tiles.push({ label: "New", value: dbSplit.newCount, tone: "emerald" });
    tiles.push({
      label: mode === "skip" ? "Will skip" : "Will update",
      value: dbSplit.existingCount,
      tone: mode === "skip" ? "slate" : "sky",
    });
  }
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {tiles.map((t) => (
        <ReportTile key={t.label} label={t.label} value={t.value} tone={t.tone} />
      ))}
    </div>
  );
}

type Tone = "emerald" | "rose" | "amber" | "sky" | "slate";

const TONE: Record<Tone, string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  rose: "bg-rose-50 text-rose-700 ring-rose-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  sky: "bg-sky-50 text-sky-700 ring-sky-600/20",
  slate: "bg-slate-50 text-slate-600 ring-slate-500/20",
};

function ReportTile({ label, value, tone }: { label: string; value: number; tone: Tone }) {
  return (
    <div className={cn("rounded-lg px-3 py-2 text-center ring-1 ring-inset", TONE[tone])}>
      <p className="nums text-lg font-semibold">{value.toLocaleString()}</p>
      <p className="text-[11px] font-medium opacity-80">{label}</p>
    </div>
  );
}

/** Row-by-row list of the rows that have problems, so nothing fails silently. */
function IssuesTable<T>({ rows }: { rows: ValidatedRow<T>[] }) {
  const problems = rows.filter((r) => !r.isEmpty && (r.errors.length > 0 || r.isDuplicateInFile));
  if (problems.length === 0) {
    return (
      <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        Every row looks good — no validation issues found.
      </p>
    );
  }

  const shown = problems.slice(0, 100);
  return (
    <div className="rounded-lg border border-slate-200">
      <p className="border-b border-slate-100 px-3 py-2 text-xs font-medium text-slate-500">
        {problems.length.toLocaleString()} row{problems.length === 1 ? "" : "s"} with issues
        {problems.length > shown.length ? ` (showing first ${shown.length})` : ""} — these are skipped
      </p>
      <div className="scrollbar-slim max-h-56 overflow-auto">
        <table className="w-full min-w-[28rem] text-left text-xs">
          <thead className="sticky top-0 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-3 py-1.5 font-medium">Row</th>
              <th className="px-3 py-1.5 font-medium">Record</th>
              <th className="px-3 py-1.5 font-medium">Detail</th>
              <th className="px-3 py-1.5 font-medium">Issue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((r) => (
              <tr key={r.index} className="bg-rose-50/40">
                <td className="px-3 py-1.5 text-slate-400">{r.index + 2}</td>
                <td className="max-w-32 truncate px-3 py-1.5 text-slate-700">{r.display.primary}</td>
                <td className="px-3 py-1.5 font-mono text-slate-600">{r.display.secondary ?? "—"}</td>
                <td className="px-3 py-1.5 text-rose-600">
                  {[...r.errors, r.isDuplicateInFile ? "Duplicate in file" : ""].filter(Boolean).join(", ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

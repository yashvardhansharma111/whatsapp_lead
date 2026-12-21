"use client";

import { ChevronDown, ChevronUp, Copy, Loader2, Trash2, Upload, X } from "lucide-react";
import { useState } from "react";
import { Button, Field, inputClass } from "@/components/ui";
import { cn } from "@/lib/utils";
import { ChipInput } from "@/components/ui/ChipInput";
import { NODE_META } from "@/lib/chatbot/types";
import { looksLikeAQuestion } from "@/lib/chatbot/validation";
import { uploadTemplateMedia } from "@/hooks/useTemplates";
import type {
  AnyNodeData,
  ApiNodeData,
  AiNodeData,
  ConditionNodeData,
  ConditionRoute,
  MenuNodeData,
  MenuOption,
  DelayNodeData,
  FlowNode,
  HandoffNodeData,
  QualifyLeadNodeData,
  TagNodeData,
  CreateLeadNodeData,
  LeadStageNodeData,
  NotifyNodeData,
  MessageNodeData,
  NodeKind,
  QuestionNodeData,
  StartNodeData,
  TemplateNodeData,
  SetVariableNodeData,
} from "@/lib/chatbot/types";
import { NODE_ICON } from "./nodeMeta";
import { INTENT_CHOICES, INTENT_POINTS } from "@/lib/intent";
import type { FlowVariable } from "@/lib/chatbot/variables";
import { VariablePicker } from "./VariablePicker";
import { ApiFields } from "./ApiFields";

const labelCls = "mb-1.5 block text-sm font-medium text-slate-700";

export function PropertiesPanel({
  variables = [],
  takesAnEnquiry = false,
  node,
  flowId,
  localOnly,
  onChange,
  onDelete,
  onDuplicate,
  onClose,
}: {
  /** What this step may refer to: the built-ins plus whatever its ancestors store. */
  variables?: FlowVariable[];
  /** Whether the flow asks the customer anything — it decides one Start default. */
  takesAnEnquiry?: boolean;
  node: FlowNode | null;
  flowId: string;
  localOnly: boolean;
  onChange: (id: string, data: AnyNodeData) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onClose: () => void;
}) {
  if (!node) {
    return (
      <aside className="hidden w-72 shrink-0 flex-col justify-center gap-4 border-l border-slate-200 bg-white p-6 md:flex">
        <p className="text-center text-sm text-slate-400">Click a step to edit it.</p>
        {/* The panel sat empty until something was selected, and the one thing a new
            author needs to be told — that answers are kept and where they come out —
            was written down nowhere in the builder. */}
        <div className="rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
          <p className="mb-1 font-medium text-slate-700">Collecting answers</p>
          Give a <b>Question</b> or <b>Menu</b> step a name for its answer, and every
          customer&apos;s reply is kept against their run. Download the lot from{" "}
          <b>Chatbot → Export responses</b>.
        </div>
      </aside>
    );
  }

  const meta = NODE_META[node.type as NodeKind];
  const Icon = NODE_ICON[node.type as NodeKind];
  const data = node.data as AnyNodeData;
  const set = (patch: Partial<AnyNodeData>) => onChange(node.id, { ...data, ...patch } as AnyNodeData);

  return (
    <aside className="scrollbar-slim absolute inset-x-0 bottom-0 z-20 flex max-h-[65%] flex-col overflow-y-auto rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl md:static md:z-auto md:max-h-none md:w-72 md:shrink-0 md:rounded-none md:border-t-0 md:border-l md:shadow-none">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn("flex h-6 w-6 items-center justify-center rounded-md", meta.chip)}>
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-sm font-semibold text-slate-800">{meta.label}</span>
        </span>
        <button onClick={onClose} aria-label="Close properties" className="rounded p-2 text-slate-400 md:p-1 hover:bg-slate-100 hover:text-slate-600">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 p-4">
        <Field label="Label" htmlFor="np-label">
          <input
            id="np-label"
            className={inputClass}
            value={(data as { label?: string }).label ?? ""}
            onChange={(e) => set({ label: e.target.value } as Partial<AnyNodeData>)}
            placeholder={meta.label}
          />
        </Field>

        {node.type === "start" && (
          <StartFields data={data as StartNodeData} set={set} takesAnEnquiry={takesAnEnquiry} />
        )}
        {node.type === "start" && (data as StartNodeData).triggerType === "WEBHOOK" && !localOnly && (
          <WebhookFields flowId={flowId} />
        )}
        {node.type === "message" && <MessageFields data={data as MessageNodeData} set={set} variables={variables} />}
        {node.type === "template" && <TemplateFields data={data as TemplateNodeData} set={set} />}
        {node.type === "question" && <QuestionFields data={data as QuestionNodeData} set={set} variables={variables} />}
        {node.type === "menu" && <MenuFields data={data as MenuNodeData} set={set} variables={variables} />}
        {node.type === "condition" && <ConditionFields data={data as ConditionNodeData} set={set} />}
        {node.type === "api" && <ApiFields data={data as ApiNodeData} set={set} variables={variables} flowId={flowId} />}
        {node.type === "delay" && <DelayFields data={data as DelayNodeData} set={set} />}
        {node.type === "set_variable" && <SetVariableFields data={data as SetVariableNodeData} set={set} variables={variables} />}
        {node.type === "handoff" && <HandoffFields data={data as HandoffNodeData} set={set} />}
        {node.type === "create_lead" && <CreateLeadFields data={data as CreateLeadNodeData} set={set} variables={variables} />}
        {node.type === "qualify_lead" && <QualifyLeadFields data={data as QualifyLeadNodeData} set={set} />}
        {node.type === "tag" && <TagFields data={data as TagNodeData} set={set} />}
        {node.type === "lead_stage" && <LeadStageFields data={data as LeadStageNodeData} set={set} />}
        {node.type === "notify" && <NotifyFields data={data as NotifyNodeData} set={set} variables={variables} />}
        {node.type === "ai" && <AiFields data={data as AiNodeData} set={set} />}
        {node.type === "end" && (
          <p className="text-xs text-slate-400">This node has no extra configuration.</p>
        )}
      </div>

      <div className="sticky bottom-0 flex gap-2 border-t border-slate-200 bg-white p-3">
        {node.type !== "start" && (
          <Button variant="secondary" size="sm" className="flex-1" onClick={() => onDuplicate(node.id)}>
            <Copy className="h-3.5 w-3.5" />
            Duplicate
          </Button>
        )}
        {node.type !== "start" && (
          <Button variant="danger" size="sm" className="flex-1" onClick={() => onDelete(node.id)}>
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        )}
      </div>
    </aside>
  );
}

type Setter = (patch: Partial<AnyNodeData>) => void;

const TRIGGER_LABELS: Record<string, string> = {
  KEYWORD: "Keyword match — set keywords in the flow list.",
  INBOUND: "Any inbound message — fires when no keyword flow matches.",
  FIRST_MESSAGE: "First message — fires only on the contact's very first message.",
  CONTACT_CREATED: "When a new contact is added to this business.",
  LEAD_CREATED: "When a lead is created for this business.",
  LEAD_STATUS_CHANGED: "When a lead moves to another pipeline stage.",
  LEAD_CLOSED: "When a lead moves to a Won or Lost stage.",
  WEBHOOK: "When your custom webhook URL receives a request.",
};

/** The gaps worth offering. Anything finer is a number nobody can reason about. */
const RERUN_GAPS = [
  { minutes: 5,     label: "5 minutes of quiet" },
  { minutes: 30,    label: "30 minutes of quiet" },
  { minutes: 60,    label: "1 hour of quiet" },
  { minutes: 360,   label: "6 hours of quiet" },
  { minutes: 1440,  label: "1 day of quiet" },
  { minutes: 4320,  label: "3 days of quiet" },
  { minutes: 10080, label: "1 week of quiet" },
  { minutes: 43200, label: "30 days of quiet" },
];

/**
 * How long someone may take to answer before the flow gives up on where they were.
 *
 * Separate from the gap above: that one decides when a *finished* flow may run again,
 * this one decides how long a *half-answered* one waits. Without it a customer who
 * stopped replying on Monday and wrote again on Saturday was handed question four of a
 * conversation they had forgotten.
 */
const RESUME_WINDOWS = [
  { minutes: 30,    label: "30 minutes" },
  { minutes: 60,    label: "1 hour" },
  { minutes: 360,   label: "6 hours" },
  { minutes: 1440,  label: "1 day" },
  { minutes: 4320,  label: "3 days" },
  { minutes: 10080, label: "1 week" },
  { minutes: 0,     label: "No limit — pick up wherever they left off" },
];

const RERUN_HINT: Record<string, string> = {
  always: "The flow starts over on every message that matches, even four sent in a row.",
  after:  "A reply inside the gap carries on the same enquiry. After the gap, the flow starts from the beginning again — so someone coming back next week about something else is treated as a new enquiry.",
  once:   "They go through this flow once and never again.",
};

function StartFields({
  data,
  set,
  takesAnEnquiry,
}: { data: StartNodeData; set: Setter; takesAnEnquiry: boolean }) {
  const type = data.triggerType ?? "KEYWORD";
  const keywords = data.keywords ?? [];
  const rerun = data.rerun ?? "always";
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <span className={labelCls}>Trigger type</span>
        <select
          className={inputClass}
          value={type}
          onChange={(e) => set({ triggerType: e.target.value as StartNodeData["triggerType"] })}
        >
          <option value="KEYWORD">Keyword match</option>
          <option value="INBOUND">Any inbound message</option>
          <option value="FIRST_MESSAGE">First message from contact</option>
          <option value="CONTACT_CREATED">Contact created</option>
          <option value="LEAD_CREATED">Lead created</option>
          <option value="LEAD_STATUS_CHANGED">Lead status changed</option>
          <option value="LEAD_CLOSED">Lead closed</option>
          <option value="WEBHOOK">Custom webhook</option>
        </select>
        <p className="text-[11px] text-slate-400">{TRIGGER_LABELS[type]}</p>
      </div>

      {/* Whether a second message is the same enquiry or a new one. Only the two
          message-driven triggers can repeat; the rest fire on an event that happens
          once by its nature. */}
      {(type === "KEYWORD" || type === "INBOUND") && (
        <div className="space-y-2">
          <span className={labelCls}>Run again for the same customer</span>
          <select
            className={inputClass}
            value={rerun}
            onChange={(e) => set({ rerun: e.target.value as StartNodeData["rerun"] })}
          >
            <option value="always">Every time they message</option>
            <option value="after">Only after a gap of quiet</option>
            <option value="once">Only once, ever</option>
          </select>

          {rerun === "after" && (
            <select
              className={inputClass}
              value={String(data.rerunAfterMinutes ?? 1440)}
              onChange={(e) => set({ rerunAfterMinutes: Number(e.target.value) })}
            >
              {RERUN_GAPS.map((g) => (
                <option key={g.minutes} value={g.minutes}>{g.label}</option>
              ))}
            </select>
          )}

          <p className="text-[11px] leading-snug text-slate-400">{RERUN_HINT[rerun]}</p>
        </div>
      )}

      {/* The complaint this exists for: a customer whose enquiry was taken yesterday
          wrote "hello" and was asked their name again, as though nobody had met them. */}
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={data.skipWithOpenLead ?? takesAnEnquiry}
          onChange={(e) => set({ skipWithOpenLead: e.target.checked })}
        />
        <span className="text-xs leading-snug text-slate-600">
          Skip customers who already have an open enquiry
          <span className="mt-0.5 block text-[11px] text-slate-400">
            For a flow that collects details from someone new. Anyone whose enquiry is
            still open is left to the assistant or to an agent, instead of being asked
            everything a second time.
            {data.skipWithOpenLead === undefined && takesAnEnquiry
              ? " On by default, because this flow takes an enquiry."
              : ""}
          </span>
        </span>
      </label>

      {/* The flow's root is the one place a whole-enquiry setting belongs: an author
          wants to turn the check on once, not tick it on a dozen questions and miss the
          thirteenth. Any single question can still override it. */}
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={Boolean(data.aiCheckAll)}
          onChange={(e) => set({ aiCheckAll: e.target.checked })}
        />
        <span className="text-xs leading-snug text-slate-600">
          Let AI check every answer in this flow
          <span className="mt-0.5 block text-[11px] text-slate-400">
            The assistant reads each answer and, if it does not answer the question, asks
            the customer again in their own words. Costs a small model call per reply —
            see the AI spend figure on the Leads screen.
          </span>
        </span>
      </label>

      <div className="space-y-2">
        <span className={labelCls}>Wait for an answer for</span>
        <select
          className={inputClass}
          value={String(data.resumeWithinMinutes ?? 1440)}
          onChange={(e) => set({ resumeWithinMinutes: Number(e.target.value) })}
        >
          {RESUME_WINDOWS.map((w) => (
            <option key={w.minutes} value={w.minutes}>{w.label}</option>
          ))}
        </select>
        <p className="text-[11px] leading-snug text-slate-400">
          Someone who stops halfway is picked up where they left off if they answer within
          this. After it, their next message starts the flow from the beginning — so nobody
          comes back a week later to question four of a conversation they have forgotten.
        </p>
      </div>

      {/* Only a keyword trigger has keywords, and showing the editor for the others
          would imply they are consulted. */}
      {type === "KEYWORD" && (
        <div className="space-y-2">
          <span className={labelCls}>Keywords</span>
          <ChipInput
            inputId="np-keyword"
            values={keywords}
            onChange={(next) => set({ keywords: next })}
            placeholder="e.g. pricing"
            // A keyword is matched against ordinary words, so it keeps its spaces and
            // its case is folded at match time rather than here.
            normalise={(raw) => raw.trim().toLowerCase()}
            emptyHint="No keywords yet — this flow will never start."
          />
          <p className="text-[11px] leading-snug text-slate-400">
            Matching ignores case. A single word matches as a whole word; a phrase matches
            anywhere in the message.
          </p>
        </div>
      )}
    </div>
  );
}

function WebhookFields({ flowId }: { flowId: string }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generate = async () => {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const res = await fetch(`/api/chatbot/flows/${encodeURIComponent(flowId)}/webhook-token`, {
        method: "POST",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not generate webhook URL");
      const path = json.data?.url ?? json.url;
      if (typeof path !== "string") throw new Error("The server did not return a webhook URL");
      setUrl(new URL(path, window.location.origin).toString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate webhook URL");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError("Could not copy the URL. Select and copy it manually.");
    }
  };

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-medium text-slate-700">Webhook URL</p>
      <p className="text-[11px] leading-snug text-slate-500">
        POST an existing contactId, or a phone number. A new contact is created when that
        phone is not found. The URL is a secret; publish the flow before using it.
      </p>
      {url ? (
        <div className="space-y-2">
          <input aria-label="Webhook URL" readOnly value={url} className={inputClass} onFocus={(e) => e.currentTarget.select()} />
          <Button type="button" size="sm" variant="secondary" className="w-full" onClick={copy}>
            <Copy className="h-3.5 w-3.5" />
            {copied ? "Copied" : "Copy URL"}
          </Button>
        </div>
      ) : (
        <Button type="button" size="sm" variant="secondary" className="w-full" disabled={busy} onClick={generate}>
          {busy ? "Generating…" : "Generate webhook URL"}
        </Button>
      )}
      {url && (
        <Button type="button" size="sm" variant="ghost" className="w-full" disabled={busy} onClick={generate}>
          {busy ? "Rotating…" : "Rotate URL"}
        </Button>
      )}
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      <p className="text-[11px] text-slate-400">
        Example body: {"{ \"phone\": \"+15551234567\", \"variables\": { \"source\": \"website\" } }"}
      </p>
    </div>
  );
}

/**
 * The variables this flow can actually fill in, as something to click.
 *
 * The hint under these boxes said to "use {{variable}}" and left the reader to guess
 * which ones exist — they are not written down anywhere: two come with every run and
 * the rest are invented by whichever node stores an answer. Clicking one appends it, so
 * the name is never mistyped.
 */


/**
 * What naming an answer actually buys you.
 *
 * Every answer a flow collects is kept on the run and comes out of Chatbot →
 * Export responses, which is the lead report people are looking for. Nothing said so,
 * so "Store answer as" read like a programming detail to skip — and skipping it is
 * exactly what throws the answer away.
 */
function AnswerIsReported({ name }: { name?: string }) {
  return (
    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
      {name?.trim()
        ? <>Saved with every reply and shown as <span className="font-mono text-slate-600">{name.trim()}</span> in <b>Chatbot → Export responses</b>.</>
        : <>Give it a name and the answer is kept for every customer, ready to download from <b>Chatbot → Export responses</b>. Leave it blank and the answer is used once and forgotten.</>}
    </p>
  );
}

function MessageFields({ data, set, variables = [] }: { data: MessageNodeData; set: Setter; variables?: FlowVariable[] }) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const accept = data.mediaType === "video" ? "video/mp4,video/3gpp"
    : data.mediaType === "audio" ? "audio/mpeg,audio/ogg,audio/aac"
    : data.mediaType === "document" ? "application/pdf"
    : "image/jpeg,image/png,image/webp";

  async function upload(file: File) {
    setUploading(true);
    setUploadError(null);
    try {
      const uploaded = await uploadTemplateMedia(file);
      if (!uploaded.url) {
        setUploadError("The file uploaded, but there is no public link to send it from. Paste a URL instead.");
        return;
      }
      set({ mediaUrl: uploaded.url });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "The upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <Field label="Message text" htmlFor="np-text">
        <textarea
          id="np-text"
          rows={4}
          className={cn(inputClass, "resize-y")}
          value={data.text ?? ""}
          onChange={(e) => set({ text: e.target.value })}
          placeholder="Hi {{contactName}}! How can we help?"
        />
        <VariablePicker
          variables={variables}
          onInsert={(token) => set({ text: `${data.text ?? ""}${token}` })}
        />
      </Field>

      {/* Said where the mistake is being made, not only in the issues list after the
          fact. A client typed "Whats your NEET Score?" here, and a Message step sends
          and moves straight on — so the score was asked of every customer and thrown
          away every time, and nothing told them. */}
      {looksLikeAQuestion(data.text) && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5">
          <p className="text-xs font-medium text-amber-900">
            This looks like a question
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-amber-800">
            A Message step sends the text and carries straight on — it never waits for a
            reply and has nowhere to keep one. To save what the customer sends back, use a{" "}
            <strong>Question</strong> step and give the answer a name.
          </p>
        </div>
      )}

      <div>
        <span className={labelCls}>Media type</span>
        <select className={inputClass} value={data.mediaType ?? "image"} onChange={(e) => set({ mediaType: e.target.value as MessageNodeData["mediaType"] })}>
          {["image", "video", "document", "audio"].map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>
      <div>
        <span className={labelCls}>Upload a file</span>
        <label className="relative mt-1 flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white text-xs font-medium text-slate-600 hover:border-slate-400">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {uploading ? "Uploading…" : "Choose a file"}
          <input
            type="file"
            accept={accept}
            className="absolute inset-0 cursor-pointer opacity-0"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
        {uploadError && <p className="mt-1 text-[11px] text-rose-600">{uploadError}</p>}
      </div>
      <Field label="Or paste a URL" htmlFor="np-media">
        <input id="np-media" className={inputClass} value={data.mediaUrl ?? ""} onChange={(e) => set({ mediaUrl: e.target.value })} placeholder="https://…" />
      </Field>
      <Field label="Typing delay (seconds)" htmlFor="np-typing">
        <input id="np-typing" type="number" min={0} className={inputClass} value={data.typingDelay ?? 0} onChange={(e) => set({ typingDelay: Number(e.target.value) })} />
      </Field>
    </>
  );
}

function QuestionFields({ data, set, variables = [] }: { data: QuestionNodeData; set: Setter; variables?: FlowVariable[] }) {
  return (
    <>
      <Field label="What to ask the customer" htmlFor="np-question">
        <textarea id="np-question" rows={3} className={cn(inputClass, "resize-y")} value={data.question ?? ""} onChange={(e) => set({ question: e.target.value })} placeholder="What's your budget?" />
        <VariablePicker variables={variables} onInsert={(t) => set({ question: `${data.question ?? ""}${t}` })} />
      </Field>
      <Field label="Name for their answer" htmlFor="np-var">
        <input id="np-var" className={inputClass} value={data.variable ?? ""} onChange={(e) => set({ variable: e.target.value.replace(/[^\w]/g, "") })} placeholder="budget" />
        <AnswerIsReported name={data.variable} />
      </Field>
      <div>
        {/* "Validation" named the code, and the options were the bare type names. What an
            author is deciding is what kind of answer to accept — and until now it decided
            nothing at all, because the engine never read the setting. */}
        <span className={labelCls}>What kind of answer to accept</span>
        <select
          className={inputClass}
          value={data.validation ?? "none"}
          onChange={(e) => set({ validation: e.target.value as QuestionNodeData["validation"] })}
        >
          <option value="none">Anything</option>
          <option value="email">An email address</option>
          <option value="phone">A phone number</option>
          <option value="number">A number</option>
        </select>
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          Anything else gets a short &ldquo;could you check that&rdquo; and the question is
          asked again, so the export does not fill up with non-answers.
        </p>
      </div>

      {/* The shape check cannot tell a state from a shrug. "Maharashtra" and "kuch bhi"
          are both text, and only one of them is an answer — which is how a field fills up
          with nonsense that nobody sees until the export. */}
      <div>
        <span className={labelCls}>Let AI check the answer makes sense</span>
        <select
          className={inputClass}
          value={data.aiCheck ?? "inherit"}
          onChange={(e) => set({ aiCheck: e.target.value as QuestionNodeData["aiCheck"] })}
        >
          <option value="inherit">Follow the flow setting</option>
          <option value="on">Always, for this question</option>
          <option value="off">Never, for this question</option>
        </select>
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          {data.aiCheck === "on"
            ? "The assistant reads the answer and asks again, in the customer's own words, if it does not answer the question."
            : data.aiCheck === "off"
              ? "This question takes whatever is sent, even if the flow checks the rest."
              : "Set on the Start step, under \u201cLet AI check every answer\u201d."}
        </p>
      </div>

      {(data.aiCheck ?? "inherit") !== "off" && (
        <Field label="What a good answer looks like" htmlFor="np-expect">
          <input
            id="np-expect"
            className={inputClass}
            value={data.aiExpect ?? ""}
            onChange={(e) => set({ aiExpect: e.target.value })}
            placeholder="an Indian state"
          />
          <p className="mt-1 text-[11px] leading-snug text-slate-400">
            Optional, and only used when the AI check runs. Without it the question&rsquo;s
            own wording is the only thing the assistant has to go on.
          </p>
        </Field>
      )}
    </>
  );
}


/**
 * Everything a menu can be tuned to do.
 *
 * Grouped by the question the author is answering: what does it say, what can
 * they pick, how does it look, where can they escape to, and what happens when
 * they reply with something nobody expected. That last group is the one every
 * IVR gets wrong by leaving it at "repeat forever".
 */
function MenuFields({ data, set, variables = [] }: { data: MenuNodeData; set: Setter; variables?: FlowVariable[] }) {
  const options = data.options ?? [];

  const update = (i: number, patch: Partial<MenuOption>) =>
    set({ options: options.map((o, idx) => (idx === i ? { ...o, ...patch } : o)) });

  const add = () =>
    set({
      options: [
        ...options,
        // Time-based id, never positional: the id is the edge handle, so
        // reusing "o3" after deleting the third option would silently inherit
        // the deleted option's wire.
        { id: `o${Date.now().toString(36)}`, label: `Option ${options.length + 1}` },
      ],
    });

  const remove = (i: number) => set({ options: options.filter((_, idx) => idx !== i) });

  const move = (i: number, delta: number) => {
    const next = [...options];
    const target = i + delta;
    if (target < 0 || target >= next.length) return;
    [next[i], next[target]] = [next[target], next[i]];
    set({ options: next });
  };

  const navCount = (data.showBack ? 1 : 0) + (data.showHome ? 1 : 0) + (data.showAgent ? 1 : 0);
  const total = options.length + navCount;
  const mode = data.render === "list" ? "list" : data.render === "buttons" && total <= 3 ? "buttons" : total <= 3 ? "buttons" : "list";

  return (
    <div className="space-y-4">
      {/* "Prompt" is the word the engine uses, not a word anyone writing a chatbot
          would reach for — it names the field after the code rather than after what
          lands in the customer's chat. */}
      <div>
        <span className={labelCls}>Message above the options</span>
        <textarea
          className={cn(inputClass, "min-h-20 text-sm")}
          value={data.prompt ?? ""}
          onChange={(e) => set({ prompt: e.target.value })}
          placeholder="What would you like help with?"
        />
        <VariablePicker variables={variables} onInsert={(t) => set({ prompt: `${data.prompt ?? ""}${t}` })} />
      </div>

      {/* The one field the panel on the left keeps asking for and this form never had.
          "What this flow records" warned that the choice was thrown away, and there was
          nowhere at all to name it — so filling in the message above the options looked
          like the fix and changed nothing. */}
      <Field label="Save the choice as" htmlFor="np-menu-saveas">
        <input
          id="np-menu-saveas"
          className={cn(inputClass, "h-9 font-mono text-sm")}
          value={data.saveAs ?? ""}
          onChange={(e) => set({ saveAs: e.target.value.replace(/[^\w]/g, "") })}
          placeholder="stream"
        />
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          What the customer picked is kept under this name — a column in{" "}
          <b>Chatbot &rarr; Export responses</b>, and{" "}
          <span className="font-mono">{"{{"}{data.saveAs || "stream"}{"}}"}</span> in a later
          message. Left empty, the choice decides the branch and is then thrown away.
        </p>
      </Field>

      <Field label="Wait before sending (seconds)" htmlFor="np-menu-delay">
        <input
          id="np-menu-delay"
          type="number"
          min={0}
          className={inputClass}
          value={data.typingDelay ?? 0}
          onChange={(e) => set({ typingDelay: Number(e.target.value) })}
        />
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          How long this menu waits after the previous message. 0 sends it straight away.
        </p>
      </Field>

      <div>
        <span className={labelCls}>Small print under the options (optional)</span>
        <input
          className={cn(inputClass, "h-9 text-sm")}
          value={data.footer ?? ""}
          onChange={(e) => set({ footer: e.target.value })}
          placeholder="Reply with a number if the buttons do not show"
        />
      </div>

      {/* ── Options ─────────────────────────────────────────────────────── */}
      <div className="space-y-2">
        <span className={labelCls}>Options</span>
        {options.map((o, i) => (
          <div key={o.id} className="space-y-2 rounded-lg border border-slate-200 p-2.5">
            <div className="flex items-center gap-1.5">
              <span className="w-5 shrink-0 text-center text-xs font-semibold tabular-nums text-slate-400">
                {i + 1}
              </span>
              <input
                className={cn(inputClass, "h-8 text-xs")}
                value={o.label}
                onChange={(e) => update(i, { label: e.target.value })}
                placeholder="Option label"
              />
              <button
                onClick={() => move(i, -1)}
                disabled={i === 0}
                aria-label="Move option up"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => move(i, 1)}
                disabled={i === options.length - 1}
                aria-label="Move option down"
                className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => remove(i)}
                aria-label="Remove option"
                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {mode === "list" && (
              <input
                className={cn(inputClass, "h-8 text-xs")}
                value={o.description ?? ""}
                onChange={(e) => update(i, { description: e.target.value })}
                placeholder="Sub-line (list view only)"
              />
            )}

            <input
              className={cn(inputClass, "h-8 text-xs")}
              value={(o.keywords ?? []).join(", ")}
              onChange={(e) =>
                update(i, {
                  keywords: e.target.value.split(",").map((k) => k.trim()).filter(Boolean),
                })
              }
              placeholder="Also matches when typed: price, pricing, cost"
            />

            {/* What picking this says about the customer. Same scale as a FAQ
                question's, because it is the same event — they chose a
                commercial question off a list. */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500">Signals:</span>
              {INTENT_CHOICES.map((choice) => {
                const active = (o.intent ?? "none") === choice.value;
                return (
                  <button
                    key={choice.value}
                    type="button"
                    title={choice.hint}
                    aria-pressed={active}
                    onClick={() => update(i, { intent: choice.value })}
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-medium transition",
                      active
                        ? choice.value === "buying"
                          ? "bg-emerald-600 text-white"
                          : choice.value === "interest"
                            ? "bg-amber-500 text-white"
                            : "bg-slate-200 text-slate-700"
                        : "bg-white text-slate-500 ring-1 ring-inset ring-slate-200 hover:bg-slate-50",
                    )}
                  >
                    {choice.label}
                    {active && INTENT_POINTS[choice.value] > 0 && (
                      <span className="ml-1 opacity-80">+{INTENT_POINTS[choice.value]}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <button
          onClick={add}
          className="w-full rounded-lg border border-dashed border-slate-300 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          + Add option
        </button>
        <p className="text-xs text-slate-500">
          {/* The single most common way to get a 400 back from Meta, so it is
              stated as a live count rather than left in the docs. */}
          {total} option{total === 1 ? "" : "s"} — sending as{" "}
          <strong>{mode === "buttons" ? "buttons" : "a list"}</strong>.
          {mode === "list" && total > 10 && " Only the first 10 will be sent."}
        </p>
      </div>

      {/* ── Appearance ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className={labelCls}>Send as</span>
          <select
            className={cn(inputClass, "h-9 text-sm")}
            value={data.render ?? "auto"}
            onChange={(e) => set({ render: e.target.value as MenuNodeData["render"] })}
          >
            <option value="auto">Auto (buttons up to 3)</option>
            <option value="buttons">Buttons</option>
            <option value="list">List</option>
          </select>
        </label>
        <label className="block">
          <span className={labelCls}>Name for their choice</span>
          <input
            className={cn(inputClass, "h-9 text-sm")}
            value={data.saveAs ?? ""}
            onChange={(e) => set({ saveAs: e.target.value.replace(/[^\w]/g, "") })}
            placeholder="chosen_topic"
          />
        </label>
      </div>
      <AnswerIsReported name={data.saveAs} />

      {mode === "list" && (
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className={labelCls}>List button</span>
            <input
              className={cn(inputClass, "h-9 text-sm")}
              value={data.listButtonText ?? ""}
              onChange={(e) => set({ listButtonText: e.target.value })}
              placeholder="Choose"
            />
          </label>
          <label className="block">
            <span className={labelCls}>Section title</span>
            <input
              className={cn(inputClass, "h-9 text-sm")}
              value={data.listSectionTitle ?? ""}
              onChange={(e) => set({ listSectionTitle: e.target.value })}
              placeholder="Options"
            />
          </label>
        </div>
      )}

      {/* ── Escape routes ───────────────────────────────────────────────── */}
      <div className="space-y-2 rounded-lg border border-slate-200 p-3">
        <span className={labelCls}>Ways out</span>
        <p className="-mt-1 mb-1 text-xs text-slate-500">
          {/* The thing that separates a usable IVR from a trap. Added
              automatically as extra rows, and resolved by the engine — they need
              no wiring on the canvas. */}
          Added as extra rows. A tree you can only go down is a trap.
        </p>
        <NavToggle
          checked={!!data.showBack}
          onChange={(v) => set({ showBack: v })}
          label="Back"
          hint="Returns to the previous menu. Hidden on the first one."
          value={data.backLabel ?? ""}
          onValue={(v) => set({ backLabel: v })}
          placeholder="◀ Back"
        />
        <NavToggle
          checked={!!data.showHome}
          onChange={(v) => set({ showHome: v })}
          label="Main menu"
          hint="Jumps back to the first menu. Hidden on the first one."
          value={data.homeLabel ?? ""}
          onValue={(v) => set({ homeLabel: v })}
          placeholder="🏠 Main menu"
        />
        <NavToggle
          checked={!!data.showAgent}
          onChange={(v) => set({ showAgent: v })}
          label="Talk to a person"
          hint="Ends the flow and assigns the conversation to an agent."
          value={data.agentLabel ?? ""}
          onValue={(v) => set({ agentLabel: v })}
          placeholder="💬 Talk to a person"
        />
      </div>

      {/* ── When nothing matches ────────────────────────────────────────── */}
      <div className="space-y-2 rounded-lg border border-slate-200 p-3">
        <span className={labelCls}>When the reply matches nothing</span>
        <input
          className={cn(inputClass, "h-9 text-sm")}
          value={data.invalidMessage ?? ""}
          onChange={(e) => set({ invalidMessage: e.target.value })}
          placeholder="Sorry, I did not catch that."
        />
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className={labelCls}>Tries allowed</span>
            <input
              type="number"
              min={1}
              max={5}
              className={cn(inputClass, "h-9 text-sm")}
              value={data.maxAttempts ?? 2}
              onChange={(e) => set({ maxAttempts: Math.max(1, Number(e.target.value) || 1) })}
            />
          </label>
          <label className="block">
            <span className={labelCls}>Then</span>
            <select
              className={cn(inputClass, "h-9 text-sm")}
              value={data.fallback ?? "repeat"}
              onChange={(e) => set({ fallback: e.target.value as MenuNodeData["fallback"] })}
            >
              <option value="repeat">Keep asking</option>
              <option value="branch">Take the No match branch</option>
              <option value="handoff">Hand to an agent</option>
            </select>
          </label>
        </div>
        <p className="text-xs text-slate-500">
          Customers can always reply with the option number, its exact wording, or any keyword you
          listed — not only by tapping.
        </p>
      </div>
    </div>
  );
}

/** A "way out" row: switch it on, then optionally rename what it says. */
function NavToggle({
  checked,
  onChange,
  label,
  hint,
  value,
  onValue,
  placeholder,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint: string;
  value: string;
  onValue: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#0B6E4F] focus:ring-emerald-200"
        />
        <span>
          <span className="text-sm font-medium text-slate-800">{label}</span>
          <span className="block text-xs text-slate-500">{hint}</span>
        </span>
      </label>
      {checked && (
        <input
          className={cn(inputClass, "ml-6 h-8 text-xs")}
          style={{ width: "calc(100% - 1.5rem)" }}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          placeholder={placeholder}
        />
      )}
    </div>
  );
}

function ConditionFields({ data, set }: { data: ConditionNodeData; set: Setter }) {
  const routes = data.routes ?? [];
  const update = (i: number, patch: Partial<ConditionRoute>) =>
    set({ routes: routes.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) });
  const add = () =>
    set({ routes: [...routes, { id: `r${Date.now().toString(36)}`, label: `Route ${routes.length + 1}`, operator: "eq", value: "" }] });
  const remove = (i: number) => set({ routes: routes.filter((_, idx) => idx !== i) });

  return (
    <div className="space-y-3">
      <span className={labelCls}>Routes (first match wins, else falls through)</span>
      {routes.map((r, i) => (
        <div key={r.id} className="space-y-2 rounded-lg border border-slate-200 p-2.5">
          <div className="flex items-center gap-2">
            <input className={cn(inputClass, "h-8 text-xs")} value={r.label ?? ""} onChange={(e) => update(i, { label: e.target.value })} placeholder="Label" />
            <button onClick={() => remove(i)} aria-label="Remove route" className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <input className={cn(inputClass, "h-8 text-xs")} value={r.variable ?? ""} onChange={(e) => update(i, { variable: e.target.value.replace(/[^\w]/g, "") })} placeholder="variable" />
          <div className="flex gap-2">
            <select className={cn(inputClass, "h-8 w-36 text-xs")} value={r.operator ?? "eq"} onChange={(e) => update(i, { operator: e.target.value as ConditionRoute["operator"] })}>
              <optgroup label="Text">
                <option value="eq">equals</option>
                <option value="neq">not equals</option>
                <option value="contains">contains</option>
                <option value="notContains">not contains</option>
                <option value="startsWith">starts with</option>
                <option value="endsWith">ends with</option>
                <option value="regex">matches regex</option>
              </optgroup>
              <optgroup label="Numeric">
                <option value="gt">greater than</option>
                <option value="lt">less than</option>
              </optgroup>
              <optgroup label="Presence">
                <option value="exists">is set (not empty)</option>
                <option value="notExists">is empty</option>
              </optgroup>
            </select>
            <input
              className={cn(inputClass, "h-8 text-xs")}
              value={r.value ?? ""}
              onChange={(e) => update(i, { value: e.target.value })}
              placeholder={r.operator === "regex" ? "^[0-9]+$" : "value"}
              disabled={r.operator === "exists" || r.operator === "notExists"}
            />
          </div>
        </div>
      ))}
      <Button variant="secondary" size="sm" onClick={add}>Add route</Button>
    </div>
  );
}


function DelayFields({ data, set }: { data: DelayNodeData; set: Setter }) {
  return (
    <Field label="Delay (seconds)" htmlFor="np-seconds">
      <input id="np-seconds" type="number" min={0} className={inputClass} value={data.seconds ?? 0} onChange={(e) => set({ seconds: Number(e.target.value) })} />
    </Field>
  );
}

const TEMPLATE_LANGUAGES = [
  { code: "en", label: "English (en)" },
  { code: "en_US", label: "English US (en_US)" },
  { code: "hi", label: "Hindi (hi)" },
  { code: "ar", label: "Arabic (ar)" },
  { code: "ur", label: "Urdu (ur)" },
  { code: "es", label: "Spanish (es)" },
  { code: "pt_BR", label: "Portuguese BR (pt_BR)" },
  { code: "fr", label: "French (fr)" },
  { code: "de", label: "German (de)" },
  { code: "id", label: "Indonesian (id)" },
];

function TemplateFields({ data, set }: { data: TemplateNodeData; set: Setter }) {
  const bodyVars = data.bodyVars ?? [];
  return (
    <>
      <Field label="Template name" htmlFor="np-tpl-name">
        <input
          id="np-tpl-name"
          className={inputClass}
          value={data.templateName ?? ""}
          onChange={(e) => set({ templateName: e.target.value })}
          placeholder="welcome_message"
        />
        <p className="mt-1 text-[11px] text-slate-400">Must match the approved name in Meta Business Manager.</p>
      </Field>
      <div>
        <span className={labelCls}>Language</span>
        <select
          className={inputClass}
          value={data.language ?? "en"}
          onChange={(e) => set({ language: e.target.value })}
        >
          {TEMPLATE_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
      </div>
      <Field label="Header variable (optional)" htmlFor="np-tpl-hvar">
        <input
          id="np-tpl-hvar"
          className={inputClass}
          value={data.headerVar ?? ""}
          onChange={(e) => set({ headerVar: e.target.value })}
          placeholder="{{name}} or literal text"
        />
      </Field>
      <div>
        <span className={labelCls}>Body variables ({"{{1}}"}, {"{{2}}"}, …)</span>
        <div className="mt-1.5 space-y-2">
          {bodyVars.map((v, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-8 shrink-0 text-center text-[11px] font-medium text-slate-400">{`{{${i + 1}}}`}</span>
              <input
                className={cn(inputClass, "h-8 text-xs")}
                value={v}
                onChange={(e) => set({ bodyVars: bodyVars.map((x, j) => (j === i ? e.target.value : x)) })}
                placeholder="{{variable}} or literal"
              />
              <button
                onClick={() => set({ bodyVars: bodyVars.filter((_, j) => j !== i) })}
                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <Button variant="secondary" size="sm" onClick={() => set({ bodyVars: [...bodyVars, ""] })}>
            Add variable
          </Button>
        </div>
      </div>
    </>
  );
}

function SetVariableFields({ data, set, variables = [] }: { data: SetVariableNodeData; set: Setter; variables?: FlowVariable[] }) {
  return (
    <>
      <Field label="Variable name" htmlFor="np-setvar-name">
        <input
          id="np-setvar-name"
          className={inputClass}
          value={data.variable ?? ""}
          onChange={(e) => set({ variable: e.target.value.replace(/[^\w]/g, "") })}
          placeholder="myVar"
        />
      </Field>
      <Field label="Value" htmlFor="np-setvar-value">
        <input
          id="np-setvar-value"
          className={inputClass}
          value={data.value ?? ""}
          onChange={(e) => set({ value: e.target.value })}
          placeholder="literal text or {{otherVar}}"
        />
        <VariablePicker variables={variables} onInsert={(t) => set({ value: `${data.value ?? ""}${t}` })} />
      </Field>
    </>
  );
}

const HANDOFF_TEAMS = ["Sales", "Support", "Billing", "Technical", "Onboarding"];

function HandoffFields({ data, set }: { data: HandoffNodeData; set: Setter }) {
  const teamValue = data.team ?? data.department ?? "";
  const isCustomTeam = teamValue !== "" && !HANDOFF_TEAMS.includes(teamValue);
  const selectValue = isCustomTeam ? "__other__" : teamValue;

  return (
    <>
      <div>
        <span className={labelCls}>Transfer team</span>
        <select
          className={inputClass}
          value={selectValue}
          onChange={(e) => set({ team: e.target.value === "__other__" ? "" : e.target.value })}
        >
          <option value="">— select —</option>
          {HANDOFF_TEAMS.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
          <option value="__other__">Other…</option>
        </select>
        {(selectValue === "__other__" || isCustomTeam) && (
          <input
            className={cn(inputClass, "mt-2")}
            value={teamValue}
            onChange={(e) => set({ team: e.target.value })}
            placeholder="Custom team name"
          />
        )}
      </div>
      <div>
        <span className={labelCls}>Priority</span>
        <select
          className={inputClass}
          value={data.priority ?? "MEDIUM"}
          onChange={(e) => set({ priority: e.target.value as HandoffNodeData["priority"] })}
        >
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
      </div>
      <Field label="Queue" htmlFor="np-queue">
        <input
          id="np-queue"
          className={inputClass}
          value={data.queue ?? ""}
          onChange={(e) => set({ queue: e.target.value })}
          placeholder="VIP, Priority leads, General…"
        />
      </Field>
      <div>
        <label className="flex cursor-pointer items-center justify-between">
          <span className={labelCls}>Mark as urgent</span>
          <input
            type="checkbox"
            checked={data.urgency ?? false}
            onChange={(e) => set({ urgency: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
          />
        </label>
      </div>
      <Field label="Note for the person taking it" htmlFor="np-note">
        <textarea
          id="np-note"
          rows={3}
          className={cn(inputClass, "resize-y")}
          value={data.note ?? ""}
          onChange={(e) => set({ note: e.target.value })}
          placeholder="Context for whoever picks this up…"
        />
      </Field>
    </>
  );
}

function QualifyLeadFields({ data, set }: { data: QualifyLeadNodeData; set: Setter }) {
  return (
    <>
      <p className="rounded-lg bg-lime-50 px-3 py-2 text-[11px] leading-relaxed text-lime-900 ring-1 ring-inset ring-lime-100">
        Reads the conversation so far and grades it. Nothing branches here — put a{" "}
        <strong className="font-semibold">Condition</strong> after this node and test the
        variables below.
      </p>
      <Field label="Store the score in" htmlFor="np-score-var">
        <input
          id="np-score-var"
          className={inputClass}
          value={data.saveScoreAs ?? ""}
          onChange={(e) => set({ saveScoreAs: e.target.value })}
          placeholder="lead_score"
        />
        <p className="mt-1 text-[11px] text-slate-400">A number from 0 to 100.</p>
      </Field>
      <Field label="Store the grade in" htmlFor="np-label-var">
        <input
          id="np-label-var"
          className={inputClass}
          value={data.saveLabelAs ?? ""}
          onChange={(e) => set({ saveLabelAs: e.target.value })}
          placeholder="lead_label"
        />
        <p className="mt-1 text-[11px] text-slate-400">One of COLD, WARM, HOT or QUALIFIED.</p>
      </Field>
    </>
  );
}

function TagFields({ data, set }: { data: TagNodeData; set: Setter }) {
  return (
    <>
      <div>
        <span className={labelCls}>What to do</span>
        <select
          className={inputClass}
          value={data.action ?? "add"}
          onChange={(e) => set({ action: e.target.value as TagNodeData["action"] })}
        >
          <option value="add">Add these tags</option>
          <option value="remove">Remove these tags</option>
        </select>
      </div>
      <div className="space-y-2">
        <span className={labelCls}>Labels</span>
        <ChipInput
          inputId="np-tags"
          values={data.tags ?? []}
          onChange={(tags) => set({ tags })}
          placeholder="e.g. pricing-enquiry"
          normalise={(raw) => raw.trim()}
          emptyHint="No tags yet — this node will do nothing."
        />
        <p className="text-[11px] text-slate-400">A tag that does not exist yet is created.</p>
      </div>
    </>
  );
}

function CreateLeadFields({ data, set, variables = [] }: { data: CreateLeadNodeData; set: Setter; variables?: FlowVariable[] }) {
  return (
    <>
      <Field label="Title for the enquiry" htmlFor="np-lead-title">
        <input
          id="np-lead-title"
          className={inputClass}
          value={data.title ?? ""}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="e.g. {{stream}} enquiry from {{student_name}}"
        />
        <VariablePicker variables={variables} onInsert={(t) => set({ title: `${data.title ?? ""}${t}` })} compact />
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          Left empty, the enquiry is titled after the customer and this flow.
        </p>
      </Field>

      <Field label="Open it in" htmlFor="np-lead-stage">
        <input
          id="np-lead-stage"
          className={inputClass}
          value={data.stageName ?? ""}
          onChange={(e) => set({ stageName: e.target.value })}
          placeholder="e.g. New"
        />
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          A stage name from Settings &rarr; Lead stages. Left empty, it opens in the first stage.
        </p>
      </Field>

      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={Boolean(data.skipIfOpen)}
          onChange={(e) => set({ skipIfOpen: e.target.checked })}
        />
        <span className="text-xs leading-snug text-slate-600">
          Skip if they already have an open enquiry
          <span className="mt-0.5 block text-[11px] text-slate-400">
            Leave this off when a customer coming back should count as a separate enquiry.
          </span>
        </span>
      </label>
    </>
  );
}

function LeadStageFields({ data, set }: { data: LeadStageNodeData; set: Setter }) {
  return (
    <Field label="Move the lead to" htmlFor="np-stage">
      <input
        id="np-stage"
        className={inputClass}
        value={data.stageName ?? ""}
        onChange={(e) => set({ stageName: e.target.value })}
        placeholder="e.g. Qualified"
      />
      <p className="mt-1 text-[11px] leading-snug text-slate-400">
        The stage name as it appears in Settings &rarr; Lead stages. This moves an enquiry
        the customer already has — it does not open one, so put a &ldquo;Create a lead&rdquo;
        step before it if they might not have one yet.
      </p>
    </Field>
  );
}

function NotifyFields({ data, set, variables = [] }: { data: NotifyNodeData; set: Setter; variables?: FlowVariable[] }) {
  const target = data.target ?? "assignee";
  return (
    <>
      <div>
        <span className={labelCls}>Tell</span>
        <select
          className={inputClass}
          value={target}
          onChange={(e) => set({ target: e.target.value as NotifyNodeData["target"] })}
        >
          <option value="assignee">Whoever is assigned to the chat</option>
          <option value="managers">Managers and owners</option>
          <option value="department">A transfer team</option>
        </select>
      </div>
      {target === "department" && (
        <Field label="Transfer team" htmlFor="np-notify-dept">
          <input
            id="np-notify-dept"
            className={inputClass}
            value={data.departmentName ?? ""}
            onChange={(e) => set({ departmentName: e.target.value })}
            placeholder="e.g. Sales"
          />
        </Field>
      )}
      <Field label="Title" htmlFor="np-notify-title">
        <input
          id="np-notify-title"
          className={inputClass}
          value={data.title ?? ""}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="Hot lead waiting"
        />
      </Field>
      <Field label="Details" htmlFor="np-notify-body">
        <textarea
          id="np-notify-body"
          rows={3}
          className={cn(inputClass, "resize-y")}
          value={data.body ?? ""}
          onChange={(e) => set({ body: e.target.value })}
          placeholder="{{name}} asked about pricing"
        />
        <VariablePicker variables={variables} onInsert={(t) => set({ body: `${data.body ?? ""}${t}` })} />
      </Field>
    </>
  );
}

function AiFields({ data, set }: { data: AiNodeData; set: Setter }) {
  return (
    <>
      <Field label="AI instruction" htmlFor="np-prompt">
        <textarea id="np-prompt" rows={4} className={cn(inputClass, "resize-y")} value={data.prompt ?? ""} onChange={(e) => set({ prompt: e.target.value })} placeholder="Answer the customer's question using the knowledge base." />
      </Field>
      <Field label="Model" htmlFor="np-ai-model">
        <input id="np-ai-model" className={inputClass} value={data.model ?? ""} onChange={(e) => set({ model: e.target.value })} placeholder="Default customer model" />
      </Field>
      <Field label="Temperature" htmlFor="np-ai-temp">
        <input id="np-ai-temp" type="number" min={0} max={2} step={0.1} className={inputClass} value={data.temperature ?? 0.7} onChange={(e) => set({ temperature: Number(e.target.value) })} />
      </Field>
      <Field label="Save reply as" htmlFor="np-ai-saveas">
        <input id="np-ai-saveas" className={inputClass} value={data.saveAs ?? ""} onChange={(e) => set({ saveAs: e.target.value.replace(/[^\w]/g, "") })} placeholder="aiReply" />
      </Field>
    </>
  );
}

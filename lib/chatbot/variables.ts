import type { FlowDocument, FlowNode, NodeKind } from "./types";

/**
 * What a step can actually put in its fields.
 *
 * Two things were wrong with the old answer to this. It offered every variable anywhere
 * in the flow, including ones produced on a branch this step is not on — which will never
 * be set by the time it runs, so the message goes out with a blank where the name should
 * be. And it offered bare names with nothing to say where they came from, so an author
 * looking at `stream`, `city` and `token` had to remember which step wrote each one.
 *
 * So the list is walked backwards from the step being edited: only its own ancestors can
 * have run before it, and each name is labelled with the step that produces it.
 */

export interface FlowVariable {
  /** The name used between the braces. */
  name: string;
  /** The step that produces it, as the author named it. */
  from: string;
  /** Grouping for the picker: what always exists vs what this flow collects. */
  group: "Always available" | "From this flow";
  /** A short word on what it holds, where that is not obvious from the name. */
  hint?: string;
}

/** Present on every run, whatever the flow does. */
const BUILT_INS: FlowVariable[] = [
  { name: "contactName", from: "The customer", group: "Always available", hint: "Their name, or their number if we have no name" },
  { name: "contactPhone", from: "The customer", group: "Always available", hint: "Their WhatsApp number" },
  { name: "contactId", from: "The customer", group: "Always available", hint: "Their id in this workspace" },
];

/** What an event trigger hands the flow before the first step runs. */
const TRIGGER_EXTRAS: Record<string, { name: string; hint: string }[]> = {
  LEAD_CREATED: [
    { name: "leadId", hint: "The enquiry that started this flow" },
    { name: "leadTitle", hint: "Its title" },
    { name: "leadStage", hint: "The stage it opened in" },
  ],
  LEAD_STATUS_CHANGED: [
    { name: "leadId", hint: "The enquiry that moved" },
    { name: "leadTitle", hint: "Its title" },
    { name: "leadStage", hint: "The stage it moved to" },
  ],
  LEAD_CLOSED: [
    { name: "leadId", hint: "The enquiry that closed" },
    { name: "leadTitle", hint: "Its title" },
    { name: "leadStage", hint: "The stage it closed in" },
  ],
};

const STEP_FALLBACK_LABEL: Record<string, string> = {
  question: "Question",
  menu: "Menu",
  set_variable: "Set value",
  api: "API Call",
  ai: "AI Response",
  qualify_lead: "Score the lead",
  create_lead: "Create a lead",
  start: "Start Trigger",
};

function labelOf(node: FlowNode): string {
  const d = node.data as { label?: string };
  return d.label?.trim() || STEP_FALLBACK_LABEL[node.type] || node.type;
}

/** The names one step writes, with nothing about where it sits in the flow. */
function producedBy(node: FlowNode): { name: string; hint?: string }[] {
  const d = (node.data ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

  switch (node.type as NodeKind) {
    case "question":
      return str(d.variable) ? [{ name: str(d.variable), hint: "What they typed" }] : [];
    case "menu":
      return str(d.saveAs) ? [{ name: str(d.saveAs), hint: "The option they picked" }] : [];
    case "set_variable":
      return str(d.variable) ? [{ name: str(d.variable) }] : [];
    case "api": {
      // An API step usually keeps the whole answer now, so what it produces is the
      // response's own field names — remembered from the last test rather than guessed.
      const capture = str(d.capture) || (str(d.pick) ? "one" : "all");
      const prefix = str(d.saveAs);
      const named = (path: string) => (prefix ? `${prefix}.${path}` : path);

      if (capture === "one") {
        return prefix ? [{ name: prefix, hint: "What the call returned" }] : [];
      }

      const chosen = capture === "some" ? (Array.isArray(d.fields) ? d.fields as string[] : []) : null;
      const known = Array.isArray(d.responseFields) ? d.responseFields as string[] : [];
      const paths = (chosen ?? known).map((p) => String(p).trim()).filter(Boolean);

      if (paths.length === 0) {
        // Nothing has been tested yet, so the best that can honestly be offered is the
        // prefix if one was set.
        return prefix ? [{ name: prefix, hint: "Send a test on this step to list its fields" }] : [];
      }
      return paths.map((path) => ({ name: named(path), hint: "From the API's answer" }));
    }
    case "ai":
      return str(d.saveAs) ? [{ name: str(d.saveAs), hint: "What the AI wrote" }] : [];
    case "qualify_lead":
      return [
        { name: str(d.saveScoreAs) || "lead_score", hint: "0–100" },
        { name: str(d.saveLabelAs) || "lead_label", hint: "COLD / WARM / HOT / QUALIFIED" },
      ];
    case "create_lead":
      // Written by the step itself so a later one can refer to the enquiry it opened.
      return [{ name: "leadId", hint: "The enquiry this step opened" }];
    case "start": {
      const trigger = str(d.triggerType) || "KEYWORD";
      return TRIGGER_EXTRAS[trigger] ?? [];
    }
    default:
      return [];
  }
}

/** Every step that can run before `nodeId`, following the wires backwards. */
export function ancestorsOf(doc: FlowDocument, nodeId: string): FlowNode[] {
  const parents = new Map<string, string[]>();
  for (const e of doc.edges) {
    if (!e.source || !e.target) continue;
    const list = parents.get(e.target) ?? [];
    list.push(e.source);
    parents.set(e.target, list);
  }

  const seen = new Set<string>([nodeId]);
  const queue = [...(parents.get(nodeId) ?? [])];
  const out: FlowNode[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const node = doc.nodes.find((n) => n.id === id);
    if (node) out.push(node);
    for (const up of parents.get(id) ?? []) if (!seen.has(up)) queue.push(up);
  }
  return out;
}

/**
 * What the step being edited may refer to.
 *
 * With no step given — nothing selected — everything the flow produces is listed, because
 * there is no position to judge against and a shorter list would just be wrong.
 */
export function variablesFor(doc: FlowDocument, nodeId?: string | null): FlowVariable[] {
  const sources = nodeId
    ? ancestorsOf(doc, nodeId)
    : doc.nodes;

  const out: FlowVariable[] = [...BUILT_INS];
  const taken = new Set(out.map((v) => v.name));

  // Nearest first: an author looking for "the answer I just collected" should find it at
  // the top rather than below everything the flow has ever written.
  for (const node of [...sources].reverse()) {
    for (const { name, hint } of producedBy(node)) {
      if (!name || taken.has(name)) continue;
      taken.add(name);
      out.push({ name, from: labelOf(node), group: "From this flow", ...(hint ? { hint } : {}) });
    }
  }
  return out;
}

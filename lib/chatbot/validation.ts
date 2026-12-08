import type { FlowDocument, FlowNode } from "./types";

// ─────────────────────────────────────────────────────────────────────────────
// Flow validation — run both server-side (POST /api/chatbot/flows/[id]/validate,
// enforced before publishing) and client-side (the builder's Publish gate). Pure
// and framework-free.
// ─────────────────────────────────────────────────────────────────────────────

export type ValidationSeverity = "error" | "warning";

export interface ValidationIssue {
  code:
    | "missing_start"
    | "multiple_starts"
    | "orphan_node"
    | "unreachable_node"
    | "cycle"
    | "invalid_api"
    | "empty_message"
    | "message_asks_a_question"
    | "empty_template"
    | "question_no_variable"
    | "set_variable_incomplete"
    | "duplicate_variable"
    | "condition_no_routes"
    | "menu_no_options"
    | "menu_option_no_label"
    | "menu_duplicate_labels"
    | "menu_too_many_options"
    | "menu_option_unwired"
    | "menu_no_prompt"
    | "menu_no_name"
    | "dead_end"
    | "tag_no_tags"
    | "stage_not_chosen"
    | "notify_no_department"
    | "notify_no_title"
    | "start_no_keywords"
    | "empty_flow";
  severity: ValidationSeverity;
  message: string;
  nodeId?: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

function isValidUrl(url?: string): boolean {
  if (!url || !url.trim()) return false;
  try {
    const u = new URL(url.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function outgoing(edges: FlowDocument["edges"], nodeId: string) {
  return edges.filter((e) => e.source === nodeId);
}

function incoming(edges: FlowDocument["edges"], nodeId: string) {
  return edges.filter((e) => e.target === nodeId);
}

/** Reachable set from the start node, following edges forward. */
function reachableFrom(doc: FlowDocument, startId: string): Set<string> {
  const adj = new Map<string, string[]>();
  for (const e of doc.edges) {
    const list = adj.get(e.source) ?? [];
    list.push(e.target);
    adj.set(e.source, list);
  }
  const seen = new Set<string>();
  const stack = [startId];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const next of adj.get(id) ?? []) if (!seen.has(next)) stack.push(next);
  }
  return seen;
}

/** Detect a directed cycle via DFS colouring. */
function hasCycle(doc: FlowDocument): boolean {
  const adj = new Map<string, string[]>();
  for (const e of doc.edges) {
    const list = adj.get(e.source) ?? [];
    list.push(e.target);
    adj.set(e.source, list);
  }
  const WHITE = 0, GREY = 1, BLACK = 2;
  const color = new Map<string, number>();
  for (const n of doc.nodes) color.set(n.id, WHITE);

  const visit = (id: string): boolean => {
    color.set(id, GREY);
    for (const next of adj.get(id) ?? []) {
      const c = color.get(next) ?? WHITE;
      if (c === GREY) return true;
      if (c === WHITE && visit(next)) return true;
    }
    color.set(id, BLACK);
    return false;
  };

  for (const n of doc.nodes) {
    if ((color.get(n.id) ?? WHITE) === WHITE && visit(n.id)) return true;
  }
  return false;
}

function messageIsEmpty(node: FlowNode): boolean {
  const d = node.data as { text?: string; mediaUrl?: string };
  return !d.text?.trim() && !d.mediaUrl?.trim();
}

/**
 * Does this text read like it is asking the customer for something?
 *
 * The trap it exists for: a question typed into a Message step. A Message sends and moves
 * straight on — it never waits for a reply and has nowhere to put one — so "Whats your
 * NEET Score?" was asked of every customer and the answer thrown away every time, while
 * the flow validated, published and ran without a word about it.
 *
 * Deliberately narrow, and only ever a warning: "Thanks — any questions?" belongs in a
 * Message step, so a question mark alone cannot prove anything is wrong.
 */
export function looksLikeAQuestion(text?: string): boolean {
  const t = (text ?? "").trim();
  if (!t) return false;
  if (/\?\s*$/.test(t)) return true;
  return /^(what|which|who|whose|where|when|why|how|do you|did you|are you|can you|could you|please (?:send|share|tell|give|enter|type)|kya|kaun|kahan|kab|kitna|kitne|kitni|aapka|aapki|apna|apni|batao|bataiye|bhejiye)\b/i.test(t);
}

/** Said the same way by both validators and by the step's own panel. */
export const MESSAGE_ASKS_HINT =
  "reads like a question, but a Message step does not wait for a reply or keep one. Use a Question step if you want to save the answer.";

export function validateFlow(doc: FlowDocument): ValidationResult {
  const issues: ValidationIssue[] = [];
  const variableOwners = new Map<string, string>();

  if (doc.nodes.length === 0) {
    return { valid: false, issues: [{ code: "empty_flow", severity: "error", message: "The flow has no nodes." }] };
  }

  const starts = doc.nodes.filter((n) => n.type === "start");
  if (starts.length === 0) {
    issues.push({ code: "missing_start", severity: "error", message: "Add a Start Trigger node — the flow has no entry point." });
  }
  if (starts.length > 1) {
    for (const s of starts.slice(1)) {
      issues.push({ code: "multiple_starts", severity: "error", message: "Only one Start Trigger is allowed.", nodeId: s.id });
    }
  }

  // Reachability (only meaningful with exactly one start).
  const reachable = starts.length === 1 ? reachableFrom(doc, starts[0].id) : new Set<string>();

  for (const node of doc.nodes) {
    // Orphan: non-start with no incoming edge.
    if (node.type !== "start" && incoming(doc.edges, node.id).length === 0) {
      issues.push({ code: "orphan_node", severity: "error", message: `"${labelOf(node)}" has no incoming connection.`, nodeId: node.id });
    }

    // Unreachable from start.
    if (starts.length === 1 && node.type !== "start" && !reachable.has(node.id)) {
      issues.push({ code: "unreachable_node", severity: "warning", message: `"${labelOf(node)}" can't be reached from the Start Trigger.`, nodeId: node.id });
    }

    // Dead end: non-end node with no outgoing edge.
    if (node.type !== "end" && node.type !== "handoff" && outgoing(doc.edges, node.id).length === 0) {
      issues.push({ code: "dead_end", severity: "warning", message: `"${labelOf(node)}" has no outgoing connection.`, nodeId: node.id });
    }

    // Per-kind content checks.
    if (node.type === "message" && messageIsEmpty(node)) {
      issues.push({ code: "empty_message", severity: "error", message: `Message "${labelOf(node)}" has no text or media.`, nodeId: node.id });
    }
    if (node.type === "message" && looksLikeAQuestion((node.data as { text?: string }).text)) {
      issues.push({
        code: "message_asks_a_question",
        severity: "warning",
        message: `"${labelOf(node)}" ${MESSAGE_ASKS_HINT}`,
        nodeId: node.id,
      });
    }
    if (node.type === "question") {
      const d = node.data as { variable?: string };
      if (!d.variable?.trim()) {
        // A warning, not a blocker. A question with no name still asks, still waits for
        // the reply and still moves on — the answer is simply not kept, which is a
        // legitimate thing to want and not a reason to refuse to publish a whole flow.
        // It was an error, and an author who did not need three of their answers could
        // not publish at all.
        issues.push({ code: "question_no_variable", severity: "warning", message: `Question "${labelOf(node)}" does not save the answer, so it is used once and then forgotten.`, nodeId: node.id });
      } else {
        const variable = d.variable.trim();
        if (variableOwners.has(variable)) {
          issues.push({ code: "duplicate_variable", severity: "error", message: `Variable "${variable}" is used by more than one question.`, nodeId: node.id });
        } else {
          variableOwners.set(variable, node.id);
        }
      }
    }
    // The blocks that change a record rather than say something. Each does nothing at all
    // when its one setting is blank, and does it silently — the flow runs on and the
    // author has no way of knowing the step was skipped.
    if (node.type === "tag") {
      const d = node.data as { tags?: string[] };
      if (!(d.tags ?? []).filter(Boolean).length) {
        issues.push({ code: "tag_no_tags", severity: "error", message: `"${labelOf(node)}" has no tags, so it would do nothing.`, nodeId: node.id });
      }
    }
    if (node.type === "lead_stage") {
      const d = node.data as { stageName?: string };
      if (!d.stageName?.trim()) {
        issues.push({ code: "stage_not_chosen", severity: "error", message: `"${labelOf(node)}" has no stage chosen, so the lead would not move.`, nodeId: node.id });
      }
    }
    if (node.type === "notify") {
      const d = node.data as { target?: string; departmentName?: string; title?: string };
      if (d.target === "department" && !d.departmentName?.trim()) {
        issues.push({ code: "notify_no_department", severity: "error", message: `"${labelOf(node)}" sends to a department but none is named.`, nodeId: node.id });
      }
      if (!d.title?.trim()) {
        issues.push({ code: "notify_no_title", severity: "warning", message: `"${labelOf(node)}" has no title, so the notification falls back to a generic one.`, nodeId: node.id });
      }
    }

    // A keyword trigger with no keywords can never fire, which looks like a flow that is
    // published and simply ignored.
    if (node.type === "start") {
      const d = node.data as { triggerType?: string; keywords?: string[] };
      if ((d.triggerType ?? "KEYWORD") === "KEYWORD" && !(d.keywords ?? []).filter(Boolean).length) {
        issues.push({ code: "start_no_keywords", severity: "error", message: "The trigger is set to keyword match but no keywords are listed, so this flow can never start.", nodeId: node.id });
      }
    }

    if (node.type === "condition") {
      const d = node.data as { routes?: unknown[] };
      if (!Array.isArray(d.routes) || d.routes.length === 0) {
        issues.push({ code: "condition_no_routes", severity: "error", message: `Condition "${labelOf(node)}" has no routes.`, nodeId: node.id });
      }
    }
    if (node.type === "menu") {
      const d = node.data as {
        prompt?: string;
        saveAs?: string;
        options?: { id?: string; label?: string }[];
        showBack?: boolean;
        showHome?: boolean;
        showAgent?: boolean;
      };
      const options = (d.options ?? []).filter((o) => o?.id);

      if (options.length === 0) {
        issues.push({ code: "menu_no_options", severity: "error", message: `Menu "${labelOf(node)}" has no options.`, nodeId: node.id });
      }
      if (!d.saveAs?.trim()) {
        // A warning, not an error: a menu that only branches is a legitimate menu. But
        // the answer is thrown away, and that is worth saying on the card.
        issues.push({ code: "menu_no_name", severity: "warning", message: `Menu "${labelOf(node)}" does not save what the customer picked, so the answer is used once and thrown away.`, nodeId: node.id });
      }
      if (!d.prompt?.trim()) {
        // A warning, not an error. The menu still sends with a default prompt —
        // it just says nothing about what the customer is choosing between.
        issues.push({ code: "menu_no_prompt", severity: "warning", message: `Menu "${labelOf(node)}" has no prompt, so customers will not know what they are picking.`, nodeId: node.id });
      }

      const unlabelled = options.filter((o) => !o.label?.trim());
      if (unlabelled.length > 0) {
        issues.push({ code: "menu_option_no_label", severity: "error", message: `Menu "${labelOf(node)}" has ${unlabelled.length} option(s) with no label.`, nodeId: node.id });
      }

      // Two rows reading the same thing cannot be told apart by a customer, and
      // a typed reply matching the label would pick whichever came first.
      const seen = new Set<string>();
      const duplicate = options.some((o) => {
        const key = (o.label ?? "").trim().toLowerCase();
        if (!key) return false;
        if (seen.has(key)) return true;
        seen.add(key);
        return false;
      });
      if (duplicate) {
        issues.push({ code: "menu_duplicate_labels", severity: "error", message: `Menu "${labelOf(node)}" has two options with the same label.`, nodeId: node.id });
      }

      // WhatsApp caps a list at ten rows, and the navigation rows occupy slots
      // the author did not add by hand.
      const nav = (d.showBack ? 1 : 0) + (d.showHome ? 1 : 0) + (d.showAgent ? 1 : 0);
      if (options.length + nav > 10) {
        issues.push({ code: "menu_too_many_options", severity: "error", message: `Menu "${labelOf(node)}" has ${options.length + nav} rows including the ways out. WhatsApp sends at most 10.`, nodeId: node.id });
      }

      // Each option id is an edge handle; one with no edge silently falls through
      // to whatever the node's default output is, which is rarely intended.
      const wired = new Set(outgoing(doc.edges, node.id).map((e) => e.sourceHandle));
      const unwired = options.filter((o) => !wired.has(o.id!));
      if (unwired.length > 0 && wired.size > 0) {
        issues.push({
          code: "menu_option_unwired",
          severity: "warning",
          message: `Menu "${labelOf(node)}": ${unwired.map((o) => o.label).join(", ")} lead nowhere.`,
          nodeId: node.id,
        });
      }
    }
    if (node.type === "template") {
      const d = node.data as { templateName?: string };
      if (!d.templateName?.trim()) {
        issues.push({ code: "empty_template", severity: "error", message: `Send Template "${labelOf(node)}" needs a template name.`, nodeId: node.id });
      }
    }
    if (node.type === "set_variable") {
      const d = node.data as { variable?: string };
      if (!d.variable?.trim()) {
        issues.push({ code: "set_variable_incomplete", severity: "error", message: `Set Variable "${labelOf(node)}" needs a variable name.`, nodeId: node.id });
      }
    }
    if (node.type === "api") {
      const d = node.data as { url?: string };
      if (!isValidUrl(d.url)) {
        issues.push({ code: "invalid_api", severity: "error", message: `API Call "${labelOf(node)}" needs a valid http(s) URL.`, nodeId: node.id });
      }
    }
  }

  if (hasCycle(doc)) {
    issues.push({ code: "cycle", severity: "error", message: "The flow contains a loop — remove the cyclic connection." });
  }

  const valid = !issues.some((i) => i.severity === "error");
  return { valid, issues };
}

function labelOf(node: FlowNode): string {
  const d = node.data as { label?: string };
  return d.label?.trim() || node.type;
}

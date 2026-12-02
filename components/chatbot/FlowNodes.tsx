"use client";

import { memo } from "react";
import { TriangleAlert } from "lucide-react";
import { Handle, NodeResizer, Position, type NodeProps, type NodeTypes } from "@xyflow/react";
import { cn } from "@/lib/utils";
import {
  NODE_META,
  type NodeKind,
  type MessageNodeData,
  type QuestionNodeData,
  type MenuNodeData,
  type ConditionNodeData,
  type ApiNodeData,
  type DelayNodeData,
  type TemplateNodeData,
  type SetVariableNodeData,
  type HandoffNodeData,
  type QualifyLeadNodeData,
  type TagNodeData,
  type LeadStageNodeData,
  type NotifyNodeData,
  type AiNodeData,
  type CreateLeadNodeData,
} from "@/lib/chatbot/types";
import { NODE_ICON } from "./nodeMeta";
import { useNodeIssues } from "./FlowIssues";
import { NAV_AGENT, NAV_BACK, NAV_HOME } from "@/lib/chatbot/menu";

const handleClass = "h-2.5! w-2.5! border-2! border-white! bg-slate-400!";

function NodeShell({
  kind,
  nodeId,
  title,
  children,
  selected,
  width,
  height,
  resizable = true,
}: {
  kind: NodeKind;
  /** Which step this is, so it can show its own problems. */
  nodeId?: string;
  title: string;
  children?: React.ReactNode;
  selected?: boolean;
  width?: number | null;
  height?: number | null;
  resizable?: boolean;
}) {
  const meta = NODE_META[kind];
  const Icon = NODE_ICON[kind];
  // A step that is not finished says so on the card, as it is built, rather than waiting
  // for someone to press Validate and read a list on the far side of the screen.
  const { worst, flashing, inspecting, ran, did, stoppedHere } = useNodeIssues(nodeId);
  const isError = worst?.severity === "error";
  return (
    <div
      className={cn(
        "min-h-28 min-w-56 rounded-xl border bg-white shadow-md transition",
        selected ? "border-emerald-500 ring-2 ring-emerald-500/30"
          : stoppedHere ? "border-sky-400 ring-2 ring-sky-100"
          : ran ? "border-emerald-400"
          : isError ? "border-rose-300"
          : worst ? "border-amber-300"
          : "border-slate-200",
        // Dimmed rather than hidden: a step the run never reached is still part of the
        // flow, and the path is only legible if the rest recedes.
        inspecting && !ran && !stoppedHere && "opacity-45",
        flashing && "animate-wa-node-flash",
      )}
      style={{ width: width ?? 224, height: height ?? undefined }}
    >
      {resizable && (
        <NodeResizer isVisible={!!selected} minWidth={224} minHeight={112} handleClassName="border-emerald-500!" lineClassName="border-emerald-500!" />
      )}
      <div className={cn("flex items-center gap-2 rounded-t-xl px-3 py-2", meta.accent)}>
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate text-xs font-semibold uppercase tracking-wide">{meta.label}</span>
      </div>
      <div className="px-3 py-2.5">
        <p className="truncate text-sm font-medium text-slate-900">{title}</p>
        {children}
        {/* What this step did on the run being inspected, on the step itself. */}
        {did && (
          <p className="mt-1.5 line-clamp-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] leading-snug text-emerald-800">
            {did}
          </p>
        )}
        {stoppedHere && !did && (
          <p className="mt-1.5 rounded bg-sky-50 px-1.5 py-0.5 text-[11px] text-sky-800">
            The run stopped here
          </p>
        )}
        {worst && !inspecting && (
          <p className={cn(
            "mt-1.5 flex items-start gap-1 text-[11px] leading-snug",
            isError ? "text-rose-600" : "text-amber-600",
          )}>
            <TriangleAlert className="mt-px h-3 w-3 shrink-0" aria-hidden />
            <span className="line-clamp-2">{worst.message}</span>
          </p>
        )}
      </div>
    </div>
  );
}

function summary(text?: string, fallback = "Not configured") {
  const t = text?.trim();
  return (
    <p className={cn("mt-0.5 line-clamp-2 text-xs", t ? "text-slate-500" : "italic text-slate-400")}>
      {t || fallback}
    </p>
  );
}

const TRIGGER_HINT: Record<string, string> = {
  KEYWORD: "Keyword match",
  INBOUND: "Any inbound message",
  FIRST_MESSAGE: "First message from contact",
  CONTACT_CREATED: "Contact created",
  LEAD_CREATED: "Lead created",
  LEAD_STATUS_CHANGED: "Lead status changed",
  LEAD_CLOSED: "Lead closed",
  WEBHOOK: "Custom webhook",
};

const StartNode = memo(({ id, data, selected }: NodeProps) => {
  const d = data as { label?: string; triggerType?: string };
  const hint = TRIGGER_HINT[d.triggerType ?? "KEYWORD"] ?? "Keyword match";
  return (
    <NodeShell kind="start" nodeId={id} title={d.label || "Start"} selected={selected} resizable={false}>
      {summary(hint, "")}
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
StartNode.displayName = "StartNode";

const MessageNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as MessageNodeData;
  return (
    <NodeShell kind="message" nodeId={id} title={d.label || "Message"} selected={selected} width={width} height={height}>
      {summary(d.text || (d.mediaUrl ? `Media: ${d.mediaType ?? "file"}` : undefined))}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
MessageNode.displayName = "MessageNode";

const QuestionNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as QuestionNodeData;
  return (
    <NodeShell kind="question" nodeId={id} title={d.label || "Question"} selected={selected} width={width} height={height}>
      {summary(d.question)}
      {d.variable ? (
        <p className="mt-1 inline-block rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-700">
          → {`{{${d.variable}}}`}
        </p>
      ) : null}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
QuestionNode.displayName = "QuestionNode";

const ConditionNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as ConditionNodeData;
  const routes = d.routes ?? [];
  const outputs = [...routes.map((r) => ({ id: r.id, label: r.label || r.variable || "route" })), { id: "else", label: "else" }];
  // Derived for the same reason as the menu's: NodeResizer fixes the height on
  // mount at whatever minHeight says, so a constant meant a fifth route painted
  // itself outside the card.
  const minHeight = Math.max(128, 96 + outputs.length * 24);
  // As with the menu: the route handles sit at measured offsets, so this card shows its
  // state in the frame rather than in a line of its own.
  const { worst, flashing, inspecting, ran, did, stoppedHere } = useNodeIssues(id);
  const isError = worst?.severity === "error";
  return (
    <div
      title={did ?? worst?.message}
      className={cn(
        "min-w-56 rounded-xl border bg-white shadow-md transition",
        selected ? "border-emerald-500 ring-2 ring-emerald-500/30"
          : stoppedHere ? "border-sky-400 ring-2 ring-sky-100"
          : ran ? "border-emerald-400"
          : isError ? "border-rose-300"
          : worst ? "border-amber-300"
          : "border-slate-200",
        inspecting && !ran && !stoppedHere && "opacity-45",
        flashing && "animate-wa-node-flash",
      )}
      style={{ width: width ?? 224, height: height ?? undefined, minHeight }}
    >
      <NodeResizer isVisible={!!selected} minWidth={224} minHeight={minHeight} handleClassName="border-emerald-500!" lineClassName="border-emerald-500!" />
      <div className={cn("flex items-center gap-2 rounded-t-xl px-3 py-2", NODE_META.condition.accent)}>
        <NODEIconCondition />
        <span className="truncate text-xs font-semibold uppercase tracking-wide">Condition</span>
      </div>
      <div className="px-3 py-2.5">
        <p className="truncate text-sm font-medium text-slate-900">{d.label || "Condition"}</p>
        <ul className="mt-1.5 space-y-1">
          {outputs.map((o) => (
            <li key={o.id} className="truncate rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
              {o.label}
            </li>
          ))}
        </ul>
      </div>
      <Handle type="target" position={Position.Left} className={handleClass} />
      {outputs.map((o, i) => (
        <Handle
          key={o.id}
          id={o.id}
          type="source"
          position={Position.Right}
          className={handleClass}
          style={{ top: `${((i + 1) / (outputs.length + 1)) * 100}%` }}
        />
      ))}
    </div>
  );
});
ConditionNode.displayName = "ConditionNode";

function NODEIconCondition() {
  const Icon = NODE_ICON.condition;
  return <Icon className="h-4 w-4 shrink-0" />;
}

const TemplateNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as TemplateNodeData;
  return (
    <NodeShell kind="template" nodeId={id} title={d.label || "Send Template"} selected={selected} width={width} height={height}>
      {summary(d.templateName ? `${d.templateName} (${d.language ?? "en"})` : undefined, "No template set")}
      {(d.bodyVars?.length ?? 0) > 0 && (
        <p className="mt-1 text-[11px] text-slate-400">{d.bodyVars!.length} variable{d.bodyVars!.length > 1 ? "s" : ""}</p>
      )}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
TemplateNode.displayName = "TemplateNode";

const SetVariableNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as SetVariableNodeData;
  return (
    <NodeShell kind="set_variable" nodeId={id} title={d.label || "Set Variable"} selected={selected} width={width} height={height}>
      {summary(d.variable ? `{{${d.variable}}} = ${d.value || "…"}` : undefined, "Not configured")}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
SetVariableNode.displayName = "SetVariableNode";

const ApiNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as ApiNodeData;
  return (
    <NodeShell kind="api" nodeId={id} title={d.label || "API Call"} selected={selected} width={width} height={height}>
      {summary(d.url ? `${d.method ?? "GET"} ${d.url}` : undefined, "No URL set")}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
ApiNode.displayName = "ApiNode";

const DelayNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as DelayNodeData;
  return (
    <NodeShell kind="delay" nodeId={id} title={d.label || "Delay"} selected={selected} width={width} height={height}>
      {summary(d.seconds ? `Wait ${d.seconds}s` : undefined, "No delay set")}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
DelayNode.displayName = "DelayNode";

const HandoffNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as HandoffNodeData;
  return (
    <NodeShell kind="handoff" nodeId={id} title={d.label || "Transfer to human"} selected={selected} width={width} height={height}>
      {summary(d.team || d.department ? `To: ${d.team ?? d.department}${d.queue ? ` / ${d.queue}` : ""}` : "Assign to a human agent")}
      <Handle type="target" position={Position.Left} className={handleClass} />
    </NodeShell>
  );
});
HandoffNode.displayName = "HandoffNode";

const CreateLeadNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as CreateLeadNodeData;
  const where = d.stageName?.trim() ? `Into ${d.stageName.trim()}` : "Into the first stage";
  return (
    <NodeShell kind="create_lead" nodeId={id} title={d.label || "Create a lead"} selected={selected} width={width} height={height}>
      {summary(`${where}${d.skipIfOpen ? ", unless one is already open" : ""}`)}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
CreateLeadNode.displayName = "CreateLeadNode";

const QualifyLeadNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as QualifyLeadNodeData;
  return (
    <NodeShell kind="qualify_lead" nodeId={id} title={d.label || "Score the lead"} selected={selected} width={width} height={height}>
      {summary(`Into {{${d.saveScoreAs || "lead_score"}}} and {{${d.saveLabelAs || "lead_label"}}}`)}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
QualifyLeadNode.displayName = "QualifyLeadNode";

const TagNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as TagNodeData;
  const tags = d.tags ?? [];
  return (
    <NodeShell kind="tag" nodeId={id} title={d.label || "Tag contact"} selected={selected} width={width} height={height}>
      {summary(tags.length ? `${d.action === "remove" ? "Remove" : "Add"}: ${tags.join(", ")}` : "No tags chosen")}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
TagNode.displayName = "TagNode";

const LeadStageNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as LeadStageNodeData;
  return (
    <NodeShell kind="lead_stage" nodeId={id} title={d.label || "Move lead stage"} selected={selected} width={width} height={height}>
      {summary(d.stageName ? `To: ${d.stageName}` : "No stage chosen")}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
LeadStageNode.displayName = "LeadStageNode";

const NotifyNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as NotifyNodeData;
  const who = d.target === "managers" ? "Managers"
    : d.target === "department" ? (d.departmentName || "A transfer team")
    : "Whoever is assigned";
  return (
    <NodeShell kind="notify" nodeId={id} title={d.label || "Notify the team"} selected={selected} width={width} height={height}>
      {summary(who)}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
NotifyNode.displayName = "NotifyNode";

const AiNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as AiNodeData;
  return (
    <NodeShell kind="ai" nodeId={id} title={d.label || "AI Response"} selected={selected} width={width} height={height}>
      {summary(d.prompt)}
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </NodeShell>
  );
});
AiNode.displayName = "AiNode";

const EndNode = memo(({ id, data, selected }: NodeProps) => {
  const d = data as { label?: string };
  return (
    <NodeShell kind="end" nodeId={id} title={d.label || "End"} selected={selected} resizable={false}>
      {summary("Flow ends here", "")}
      <Handle type="target" position={Position.Left} className={handleClass} />
    </NodeShell>
  );
});
EndNode.displayName = "EndNode";


/**
 * A menu node draws one output handle per option — the IVR branch points.
 *
 * Handle ids are the option ids, which is what lets the engine follow a tap
 * straight to an edge. Renaming an option label must therefore never move a
 * wire, and it does not.
 *
 * The layout is measured rather than proportional. NodeResizer fixes a node's
 * height on mount at whatever `minHeight` says, so a card sized for three rows
 * painted its fourth and fifth outside itself the moment you added the ways out.
 * The height is now derived from the row count, and each handle is placed at the
 * exact centre of the row it belongs to — so the dot you drag from is always
 * beside the option it branches on, at any card size.
 */

/** Layout constants, in px. Shared by the height calculation and the handles. */
const MENU_HEADER_H = 36;
const MENU_BODY_PAD = 10;
const MENU_LABEL_H = 20;
const MENU_PROMPT_H = 32;
const MENU_LIST_GAP = 6;
const MENU_ROW_H = 20;
const MENU_ROW_GAP = 4;
const MENU_ROW_PITCH = MENU_ROW_H + MENU_ROW_GAP;
/** Distance from the top of the card to the middle of the first row. */
const MENU_FIRST_ROW_MID =
  MENU_HEADER_H + MENU_BODY_PAD + MENU_LABEL_H + MENU_PROMPT_H + MENU_LIST_GAP + MENU_ROW_H / 2;

const MenuNode = memo(({ id, data, selected, width, height }: NodeProps) => {
  const d = data as MenuNodeData;
  const options = (d.options ?? []).filter((o) => o.id);

  // Rows that branch, in the order they are drawn. The no-match row appears only
  // when the author chose to route it, because a handle with no meaning behind
  // it is a wire waiting to be attached to nothing.
  const branching = [
    ...options.map((o) => ({ id: o.id, label: o.label || "Option" })),
    ...(d.fallback === "branch" ? [{ id: "no_match", label: "No match" }] : []),
  ];

  // Ways out are drawn but get no handle: the engine resolves them (pop the
  // stack, restart, hand off) rather than following an edge the author wired.
  const nav: { id: string; label: string }[] = [];
  if (d.showBack) nav.push({ id: NAV_BACK, label: d.backLabel || "◀ Back" });
  if (d.showHome) nav.push({ id: NAV_HOME, label: d.homeLabel || "🏠 Main menu" });
  if (d.showAgent) nav.push({ id: NAV_AGENT, label: d.agentLabel || "💬 Talk to a person" });

  const rowCount = branching.length + nav.length;
  const minHeight = MENU_FIRST_ROW_MID + MENU_ROW_H / 2 + Math.max(0, rowCount - 1) * MENU_ROW_PITCH + MENU_BODY_PAD;

  // Every handle on this card sits at a measured offset, so the state goes in the frame
  // and in the prompt line that is already there rather than in a line of its own.
  const { worst, flashing, inspecting, ran, did, stoppedHere } = useNodeIssues(id);
  const isError = worst?.severity === "error";

  return (
    <div
      title={did ?? worst?.message}
      className={cn(
        "relative min-w-56 rounded-xl border bg-white shadow-md transition",
        selected ? "border-emerald-500 ring-2 ring-emerald-500/30"
          : stoppedHere ? "border-sky-400 ring-2 ring-sky-100"
          : ran ? "border-emerald-400"
          : isError ? "border-rose-300"
          : worst ? "border-amber-300"
          : "border-slate-200",
        inspecting && !ran && !stoppedHere && "opacity-45",
        flashing && "animate-wa-node-flash",
      )}
      style={{ width: width ?? 240, height: height ?? undefined, minHeight }}
    >
      <NodeResizer
        isVisible={!!selected}
        minWidth={240}
        // Derived, not a constant: a menu that has grown must not be shrinkable
        // back into clipping its own options.
        minHeight={minHeight}
        handleClassName="border-emerald-500!"
        lineClassName="border-emerald-500!"
      />

      {/* The clip lives on an inner wrapper so a manually shrunk card cuts its
          content cleanly — while the handles, which sit outside the card edge,
          stay visible. */}
      <div className="h-full overflow-hidden rounded-xl">
        <div
          className={cn("flex items-center gap-2 px-3", NODE_META.menu.accent)}
          style={{ height: MENU_HEADER_H }}
        >
          <NODEIconMenu />
          <span className="truncate text-xs font-semibold uppercase tracking-wide">Menu</span>
        </div>

        <div className="px-3" style={{ paddingTop: MENU_BODY_PAD, paddingBottom: MENU_BODY_PAD }}>
          <p
            className="truncate text-sm font-medium leading-5 text-slate-900"
            style={{ height: MENU_LABEL_H }}
          >
            {d.label || "Menu"}
          </p>
          {/* Fixed height whether or not there is a prompt, so the first row —
              and therefore every handle — sits at the same offset either way. */}
          <p
            className={cn(
              "line-clamp-2 overflow-hidden text-[11px] leading-4",
              d.prompt ? "text-slate-500" : "italic text-amber-600",
            )}
            style={{ height: MENU_PROMPT_H }}
          >
            {d.prompt || "No prompt — customers will not know what they are picking"}
          </p>

          <ul style={{ marginTop: MENU_LIST_GAP }}>
            {branching.map((o, i) => (
              <li
                key={o.id}
                className="truncate rounded bg-fuchsia-50 px-1.5 text-[11px] font-medium leading-5 text-fuchsia-800"
                style={{ height: MENU_ROW_H, marginTop: i === 0 ? 0 : MENU_ROW_GAP }}
              >
                {o.label}
              </li>
            ))}
            {nav.map((o, i) => (
              <li
                key={o.id}
                className="truncate rounded bg-slate-50 px-1.5 text-[11px] leading-5 text-slate-500"
                style={{
                  height: MENU_ROW_H,
                  marginTop: branching.length === 0 && i === 0 ? 0 : MENU_ROW_GAP,
                }}
              >
                {o.label}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Handle type="target" position={Position.Left} className={handleClass} />
      {branching.map((o, i) => (
        <Handle
          key={o.id}
          id={o.id}
          type="source"
          position={Position.Right}
          className={handleClass}
          // Pinned to its row rather than spread evenly down the card, so the dot
          // you drag from is unmistakably the option beside it.
          style={{ top: MENU_FIRST_ROW_MID + i * MENU_ROW_PITCH, transform: "translateY(-50%)" }}
        />
      ))}
    </div>
  );
});
MenuNode.displayName = "MenuNode";

function NODEIconMenu() {
  const Icon = NODE_ICON.menu;
  return <Icon className="h-4 w-4 shrink-0" />;
}

/** Stable nodeTypes map — defined at module scope so React Flow never re-registers. */
export const nodeTypes: NodeTypes = {
  start: StartNode,
  message: MessageNode,
  template: TemplateNode,
  question: QuestionNode,
  menu: MenuNode,
  condition: ConditionNode,
  api: ApiNode,
  delay: DelayNode,
  set_variable: SetVariableNode,
  handoff: HandoffNode,
  create_lead: CreateLeadNode,
  qualify_lead: QualifyLeadNode,
  tag: TagNode,
  lead_stage: LeadStageNode,
  notify: NotifyNode,
  ai: AiNode,
  end: EndNode,
};

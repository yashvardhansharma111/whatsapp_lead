"use client";

/**
 * Which step each problem belongs to, shared with the canvas.
 *
 * The errors used to arrive as a list at the side of the screen, naming steps by their
 * label and leaving the author to find them among a dozen cards. The same list is now
 * also handed to the cards themselves, so a step says what is wrong with it while it is
 * being built, and clicking a row in the list walks the canvas over to it.
 *
 * Passed as context rather than folded into each node's `data`, because `data` is what
 * gets saved: a warning written in there would count as an edit and autosave it.
 */

import { createContext, useContext } from "react";
import type { ValidationIssue } from "@/lib/chatbot/validation";

export interface FlowIssueState {
  /** Issues keyed by the step they belong to. */
  byNode: Record<string, ValidationIssue[]>;
  /** The step the author has just been sent to, highlighted until it settles. */
  flashId: string | null;
}

const FlowIssuesContext = createContext<FlowIssueState>({ byNode: {}, flashId: null });

export const FlowIssuesProvider = FlowIssuesContext.Provider;

/** Group issues by node, for the provider. Issues with no node stay out of it. */
export function issuesByNode(issues: ValidationIssue[]): Record<string, ValidationIssue[]> {
  const out: Record<string, ValidationIssue[]> = {};
  for (const issue of issues) {
    if (!issue.nodeId) continue;
    (out[issue.nodeId] ??= []).push(issue);
  }
  return out;
}

export function useNodeIssues(nodeId?: string) {
  const { byNode, flashId } = useContext(FlowIssuesContext);
  const issues = (nodeId && byNode[nodeId]) || [];
  return {
    issues,
    /** An error outranks a warning: it is the one that stops the flow going live. */
    worst: issues.find((i) => i.severity === "error") ?? issues[0] ?? null,
    flashing: Boolean(nodeId) && flashId === nodeId,
  };
}

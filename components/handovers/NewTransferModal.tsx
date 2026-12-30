"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { Avatar, Button, Field, Modal, SkeletonRows, inputClass } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useAssignableAgents } from "@/hooks/useAgents";
import { useDepartments, useRequestHandover } from "@/hooks/useHandovers";
import { cn } from "@/lib/utils";
import { displayPhone } from "@/lib/phone";

type Chat = {
  id: string;
  contact: { name: string | null; phone: string } | null;
  assignedTo?: { name: string | null } | null;
};

const chatName = (c: Chat) =>
  c.contact?.name?.trim() || (c.contact?.phone ? displayPhone(c.contact.phone) : "Unknown contact");

/** Passing a chat to a colleague or a team by hand, instead of waiting for the AI to do it. */
export function NewTransferModal({ onClose }: { onClose: () => void }) {
  const { showToast } = useToast();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [chat, setChat] = useState<Chat | null>(null);
  // "user:<id>" or "team:<id>": one choice, because a transfer goes to one place.
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  const { data: chats = [], isLoading, isError } = useQuery<Chat[]>({
    queryKey: ["conversations", "transfer-picker", search],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: "8" });
      if (search) params.set("search", search);
      const res = await fetch(`/api/conversations?${params}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Couldn't load chats");
      return json.data ?? [];
    },
    enabled: !chat,
  });

  const { data: team } = useAssignableAgents();
  const { data: departments = [] } = useDepartments();
  const transfer = useRequestHandover();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chat || !target) return;
    const [kind, id] = target.split(":");
    transfer.mutate(
      {
        conversationId: chat.id,
        ...(note.trim() && { note: note.trim() }),
        ...(kind === "user" ? { assignToId: id } : { departmentId: id }),
      },
      {
        onSuccess: () => { showToast(`${chatName(chat)} was transferred.`, "success"); onClose(); },
        onError: (err: Error) => showToast(err.message, "error"),
      },
    );
  };

  return (
    <Modal open onClose={onClose} title="New transfer" description="Pass a chat to a colleague or a team.">
      <form className="space-y-4" onSubmit={submit}>
        <Field label="Chat" htmlFor="transfer-chat" required>
          {chat ? (
            <div className={cn(inputClass, "flex h-auto items-center gap-2 pr-2")}>
              <Avatar name={chatName(chat)} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">{chatName(chat)}</span>
              <button type="button" onClick={() => setChat(null)} aria-label="Choose another chat"
                className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="transfer-chat" value={query} onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name or phone…" autoComplete="off" className={cn(inputClass, "pl-9")} />
              </div>
              <div className="mt-1.5 max-h-48 overflow-y-auto rounded-lg ring-1 ring-inset ring-slate-200">
                {isLoading ? (
                  <div className="p-3"><SkeletonRows rows={2} /></div>
                ) : isError || chats.length === 0 ? (
                  <p className="px-3 py-2.5 text-sm text-slate-500">
                    {isError ? "Couldn't load chats. Try again in a moment." : "No chats found."}
                  </p>
                ) : chats.map((c) => (
                  <button key={c.id} type="button" onClick={() => setChat(c)}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50">
                    <Avatar name={chatName(c)} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-900">{chatName(c)}</span>
                      <span className="block truncate text-xs text-slate-500">
                        {c.assignedTo?.name ? `With ${c.assignedTo.name}` : "Nobody assigned"}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </Field>

        <Field label="Transfer to" htmlFor="transfer-target" required>
          <select id="transfer-target" value={target} onChange={(e) => setTarget(e.target.value)} className={inputClass}>
            <option value="">Choose a person or a team</option>
            <optgroup label="People">
              {(team?.agents ?? []).map((a) => (
                <option key={a.id} value={`user:${a.id}`}>{a.name ?? "Unnamed"}</option>
              ))}
            </optgroup>
            {departments.length > 0 && (
              <optgroup label="Teams">
                {departments.map((d) => <option key={d.id} value={`team:${d.id}`}>{d.name}</option>)}
              </optgroup>
            )}
          </select>
        </Field>

        <Field label="Note" htmlFor="transfer-note">
          <textarea id="transfer-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000}
            placeholder="What should they know?" className={cn(inputClass, "resize-y")} />
        </Field>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end [&>button]:h-10 [&>button]:w-full sm:[&>button]:h-9 sm:[&>button]:w-auto">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!chat || !target || transfer.isPending}>
            {transfer.isPending ? "Transferring…" : "Transfer"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

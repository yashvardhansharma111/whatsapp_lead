"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2, Zap } from "lucide-react";
import { Button, Card, Field, Modal, SkeletonCard, SkeletonTable, inputClass } from "@/components/ui";
import { CardHead, SettingsIntro } from "@/components/settings/SettingsPrimitives";
import {
  useQuickReplies,
  useCreateQuickReply,
  useUpdateQuickReply,
  useDeleteQuickReply,
  type QuickReply,
} from "@/hooks/useQuickReplies";

/**
 * Quick replies manager — the canned responses agents expand in the inbox by typing "/shortcode".
 *
 * Deliberately not a working-copy editor like the pipeline stage manager: quick replies are
 * independent rows with no ordering or defaults between them, so each edit is its own request and
 * there is nothing to save atomically.
 */
export function QuickRepliesTab() {
  const { data, isLoading } = useQuickReplies();
  const create = useCreateQuickReply();
  const update = useUpdateQuickReply();
  const remove = useDeleteQuickReply();

  const quickReplies: QuickReply[] = data?.data ?? [];

  const [editing, setEditing] = useState<QuickReply | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [shortcode, setShortcode] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setIsNew(true);
    setEditing(null);
    setShortcode("");
    setContent("");
    setError(null);
  };

  const openEdit = (reply: QuickReply) => {
    setIsNew(false);
    setEditing(reply);
    setShortcode(reply.shortcode);
    setContent(reply.content);
    setError(null);
  };

  const close = () => {
    setIsNew(false);
    setEditing(null);
    setError(null);
  };

  const submit = () => {
    setError(null);
    const onError = (e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong");

    if (isNew) {
      create.mutate({ shortcode, content }, { onSuccess: close, onError });
    } else if (editing) {
      update.mutate({ id: editing.id, shortcode, content }, { onSuccess: close, onError });
    }
  };

  const saving = create.isPending || update.isPending;
  const open = isNew || editing !== null;

  if (isLoading) {
    return (
      <div className="space-y-5">
        <SkeletonCard lines={1} />
        <SkeletonTable rows={5} columns={3} className="rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SettingsIntro icon={Zap} title="Answers your team doesn't have to retype" storageKey="quick-replies">
        A quick reply is a saved message with a shortcode. Typing that shortcode in the inbox drops the
        whole message into the composer, so common answers stay consistent across everyone who sends them.
      </SettingsIntro>

      <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <CardHead
            icon={Zap}
            bordered={false}
            title="Quick replies"
            description="Saved answers the team inserts in the inbox by typing a shortcode, such as /hours."
          />
        </div>
        <Button size="sm" onClick={openCreate} className="shrink-0 self-start">
          <Plus className="h-3.5 w-3.5" />
          Add reply
        </Button>
      </div>

      {quickReplies.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5">
            <Zap className="h-5 w-5 text-slate-400" />
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-800">No quick replies yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-slate-500">
            Add the answers your team sends most often. In the inbox, typing the shortcode drops the whole message into the composer.
          </p>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
          {quickReplies.map((reply) => (
            <li key={reply.id} className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/80">
              <div className="min-w-0 flex-1">
                <p className="inline-flex rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-700">
                  /{reply.shortcode}
                </p>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">
                  {reply.content}
                </p>
              </div>
              <div className="flex shrink-0 gap-0.5">
                <button
                  type="button"
                  onClick={() => openEdit(reply)}
                  aria-label={`Edit /${reply.shortcode}`}
                  className="rounded-lg p-2 text-slate-400 hover:bg-white hover:text-slate-700 hover:shadow-sm hover:ring-1 hover:ring-slate-200"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => remove.mutate(reply.id)}
                  aria-label={`Delete /${reply.shortcode}`}
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <Modal
          open
          onClose={close}
          title={isNew ? "New quick reply" : "Edit quick reply"}
          description="Agents insert this in the inbox by typing the shortcode after a slash."
        >
          <div className="space-y-4">
            <Field label="Shortcode" htmlFor="qr-shortcode" required>
              <input
                id="qr-shortcode"
                className={inputClass}
                maxLength={32}
                value={shortcode}
                onChange={(e) => setShortcode(e.target.value)}
                placeholder="hours"
                autoFocus
              />
              <p className="mt-1 text-xs text-slate-500">
                Letters, numbers, . _ and - only. Saved lower-case.
              </p>
            </Field>

            <Field label="Message" htmlFor="qr-content" required>
              <textarea
                id="qr-content"
                className={inputClass}
                rows={5}
                maxLength={4096}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="We're open Monday to Saturday, 9am – 7pm IST."
              />
            </Field>

            {error && <p className="text-sm text-rose-600">{error}</p>}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end max-sm:[&>button]:h-10 max-sm:[&>button]:w-full">
              <Button variant="secondary" onClick={close} disabled={saving}>
                Cancel
              </Button>
              <Button onClick={submit} disabled={saving || !shortcode.trim() || !content.trim()}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </Card>
    </div>
  );
}

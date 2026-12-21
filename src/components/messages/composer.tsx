"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Paperclip, SendHorizontal, X, CalendarPlus } from "lucide-react";
import { sendMessageAction } from "@/app/actions/messaging";
import type { FormState } from "@/lib/form";
import { inviteInterviewAction } from "@/app/actions/employer";
import { Button, Field, Input } from "@/components/ui";
import { FormError, FormSuccess, SubmitButton } from "@/components/forms/submit";

export function Composer({ conversationId }: { conversationId: string }) {
  const form = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<string | null>(null);
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await sendMessageAction(prev, fd);
    if (res.ok) {
      form.current?.reset();
      setFile(null);
    }
    return res;
  }, {});
  return (
    <form ref={form} action={action} className="border-t border-line bg-white p-3 sm:p-4">
      <input type="hidden" name="conversationId" value={conversationId} />
      {file && (
        <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-lavender px-3 py-1 text-[12.5px]">
          <Paperclip className="size-3.5" aria-hidden /> {file}
          <button type="button" aria-label="Remove attachment" onClick={() => { if (fileRef.current) fileRef.current.value = ""; setFile(null); }}><X className="size-3.5" aria-hidden /></button>
        </p>
      )}
      <div className="flex items-end gap-2">
        <label className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-ivory hover:text-navy has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue/15" title="Attach a file (PDF, DOCX, PNG, JPEG, max 5 MB)">
          <span className="sr-only">Attach a file</span>
          <Paperclip className="size-5" aria-hidden />
          <input ref={fileRef} type="file" name="attachment" accept=".pdf,.docx,.png,.jpg,.jpeg" className="sr-only" onChange={(e) => setFile(e.target.files?.[0]?.name ?? null)} />
        </label>
        <label htmlFor="msg-body" className="sr-only">Message</label>
        <textarea
          id="msg-body"
          name="body"
          rows={1}
          placeholder="Write a message…"
          maxLength={4000}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              form.current?.requestSubmit();
            }
          }}
          className="max-h-40 min-h-10 flex-1 resize-none rounded-[20px] border border-line-strong bg-ivory/60 px-4 py-2.5 text-[14.5px] outline-none field-sizing-content focus:border-blue focus:bg-white focus:ring-4 focus:ring-blue/10"
        />
        <button type="submit" disabled={pending} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy text-ivory transition hover:bg-navy-80 disabled:opacity-50" aria-label="Send message">
          <SendHorizontal className="size-[18px]" aria-hidden />
        </button>
      </div>
      <FormError error={state.error} />
      <p className="mt-1.5 hidden text-[11.5px] text-ink-soft sm:block">Enter to send · Shift + Enter for a new line · Attachments: file details only in this prototype</p>
    </form>
  );
}

export function InviteForm({ conversationId, defaultTitle }: { conversationId: string; defaultTitle: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await inviteInterviewAction(prev, fd);
    if (res.ok) setOpen(false);
    return res;
  }, {});
  const fe = state.fieldErrors ?? {};
  if (!open)
    return (
      <div className="flex items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}><CalendarPlus className="size-4" aria-hidden /> Invite to interview</Button>
        <FormSuccess message={state.message} />
      </div>
    );
  return (
    <form action={action} className="kv-card grid gap-4 p-4 sm:grid-cols-2">
      <input type="hidden" name="conversationId" value={conversationId} />
      <Field label="Title" htmlFor="inv-title" error={fe.title} className="sm:col-span-2"><Input id="inv-title" name="title" defaultValue={defaultTitle} /></Field>
      <Field label="Date and time" htmlFor="inv-when" error={fe.when}><Input id="inv-when" name="when" type="datetime-local" /></Field>
      <Field label="Duration" htmlFor="inv-dur" error={fe.durationMin}>
        <select id="inv-dur" name="durationMin" defaultValue="45" className="h-10 rounded-[10px] border border-line-strong bg-white px-3 text-[14px]">
          {[30, 45, 60, 90, 120].map((d) => <option key={d} value={d}>{d} minutes</option>)}
        </select>
      </Field>
      <Field label="Location or video link" htmlFor="inv-loc" error={fe.location} className="sm:col-span-2"><Input id="inv-loc" name="location" placeholder="e.g. Video call (link shared on confirmation)" /></Field>
      <div className="flex items-center justify-end gap-2 sm:col-span-2">
        <FormError error={state.error} />
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
        <SubmitButton size="sm">Send invitation</SubmitButton>
      </div>
    </form>
  );
}

/** Keeps the newest message in view. */
export function ScrollToEnd({ dep }: { dep: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "end" });
  }, [dep]);
  return <div ref={ref} aria-hidden />;
}

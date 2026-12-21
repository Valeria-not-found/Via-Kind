"use client";
import { useActionState, useRef, useState } from "react";
import type { FormState } from "@/lib/form";
import { createPostAction } from "@/app/actions/employer";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { FormError, FormSuccess, SubmitButton } from "@/components/forms/submit";
import { PostMedia } from "@/components/feed/post-media";

const KINDS = { culture: "Company culture", tour: "Workplace tour", employee: "Employee story", behind_scenes: "Behind the scenes", job: "Job post", project: "Project", event: "Event", achievement: "Achievement" };
const STYLES = { grid: "Mosaic", wave: "Waves", blueprint: "Blueprint", quote: "Quote", stat: "Big number", event: "Date card", flow: "Process", doc: "Document", field: "Pattern", job: "Hiring card" };

export function PostComposer({ color }: { color: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [style, setStyle] = useState("grid");
  const [caption, setCaption] = useState("");
  const [title, setTitle] = useState("");
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await createPostAction(prev, fd);
    if (res.ok) {
      form.current?.reset();
      setCaption("");
      setTitle("");
    }
    return res;
  }, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form ref={form} action={action} className="kv-card grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_280px]">
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type" htmlFor="kind"><Select id="kind" name="kind" defaultValue="culture">{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Visual" htmlFor="mediaStyle"><Select id="mediaStyle" name="mediaStyle" value={style} onChange={(e) => setStyle(e.target.value)}>{Object.entries(STYLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        </div>
        <Field label="Title" htmlFor="ptitle" error={fe.title}><Input id="ptitle" name="title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Text" htmlFor="pbody" error={fe.body}><Textarea id="pbody" name="body" rows={4} maxLength={1500} /></Field>
        <Field label="Caption on the visual" htmlFor="pcaption" optional hint="Short, e.g. “98.2%” for a big number or “15 Jan · Berlin” for a date card." error={fe.caption}><Input id="pcaption" name="caption" maxLength={80} value={caption} onChange={(e) => setCaption(e.target.value)} /></Field>
        <div className="flex items-center justify-between gap-3">
          <div><FormError error={state.error} /><FormSuccess message={state.message} /></div>
          <SubmitButton>Publish post</SubmitButton>
        </div>
      </div>
      <div>
        <p className="mb-2 text-[12.5px] font-medium text-ink-muted">Preview</p>
        <div className="overflow-hidden rounded-[14px] ring-1 ring-line"><PostMedia style={style} color={color} caption={caption || null} title={title || "Your post"} /></div>
        <p className="mt-2 text-[11.5px] text-ink-soft">Photo and video uploads need private storage, which isn&apos;t connected in this prototype. Posts use designed visuals instead.</p>
      </div>
    </form>
  );
}

"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Bot, Check, Info, Loader2, RotateCcw, Send, SkipForward } from "lucide-react";
import { clsx } from "clsx";
import { approveInterviewAction, interviewRespondAction, restartInterviewAction, skipInterviewAction, startInterviewAction } from "@/app/actions/candidate";
import type { InterviewExtraction, InterviewState } from "@/lib/ai/interview";
import { BASE_QUESTIONS } from "@/lib/ai/interview";
import { Avatar, Badge, Button, Card, Field, Notice, ProgressBar, Textarea } from "@/components/ui";
import { FormError } from "@/components/forms/submit";
import { GROWTH } from "@/lib/matching/dimensions";

export function Interview({ initial, initialExtraction, candidateName, next }: { initial: InterviewState | null; initialExtraction: InterviewExtraction | null; candidateName: string; next: string }) {
  const [state, setState] = useState<InterviewState | null>(initial);
  const [extraction, setExtraction] = useState<InterviewExtraction | null>(initialExtraction);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!state)
      start(async () => {
        setState(await startInterviewAction());
      });
  }, [state]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [state?.turns.length]);

  const send = (text: string) =>
    start(async () => {
      setError(undefined);
      const res = await interviewRespondAction(text);
      if (res.error) setError(res.error);
      else setDraft("");
      setState(res.state);
      if (res.extraction) setExtraction(res.extraction);
    });

  const progress = state ? (Math.min(state.baseIndex, BASE_QUESTIONS.length) / BASE_QUESTIONS.length) * 100 : 0;

  return (
    <div className="flex flex-col gap-6">
      <Notice tone="blue" icon={<Info className="size-4 text-blue" aria-hidden />} title="Simulated interviewer">
        This conversation is run by a rule-based simulation, not an AI language model. It asks set questions and simple follow-ups, and only notes things you actually wrote. You review everything before it&apos;s used. Nothing is inferred about your personality, emotions or voice.
      </Notice>

      <Card className="overflow-hidden">
        <div className="flex items-center gap-3 border-b border-line px-5 py-3">
          <span className="flex size-8 items-center justify-center rounded-full bg-lavender text-navy"><Bot className="size-4" aria-hidden /></span>
          <div className="flex-1">
            <p className="text-[14px] font-semibold">KINDVA interviewer</p>
            <ProgressBar value={progress} label="Interview progress" className="mt-1 max-w-[220px]" />
          </div>
          <Badge tone="neutral">Simulated</Badge>
        </div>
        <div className="flex max-h-[520px] min-h-[300px] flex-col gap-3 overflow-y-auto bg-ivory/40 px-4 py-5 sm:px-6" aria-live="polite" aria-label="Conversation">
          {!state && <p className="flex items-center gap-2 text-[14px] text-ink-muted"><Loader2 className="size-4 animate-spin" aria-hidden /> Starting…</p>}
          {state?.turns.map((t, i) => (
            <div key={i} className={clsx("flex items-end gap-2 animate-fade-up", t.role === "candidate" ? "justify-end" : "justify-start")}>
              {t.role === "interviewer" && <span className="mb-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-lavender"><Bot className="size-3.5" aria-hidden /></span>}
              <p className={clsx("max-w-[82%] whitespace-pre-wrap rounded-[16px] px-4 py-2.5 text-[14.5px] leading-relaxed", t.role === "candidate" ? "rounded-br-[6px] bg-blue text-white" : "rounded-bl-[6px] border border-line bg-white text-navy")}>
                <span className="sr-only">{t.role === "candidate" ? "You: " : "Interviewer: "}</span>
                {t.text}
              </p>
              {t.role === "candidate" && <Avatar name={candidateName} size={24} />}
            </div>
          ))}
          {pending && state && !state.done && (
            <div className="flex items-center gap-2 pl-8 text-ink-soft" aria-label="Interviewer is typing">
              {[0, 1, 2].map((d) => <span key={d} className="size-1.5 animate-pulse rounded-full bg-ink-soft" style={{ animationDelay: `${d * 150}ms` }} />)}
            </div>
          )}
          <div ref={endRef} />
        </div>
        {state && !state.done && (
          <form
            className="flex flex-col gap-2 border-t border-line p-3 sm:p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) send(draft);
            }}
          >
            <label htmlFor="answer" className="sr-only">Your answer</label>
            <Textarea
              id="answer"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && draft.trim()) send(draft);
              }}
              placeholder="Write your answer…"
              rows={3}
              maxLength={3000}
              className="min-h-[84px] resize-none"
              disabled={pending}
            />
            <FormError error={error} />
            <div className="flex items-center justify-between gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => send("[skip]")} disabled={pending}>
                <SkipForward className="size-4" aria-hidden /> Skip question
              </Button>
              <div className="flex items-center gap-3">
                <span className="hidden text-[12px] text-ink-soft sm:inline">Ctrl/⌘ + Enter to send</span>
                <Button type="submit" size="sm" disabled={pending || !draft.trim()}>
                  Send <Send className="size-3.5" aria-hidden />
                </Button>
              </div>
            </div>
          </form>
        )}
      </Card>

      {state?.done && extraction && <ReviewExtraction extraction={extraction} next={next} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form action={async () => { await restartInterviewAction(); setState(null); setExtraction(null); }}>
          <Button type="submit" variant="ghost" size="sm"><RotateCcw className="size-4" aria-hidden /> Start over</Button>
        </form>
        {!state?.done && (
          <form action={skipInterviewAction}>
            <button type="submit" className="text-[13px] text-ink-muted underline-offset-2 hover:underline">Skip the conversation for now</button>
          </form>
        )}
      </div>
    </div>
  );
}

function ReviewExtraction({ extraction, next }: { extraction: InterviewExtraction; next: string }) {
  const router = useRouter();
  const [summary, setSummary] = useState(extraction.summary);
  const [skills, setSkills] = useState(() => new Set(extraction.skills.map((s) => s.value)));
  const [goals, setGoals] = useState(() => new Set(extraction.goals.map((g) => g.value)));
  const [strengths, setStrengths] = useState(() => new Set(extraction.strengths.map((_, i) => i)));
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const toggle = <T,>(set: Set<T>, v: T, fn: (s: Set<T>) => void) => {
    const n = new Set(set);
    if (n.has(v)) n.delete(v);
    else n.add(v);
    fn(n);
  };
  const approve = () =>
    start(async () => {
      const res = await approveInterviewAction({
        summary,
        skills: [...skills],
        goals: [...goals],
        strengths: extraction.strengths.filter((_, i) => strengths.has(i)).map((s) => ({ dimension: s.value.dimension, direction: s.value.direction, evidence: s.quote })),
      });
      if (res.fieldErrors) setError(Object.values(res.fieldErrors)[0]);
      else router.push(next);
    });

  const Item = ({ on, onToggle, title, quote }: { on: boolean; onToggle: () => void; title: string; quote: string }) => (
    <label className={clsx("flex cursor-pointer gap-3 rounded-[10px] border p-3 transition-colors", on ? "border-blue/40 bg-blue-soft/50" : "border-line bg-white opacity-70")}>
      <input type="checkbox" checked={on} onChange={onToggle} className="mt-1 size-4 accent-[#5368D8]" />
      <span>
        <span className="block text-[14px] font-semibold">{title}</span>
        <span className="block text-[12.5px] italic text-ink-muted">“{quote.length > 160 ? quote.slice(0, 157) + "…" : quote}”</span>
      </span>
    </label>
  );

  return (
    <Card className="p-5 sm:p-6 animate-fade-up">
      <h2 className="font-display text-[20px] font-bold">Review what was noted</h2>
      <p className="mt-1 text-[14px] text-ink-muted">Each item shows the words it came from. Untick anything that isn&apos;t right. Nothing is added to your profile until you approve.</p>

      <Field label="Professional summary (draft)" htmlFor="summary" hint={`Built only from: ${extraction.summarySources.join(", ") || "your answers"}. Edit freely.`} className="mt-6">
        <Textarea id="summary" value={summary} onChange={(e) => setSummary(e.target.value)} rows={4} maxLength={1200} />
      </Field>

      {extraction.skills.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-[13.5px] font-medium">New skills you mentioned</p>
          <div className="grid gap-2 sm:grid-cols-2">{extraction.skills.map((s) => <Item key={s.value} on={skills.has(s.value)} onToggle={() => toggle(skills, s.value, setSkills)} title={s.value} quote={s.quote} />)}</div>
        </div>
      )}
      {extraction.goals.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-[13.5px] font-medium">Development goals</p>
          <div className="grid gap-2 sm:grid-cols-2">{extraction.goals.map((g) => <Item key={g.value} on={goals.has(g.value)} onToggle={() => toggle(goals, g.value, setGoals)} title={GROWTH[g.value].goal} quote={g.quote} />)}</div>
        </div>
      )}
      {extraction.strengths.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-[13.5px] font-medium">Ways of working you described</p>
          <p className="mb-2 text-[12.5px] text-ink-muted">Used as evidence when a team has documented a matching need.</p>
          <div className="grid gap-2 sm:grid-cols-2">{extraction.strengths.map((s, i) => <Item key={i} on={strengths.has(i)} onToggle={() => toggle(strengths, i, setStrengths)} title={s.value.label.charAt(0).toUpperCase() + s.value.label.slice(1)} quote={s.quote} />)}</div>
        </div>
      )}
      {extraction.skills.length + extraction.goals.length + extraction.strengths.length === 0 && (
        <p className="mt-5 text-[14px] text-ink-muted">No specific skills, goals or working styles were detected in your answers. You can add them yourself on your profile.</p>
      )}
      <FormError error={error} />
      <div className="mt-7 flex justify-end border-t border-line pt-5">
        <Button size="lg" onClick={approve} disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} Approve and continue <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>
    </Card>
  );
}

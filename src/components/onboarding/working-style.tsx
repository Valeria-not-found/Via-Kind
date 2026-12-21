"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, Cloud, Loader2 } from "lucide-react";
import { clsx } from "clsx";
import { WORKING_STYLE, SPECIAL_LABEL, type Question, type SpecialAnswer } from "@/content/questionnaire";
import { saveAnswerAction, saveMotivationsAndGoalsAction } from "@/app/actions/candidate";
import { Button, Field, ProgressBar, Textarea } from "@/components/ui";
import { ChipGroup } from "@/components/forms/choice";
import { FormError } from "@/components/forms/submit";
import { GROWTH, GROWTH_KEYS, MOTIVATION_KEYS, MOTIVATION_LABEL, type GrowthKey, type MotivationKey } from "@/lib/matching/dimensions";

type Answer = { value: number | null; special: SpecialAnswer | "skipped" | null };

export function WorkingStyleQuiz({
  initialAnswers,
  initialMotivations,
  initialGoals,
  initialCareerGoals,
  next,
}: {
  initialAnswers: Record<string, Answer>;
  initialMotivations: MotivationKey[];
  initialGoals: GrowthKey[];
  initialCareerGoals: string;
  next: string;
}) {
  const router = useRouter();
  const total = WORKING_STYLE.length + 1;
  const [page, setPage] = useState(0);
  const [answers, setAnswers] = useState(initialAnswers);
  const [motivations, setMotivations] = useState<MotivationKey[]>(initialMotivations);
  const [goals, setGoals] = useState<GrowthKey[]>(initialGoals);
  const [careerGoals, setCareerGoals] = useState(initialCareerGoals);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const topRef = useRef<HTMLDivElement>(null);

  const setAnswer = async (q: Question, a: Answer) => {
    setAnswers((s) => ({ ...s, [q.id]: a }));
    setSaveState("saving");
    const res = await saveAnswerAction({ questionId: q.id, value: a.value, special: a.special });
    setSaveState(res.ok ? "saved" : "error");
  };

  const go = (p: number) => {
    setPage(p);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const finish = () =>
    start(async () => {
      const res = await saveMotivationsAndGoalsAction({ motivations, goals, careerGoals });
      if (res.error) setError(res.error);
      else router.push(next);
    });

  const section = WORKING_STYLE[page];
  const answeredInSection = section ? section.questions.filter((q) => answers[q.id]).length : 0;

  return (
    <div ref={topRef} className="scroll-mt-28">
      <div className="mb-6 flex items-center gap-4">
        <ProgressBar value={((page + 1) / total) * 100} label="Questionnaire progress" className="flex-1" />
        <span className="w-12 text-right text-[12.5px] tabular-nums text-ink-muted">{page + 1}/{total}</span>
        <span className="flex w-20 items-center gap-1 text-[12px] text-ink-muted" aria-live="polite">
          {saveState === "saving" && <><Loader2 className="size-3.5 animate-spin" aria-hidden /> Saving</>}
          {saveState === "saved" && <><Cloud className="size-3.5" aria-hidden /> Saved</>}
          {saveState === "error" && <span className="text-rose-ink">Not saved</span>}
        </span>
      </div>

      {section ? (
        <section key={section.id} className="animate-fade-up" aria-labelledby={`sec-${section.id}`}>
          <h2 id={`sec-${section.id}`} className="font-display text-[22px] font-bold">{section.title}</h2>
          <p className="mt-1 text-[14.5px] text-ink-muted">{section.intro}</p>
          <div className="mt-7 flex flex-col gap-5">
            {section.questions.map((q) => (
              <QuestionCard key={q.id} q={q} answer={answers[q.id]} onAnswer={(a) => setAnswer(q, a)} />
            ))}
          </div>
          <div className="mt-8 flex items-center justify-between border-t border-line pt-6">
            <Button type="button" variant="ghost" onClick={() => go(page - 1)} disabled={page === 0}>
              <ArrowLeft className="size-4" aria-hidden /> Back
            </Button>
            <div className="flex items-center gap-3">
              {answeredInSection < section.questions.filter((q) => !q.optional).length && <span className="hidden text-[12.5px] text-ink-muted sm:inline">You can skip questions you&apos;d rather not answer.</span>}
              <Button type="button" onClick={() => go(page + 1)}>
                Continue <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <section key="motivation" className="flex flex-col gap-8 animate-fade-up" aria-labelledby="sec-motivation">
          <div>
            <h2 id="sec-motivation" className="font-display text-[22px] font-bold">Motivation & development</h2>
            <p className="mt-1 text-[14.5px] text-ink-muted">What drives you, and where you&apos;d like to grow. Development goals are used to find roles that can help you get there.</p>
          </div>
          <div>
            <ChipGroup
              legend="What motivates you most? Pick up to three, in order."
              hint={motivations.length ? `Your order: ${motivations.map((m, i) => `${i + 1}. ${MOTIVATION_LABEL[m]}`).join("  ")}` : "The first one you pick is your top motivation."}
              options={MOTIVATION_KEYS.map((m) => ({ value: m, label: MOTIVATION_LABEL[m] }))}
              value={motivations}
              onChange={setMotivations}
              max={3}
            />
          </div>
          <ChipGroup legend="Which of these would you like to develop?" hint="Choose any that apply, including leadership if you'd like to explore it." options={GROWTH_KEYS.map((g) => ({ value: g, label: GROWTH[g].goal }))} value={goals} onChange={setGoals} />
          <Field label="Where would you like to be in a few years?" htmlFor="careerGoals" optional hint="A sentence or two in your own words.">
            <Textarea id="careerGoals" value={careerGoals} onChange={(e) => setCareerGoals(e.target.value)} maxLength={600} rows={3} />
          </Field>
          <FormError error={error} />
          <div className="flex items-center justify-between border-t border-line pt-6">
            <Button type="button" variant="ghost" onClick={() => go(page - 1)}><ArrowLeft className="size-4" aria-hidden /> Back</Button>
            <Button type="button" onClick={finish} disabled={pending} size="lg">
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Save and continue <ArrowRight className="size-4" aria-hidden />
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

function QuestionCard({ q, answer, onAnswer }: { q: Question; answer?: Answer; onAnswer: (a: Answer) => void }) {
  const name = `q-${q.id}`;
  return (
    <fieldset className="kv-card p-5 sm:p-6">
      <legend className="sr-only">{q.prompt}</legend>
      <p className="font-display text-[16.5px] font-semibold leading-snug" aria-hidden>
        {q.prompt} {q.optional && <span className="text-[13px] font-normal text-ink-soft">(optional)</span>}
      </p>
      {q.type === "scale" ? (
        <div className="mt-5">
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2" role="radiogroup" aria-label={q.prompt}>
            {[1, 2, 3, 4, 5].map((v) => {
              const on = answer?.value === v && !answer.special;
              const label = v === 1 ? q.low : v === 5 ? q.high : v === 3 ? "Somewhere in between" : v === 2 ? `Leaning towards ${q.low.toLowerCase()}` : `Leaning towards ${q.high.toLowerCase()}`;
              return (
                <label key={v} className={clsx("group flex h-12 cursor-pointer items-center justify-center rounded-[10px] border text-[14px] font-semibold transition-all has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue/15", on ? "border-blue bg-blue text-white" : "border-line-strong bg-white text-ink-muted hover:border-blue/40 hover:text-navy")}>
                  <input type="radio" name={name} className="sr-only" checked={on} onChange={() => onAnswer({ value: v, special: null })} aria-label={label} />
                  {on ? <Check className="size-4" aria-hidden /> : <span aria-hidden className={clsx("rounded-full bg-current", v === 3 ? "size-1.5" : v === 2 || v === 4 ? "size-2" : "size-2.5")} />}
                </label>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between gap-4 text-[12.5px] text-ink-muted" aria-hidden>
            <span className="max-w-[45%]">{q.low}</span>
            <span className="max-w-[45%] text-right">{q.high}</span>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-2" role="radiogroup" aria-label={q.prompt}>
          {q.options.map((o, i) => {
            const on = answer?.value === i && !answer.special;
            return (
              <label key={i} className={clsx("flex cursor-pointer items-center gap-3 rounded-[10px] border px-4 py-3 text-[14.5px] transition-all has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue/15", on ? "border-blue bg-blue-soft font-medium" : "border-line-strong bg-white hover:border-navy/25")}>
                <input type="radio" name={name} className="sr-only" checked={on} onChange={() => onAnswer({ value: i, special: null })} />
                <span className={clsx("flex size-4 shrink-0 items-center justify-center rounded-full border", on ? "border-blue bg-blue" : "border-line-strong")} aria-hidden>{on && <span className="size-1.5 rounded-full bg-white" />}</span>
                {o.label}
              </label>
            );
          })}
        </div>
      )}
      {q.specials.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {q.specials.map((s) => {
            const on = answer?.special === s;
            return (
              <button key={s} type="button" aria-pressed={on} onClick={() => onAnswer({ value: null, special: on ? null : s })} className={clsx("rounded-full border px-3 py-1 text-[12.5px] transition-colors", on ? "border-navy bg-navy text-ivory" : "border-line bg-ivory text-ink-muted hover:border-navy/20 hover:text-navy")}>
                {on && <Check className="mr-1 inline size-3" aria-hidden />}
                {SPECIAL_LABEL[s]}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

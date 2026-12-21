import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bookmark, Check, Heart, MessageCircle, Plus, ShieldCheck, Sparkles, Sprout, Users } from "lucide-react";
import { Logo, Monogram } from "@/components/brand";
import { Avatar, Badge, CompanyMark, LinkButton } from "@/components/ui";
import { DemoAccounts } from "@/components/forms/demo-accounts";
import { getCurrentUser } from "@/server/auth/session";
import { m } from "@/lib/i18n";

export default async function Landing({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(user.role === "candidate" ? "/candidate" : "/employer");
  const L = m.landing;

  return (
    <div className="overflow-x-clip">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-transparent bg-ivory/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-7 text-[14px] text-ink-muted md:flex">
            <a href="#how" className="hover:text-navy">{m.nav.howItWorks}</a>
            <a href="#matching" className="hover:text-navy">Matching</a>
            <a href="#employers" className="hover:text-navy">{m.nav.forEmployers}</a>
            <a href="#trust" className="hover:text-navy">{m.nav.principles}</a>
          </nav>
          <div className="flex items-center gap-2">
            <LinkButton href="/login" variant="ghost" size="sm">{m.nav.signIn}</LinkButton>
            <LinkButton href="/register" size="sm">{m.nav.getStarted}</LinkButton>
          </div>
        </div>
      </header>

      <main id="main">
        {deleted && (
          <p role="status" className="mx-auto mt-4 max-w-6xl rounded-[12px] bg-sage px-5 py-3 text-[14px] text-sage-ink sm:mx-8 xl:mx-auto">
            Your account and personal data have been deleted. Thank you for trying KINDVA.
          </p>
        )}
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-28 pt-12 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div className="animate-fade-up">
            <p className="kv-eyebrow mb-5 flex items-center gap-2"><span className="inline-block size-1.5 rounded-full bg-blue" /> {L.eyebrow}</p>
            <h1 className="whitespace-pre-line font-display text-[44px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[64px]">
              {L.headline}
            </h1>
            <p className="mt-6 max-w-lg text-[18px] leading-relaxed text-ink-muted">{L.sub}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <LinkButton href="/register?role=candidate" size="lg">
                {L.ctaCandidate} <ArrowRight className="size-4" aria-hidden />
              </LinkButton>
              <LinkButton href="/register?role=employer" size="lg" variant="secondary">
                {L.ctaEmployer}
              </LinkButton>
            </div>
            <p className="mt-5 text-[13.5px] text-ink-muted">
              {L.demoNote.split(".")[0]}. <Link href="/login" className="kv-link font-medium">Try a demo account →</Link>
            </p>
          </div>
          <HeroVisual />
        </section>

        {/* Principle */}
        <section className="border-y border-line bg-white">
          <div className="mx-auto max-w-4xl px-5 py-16 text-center sm:px-8">
            <p className="font-display text-[24px] font-semibold leading-snug tracking-tight text-navy sm:text-[30px]">“{L.principle}”</p>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24 sm:px-8">
          <p className="kv-eyebrow">{m.nav.howItWorks}</p>
          <h2 className="mt-3 max-w-xl font-display text-[34px] font-bold leading-tight sm:text-[40px]">{L.stepsTitle}</h2>
          <ol className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              [L.step1, L.step1Body, <StepVisualProfile key="a" />],
              [L.step2, L.step2Body, <StepVisualMatch key="b" />],
              [L.step3, L.step3Body, <StepVisualChat key="c" />],
            ].map(([title, body, visual], i) => (
              <li key={i} className="kv-card flex flex-col overflow-hidden">
                <div className="flex h-44 items-center justify-center bg-ivory/70 border-b border-line">{visual}</div>
                <div className="p-6">
                  <p className="font-display text-[13px] font-bold text-blue">0{i + 1}</p>
                  <h3 className="mt-1 font-display text-[19px] font-bold">{title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-ink-muted">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Matching */}
        <section id="matching" className="scroll-mt-20 bg-navy text-ivory">
          <div className="mx-auto grid max-w-6xl gap-14 px-5 py-24 sm:px-8 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="kv-eyebrow !text-ivory/50">The KINDVA matching model</p>
              <h2 className="mt-3 font-display text-[34px] font-bold leading-tight sm:text-[40px]">{L.threeTitle}</h2>
              <p className="mt-5 max-w-md text-[16px] leading-relaxed text-ivory/70">{L.threeBody}</p>
              <ul className="mt-10 flex flex-col gap-6">
                {[
                  [Users, L.directTitle, L.directBody],
                  [Sparkles, L.compTitle, L.compBody],
                  [Sprout, L.devTitle, L.devBody],
                ].map(([Icon, t, b], i) => {
                  const I = Icon as typeof Users;
                  return (
                    <li key={i} className="flex gap-4">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-white/[0.07]"><I className="size-5 text-[#9FAEF5]" aria-hidden /></span>
                      <div>
                        <p className="font-display text-[17px] font-bold">{t as string}</p>
                        <p className="text-[14.5px] text-ivory/65">{b as string}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
            <EmployerVisual />
          </div>
        </section>

        {/* Two sides */}
        <section id="employers" className="mx-auto grid max-w-6xl scroll-mt-20 gap-5 px-5 py-24 sm:px-8 md:grid-cols-2">
          <div className="kv-card p-8">
            <Badge tone="lavender">{m.nav.forCandidates}</Badge>
            <h3 className="mt-4 font-display text-[24px] font-bold leading-tight">Stop rewriting yourself for every application.</h3>
            <ul className="mt-5 flex flex-col gap-3 text-[15px] text-navy-80">
              {["Discover companies through what it's actually like to work there", "See why a workplace may suit you, and where it may not", "Apply with one tap, and choose exactly what you share", "Track every application and talk to teams directly"].map((t) => (
                <li key={t} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-blue" aria-hidden />{t}</li>
              ))}
            </ul>
            <LinkButton href="/register?role=candidate" className="mt-7">Create your profile</LinkButton>
          </div>
          <div className="kv-card p-8">
            <Badge tone="sage">{m.nav.forEmployers}</Badge>
            <h3 className="mt-4 font-display text-[24px] font-bold leading-tight">Understand people beyond their CV.</h3>
            <ul className="mt-5 flex flex-col gap-3 text-[15px] text-navy-80">
              {["Describe what you value, and how you currently work", "Find candidates who fit, complement or can grow with your team", "Compare candidates on what matters for the specific role", "Manage applications and conversations in one place"].map((t) => (
                <li key={t} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-sage-ink" aria-hidden />{t}</li>
              ))}
            </ul>
            <LinkButton href="/register?role=employer" variant="dark" className="mt-7">Set up your workplace</LinkButton>
          </div>
        </section>

        {/* Trust */}
        <section id="trust" className="scroll-mt-20 border-t border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.3fr]">
            <div>
              <ShieldCheck className="size-8 text-blue" aria-hidden />
              <h2 className="mt-4 font-display text-[34px] font-bold leading-tight">{L.trustTitle}</h2>
              <p className="mt-4 max-w-sm text-ink-muted">KINDVA gives you information and recommendations. People make the decisions.</p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2">
              {[L.trust1, L.trust2, L.trust3, L.trust4].map((t) => (
                <li key={t} className="rounded-[14px] border border-line bg-ivory/60 p-5 text-[15px] leading-relaxed">{t}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <div className="grid gap-10 rounded-[22px] bg-lavender px-8 py-12 sm:px-12 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div>
              <h2 className="font-display text-[32px] font-bold leading-tight sm:text-[38px]">{L.finalTitle}</h2>
              <div className="mt-7 flex flex-wrap gap-3">
                <LinkButton href="/register" size="lg">{m.nav.getStarted}</LinkButton>
                <LinkButton href="/login" size="lg" variant="secondary">{m.nav.signIn}</LinkButton>
              </div>
            </div>
            <div>
              <p className="mb-3 text-[14px] font-semibold">{m.auth.demoTitle}</p>
              <DemoAccounts compact />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 text-[13px] text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-2.5"><Monogram size={22} /> <span>© {new Date().getFullYear()} KINDVA · Prototype. All companies and people shown are fictional.</span></div>
          <div className="flex gap-5">
            <a href="#trust" className="hover:text-navy">Privacy principles</a>
            <Link href="/login" className="hover:text-navy">{m.nav.signIn}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ── Product visuals (real UI, not stock imagery) ────────────────────── */

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[460px] animate-fade-up [animation-delay:120ms]" aria-label="Preview of the KINDVA discovery feed" role="img">
      <div className="absolute -right-6 -top-6 h-64 w-64 rounded-full bg-lavender blur-3xl" aria-hidden />
      <div className="absolute -bottom-10 -left-8 h-56 w-56 rounded-full bg-sage blur-3xl" aria-hidden />
      <div className="relative rounded-[30px] border border-line bg-white p-3 shadow-pop">
        <div className="rounded-[22px] bg-ivory p-3">
          <div className="flex items-center gap-2.5 px-1 pb-3">
            <CompanyMark name="Atelier Loop" color="#B5573B" size={34} />
            <div className="leading-tight">
              <p className="text-[13.5px] font-semibold">Atelier Loop</p>
              <p className="text-[11.5px] text-ink-muted">Design & research · Berlin</p>
            </div>
          </div>
          <div className="relative aspect-[4/3.6] overflow-hidden rounded-[16px] bg-[#B5573B]">
            <div className="absolute inset-0 grid grid-cols-6 gap-1.5 p-4 opacity-90">
              {Array.from({ length: 30 }).map((_, i) => (
                <div key={i} className="rounded-[3px]" style={{ background: ["#F4D9A8", "#F7F6F2", "#E8E7F5", "#DCE7DE", "#F3C1AE"][(i * 7) % 5], transform: `rotate(${((i * 13) % 7) - 3}deg)`, opacity: 0.55 + ((i * 3) % 5) / 10 }} />
              ))}
            </div>
            <div className="absolute inset-x-0 bottom-0 bg-navy/60 p-4">
              <p className="font-display text-[17px] font-bold text-white">Our synthesis wall, week three</p>
              <p className="text-[12px] text-white/80">Behind the scenes</p>
            </div>
          </div>
          <div className="flex items-center justify-between px-1 py-3 text-navy">
            <div className="flex gap-4"><Heart className="size-5" aria-hidden /><MessageCircle className="size-5" aria-hidden /><Bookmark className="size-5" aria-hidden /></div>
            <span className="flex items-center gap-1 rounded-full bg-blue px-3 py-1.5 text-[12px] font-semibold text-white"><Plus className="size-3.5" aria-hidden /> Apply</span>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-20 -left-4 w-[270px] rounded-[16px] border border-line bg-white p-4 shadow-lift sm:-left-12">
        <p className="kv-eyebrow">Why this may suit you</p>
        <ul className="mt-2.5 flex flex-col gap-2 text-[12.5px] leading-snug">
          <li className="flex gap-2"><span className="mt-1 size-1.5 shrink-0 rounded-full bg-blue" />Your preference for close collaboration aligns with how the team works.</li>
          <li className="flex gap-2"><span className="mt-1 size-1.5 shrink-0 rounded-full bg-sage-ink" />Offers structured mentoring, matching your goal.</li>
          <li className="flex gap-2"><span className="mt-1 size-1.5 shrink-0 rounded-full bg-amber-ink" />They debate openly. You prefer a gradual approach.</li>
        </ul>
      </div>
    </div>
  );
}

function Facet({ label, value, tone, text }: { label: string; value: string; tone: string; text: string }) {
  return (
    <div className="rounded-[12px] bg-white/[0.06] p-3.5">
      <div className="flex items-center justify-between">
        <p className="text-[12px] text-ivory/60">{label}</p>
        <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: tone, color: "#18243A" }}>{value}</span>
      </div>
      <p className="mt-2 text-[13px] leading-snug text-ivory/85">{text}</p>
    </div>
  );
}

function EmployerVisual() {
  return (
    <div className="rounded-[20px] border border-white/10 bg-white/[0.04] p-5 sm:p-6" role="img" aria-label="Example of a candidate recommendation with three separate compatibility explanations">
      <div className="flex items-center gap-3">
        <Avatar name="Amara Okafor" size={44} />
        <div>
          <p className="font-display text-[17px] font-bold">Amara Okafor</p>
          <p className="text-[13px] text-ivory/60">Data analyst · experimentation & pricing</p>
        </div>
      </div>
      <div className="mt-5 grid gap-2.5">
        <Facet label="Direct compatibility" value="Limited" tone="#F6EEDC" text="Prefers fast-changing, experimental work; your team currently values stability." />
        <Facet label="Complementary contribution" value="Strong" tone="#DCE7DE" text="Ran 40+ A/B experiments, which may complement your team's documented reliance on established methods." />
        <Facet label="Development opportunity" value="Partial" tone="#E8E7F5" text="Your leadership track supports her goal to lead an analytics function." />
      </div>
      <p className="mt-4 text-[12px] text-ivory/45">Indicators describe alignment of stated preferences, not predictions of success. You decide.</p>
    </div>
  );
}

function StepVisualProfile() {
  return (
    <div className="w-[220px] rounded-[12px] border border-line bg-white p-3.5 shadow-card" aria-hidden>
      <div className="flex items-center gap-2"><Avatar name="Lena Hoffmann" size={28} /><div className="h-2 w-24 rounded bg-navy/80" /></div>
      {[["Autonomy", 85], ["Collaboration", 40], ["Learning", 90]].map(([l, v]) => (
        <div key={l} className="mt-3">
          <p className="text-[10.5px] text-ink-muted">{l}</p>
          <div className="mt-1 h-1.5 rounded-full bg-line"><div className="h-full rounded-full bg-blue" style={{ width: `${v}%` }} /></div>
        </div>
      ))}
    </div>
  );
}
function StepVisualMatch() {
  return (
    <div className="flex gap-2" aria-hidden>
      {[["Direct", "#EEF0FC", "#5368D8"], ["Complement", "#DCE7DE", "#3F6B4C"], ["Growth", "#E8E7F5", "#18243A"]].map(([l, bg, fg]) => (
        <div key={l} className="flex h-24 w-[80px] flex-col justify-end rounded-[10px] p-2" style={{ background: bg }}>
          <div className="mb-auto size-3 rounded-full" style={{ background: fg }} />
          <p className="text-[10.5px] font-semibold" style={{ color: fg }}>{l}</p>
        </div>
      ))}
    </div>
  );
}
function StepVisualChat() {
  return (
    <div className="flex w-[220px] flex-col gap-1.5" aria-hidden>
      <div className="self-start rounded-[12px] rounded-bl-sm bg-white px-3 py-2 text-[11.5px] shadow-card">Would you be up for a call?</div>
      <div className="self-end rounded-[12px] rounded-br-sm bg-blue px-3 py-2 text-[11.5px] text-white">Yes, Thursday works!</div>
      <div className="self-start rounded-[10px] border border-blue/20 bg-blue-soft px-3 py-2 text-[11px] text-blue">Interview invitation · 45 min</div>
    </div>
  );
}

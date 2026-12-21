import Link from "next/link";
import type { ReactNode } from "react";
import { Globe, MapPin, Users } from "lucide-react";
import type { CompanyRow } from "@/server/repo/companies";
import { Badge, Card, CompanyMark, SectionTitle } from "@/components/ui";
import { PostMedia } from "@/components/feed/post-media";
import { DIMENSION_LIST, GROWTH, IMPORTANCE_LABEL, phraseFor, type DimensionKey, type GrowthKey, type Importance } from "@/lib/matching/dimensions";
import { formatRelative } from "@/lib/format";

export interface CompanyPostRow { id: string; kind: string; title: string; body: string; media_style: string; media_caption: string | null; is_video: number; job_title: string | null; created_at: string }

export function CompanyHeader({ c, actions }: { c: CompanyRow; actions?: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <div className="h-24" style={{ background: c.brand_color }} aria-hidden />
      <div className="-mt-10 flex flex-col gap-4 px-5 pb-6 sm:flex-row sm:items-end sm:justify-between sm:px-7">
        <div>
          <CompanyMark name={c.name} color={c.brand_color} size={80} className="ring-4 ring-white" />
          <h1 className="mt-3 font-display text-[28px] font-bold leading-tight">{c.name}</h1>
          {c.tagline && <p className="mt-0.5 text-[15px] text-ink-muted">{c.tagline}</p>}
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-muted">
            {c.industry && <span>{c.industry}</span>}
            {c.location && <span className="flex items-center gap-1"><MapPin className="size-3.5" aria-hidden /> {c.location}</span>}
            {c.size_band && <span className="flex items-center gap-1"><Users className="size-3.5" aria-hidden /> {c.size_band}</span>}
            {c.website && <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1 hover:text-blue"><Globe className="size-3.5" aria-hidden /> Website</a>}
          </p>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </Card>
  );
}

export function CompanyAbout({ c, opportunities }: { c: CompanyRow; opportunities: GrowthKey[] }) {
  return (
    <Card as="section" className="p-5 sm:p-6" aria-labelledby="about-h">
      <h2 id="about-h" className="font-display text-[17px] font-bold">About</h2>
      {c.description && <p className="mt-2 whitespace-pre-wrap text-[14.5px] leading-relaxed">{c.description}</p>}
      {c.mission && <><h3 className="mt-5 text-[13px] font-semibold uppercase tracking-wide text-ink-soft">Mission</h3><p className="mt-1 text-[14.5px] leading-relaxed">{c.mission}</p></>}
      {c.products && <><h3 className="mt-5 text-[13px] font-semibold uppercase tracking-wide text-ink-soft">What we do</h3><p className="mt-1 text-[14.5px] leading-relaxed">{c.products}</p></>}
      {opportunities.length > 0 && (
        <>
          <h3 className="mt-5 text-[13px] font-semibold uppercase tracking-wide text-ink-soft">Development we offer</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">{opportunities.map((g) => <li key={g} className="rounded-full bg-sage px-3 py-1 text-[12.5px] text-sage-ink">{GROWTH[g].offer}</li>)}</ul>
        </>
      )}
    </Card>
  );
}

/** "What we value" vs "How we currently work", clearly labelled as self-reported. */
export function ValuesVsReality({
  valued,
  current,
  importance,
  note,
}: {
  valued: Record<DimensionKey, number | null>;
  current: Record<DimensionKey, number | null>;
  importance: Record<DimensionKey, Importance | null>;
  note: string | null;
}) {
  const rows = DIMENSION_LIST.filter((d) => valued[d.key] != null || current[d.key] != null);
  return (
    <Card as="section" className="p-5 sm:p-6" aria-labelledby="vr-h">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="vr-h" className="font-display text-[17px] font-bold">Workplace DNA</h2>
        <Badge tone="amber">Self-reported by the company</Badge>
      </div>
      <p className="mt-1 text-[13px] text-ink-muted">What the company says it values, next to how it says it currently works. Differences are shown openly.</p>
      {rows.length === 0 ? (
        <p className="mt-4 text-[14px] text-ink-muted">Not shared yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-[13.5px]">
            <caption className="sr-only">Values compared with current working practice</caption>
            <thead>
              <tr className="text-[12px] uppercase tracking-wide text-ink-soft">
                <th scope="col" className="pb-2 font-semibold">Dimension</th>
                <th scope="col" className="pb-2 font-semibold">What we value</th>
                <th scope="col" className="pb-2 font-semibold">How we currently work</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const v = valued[d.key];
                const cur = current[d.key];
                const gap = v != null && cur != null && Math.abs(v - cur) >= 0.3;
                return (
                  <tr key={d.key} className="border-t border-line align-top">
                    <th scope="row" className="py-2.5 pr-3 font-semibold">
                      {d.label}
                      {importance[d.key] && importance[d.key] !== "none" && <span className="block text-[11.5px] font-normal text-ink-soft">{IMPORTANCE_LABEL[importance[d.key]!]}</span>}
                    </th>
                    <td className="py-2.5 pr-3">{v == null ? <span className="text-ink-soft">No preference</span> : phraseFor(d.key, v)}</td>
                    <td className="py-2.5">
                      {cur == null ? <span className="text-ink-soft">Not stated</span> : phraseFor(d.key, cur)}
                      {gap && <span className="mt-1 block text-[12px] font-medium text-amber-ink">Still working towards this</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {note && <p className="mt-4 rounded-[10px] bg-ivory p-3 text-[13.5px] leading-relaxed ring-1 ring-line"><span className="font-semibold">In their words: </span>{note}</p>}
    </Card>
  );
}

export function PostGrid({ posts, color, renderActions }: { posts: CompanyPostRow[]; color: string; renderActions?: (p: CompanyPostRow) => ReactNode }) {
  if (!posts.length) return <p className="rounded-[12px] border border-dashed border-line-strong px-5 py-6 text-[14px] text-ink-muted">No posts yet.</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {posts.map((p) => (
        <article key={p.id} id={`post-${p.id}`} className="kv-card scroll-mt-24 overflow-hidden">
          <PostMedia style={p.media_style} color={color} caption={p.media_caption} title={p.title} isVideo={!!p.is_video} jobTitle={p.job_title} />
          <div className="p-4">
            <h3 className="font-display text-[15px] font-bold leading-snug">{p.title}</h3>
            <p className="mt-1 line-clamp-3 text-[13.5px] leading-relaxed text-ink-muted">{p.body}</p>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[12px] text-ink-soft">{formatRelative(p.created_at)}</span>
              {renderActions?.(p)}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="kv-link text-[13.5px]">{children}</Link>;
}
export { SectionTitle };

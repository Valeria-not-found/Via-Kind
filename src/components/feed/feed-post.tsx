import Link from "next/link";
import { Bookmark, Heart, Info } from "lucide-react";
import { clsx } from "clsx";
import type { FeedPost } from "@/server/repo/recommendations";
import { CompanyMark } from "@/components/ui";
import { reactToPostAction } from "@/app/actions/candidate-app";
import { formatRelative } from "@/lib/format";
import { PostMedia } from "./post-media";
import { ShareButton } from "./share-button";

const KIND_LABEL: Record<string, string> = { culture: "Culture", tour: "Workplace tour", employee: "Employee story", behind_scenes: "Behind the scenes", job: "Open role", project: "Project", event: "Event", achievement: "Milestone" };

export function FeedPostCard({ p }: { p: FeedPost }) {
  return (
    <article id={`post-${p.id}`} className="kv-card overflow-hidden" aria-labelledby={`pt-${p.id}`}>
      <header className="flex items-center gap-3 px-4 py-3">
        <Link href={`/candidate/companies/${p.company_slug}`} className="flex min-w-0 flex-1 items-center gap-3">
          <CompanyMark name={p.company_name} color={p.brand_color} size={38} />
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-semibold hover:text-blue">{p.company_name}</span>
            <span className="block truncate text-[12px] text-ink-muted">{KIND_LABEL[p.kind] ?? p.kind} · {formatRelative(p.created_at)}</span>
          </span>
        </Link>
      </header>
      <PostMedia style={p.media_style} color={p.brand_color} caption={p.media_caption} title={p.title} isVideo={!!p.is_video} jobTitle={p.job_title} />
      <div className="flex items-center gap-1 px-2 pt-2">
        <form action={reactToPostAction}>
          <input type="hidden" name="postId" value={p.id} />
          <input type="hidden" name="kind" value="like" />
          <button className={clsx("flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] hover:bg-ivory", p.liked ? "text-rose-ink" : "text-ink-muted hover:text-navy")} aria-pressed={!!p.liked} aria-label={p.liked ? "Unlike" : "Like"}>
            <Heart className={clsx("size-[18px]", p.liked && "fill-current")} aria-hidden /> <span className="hidden sm:inline">{p.liked ? "Liked" : "Like"}</span>
          </button>
        </form>
        <form action={reactToPostAction}>
          <input type="hidden" name="postId" value={p.id} />
          <input type="hidden" name="kind" value="save" />
          <button className={clsx("flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] hover:bg-ivory", p.saved ? "text-blue" : "text-ink-muted hover:text-navy")} aria-pressed={!!p.saved} aria-label={p.saved ? "Remove from saved" : "Save"}>
            <Bookmark className={clsx("size-[18px]", p.saved && "fill-current")} aria-hidden /> <span className="hidden sm:inline">{p.saved ? "Saved" : "Save"}</span>
          </button>
        </form>
        <ShareButton path={`/candidate/companies/${p.company_slug}#post-${p.id}`} title={p.title} />
        {p.job_id && <Link href={`/candidate/jobs/${p.job_id}`} className="ml-auto mr-2 rounded-full bg-navy px-3.5 py-1.5 text-[12.5px] font-semibold text-ivory hover:bg-navy-80">View role</Link>}
      </div>
      <div className="px-4 pb-4 pt-1">
        <h2 id={`pt-${p.id}`} className="font-display text-[16px] font-bold leading-snug">{p.title}</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-navy-80">{p.body}</p>
        <p className="mt-3 flex items-start gap-1.5 text-[12.5px] text-ink-muted"><Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {p.reason}</p>
      </div>
    </article>
  );
}

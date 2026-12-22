import Link from "next/link";
import { Trash2 } from "lucide-react";
import { requireEmployer } from "@/server/auth/session";
import { getCompany, getCompanyOpportunities, listCompanyPosts, valuedValues } from "@/server/repo/companies";
import { CompanyAbout, CompanyHeader, PostGrid, ValuesVsReality } from "@/components/company/company-profile";
import { CompanyForm } from "@/components/employer/editors";
import { PostComposer } from "@/components/employer/post-composer";
import { LinkButton, Notice, SectionTitle } from "@/components/ui";
import { deletePostAction, publishCompanyAction } from "@/app/actions/employer";

export const metadata = { title: "Company profile" };

export default async function CompanyPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit } = await searchParams;
  const user = await requireEmployer();
  const c = (await getCompany(user.companyId))!;
  const v = await valuedValues(c.id);
  const cur = await valuedValues(c.id, "company_current");
  const posts = await listCompanyPosts(c.id);
  return (
    <div className="flex flex-col gap-6">
      {c.status !== "published" && (
        <Notice tone="amber" title="Your company profile isn't public yet">
          Candidates can see it once you publish.{" "}
          <form action={publishCompanyAction} className="inline"><button className="kv-link font-semibold">Publish now</button></form>
        </Notice>
      )}
      <CompanyHeader
        c={c}
        actions={edit ? <LinkButton href="/employer/company" variant="secondary">Done</LinkButton> : <LinkButton href="/employer/company?edit=1" variant="secondary">Edit details</LinkButton>}
      />
      {edit ? (
        <div className="kv-card p-5 sm:p-6"><CompanyForm c={{ ...c } as unknown as Record<string, string | null>} submitLabel="Save changes" /></div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <CompanyAbout c={c} opportunities={await getCompanyOpportunities(c.id)} />
          <div>
            <ValuesVsReality valued={v.values} current={cur.values} importance={v.importance} note={c.reality_note} />
            <p className="mt-2 text-right text-[13px]"><Link href="/employer/dna" className="kv-link">Edit Workplace DNA</Link></p>
          </div>
        </div>
      )}
      <section aria-labelledby="posts-h" className="mt-4">
        <SectionTitle id="posts-h">Posts</SectionTitle>
        <p className="-mt-2 mb-4 text-[13.5px] text-ink-muted">Posts appear on your profile and in candidates&apos; discovery feeds, ordered by relevance to each candidate, never by popularity. Like counts aren&apos;t shown to anyone.</p>
        <PostComposer color={c.brand_color} />
        <div className="mt-6">
          <PostGrid
            posts={posts}
            color={c.brand_color}
            renderActions={(p) => (
              <form action={deletePostAction}>
                <input type="hidden" name="postId" value={p.id} />
                <button className="rounded-md p-1.5 text-ink-soft hover:bg-rose-soft hover:text-rose-ink" aria-label={`Delete post: ${p.title}`}><Trash2 className="size-4" aria-hidden /></button>
              </form>
            )}
          />
        </div>
      </section>
    </div>
  );
}

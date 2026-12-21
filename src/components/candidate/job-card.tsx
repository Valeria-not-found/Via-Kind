import Link from "next/link";
import { MapPin } from "lucide-react";
import { CompanyMark } from "@/components/ui";
import { MatchFacets, QualificationBadge } from "@/components/match";
import { WORK_ARRANGEMENT_LABEL, EMPLOYMENT_TYPE_LABEL, type WorkArrangement, type EmploymentType } from "@/lib/matching/dimensions";
import type { MatchResult } from "@/lib/matching/types";

export function JobCard({
  job,
  match,
  highlight,
}: {
  job: { id: string; title: string; summary: string; location: string; work_arrangement: string; employment_type: string; company_name: string; brand_color: string };
  match?: MatchResult;
  highlight?: string;
}) {
  return (
    <Link href={`/candidate/jobs/${job.id}`} className="kv-card group flex flex-col gap-3 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-start gap-3">
        <CompanyMark name={job.company_name} color={job.brand_color} size={40} />
        <div className="min-w-0">
          <p className="text-[12.5px] text-ink-muted">{job.company_name}</p>
          <h3 className="font-display text-[16px] font-bold leading-snug group-hover:text-blue">{job.title}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-ink-muted">
            <MapPin className="size-3.5" aria-hidden /> {job.location} · {WORK_ARRANGEMENT_LABEL[job.work_arrangement as WorkArrangement]} · {EMPLOYMENT_TYPE_LABEL[job.employment_type as EmploymentType]}
          </p>
        </div>
      </div>
      {highlight && <p className="text-[13.5px] leading-relaxed text-navy-80">{highlight}</p>}
      {match && (
        <div className="mt-auto flex flex-col gap-2">
          <MatchFacets match={match} size="sm" />
          <QualificationBadge match={match} />
        </div>
      )}
    </Link>
  );
}

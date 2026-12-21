import { Badge, type Tone } from "@/components/ui";
import { STATUS_LABEL, type ApplicationStatus } from "@/content/sections";

const TONE: Record<ApplicationStatus, Tone> = {
  submitted: "neutral",
  viewed: "lavender",
  in_review: "blue",
  interview_requested: "blue",
  offer_received: "sage",
  accepted: "sage",
  rejected: "neutral",
  withdrawn: "neutral",
};

export function StatusBadge({ status }: { status: string }) {
  const s = status as ApplicationStatus;
  return <Badge tone={TONE[s] ?? "neutral"}>{STATUS_LABEL[s] ?? status}</Badge>;
}

export const PROGRESS_STEPS: ApplicationStatus[] = ["submitted", "viewed", "in_review", "interview_requested", "offer_received", "accepted"];

export function StatusTrack({ status }: { status: string }) {
  const idx = PROGRESS_STEPS.indexOf(status as ApplicationStatus);
  const ended = status === "rejected" || status === "withdrawn";
  return (
    <ol className="flex items-center gap-1" aria-label={`Application status: ${STATUS_LABEL[status as ApplicationStatus]}`}>
      {PROGRESS_STEPS.map((s, i) => (
        <li key={s} className="flex flex-1 flex-col gap-1.5">
          <span className={`h-1 rounded-full ${!ended && i <= idx ? "bg-blue" : "bg-line"}`} aria-hidden />
          <span className={`hidden text-[11px] sm:block ${!ended && i === idx ? "font-semibold text-navy" : "text-ink-soft"}`}>{STATUS_LABEL[s]}</span>
        </li>
      ))}
    </ol>
  );
}

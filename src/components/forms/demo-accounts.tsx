import { demoLoginAction } from "@/app/actions/auth";
import { Avatar } from "@/components/ui";
import { ArrowRight } from "lucide-react";

export const DEMO_ACCOUNTS = [
  { email: "lena@kindva.demo", name: "Lena Hoffmann", role: "Candidate", note: "Frontend developer, Berlin" },
  { email: "hr@northvale.demo", name: "Katrin Albers", role: "Employer", note: "Northvale Freight Systems" },
  { email: "people@atelierloop.demo", name: "Jana Moreau", role: "Employer", note: "Atelier Loop" },
  { email: "hello@fjordfield.demo", name: "Tobias Lind", role: "Employer", note: "Fjord & Field" },
  { email: "elif@kindva.demo", name: "Elif Demir", role: "Employee", note: "Monthly check-ins" },
];

export function DemoAccounts({ compact }: { compact?: boolean }) {
  return (
    <ul className="grid gap-1.5">
      {(compact ? DEMO_ACCOUNTS.slice(0, 3) : DEMO_ACCOUNTS).map((a) => (
        <li key={a.email}>
          <form action={demoLoginAction}>
            <input type="hidden" name="email" value={a.email} />
            <button
              type="submit"
              className="group flex w-full items-center gap-3 rounded-[12px] border border-line bg-white px-3 py-2.5 text-left transition-all hover:border-blue/40 hover:shadow-lift"
            >
              <Avatar name={a.name} size={34} />
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold text-navy">
                  {a.name} <span className="ml-1 font-normal text-ink-soft">· {a.role}</span>
                </span>
                <span className="block truncate text-[12.5px] text-ink-muted">{a.note}</span>
              </span>
              <ArrowRight className="size-4 text-ink-soft transition-transform group-hover:translate-x-0.5 group-hover:text-blue" aria-hidden />
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

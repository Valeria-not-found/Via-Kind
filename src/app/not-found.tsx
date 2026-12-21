import { Logo } from "@/components/brand";
import { LinkButton } from "@/components/ui";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo href="/" />
      <div>
        <p className="kv-eyebrow">404</p>
        <h1 className="mt-2 font-display text-[30px] font-bold">This page isn&apos;t here</h1>
        <p className="mx-auto mt-2 max-w-md text-[15px] text-ink-muted">It may have moved, or you may not have access to it. Withdrawn applications and hidden profiles are no longer visible to employers.</p>
      </div>
      <LinkButton href="/">Back to KINDVA</LinkButton>
    </main>
  );
}

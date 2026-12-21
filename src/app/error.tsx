"use client";
import { useEffect } from "react";
import { Button, LinkButton } from "@/components/ui";

/** Route-level error boundary. Shows no technical details; the digest helps match server logs. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("KINDVA error", error.digest ?? "");
  }, [error]);
  return (
    <main id="main" className="flex min-h-[70vh] flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="kv-eyebrow">Something went wrong</p>
      <h1 className="font-display text-[28px] font-bold">We couldn&apos;t load this page</h1>
      <p className="max-w-md text-[15px] text-ink-muted">Your data is safe. Try again, or go back to the start.{error.digest && <span className="mt-1 block text-[12px] text-ink-soft">Reference: {error.digest}</span>}</p>
      <div className="flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <LinkButton href="/" variant="secondary">Home</LinkButton>
      </div>
    </main>
  );
}

"use client";
import { useState } from "react";
import { Check, Share2 } from "lucide-react";

export function ShareButton({ path, title }: { path: string; title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = new URL(path, window.location.origin).toString();
        try {
          if (navigator.share) await navigator.share({ title, url });
          else {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }
        } catch {
          /* user cancelled */
        }
      }}
      className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] text-ink-muted hover:bg-ivory hover:text-navy"
      aria-label={copied ? "Link copied" : `Share: ${title}`}
    >
      {copied ? <Check className="size-[18px] text-sage-ink" aria-hidden /> : <Share2 className="size-[18px]" aria-hidden />}
      <span className="hidden sm:inline">{copied ? "Copied" : "Share"}</span>
    </button>
  );
}

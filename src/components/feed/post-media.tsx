import { Play } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Designed visual compositions for company posts. No stock photography or
 * generated imagery: each style is a calm, typographic or geometric layout in
 * the company's brand colour. A real media upload (images / short video) would
 * replace these; see docs/INTEGRATIONS.md.
 */
export function PostMedia({ style, color, caption, title, isVideo, jobTitle }: { style: string; color: string; caption: string | null; title: string; isVideo?: boolean; jobTitle?: string | null }) {
  const c = color;
  const frame = { title, caption, isVideo };
  switch (style) {
    case "stat":
      return (
        <Frame {...frame} bg={c}>
          <div className="absolute inset-0 flex flex-col justify-center px-7 text-white">
            <p className="font-display text-[56px] font-extrabold leading-none tracking-tight sm:text-[68px]">{caption?.split(" ")[0] ?? "—"}</p>
            <p className="mt-2 max-w-[80%] text-[15px] text-white/85">{caption?.split(" ").slice(1).join(" ") || title}</p>
          </div>
          <div className="absolute -right-10 -top-10 size-44 rounded-full border-[18px] border-white/10" aria-hidden />
        </Frame>
      );
    case "quote":
      return (
        <Frame {...frame} bg="#E8E7F5">
          <div className="absolute inset-0 flex flex-col justify-center px-8">
            <span className="font-display text-[64px] leading-none" style={{ color: c }} aria-hidden>“</span>
            <p className="-mt-4 font-display text-[19px] font-semibold leading-snug text-navy sm:text-[21px]">{caption ?? title}</p>
          </div>
        </Frame>
      );
    case "job":
      return (
        <Frame {...frame} bg="#18243A">
          <div className="absolute inset-0 flex flex-col justify-between p-6 text-white">
            <span className="w-fit rounded-full px-3 py-1 text-[11.5px] font-semibold" style={{ background: c }}>We&apos;re hiring</span>
            <div>
              <p className="font-display text-[26px] font-bold leading-tight">{jobTitle ?? caption ?? title}</p>
              {caption && jobTitle && <p className="mt-1 text-[13.5px] text-white/70">{caption}</p>}
            </div>
          </div>
          <div className="absolute right-6 top-6 grid grid-cols-3 gap-1.5" aria-hidden>
            {Array.from({ length: 9 }).map((_, i) => <span key={i} className="size-2 rounded-full" style={{ background: i % 4 === 0 ? c : "rgba(255,255,255,.18)" }} />)}
          </div>
        </Frame>
      );
    case "blueprint":
      return (
        <Frame {...frame} bg="#18243A">
          <svg className="absolute inset-0 size-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden>
            <defs>
              <pattern id={`g-${c}`} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(255,255,255,.07)" /></pattern>
            </defs>
            <rect width="400" height="300" fill={`url(#g-${c})`} />
            <rect x="60" y="70" width="120" height="80" fill="none" stroke={c} strokeWidth="2" />
            <rect x="220" y="110" width="110" height="110" fill="none" stroke="rgba(255,255,255,.5)" strokeWidth="1.5" />
            <path d="M180 110H220M120 150V220H220" fill="none" stroke="rgba(255,255,255,.5)" strokeDasharray="4 4" />
            <circle cx="120" cy="220" r="5" fill={c} />
          </svg>
          <Cap dark caption={caption} />
        </Frame>
      );
    case "grid":
      return (
        <Frame {...frame}>
          <div className="absolute inset-5 grid grid-cols-3 grid-rows-2 gap-2.5" aria-hidden>
            <span className="col-span-2 rounded-[14px]" style={{ background: c }} />
            <span className="rounded-[14px] bg-[#DCE7DE]" />
            <span className="rounded-[14px] bg-[#E8E7F5]" />
            <span className="rounded-full bg-navy" />
            <span className="rounded-[14px] border-2" style={{ borderColor: c }} />
          </div>
          {caption && <p className="absolute bottom-8 left-8 rounded-full bg-white px-3 py-1 text-[12.5px] font-semibold text-navy shadow-sm">{caption}</p>}
        </Frame>
      );
    case "wave":
      return (
        <Frame {...frame} bg="#DCE7DE">
          <svg className="absolute inset-0 size-full" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <path key={i} d={`M0 ${120 + i * 40} C100 ${80 + i * 40}, 200 ${170 + i * 40}, 400 ${110 + i * 40}`} fill="none" stroke={i === 1 ? c : "rgba(24,36,58,.18)"} strokeWidth={i === 1 ? 4 : 2} />
            ))}
          </svg>
          <Cap caption={caption} />
        </Frame>
      );
    case "event":
      return (
        <Frame {...frame}>
          <div className="absolute left-6 top-6 w-24 overflow-hidden rounded-[14px] bg-white text-center shadow-sm ring-1 ring-line" aria-hidden>
            <p className="py-1 text-[11px] font-bold uppercase tracking-wider text-white" style={{ background: c }}>{caption?.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*/)?.[0]?.slice(0, 3) ?? "Event"}</p>
            <p className="py-2 font-display text-[30px] font-extrabold text-navy">{caption?.match(/\b\d{1,2}\b/)?.[0] ?? "•"}</p>
          </div>
          <div className="absolute bottom-0 right-0 size-40 rounded-tl-full" style={{ background: c, opacity: 0.15 }} aria-hidden />
          <Cap caption={caption} />
        </Frame>
      );
    case "flow":
      return (
        <Frame {...frame} bg="#E8E7F5">
          <div className="absolute inset-x-6 top-1/2 flex -translate-y-1/2 items-center justify-between" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex flex-1 items-center last:flex-none">
                <span className="flex size-11 items-center justify-center rounded-full text-[13px] font-bold" style={i === 2 ? { background: c, color: "white" } : { background: "white", color: "#18243A" }}>{i + 1}</span>
                {i < 3 && <span className="h-0.5 flex-1 bg-navy/20" />}
              </div>
            ))}
          </div>
          <Cap caption={caption} />
        </Frame>
      );
    case "doc":
      return (
        <Frame {...frame}>
          <div className="absolute left-1/2 top-6 h-[78%] w-[52%] -translate-x-1/2 rotate-[-3deg] rounded-[10px] bg-white p-4 shadow-md ring-1 ring-line" aria-hidden>
            <span className="block h-2.5 w-2/3 rounded-full" style={{ background: c }} />
            {[90, 75, 85, 60, 80].map((w, i) => <span key={i} className="mt-2.5 block h-1.5 rounded-full bg-line" style={{ width: `${w}%` }} />)}
          </div>
          <Cap caption={caption} />
        </Frame>
      );
    case "field":
    default:
      return (
        <Frame {...frame} bg={c}>
          <div className="absolute inset-0 grid grid-cols-6 gap-3 p-6 opacity-30" aria-hidden>
            {Array.from({ length: 24 }).map((_, i) => <span key={i} className="aspect-square rounded-full bg-white" style={{ transform: `scale(${0.25 + ((i * 37) % 10) / 13})` }} />)}
          </div>
          <Cap dark caption={caption} />
        </Frame>
      );
  }
}

function Frame({ children, bg = "#F7F6F2", title, caption, isVideo }: { children: ReactNode; bg?: string; title: string; caption: string | null; isVideo?: boolean }) {
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden" style={{ background: bg }} role="img" aria-label={`${title}${caption ? `: ${caption}` : ""}`}>
      {children}
      {isVideo && (
        <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-navy/80 px-2.5 py-1 text-[11px] font-semibold text-white">
          <Play className="size-3 fill-current" aria-hidden /> Video · preview
        </span>
      )}
    </div>
  );
}

function Cap({ dark, caption }: { dark?: boolean; caption: string | null }) {
  return caption ? <p className={`absolute bottom-4 left-5 right-5 font-display text-[15px] font-semibold leading-snug ${dark ? "text-white" : "text-navy"}`}>{caption}</p> : null;
}

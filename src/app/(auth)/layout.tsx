import { Logo, Monogram } from "@/components/brand";
import { m } from "@/lib/i18n";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,560px)]">
      <aside className="relative hidden overflow-hidden bg-navy text-ivory lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="flex items-center gap-3">
          <Monogram size={32} tone="blue" />
          <span className="font-display text-[15px] font-extrabold tracking-[0.18em]">KINDVA</span>
        </div>
        <div className="relative z-10 max-w-md">
          <p className="font-display text-[34px] font-bold leading-[1.15] tracking-tight">{m.landing.principle}</p>
          <p className="mt-6 text-[14px] text-ivory/60">{m.landing.finalTitle}</p>
        </div>
        <svg className="pointer-events-none absolute -right-24 bottom-[-80px] opacity-[0.12]" width="520" height="520" viewBox="0 0 32 32" aria-hidden>
          <path d="M10 8.5v15M21 8.5 11.2 16.6M13.4 14.9 17.6 23.5" stroke="#F7F6F2" strokeWidth="1" strokeLinecap="round" fill="none" />
          <path d="M17.6 23.5 23.4 11.6" stroke="#7F90F0" strokeWidth="1" strokeLinecap="round" />
        </svg>
      </aside>
      <main id="main" className="flex flex-col px-6 py-8 sm:px-12">
        <div className="lg:hidden"><Logo /></div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10 animate-fade-up">{children}</div>
      </main>
    </div>
  );
}

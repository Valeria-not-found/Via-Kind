import type { Metadata, Viewport } from "next";
import "./globals.css";
import { m } from "@/lib/i18n";

export const metadata: Metadata = {
  title: { default: "KINDVA: More than a CV. A better connection.", template: "%s · KINDVA" },
  description: "KINDVA matches people and workplaces on qualifications, working preferences, culture and ambition, with every match explained.",
  applicationName: "KINDVA",
};

export const viewport: Viewport = { themeColor: "#F7F6F2", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-navy focus:px-4 focus:py-2 focus:text-ivory">
          {m.nav.skip}
        </a>
        {children}
      </body>
    </html>
  );
}

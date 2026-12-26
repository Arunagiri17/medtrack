import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Corners } from "./Corners";

const LINKS = [["Portfolio", "https://arunagiri.dev"], ["GitHub", "https://github.com/Arunagiri17"], ["LinkedIn", "https://www.linkedin.com/in/arunagiri17/"]];

export function Footer() {
  return (
    <footer className="relative isolate overflow-clip bg-night text-white">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(44rem_26rem_at_50%_40%,#1d49d6,transparent)] opacity-60" />
      <div className="px-6 py-24 sm:py-36">
        {/* The scanner from the first screen closes in on the last step. */}
        <div className="group relative mx-auto flex max-w-2xl flex-col items-center px-6 py-12 text-center sm:py-16">
          <div aria-hidden className="focus-in absolute inset-0"><Corners /></div>
          <h2 className="text-4xl tracking-[-0.015em] text-balance sm:text-6xl">Now try the real thing.</h2>
          <p className="mt-4 text-lg text-[#dbe2f8]">Pick a role and look around. No account needed.</p>
          <Link href="/login/" className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-6 font-semibold text-night transition hover:bg-[#dbe2f8] focus-visible:outline-white active:scale-[.98]">
            Choose a role <ArrowRight className="size-5 transition group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>
      </div>
      <div className="border-t border-white/20">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <Logo />
            <p className="mt-2 text-sm text-[#dbe2f8]">A portfolio project by Arunagiri K. All data is fictional.</p>
          </div>
          <nav aria-label="Author" className="flex flex-wrap gap-x-6">
            {LINKS.map(([label, href]) => (
              <a key={label} href={href} className="inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline focus-visible:outline-white">{label}</a>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}

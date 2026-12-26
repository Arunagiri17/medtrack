"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";

const SECTIONS = [["see-it-work", "See it work"], ["the-app", "The app"], ["questions", "Questions"]];

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [current, setCurrent] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    const observer = new IntersectionObserver(
      (entries) => entries.forEach(({ target, isIntersecting }) => setCurrent((now) => (isIntersecting ? target.id : now === target.id ? "" : now))),
      { rootMargin: "-45% 0px -55%" },
    );
    SECTIONS.forEach(([id]) => observer.observe(document.getElementById(id)!));
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const links = (className: string) =>
    SECTIONS.map(([id, label]) => (
      <a key={id} href={`#${id}`} aria-current={current === id ? "location" : undefined} onClick={() => setOpen(false)} className={`inline-flex min-h-11 items-center rounded-lg font-semibold text-[#dbe2f8] transition hover:text-white focus-visible:outline-white ${className}`}>
        {label}
      </a>
    ));

  return (
    <header className={`fixed inset-x-0 top-0 z-30 text-white transition-colors duration-300 ${scrolled || open ? "bg-night shadow-[0_1px_0_#2f3f7c]" : ""}`}>
      <div className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between gap-4 px-6 sm:px-8">
        <a href="#top" aria-label="MedTrack, back to top" className="inline-flex min-h-11 items-center rounded-lg focus-visible:outline-white"><Logo /></a>
        <div className="flex items-center gap-2">
          <nav aria-label="Main" className="hidden items-center gap-2 md:flex">
            {links("relative px-3 after:absolute after:inset-x-3 after:bottom-1.5 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-[#8fabff] after:transition-transform after:duration-300 aria-[current]:text-white aria-[current]:after:scale-x-100")}
          </nav>
          <Link href="/login/" className="inline-flex min-h-11 items-center rounded-xl border border-white/50 px-5 font-semibold transition hover:border-white hover:bg-white hover:text-night focus-visible:outline-white md:ml-3">Sign in</Link>
          <button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} className="-mr-2 grid size-11 place-items-center rounded-xl focus-visible:outline-white md:hidden">
            {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
          </button>
        </div>
      </div>
      <nav id="menu" aria-label="Sections" hidden={!open} className="rise border-t border-night-soft px-6 py-3 md:hidden">
        {links("w-full text-lg")}
      </nav>
    </header>
  );
}

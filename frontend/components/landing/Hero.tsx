"use client";

import { ArrowDown, ArrowRight, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CalibrationTag, DeviceIcon } from "@/components/device";
import { Corners } from "./Corners";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const DEVICES = [
  { state: "ready", category: "Neonatal", name: "Infant incubator", department: "Neonatal", assetTag: "NIC-INC-001", last: "2026-10-04", next: "2027-04-02", answer: "Yes. It's ready to use.", color: "#5fd894", glow: "#0a7a3d" },
  { state: "repair", category: "Respiratory", name: "Ventilator", department: "ICU", assetTag: "ICU-VEN-001", last: "2026-06-14", next: "2026-12-11", answer: "No. It's under repair.", color: "#ff9191", glow: "#b8212b" },
  { state: "soon", category: "Monitoring", name: "Patient monitor", department: "ICU", assetTag: "ICU-MON-001", last: "2026-01-10", next: "2027-01-10", answer: "Yes, but calibrate it soon.", color: "#f7bd55", glow: "#a86a00" },
] as const;

/** The headline asks a question and the scanner answers it, one device at a time. */
export function Hero() {
  const [active, setActive] = useState(0);
  const [scanned, setScanned] = useState(false);
  const [playing, setPlaying] = useState(true);
  const device = DEVICES[active];

  function scan(index: number) {
    setActive(index);
    setScanned(false);
  }

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (scanned && (still || !playing)) return;
    const timer = setTimeout(
      () => {
        if (!scanned) return setScanned(true);
        setActive((active + 1) % DEVICES.length);
        setScanned(false);
      },
      scanned ? 3200 : still ? 0 : 1500,
    );
    return () => clearTimeout(timer);
  }, [active, scanned, playing]);

  return (
    <section id="top" aria-label="Introduction" className="relative isolate flex min-h-svh flex-col pt-18 overflow-clip bg-night text-white">
      {/* The room takes the color of the answer. */}
      {DEVICES.map(({ state, glow }, index) => (
        <div key={state} aria-hidden className={`absolute inset-0 -z-10 transition-opacity duration-1000 ${scanned && index === active ? "opacity-60" : "opacity-0"}`} style={{ background: `radial-gradient(40rem 34rem at var(--glow-x) var(--glow-y), ${glow}, transparent)` }} />
      ))}
      <div className="mx-auto grid w-full max-w-6xl flex-1 content-start items-center gap-x-10 gap-y-4 px-6 pb-8 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:content-center lg:pb-20">
        <div>
          <h1 className="text-[2.6rem] leading-[1.02] sm:text-7xl xl:text-[4.9rem]">Is this device safe to use?</h1>
          <p className="mt-3 min-h-9 text-2xl font-semibold sm:mt-6 sm:min-h-12 sm:text-4xl" style={{ color: scanned ? device.color : "#c3cdf0" }}>
            <span key={`${active}${scanned}`} className="answer inline-block">{scanned ? device.answer : "Scanning…"}</span>
          </p>
          <p className="mt-3 max-w-md text-[#dbe2f8] sm:mt-6 sm:text-lg">
            MedTrack keeps calibration, breakdowns and repairs for every device in the hospital behind one scan.
          </p>
          <div className="mt-5 flex flex-wrap gap-x-3 gap-y-1 sm:mt-8">
            <Link href="/login/" className="group inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 sm:px-6 font-semibold text-night transition hover:bg-[#dbe2f8] focus-visible:outline-white active:scale-[.98]">
              Try the live demo <ArrowRight className="size-5 transition group-hover:translate-x-1" aria-hidden />
            </Link>
            <a href="#see-it-work" className="inline-flex min-h-12 items-center gap-2 rounded-xl px-1 font-semibold sm:px-3 underline-offset-4 hover:underline focus-visible:outline-white">
              See it work <ArrowDown className="size-4" aria-hidden />
            </a>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <div aria-hidden className="relative h-[calc(400px*var(--s))] w-full [--s:.68] sm:[--s:1] xl:[--s:1.15]">
            <div className="absolute top-1/2 left-1/2 size-0 scale-(--s)">
              {DEVICES.map(({ state, name, department, assetTag, last, next }, index) => {
                const place = ((index - active + 4) % 3) - 1; // -1 left, 0 under the scanner, 1 right
                return (
                  <div key={assetTag} className="absolute w-64 transition-[transform,filter] duration-700 ease-[cubic-bezier(.2,.8,.2,1)]" style={{ zIndex: place === 0 ? 1 : 0, transform: `translate(-50%, -50%) translateX(${place * 165}px) rotate(${place * 9}deg) scale(${place === 0 ? 1 : 0.78})`, filter: place === 0 ? "none" : "brightness(.45)" }}>
                    <CalibrationTag unscanned={place !== 0 || !scanned} {...{ state, name, department, assetTag, last, next }} qr={SITE} />
                  </div>
                );
              })}
              <div className={`absolute z-10 h-[372px] w-[316px] -translate-1/2 transition-[scale] duration-500 ${scanned ? "scale-100" : "scale-[1.07]"}`}>
                <Corners />
                {!scanned && <span key={active} className="beam absolute inset-x-3 top-0 h-1 rounded-full bg-[#8fabff] shadow-[0_0_28px_8px_#5b82ff]" />}
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 sm:mt-6" role="group" aria-label="Choose a device to scan">
            {DEVICES.map(({ name, category }, index) => (
              <button key={name} aria-label={`Scan the ${name.toLowerCase()}`} aria-pressed={index === active} onClick={() => { setPlaying(false); scan(index); }} className="grid size-11 place-items-center rounded-full border border-white/40 transition hover:border-white focus-visible:outline-white aria-pressed:bg-white aria-pressed:text-night">
                <DeviceIcon category={category} className="size-5" />
              </button>
            ))}
            <button aria-label={playing ? "Pause animation" : "Play animation"} onClick={() => setPlaying(!playing)} className="ml-2 grid size-11 place-items-center rounded-full transition hover:bg-white/15 focus-visible:outline-white motion-reduce:hidden">
              {playing ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

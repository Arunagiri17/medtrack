"use client";

import { ArrowRight, Check, CircleCheck, ClipboardPlus, Clock, MessageSquareWarning, QrCode, ScanLine, ShieldCheck, Smartphone, TriangleAlert, Wrench, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { STATE } from "@/components/device";

function Node({ icon: Icon, label, strong }: { icon: LucideIcon; label: string; strong?: boolean }) {
  return (
    <span className="flex w-20 shrink-0 flex-col items-center gap-2.5 text-center text-sm leading-tight font-semibold sm:w-28 sm:text-base">
      <span className={`grid size-16 place-items-center rounded-2xl sm:size-20 ${strong ? "bg-brand text-(--on-brand)" : "border border-line bg-surface text-brand"}`}><Icon className="size-7 sm:size-9" /></span>
      {label}
    </span>
  );
}
/** A line with something moving along it, level with the middle of the icons */
function Wire({ late }: { late?: boolean }) {
  return (
    <span className="relative mt-8 h-0.5 min-w-4 flex-1 self-start bg-control/60 sm:mt-10">
      <span className="absolute -top-[3px] right-0 size-2 rotate-45 border-t-2 border-r-2 border-control" />
      <span className={`courier absolute inset-x-0 -top-[5px] block opacity-0 ${late ? "[animation-delay:.75s]" : ""}`}><span className="block size-3 rounded-full bg-brand" /></span>
    </span>
  );
}
/** Statuses as they look on a tag. Later ones drop in. */
function Bands({ items }: { items: [string, string, LucideIcon, string][] }) {
  return (
    <span className="grid w-full max-w-sm gap-3 text-left">
      {items.map(([when, says, Icon, color], index) => (
        <span key={when} className={`block rounded-2xl p-5 ${color} ${index > 0 ? "arrive" : ""}`}><span className="text-sm">{when}</span><strong className="mt-1 flex items-center gap-3 text-2xl leading-tight font-semibold"><Icon className="size-7 shrink-0" />{says}</strong></span>
      ))}
    </span>
  );
}
const Flow = ({ children }: { children: ReactNode }) => <span className="flex w-full max-w-md items-start">{children}</span>;

const PAPER = "bg-[#55617d] text-white";
const QUESTIONS: [string, string, ReactNode][] = [
  [
    "Who uses MedTrack?",
    "Ward staff check devices and report problems. Technicians repair and service them. Admins register devices and assign the work. Each person opens to their own tasks.",
    <span key="who" className="flex gap-3 sm:gap-6"><Node icon={ClipboardPlus} label="Ward staff" /><Node icon={Wrench} label="Technicians" strong /><Node icon={ShieldCheck} label="Admins" /></span>,
  ],
  [
    "How do I check a device?",
    "Scan its tag with your phone and sign in. The first thing you see is whether it's ready to use, with the reason underneath.",
    <Flow key="check"><Node icon={QrCode} label="Tag" /><Wire /><Node icon={Smartphone} label="Your phone" strong /><Wire late /><Node icon={CircleCheck} label="The answer" /></Flow>,
  ],
  [
    "What happens when something breaks?",
    "Anyone on the team can report it. Tick “Device can't be used” and everyone sees “Do not use” straight away. A technician then takes the ticket, and you can follow it until it's fixed.",
    <Flow key="breaks"><Node icon={MessageSquareWarning} label="Reported" /><Wire /><Node icon={Wrench} label="Being repaired" strong /><Wire late /><Node icon={CircleCheck} label="Fixed" /></Flow>,
  ],
  [
    "What if calibration runs out?",
    "MedTrack warns you 30 days before it's due. If the date passes, the device shows “Do not use” until a technician records a new calibration.",
    <Bands key="calibration" items={[["30 days before", "Due soon", Clock, STATE.soon.solid], ["After the date", "Do not use", TriangleAlert, STATE.overdue.solid]]} />,
  ],
  [
    "Can a faulty device slip back into use?",
    "No. If two faults put a device out of service, fixing one isn't enough. It stays blocked until both are fixed.",
    <Bands key="faults" items={[["1 of 2 faults fixed", "Do not use", Wrench, STATE.repair.solid], ["2 of 2 faults fixed", "Ready to use", Check, STATE.ready.solid]]} />,
  ],
  [
    "Why don't printed tags say “Ready”?",
    "Paper can't update. A printed tag says “Scan before use”, so an old label never vouches for a broken device.",
    <Bands key="tag" items={[["On paper", "Scan before use", ScanLine, PAPER], ["On screen, right now", "Do not use", Wrench, STATE.repair.solid]]} />,
  ],
];

/** Pick a question on the left and its answer fills the right. On a phone it opens in place. */
export function Questions() {
  const [open, setOpen] = useState(0);
  return (
    <section id="questions" aria-labelledby="questions-title">
      <div className="mx-auto max-w-6xl px-6 py-16 sm:px-8 sm:py-28">
        <h2 id="questions-title" className="text-4xl leading-[1.05] tracking-[-0.02em] sm:text-5xl">Questions worth asking.</h2>
        <ul className="relative mt-10 space-y-2 sm:mt-14 lg:flex lg:min-h-[34rem] lg:flex-col lg:justify-between lg:space-y-0">
          {QUESTIONS.map(([question, answer, picture], index) => {
            const active = index === open;
            return (
              <li key={question}>
                <button aria-expanded={active} aria-controls={`answer-${index}`} onClick={() => setOpen(index)} className={`group flex min-h-18 w-full items-center justify-between gap-4 rounded-2xl px-6 py-4 text-left text-lg leading-snug font-semibold transition duration-300 lg:w-[38%] ${active ? "bg-brand text-(--on-brand)" : "hover:bg-sunken"}`}>
                  {question}
                  <ArrowRight aria-hidden className={`size-5 shrink-0 transition duration-300 ${active ? "max-lg:rotate-90" : "text-muted group-hover:translate-x-1"}`} />
                </button>
                <div id={`answer-${index}`} hidden={!active} className="lg:absolute lg:inset-y-0 lg:right-0 lg:w-[58%]">
                  <div className="flex h-full flex-col overflow-hidden rounded-[2rem] bg-surface ring-1 ring-line ring-inset max-lg:my-3">
                    <div aria-hidden className="grid min-h-72 flex-1 place-items-center bg-sunken p-5 sm:p-8">{picture}</div>
                    <p className="answer p-7 text-lg leading-relaxed text-pretty sm:p-9 sm:text-xl sm:leading-relaxed">{answer}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

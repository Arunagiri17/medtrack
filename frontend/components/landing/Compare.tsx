"use client";

import { MoveHorizontal } from "lucide-react";
import { useState } from "react";
import { DeviceIcon, StateBadge } from "@/components/device";

const ROWS = [["Neonatal", "Infant incubator", "ready"], ["Respiratory", "Ventilator", "repair"], ["Monitoring", "Patient monitor", "soon"]] as const;

function Sample() {
  return (
    <div className="flex h-full w-full flex-col justify-center gap-2.5 bg-page p-5 text-ink">
      {ROWS.map(([category, name, state]) => (
        <div key={name} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
          <DeviceIcon category={category} className="size-6 shrink-0 text-muted lg:max-xl:hidden" />
          <span className="flex-1 truncate font-semibold">{name}</span>
          <StateBadge state={state} />
        </div>
      ))}
    </div>
  );
}

/** Drag to compare the two color modes. */
export function Compare() {
  const [at, setAt] = useState(50);
  return (
    <div className="relative h-full min-h-60 overflow-hidden">
      <div className="theme-light absolute inset-0"><Sample /></div>
      <div aria-hidden className="theme-dark absolute inset-0" style={{ clipPath: `inset(0 0 0 ${at}%)` }}><Sample /></div>
      <input type="range" min={5} max={95} value={at} onChange={(event) => setAt(Number(event.target.value))} aria-label="Compare light and dark mode" className="peer absolute inset-0 z-10 size-full cursor-ew-resize touch-pan-y opacity-0" />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#5b82ff] peer-focus-visible:*:ring-4 peer-focus-visible:*:ring-white" style={{ left: `${at}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-11 -translate-1/2 place-items-center rounded-full bg-[#1d49d6] text-white shadow-lg"><MoveHorizontal className="size-5" /></span>
      </span>
    </div>
  );
}

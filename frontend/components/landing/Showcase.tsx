import type { CSSProperties, ReactNode } from "react";
import { CalibrationTag, DeviceIcon, STATE } from "@/components/device";
import { Compare } from "./Compare";
import { Seen } from "./Seen";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const BOARD = [
  ["Emergency", [["Emergency", "Defibrillator", "ER-DEF-001", "ready"], ["Monitoring", "ECG machine", "ER-ECG-001", "ready"]]],
  ["ICU", [["Respiratory", "Ventilator", "ICU-VEN-001", "repair"], ["Infusion", "Infusion pump", "ICU-INF-001", "soon"]]],
  ["Theatre", [["Surgical", "Electrosurgical unit", "OT-ESU-001", "ready"], ["Respiratory", "Anaesthesia machine", "OT-ANE-001", "ready"]]],
] as const;
const DUE = [
  ["Ultrasound scanner", "7 days overdue", 100, "bg-bad"],
  ["Infusion pump", "Due in 9 days", 92, "bg-warn"],
  ["Infant incubator", "Due in 97 days", 46, "bg-good"],
] as const;
const TRAIL = [
  ["Fixed", "Vikram Nair", "14:20"],
  ["Assigned", "Asha Raman", "11:05"],
  ["Reported", "Meera Joseph", "10:58"],
];
const order = (index: number) => ({ "--i": index }) as CSSProperties;

function Cell({ title, text, className = "", muted = "text-muted", children }: { title: string; text: string; className?: string; muted?: string; children: ReactNode }) {
  return (
    <Seen className={`flex min-w-0 flex-col overflow-hidden rounded-[2rem] ${className}`}>
      <div className="p-7 pb-0 sm:p-9 sm:pb-0">
        <h3 className="text-2xl leading-tight font-semibold tracking-[-0.01em] text-balance">{title}</h3>
        <p className={`mt-2 max-w-md ${muted}`}>{text}</p>
      </div>
      {children}
    </Seen>
  );
}

/** The app's own interface, drawn at full size, so it stays sharp on every screen. */
export function Showcase() {
  return (
    <section id="the-app" aria-labelledby="app-title" className="bg-surface">
      <div className="mx-auto max-w-6xl px-6 py-16 sm:px-8 sm:py-28">
        <h2 id="app-title" className="max-w-3xl text-4xl leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl">Every screen answers one question.</h2>
        <div className="mt-10 grid gap-5 sm:mt-14 lg:grid-cols-3">
          <Cell className="bg-page ring-1 ring-line ring-inset lg:col-span-2" title="What can I use right now?" text="Every device in the hospital on one board, by department.">
            <div className="grid flex-1 content-end gap-6 p-7 sm:grid-cols-3 sm:p-9">
              {BOARD.map(([department, devices], column) => (
                <div key={department}>
                  <p className="mb-2.5 font-semibold text-muted">{department}</p>
                  <ul className="grid gap-3 max-sm:grid-cols-2">
                    {devices.map(([category, name, tag, state], row) => {
                      const { icon: Icon, tone, solid, label } = STATE[state];
                      return (
                        <li key={tag} className={`seen-pop rounded-2xl p-4 ${tone}`} style={order(column * 2 + row)}>
                          <span className="flex items-center justify-between">
                            <DeviceIcon category={category} className="size-8" />
                            <span role="img" aria-label={label} className={`grid size-7 place-items-center rounded-full ${solid}`}><Icon className="size-4" strokeWidth={3} aria-hidden /></span>
                          </span>
                          <strong className="mt-4 block leading-tight font-semibold text-ink">{name}</strong>
                          <span className="text-sm text-ink">{tag}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </Cell>

          <Cell className="bg-[#1d49d6] text-white" muted="text-white" title="Can I trust this label?" text="Print it once. The answer is always live, because paper only says “scan”.">
            <div aria-hidden className="mt-8 flex flex-1 flex-col items-center px-6">
              <span className="relative z-10 h-4 w-72 max-w-full rounded-full bg-[#0f1b45] shadow-[0_6px_12px_rgb(5_10_30/.4)]" />
              <div className="-mt-2 h-80 overflow-hidden px-4">
                <div className="seen-print"><CalibrationTag unscanned className="rounded-t-none" state="ready" name="Infant incubator" department="Neonatal" assetTag="NIC-INC-001" last="2026-10-04" next="2027-04-02" qr={SITE} /></div>
              </div>
            </div>
          </Cell>

          <Cell className="night bg-page text-ink" title="What needs checking next?" text="Calibration counts down, so nothing expires unnoticed.">
            <ul className="flex flex-1 flex-col justify-end gap-6 p-7 sm:p-9">
              {DUE.map(([name, due, used, color], index) => (
                <li key={name}>
                  <span className="flex flex-wrap justify-between gap-x-3"><strong className="font-semibold">{name}</strong><span className="text-muted">{due}</span></span>
                  <span aria-hidden className="mt-2.5 block h-3 overflow-hidden rounded-full bg-line"><span className={`seen-grow block h-full origin-left rounded-full ${color}`} style={{ ...order(index), width: `${used}%` }} /></span>
                </li>
              ))}
            </ul>
          </Cell>

          <Cell className="bg-brand-soft" muted="text-ink" title="Who did what, and when?" text="Every change is signed and dated.">
            <ol className="flex flex-1 flex-col justify-end p-7 sm:p-9">
              {TRAIL.map(([action, name, time], index) => (
                <li key={action} className="seen-write group relative flex items-baseline gap-4 pb-6 pl-8 last:pb-0" style={order(TRAIL.length - index)}>
                  <span aria-hidden className="absolute top-3 -bottom-2 left-[7px] w-0.5 bg-brand/35 group-last:hidden" />
                  <span aria-hidden className="absolute top-1 left-0 size-4 rounded-full bg-brand" />
                  <span className="flex-1"><strong className="block text-lg leading-tight font-semibold">{action}</strong>{name}</span>
                  <span className="tabular-nums">{time}</span>
                </li>
              ))}
            </ol>
          </Cell>

          <Cell className="bg-page ring-1 ring-line ring-inset" title="Can I read it at 3 a.m.?" text="Clear in light and dark. Drag to compare.">
            <div className="mt-7 flex-1 sm:mt-9"><Compare /></div>
          </Cell>
        </div>
      </div>
    </section>
  );
}

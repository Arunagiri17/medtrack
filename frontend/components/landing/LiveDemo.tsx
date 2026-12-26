"use client";

import { Check, CircleCheck, RotateCcw, Wind } from "lucide-react";
import { useState, type ReactNode } from "react";
import { STATE } from "@/components/device";
import { PriorityMark } from "@/components/ui";

const STEPS = [
  ["Meera reports it", "An alarm won't stop. One tap marks the ventilator unsafe for everyone."],
  ["Vikram takes it", "The ticket is on the technician's phone straight away, and Meera can see who has it."],
  ["It's safe again", "The repair is written down and the ventilator goes back to work."],
];
const NEWS = ["Working, and its calibration is up to date.", "Reported. Waiting for a technician.", "Vikram Nair is working on it.", "Vikram Nair fixed it just now."];

function Phone({ name, role, initials, active, className = "", children }: { name: string; role: string; initials: string; active: boolean; className?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={`${name}'s phone`} className={`flex h-[37rem] w-[18.75rem] shrink-0 flex-col overflow-hidden rounded-[2.75rem] border-[9px] border-[#0a1130] bg-page ring-1 ring-black/10 transition duration-700 ease-[cubic-bezier(.2,.8,.2,1)] dark:ring-white/25 ${active ? "shadow-[0_40px_70px_-30px_rgb(16_26_56/.6)]" : "shadow-[0_16px_30px_-20px_rgb(16_26_56/.5)] lg:scale-[.94]"} ${className}`}>
      <div className="flex items-center gap-3 bg-night px-5 pt-5 pb-4 text-white">
        <span aria-hidden className="grid size-10 place-items-center rounded-full bg-[#c3cdf0] text-sm font-bold text-night">{initials}</span>
        <span className="leading-tight"><strong className="block font-semibold">{name}</strong><span className="text-sm text-[#c3cdf0]">{role}</span></span>
      </div>
      <div className="flex flex-1 flex-col p-4">{children}</div>
    </div>
  );
}

/** The one button to press next, with a pulse that invites the tap. */
function Action({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <div className="relative mt-auto">
      <span aria-hidden className="invite absolute inset-0 rounded-xl bg-brand opacity-0" />
      <button className="button relative min-h-13 w-full text-base" onClick={onClick}>{children}</button>
    </div>
  );
}

/** A simulation in the browser: no sign-in and no API calls. */
export function LiveDemo() {
  const [step, setStep] = useState(0);
  const next = () => setStep((step + 1) % 4);
  const down = step === 1 || step === 2;
  const { solid, icon: Icon } = STATE[down ? "repair" : "ready"];
  const technician = step === 1 || step === 2; // Whose turn it is

  return (
    <section id="see-it-work" aria-labelledby="live-title" className="overflow-clip">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 sm:px-8 sm:py-28 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-10 xl:gap-16">
        <div>
          <h2 id="live-title" className="text-4xl leading-[1.05] tracking-[-0.02em] text-balance sm:text-5xl lg:text-4xl xl:text-5xl">Break a ventilator. Watch the hospital react.</h2>
          <p className="mt-4 text-lg text-muted">Two people, two phones. Tap the blue button.</p>
          <ol className="mt-10 max-lg:hidden">
            {STEPS.map(([title, text], index) => {
              const done = step > index;
              const now = step === index;
              return (
                <li key={title} aria-current={now ? "step" : undefined} className="group relative flex gap-5 pb-8 last:pb-0">
                  <span aria-hidden className="absolute top-10 bottom-0 left-[19px] w-0.5 bg-line group-last:hidden"><span className={`block h-full origin-top bg-brand transition-transform duration-700 ${done ? "" : "scale-y-0"}`} /></span>
                  <span aria-hidden className={`relative grid size-10 shrink-0 place-items-center rounded-full font-bold transition duration-500 ${done ? "bg-brand text-(--on-brand)" : now ? "bg-brand-soft text-brand ring-2 ring-brand" : "bg-sunken text-muted"}`}>
                    {done ? <Check className="size-5" strokeWidth={3} /> : index + 1}
                  </span>
                  <span className="pt-1.5"><strong className="block text-xl font-semibold">{title}</strong><span className="mt-1 block text-muted">{text}</span></span>
                </li>
              );
            })}
          </ol>
        </div>

        {/* A phone screen fits one phone, so the view moves to whoever is next. */}
        <div className="relative mx-auto w-[18.75rem] lg:w-auto">
          <p aria-live="polite" className="sr-only">{NEWS[step]}</p>
          <div className={`flex gap-8 transition-transform duration-700 ease-[cubic-bezier(.2,.8,.2,1)] max-lg:delay-1000 ${technician ? "max-lg:-translate-x-[20.75rem]" : ""}`}>
            <Phone name="Meera Joseph" role="Ward staff" initials="MJ" active={!technician} className="lg:-translate-y-5">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Wind className="size-6" aria-hidden /></span>
                <span className="leading-tight"><strong className="block text-lg font-semibold">Ventilator</strong><span className="text-sm text-muted">ICU-VEN-002, ICU</span></span>
              </div>
              <div className={`mt-4 flex h-52 flex-col items-center justify-center rounded-3xl text-center transition-colors duration-700 ${solid}`}>
                <span key={String(down)} className="stamp grid size-20 place-items-center rounded-full bg-white/20"><Icon className="size-11" strokeWidth={2.5} aria-hidden /></span>
                <strong className="mt-4 text-[1.7rem] leading-none font-semibold">{down ? "Do not use" : "Ready to use"}</strong>
              </div>
              <p key={step} className="answer mt-4 text-center text-balance text-muted">{NEWS[step]}</p>
              {step === 0 && <Action onClick={next}>Report a problem</Action>}
              {down && (
                <div aria-hidden className="mt-auto grid grid-cols-3 gap-1.5 text-center text-xs font-medium text-muted">
                  {["Reported", "In repair", "Fixed"].map((name, index) => (
                    <span key={name}><span className="mb-1.5 block h-1.5 overflow-hidden rounded-full bg-line"><span className={`block h-full origin-left bg-brand transition-transform duration-700 ${step > index ? "" : "scale-x-0"}`} /></span>{name}</span>
                  ))}
                </div>
              )}
              {step === 3 && <button className="button-quiet mt-auto min-h-13 w-full text-base" onClick={next}><RotateCcw className="size-4" aria-hidden />Start again</button>}
            </Phone>

            <Phone name="Vikram Nair" role="Technician" initials="VN" active={technician} className="lg:translate-y-5">
              <strong className="flex items-center justify-between text-lg font-semibold">
                {step === 2 ? "Assigned to you" : "New tickets"}
                <span key={step} className="stamp count">{technician ? 1 : 0}</span>
              </strong>
              {technician ? (
                <>
                  <div className="arrive card mt-4 p-4">
                    <div className="flex items-center justify-between"><PriorityMark value="critical" /><span className="text-sm text-muted">Just now</span></div>
                    <strong className="mt-3 block text-xl leading-tight font-semibold">Alarm won&apos;t stop</strong>
                    <span className="mt-1 block text-muted">Ventilator, ICU-VEN-002</span>
                    <span className="mt-4 flex items-center gap-2.5 border-t border-line pt-3 text-sm">
                      <span aria-hidden className="grid size-7 place-items-center rounded-full bg-sunken text-xs font-bold">MJ</span>Reported by Meera Joseph
                    </span>
                  </div>
                  {step === 2 && (
                    <div className="arrive mt-4 rounded-2xl bg-sunken p-4">
                      <span className="text-sm text-muted">What did you do?</span>
                      <span className="typed mt-1 block overflow-hidden font-medium whitespace-nowrap">Replaced the speaker</span>
                    </div>
                  )}
                  <Action key={step} onClick={next}>{step === 1 ? "Take this ticket" : "Mark as fixed"}</Action>
                </>
              ) : (
                <div key={step} className="answer flex flex-1 flex-col items-center justify-center pb-8 text-center">
                  <span className="grid size-20 place-items-center rounded-full bg-brand-soft text-brand"><CircleCheck className="size-10" aria-hidden /></span>
                  <strong className="mt-5 text-xl font-semibold">{step === 3 ? "Nice work" : "All quiet"}</strong>
                  <span className="mt-1 text-muted">{step === 3 ? "The ventilator is back in use." : "No tickets are waiting."}</span>
                </div>
              )}
            </Phone>
          </div>
          {/* The message that passes between them */}
          {step > 0 && <span key={step} aria-hidden className={`absolute top-1/2 left-[18rem] z-10 hidden size-5 rounded-full bg-brand opacity-0 shadow-[0_0_0_8px_var(--brand-soft)] lg:block ${step === 1 ? "fly" : "fly-back"}`} />}
        </div>
      </div>
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalibrationTag } from "@/components/device";
import { Logo } from "@/components/Logo";
import { SignIn } from "@/components/SignIn";

export const metadata: Metadata = { title: "Sign in | MedTrack" };
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default function Login() {
  return (
    <main className="grid min-h-svh grid-rows-[auto_1fr] lg:grid-cols-[1.15fr_1fr] lg:grid-rows-1">
      <section aria-label="Introduction" className="flex flex-col overflow-hidden bg-night px-6 pt-4 pb-4 text-white sm:px-12 lg:pt-8">
        <Link href="/" aria-label="MedTrack home" className="inline-flex min-h-11 items-center self-start focus-visible:outline-white"><Logo /></Link>
        <div className="max-w-xl pt-4 sm:pt-10 lg:pt-[9vh] lg:pb-8">
          <h1 className="text-[2rem] leading-[1.05] sm:text-6xl">Step onto the ward.</h1>
          <p className="mt-3 max-w-md text-[#c3cdf0] sm:mt-5 sm:text-lg">Pick a role and see the hospital the way that person does.</p>
        </div>
        {/* Drawn at one size, then scaled to the panel, so no tag is ever cut off. */}
        <div className="mt-5 h-[calc(370px*var(--tags))] [--tags:.36] min-[380px]:[--tags:.4] sm:mt-8 sm:[--tags:.72] lg:mt-auto lg:mb-8 lg:[--tags:.6] xl:[--tags:.78] min-[1400px]:[--tags:.9]" aria-hidden>
          <div className="relative h-[370px] w-[736px] origin-top-left scale-(--tags)">
            <CalibrationTag className="absolute top-10 left-6 -rotate-6 hover:-translate-y-3 hover:-rotate-3" state="ready" name="Infant incubator" department="Neonatal" assetTag="NIC-INC-001" last="2026-10-04" next="2027-04-02" qr={SITE} />
            <CalibrationTag className="absolute top-2 left-60 rotate-2 hover:-translate-y-1 hover:rotate-0" state="repair" name="Ventilator" department="ICU" assetTag="ICU-VEN-001" last="2026-06-14" next="2026-12-11" qr={SITE} />
            <CalibrationTag className="absolute top-11 left-[452px] rotate-6 hover:-translate-y-3 hover:rotate-3" state="soon" name="Patient monitor" department="ICU" assetTag="ICU-MON-001" last="2026-01-10" next="2027-01-10" qr={SITE} />
          </div>
        </div>
      </section>
      <section aria-label="Sign in" className="grid place-items-center px-6 py-6 sm:px-12 sm:py-10">
        <Suspense><SignIn /></Suspense>
      </section>
    </main>
  );
}

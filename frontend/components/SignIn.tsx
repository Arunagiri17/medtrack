"use client";

import { ArrowRight, ClipboardPlus, ShieldCheck, Wrench } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Field, Form, Message } from "@/components/ui";
import { post } from "@/lib/api";
import { safeNext } from "@/lib/format";

const PASSWORD = "medtrack-demo"; // Public demo password. gitleaks:allow
const DEMO = [
  ["staff", "Ward staff", "Check a device and report a breakdown", ClipboardPlus],
  ["tech", "Technician", "Take tickets and record service", Wrench],
  ["admin", "Admin", "Register devices and assign work", ShieldCheck],
] as const;

export function SignIn() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<Error | null>(null);

  async function signIn(email: string, password: string) {
    await post("/auth/login", { email, password });
    router.push(next);
  }

  async function demo(name: string) {
    setBusy(name);
    setError(null);
    try {
      await signIn(`${name}@medtrack.demo`, PASSWORD);
    } catch (caught) {
      setError(caught as Error);
      setBusy("");
    }
  }

  return (
    <div className="w-full max-w-md">
      <h2 className="text-2xl">Try the live demo</h2>
      <p className="text-muted sm:mt-1">Choose a role. No account needed.</p>
      <div className="mt-4 space-y-2.5 sm:mt-6 sm:space-y-3">
        {DEMO.map(([name, role, does, Icon]) => (
          <button
            key={name}
            disabled={busy !== ""}
            onClick={() => demo(name)}
            className="card group flex w-full items-center gap-3 p-3 text-left sm:gap-4 sm:p-4 transition hover:-translate-y-0.5 hover:border-brand disabled:cursor-wait disabled:opacity-60"
          >
            <span className="grid size-11 shrink-0 sm:size-12 place-items-center rounded-xl bg-brand-soft text-brand">
              <Icon className="size-6" aria-hidden />
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{busy === name ? "Signing in…" : `Continue as ${role}`}</span>
              <span className="text-sm text-muted">{does}</span>
            </span>
            <ArrowRight className="size-5 text-muted transition group-hover:translate-x-1 group-hover:text-brand" aria-hidden />
          </button>
        ))}
        <Message error={error} />
      </div>
      <details className="mt-3">
        <summary className="link cursor-pointer text-sm">Sign in with email</summary>
        <div className="card mt-3 p-5">
          <Form submit="Sign in" wide onSubmit={(d) => signIn(d.email, d.password)}>
            <Field label="Email">
              <input className="input" name="email" type="email" autoComplete="username" required />
            </Field>
            <Field label="Password">
              <input className="input" name="password" type="password" autoComplete="current-password" required />
            </Field>
          </Form>
        </div>
      </details>
      <p className="mt-6 text-sm text-muted">
        All data is fictional and resets every night. The first sign-in can take a few seconds.
      </p>
    </div>
  );
}

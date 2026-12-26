"use client";

import { CircleCheck, LayoutDashboard, LogOut, Stethoscope, Ticket } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { post, useApi } from "@/lib/api";
import type { User } from "@/lib/types";
import { Logo } from "./Logo";
import { skeletonFor } from "./skeletons";
import { Loading } from "./ui";

const UserContext = createContext<User | null>(null);
const ToastContext = createContext<(message: string) => void>(() => {});

export function useUser(): User {
  const user = useContext(UserContext);
  if (!user) throw new Error("useUser must be used inside Shell");
  return user;
}
export const useToast = () => useContext(ToastContext);

const LINKS = [
  ["/dashboard/", "Dashboard", LayoutDashboard],
  ["/equipment/", "Equipment", Stethoscope],
  ["/tickets/", "Tickets", Ticket],
] as const;
const ROLES = { admin: "Admin", technician: "Technician", staff: "Ward staff" };

function NavLinks({ className }: { className: string }) {
  const path = usePathname();
  return LINKS.map(([href, label, Icon]) => (
    <Link key={href} href={href} aria-current={path.startsWith(href) ? "page" : undefined} className={className}>
      <Icon className="size-5" aria-hidden />
      {label}
    </Link>
  ));
}

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { data: user, error, reload } = useApi<User>("/auth/me");
  const signedOut = error?.status === 401;
  const [toast, setToast] = useState<{ message: string; key: number } | null>(null);
  const notify = useCallback((message: string) => setToast({ message, key: Date.now() }), []);

  useEffect(() => {
    if (!signedOut) return;
    const here = window.location.pathname + window.location.search;
    router.replace(`/login/?next=${encodeURIComponent(here)}`);
  }, [signedOut, router]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!user) {
    // The navigation is already in place, so the page doesn't shift when the user loads.
    return (
      <div className="md:grid md:min-h-screen md:grid-cols-[15rem_1fr]">
        <div className="flex h-17 items-center bg-night px-4 text-white md:h-screen md:items-start md:px-6 md:py-6"><Logo /></div>
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-8 md:py-9">
          <Loading as={skeletonFor(path)} error={signedOut ? undefined : error} retry={reload} />
        </main>
      </div>
    );
  }

  async function signOut() {
    await post("/auth/logout");
    router.replace("/login/"); // Ready to try another role
  }

  const initials = user.name.split(" ").map((part) => part[0]).slice(0, 2).join("");
  return (
    <UserContext value={user}>
      <ToastContext value={notify}>
        <div className="md:grid md:min-h-screen md:grid-cols-[15rem_1fr] print:block">
          <aside className="flex items-center justify-between gap-3 bg-night px-4 py-3 text-white md:sticky md:top-0 md:h-screen md:flex-col md:items-stretch md:px-4 md:py-6 print:hidden">
            <Logo className="md:px-2" />
            <nav aria-label="Main" className="hidden flex-1 flex-col gap-1 pt-10 md:flex">
              <NavLinks className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#c3cdf0] transition hover:bg-night-soft hover:text-white aria-[current=page]:bg-white aria-[current=page]:text-night" />
            </nav>
            <div className="flex min-w-0 items-center gap-2 md:gap-3 md:border-t md:border-night-soft md:pt-5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#c3cdf0] text-sm font-bold text-night" aria-hidden>{initials}</span>
              <span className="min-w-0 text-sm leading-tight md:flex-1">
                <span className="block truncate font-semibold">{user.name}</span>
                <span className="text-[#c3cdf0]">{ROLES[user.role]}</span>
              </span>
              <button onClick={signOut} aria-label="Sign out" title="Sign out" className="grid size-11 shrink-0 place-items-center rounded-xl text-[#c3cdf0] hover:bg-night-soft hover:text-white">
                <LogOut className="size-5" aria-hidden />
              </button>
            </div>
          </aside>
          <main className="mx-auto w-full max-w-6xl min-w-0 space-y-6 px-4 pt-6 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-8 md:py-9 print:p-0">{children}</main>
        </div>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-3 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
          <NavLinks className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted aria-[current=page]:text-brand" />
        </nav>
        <div role="status" className="pointer-events-none fixed inset-x-4 bottom-40 z-20 flex justify-center md:bottom-8">
          {toast && (
            <p key={toast.key} className="rise flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-medium text-page shadow-xl">
              <CircleCheck className="size-5" aria-hidden />
              {toast.message}
            </p>
          )}
        </div>
      </ToastContext>
    </UserContext>
  );
}

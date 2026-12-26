"use client";

import { ArrowRight, CircleCheck, Search, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useApi } from "@/lib/api";
import { readiness, usable } from "@/lib/readiness";
import type { Equipment, Ticket, User } from "@/lib/types";
import { DeviceIcon, StateBadge } from "./device";
import { TicketLine } from "./tickets";
import { Loading } from "./ui";

const SHOWN = 3;

function Queue(props: { title: string; count?: number; href: string; link: string; children: ReactNode }) {
  return (
    <section aria-label={props.title} className="card flex flex-col overflow-hidden">
      <div className="flex items-center gap-3 px-5 pt-4 pb-2">
        <h2>{props.title}</h2>
        {props.count !== undefined && <span className="count">{props.count}</span>}
      </div>
      <div className="flex-1">{props.children}</div>
      <Link href={props.href} className="link mx-5 my-1 self-start text-sm">{props.link}<ArrowRight className="size-4" aria-hidden /></Link>
    </section>
  );
}

function Clear({ icon: Icon = CircleCheck, children }: { icon?: LucideIcon; children: ReactNode }) {
  return <p className="flex items-center gap-2 px-5 py-3 text-muted"><Icon className="size-5 shrink-0" aria-hidden />{children}</p>;
}

function TicketQueue(props: { title: string; query: string; href: string; empty: string }) {
  const { data, error, reload } = useApi<Ticket[]>(`/tickets?limit=200&${props.query}`);
  return (
    <Queue title={props.title} count={data?.length} href={props.href} link="Open tickets board">
      {!data ? (
        <div className="p-5"><Loading as="field" error={error} retry={reload} /></div>
      ) : data.length ? (
        <ul className="divide-y divide-line">{data.slice(0, SHOWN).map((t) => <TicketLine key={t.id} ticket={t} />)}</ul>
      ) : (
        <Clear>{props.empty}</Clear>
      )}
    </Queue>
  );
}

/** Tells ward staff what happened to the problems they reported. */
function MyReports() {
  const { data } = useApi<Ticket[]>("/tickets?limit=3&mine=true");
  if (!data?.length) return null;
  const news = (t: Ticket) =>
    t.status === "fixed"
      ? `${t.assigned_to?.name} fixed it`
      : t.status === "assigned"
        ? `${t.assigned_to?.name} is working on it`
        : "Waiting for a technician";
  return (
    <Queue title="Your reports" href="/tickets/?mine=true" link="See all your reports">
      <ul className="grid lg:grid-cols-3">
        {data.map((t) => (
          <li key={t.id}>
            <Link href={`/tickets/detail/?id=${t.id}`} className="group block h-full px-5 py-2.5 transition hover:bg-sunken/60 focus-visible:-outline-offset-2">
              <span className="block font-semibold group-hover:text-brand">{news(t)}</span>
              <span className="block text-sm wrap-anywhere text-muted">{t.title}, {t.equipment.asset_tag}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Queue>
  );
}

/** What this person should do next, above the hospital-wide view. */
export function WorkStrip({ user, devices }: { user: User; devices: Equipment[] }) {
  if (user.role === "staff") {
    const blocked = devices.filter((d) => !usable(readiness(d)));
    return (
      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr] lg:[&>section:nth-child(3)]:col-span-2">
        <Queue title="Do not use these" count={blocked.length} href="/equipment/" link="Check another device">
          {blocked.length ? (
            <ul className="divide-y divide-line">
              {blocked.slice(0, SHOWN + 1).map((item) => (
                <li key={item.id}>
                  <Link href={`/equipment/detail/?id=${item.id}`} className="group flex min-h-14 items-center gap-3 px-5 py-2 transition hover:bg-sunken/60 focus-visible:-outline-offset-2">
                    <DeviceIcon category={item.category} className="size-5 shrink-0 text-muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold group-hover:text-brand">{item.name}</span>
                      <span className="block truncate text-sm text-muted">{item.asset_tag}, {item.department}</span>
                    </span>
                    <StateBadge state={readiness(item)} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Clear>Every device is ready.</Clear>
          )}
        </Queue>
        <section className="card flex flex-col justify-center gap-4 p-5 max-lg:order-first">
          <div>
            <h2>Something not working?</h2>
            <p className="mt-1 text-sm text-muted">Find the device or scan its tag, then report the problem.</p>
          </div>
          <Link href="/equipment/" className="button"><Search className="size-4" aria-hidden />Find a device to report</Link>
        </section>
        <MyReports />
      </div>
    );
  }
  const waiting = { title: "Waiting for a technician", query: "status=reported", href: "/tickets/?status=reported", empty: "Every reported ticket has a technician." };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {user.role === "technician" ? (
        <>
          <TicketQueue title="Assigned to you" query="status=assigned&mine=true" href="/tickets/?status=assigned&mine=true" empty="No repairs on your list." />
          <TicketQueue {...waiting} />
        </>
      ) : (
        <>
          <TicketQueue {...waiting} />
          <TicketQueue title="Being repaired" query="status=assigned" href="/tickets/?status=assigned" empty="No repairs in progress." />
        </>
      )}
    </div>
  );
}

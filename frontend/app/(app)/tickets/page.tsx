"use client";

import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useUser } from "@/components/Shell";
import { TicketCard } from "@/components/tickets";
import { Loading } from "@/components/ui";
import { useApi } from "@/lib/api";
import { words } from "@/lib/format";
import type { Priority, Ticket, TicketStatus } from "@/lib/types";

const PRIORITIES: Priority[] = ["critical", "high", "medium", "low"];
const COLUMNS: [TicketStatus, string, string][] = [
  ["reported", "Reported", "Nothing is waiting for a technician."],
  ["assigned", "Being repaired", "No repairs in progress."],
  ["fixed", "Fixed", "No finished repairs yet."],
];

function TicketBoard() {
  const user = useUser();
  const params = useSearchParams();
  const [mine, setMine] = useState(params.get("mine") === "true");
  const [shown, setShown] = useState<TicketStatus>(
    COLUMNS.find(([status]) => status === params.get("status"))?.[0] ?? "reported",
  );
  const [term, setTerm] = useState("");
  const [priority, setPriority] = useState<Priority | "">("");
  const { data, error, reload } = useApi<Ticket[]>(`/tickets?limit=200&mine=${mine}`);

  const needle = term.trim().toLowerCase();
  const matches = data?.filter(
    (t) =>
      (!priority || t.priority === priority) &&
      [t.title, t.equipment.asset_tag, t.equipment.name].some((text) => text.toLowerCase().includes(needle)),
  );
  const inColumn = (status: TicketStatus) => matches?.filter((t) => t.status === status) ?? [];
  const filtered = needle !== "" || priority !== "";

  function toggleMine() {
    setMine(!mine);
    // A technician's own tickets are always being repaired, so show that list on phones.
    if (!mine && user.role === "technician") setShown("assigned");
  }

  return (
    <>
      <div>
        <div className="flex items-center gap-3">
          <h1>Tickets</h1>
          <span role="status" className="count empty:hidden">
            {matches && `${matches.length} ${matches.length === 1 ? "ticket" : "tickets"}`}
          </span>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 text-muted">
          Something broken? Find the device and report it there.
          <Link href="/equipment/" className="link">Find a device<ArrowRight className="size-4" aria-hidden /></Link>
        </p>
      </div>
      <div className="space-y-2">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted" aria-hidden />
            <input className="input pl-11" type="search" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search tickets" placeholder="Problem, tag or device name" />
          </div>
          {user.role !== "admin" && (
            <button className="chip self-start" aria-pressed={mine} onClick={toggleMine}>
              {user.role === "staff" ? "Reported by me" : "Assigned to me"}
            </button>
          )}
        </div>
        <div role="group" aria-label="Priority" className="chips">
          {(["", ...PRIORITIES] as const).map((value) => (
            <button key={value} className="chip" aria-pressed={priority === value} onClick={() => setPriority(value)}>
              {value ? words(value) : "All"}
            </button>
          ))}
        </div>
      </div>
      {!matches ? (
        <Loading as="columns" error={error} retry={reload} />
      ) : (
        <>
          <div role="group" aria-label="Status" className="grid grid-cols-3 gap-1 rounded-xl bg-sunken p-1 lg:hidden">
            {COLUMNS.map(([status, label]) => (
              <button key={status} aria-pressed={shown === status} onClick={() => setShown(status)} className="min-h-11 rounded-lg px-1 text-sm font-medium aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:shadow-sm">
                {label} {inColumn(status).length}
              </button>
            ))}
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-3">
            {COLUMNS.map(([status, label, empty]) => (
              <section key={status} aria-label={label} className={`rounded-2xl lg:block lg:bg-sunken lg:p-3 ${shown === status ? "" : "hidden"}`}>
                <h2 className="mb-3 hidden items-center justify-between px-1 text-base lg:flex">
                  {label}<span className="rounded-full bg-surface px-2.5 py-0.5 text-sm">{inColumn(status).length}</span>
                </h2>
                {inColumn(status).length ? (
                  <ul className="space-y-3">{inColumn(status).map((t) => <TicketCard key={t.id} ticket={t} />)}</ul>
                ) : (
                  <p className="px-1 py-6 text-center text-sm text-muted">{filtered ? "No tickets match your search." : empty}</p>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}

export default function TicketsPage() {
  return <Suspense><TicketBoard /></Suspense>;
}

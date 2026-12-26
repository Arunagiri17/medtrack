import { CircleUserRound, OctagonX } from "lucide-react";
import Link from "next/link";
import { ageLabel, formatDate, words } from "@/lib/format";
import type { Ticket } from "@/lib/types";
import { PriorityMark } from "./ui";

const when = (ticket: Ticket) =>
  ticket.fixed_at ? `Fixed ${formatDate(ticket.fixed_at)}` : ageLabel(ticket.reported_at);

export function TicketCard({ ticket, showStatus }: { ticket: Ticket; showStatus?: boolean }) {
  const down = ticket.out_of_service && ticket.status !== "fixed";
  return (
    <li>
      <Link href={`/tickets/detail/?id=${ticket.id}`} className="card group block p-4 transition hover:-translate-y-0.5 hover:border-brand">
        <span className="flex items-center justify-between gap-2">
          <PriorityMark value={ticket.priority} />
          <span className="text-sm text-muted">{showStatus && !ticket.fixed_at && `${words(ticket.status)}, `}{when(ticket)}</span>
        </span>
        <span className="mt-2.5 block leading-snug font-semibold wrap-anywhere group-hover:text-brand">{ticket.title}</span>
        <span className="mt-0.5 block text-sm wrap-anywhere text-muted">{ticket.equipment.name}, {ticket.equipment.asset_tag}</span>
        {down && (
          <span className="mt-3 flex items-center gap-1.5 rounded-lg bg-bad-soft px-2.5 py-1.5 text-sm font-semibold text-bad">
            <OctagonX className="size-4" aria-hidden /> Out of service
          </span>
        )}
        <span className="mt-3 flex items-center gap-1.5 border-t border-line pt-3 text-sm">
          <CircleUserRound className="size-4 text-muted" aria-hidden />
          {ticket.assigned_to?.name ?? "Unassigned"}
        </span>
      </Link>
    </li>
  );
}

/** One line per ticket, for short work queues. */
export function TicketLine({ ticket }: { ticket: Ticket }) {
  return (
    <li>
      <Link href={`/tickets/detail/?id=${ticket.id}`} className="group flex min-h-14 items-center gap-3 px-5 py-2 transition hover:bg-sunken/60 focus-visible:-outline-offset-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold group-hover:text-brand">{ticket.title}</span>
          <span className="block truncate text-sm text-muted">{ticket.equipment.asset_tag}, {when(ticket).toLowerCase()}</span>
        </span>
        <PriorityMark value={ticket.priority} />
      </Link>
    </li>
  );
}

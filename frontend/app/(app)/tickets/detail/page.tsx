"use client";

import { ArrowLeft, Check, ChevronRight, CircleCheckBig, OctagonX, UserRoundPen } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useToast, useUser } from "@/components/Shell";
import { Card, Field, Form, History, Loading, Popup, PriorityMark } from "@/components/ui";
import { post, useApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { TicketDetail, User } from "@/lib/types";

function AssignForm({ current, onAssign }: { current?: number; onAssign: (technicianId: number) => Promise<unknown> }) {
  const { data, error, reload } = useApi<User[]>("/technicians");
  if (!data) return <Loading as="field" error={error} retry={reload} />;
  return (
    <Form submit={current ? "Save" : "Assign"} wide onSubmit={(form) => onAssign(Number(form.technician))}>
      <Field label="Technician">
        <select className="input" name="technician" defaultValue={current}>
          {data.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </Field>
    </Form>
  );
}

function Progress({ ticket }: { ticket: TicketDetail }) {
  const steps = [
    ["Reported", ticket.reported_at, ticket.reported_by.name],
    ["Assigned", ticket.assigned_at, ticket.assigned_to?.name ?? "Waiting for a technician"],
    ["Fixed", ticket.fixed_at, ticket.fixed_at ? "Repair finished" : "Not fixed yet"],
  ] as const;
  return (
    <ol className="card grid gap-5 p-5 sm:grid-cols-3 sm:p-6">
      {steps.map(([label, at, who], index) => (
        <li key={label} className="flex gap-3">
          <span className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${at ? "bg-brand text-white dark:text-night" : "border-2 border-dashed border-control text-muted"}`} aria-hidden>
            {at ? <Check className="size-5" strokeWidth={3} /> : index + 1}
          </span>
          <span className="min-w-0 text-sm">
            <strong className="block text-base">{label}</strong>
            {who}
            {at && <span className="block text-muted">{formatDateTime(at)}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Detail() {
  const id = Number(useSearchParams().get("id"));
  const user = useUser();
  const notify = useToast();
  const { data: ticket, error, reload } = useApi<TicketDetail>(`/tickets/${id}`);
  if (!ticket) return <Loading as="ticket" error={error} retry={reload} />;

  const change = async (path: string, body: unknown, message: string) => {
    await post(`/tickets/${id}/${path}`, body);
    notify(message);
    reload();
  };
  const open = ticket.status !== "fixed";
  const canFix = ticket.status === "assigned" && (user.role === "admin" || ticket.assigned_to?.id === user.id);
  const canTake = ticket.status === "reported" && user.role === "technician";
  const canAssign = ticket.status === "reported" && user.role === "admin";
  const canReassign = ticket.status === "assigned" && user.role === "admin";
  const actions = canFix || canTake || canAssign;
  const assign = (technician_id: number) => change("assign", { technician_id }, "Technician assigned");

  return (
    <>
      <div>
        <Link href="/tickets/" className="link text-sm"><ArrowLeft className="size-4" aria-hidden />Tickets</Link>
        <h1 className="wrap-anywhere">{ticket.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
          <PriorityMark value={ticket.priority} />
          {open && ticket.out_of_service && (
            <span className="flex items-center gap-1.5 text-sm font-semibold text-bad"><OctagonX className="size-4" aria-hidden />Out of service: do not use this device</span>
          )}
        </div>
      </div>
      <Progress ticket={ticket} />
      <div className={`grid items-start gap-6 ${actions ? "lg:grid-cols-[1.700fr_1fr]" : ""}`}>
        {actions && (
          <div className="space-y-3 lg:order-2">
            {canTake && (
              <Card title="Ready to fix this?">
                <Form submit="Take this ticket" wide onSubmit={() => change("assign", { technician_id: user.id }, "Ticket is yours")} />
              </Card>
            )}
            {canFix && (
              <Card title="Finish the repair">
                <Form submit="Mark as fixed" wide onSubmit={(data) => change("fix", data, "Repair finished")}>
                  <Field label="What did you do?"><textarea className="input" name="resolution" rows={4} maxLength={4000} required /></Field>
                </Form>
              </Card>
            )}
            {canAssign && (
              <Card title="Choose a technician"><AssignForm onAssign={assign} /></Card>
            )}
            {canReassign && (
              <Popup label="Change technician" icon={UserRoundPen} title="Change technician" quiet>
                {(close) => <AssignForm current={ticket.assigned_to?.id} onAssign={(id) => assign(id).then(close)} />}
              </Popup>
            )}
          </div>
        )}
        <div className="min-w-0 space-y-6">
          {ticket.resolution && (
            <section className="flex gap-4 rounded-2xl bg-brand-soft p-5">
              <CircleCheckBig className="size-6 shrink-0 text-brand" aria-hidden />
              <div className="min-w-0"><h2>Resolution</h2><p className="wrap-anywhere whitespace-pre-wrap">{ticket.resolution}</p></div>
            </section>
          )}
          <Card title="Problem">
            <p className="wrap-anywhere whitespace-pre-wrap">{ticket.description}</p>
            <Link href={`/equipment/detail/?id=${ticket.equipment.id}`} className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-sunken p-4 transition hover:text-brand">
              <span><strong className="block wrap-anywhere">{ticket.equipment.name}</strong><span className="text-sm">{ticket.equipment.asset_tag}, {ticket.equipment.department}</span></span>
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          </Card>
          <Card title="Audit trail"><History events={ticket.history} /></Card>
        </div>
      </div>
    </>
  );
}

export default function TicketDetailPage() {
  return <Suspense><Detail /></Suspense>;
}

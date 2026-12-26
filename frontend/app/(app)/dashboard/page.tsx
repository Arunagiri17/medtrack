"use client";

import { ArrowRight, PartyPopper } from "lucide-react";
import Link from "next/link";
import { DeviceIcon, DeviceRow, STATE } from "@/components/device";
import { useUser } from "@/components/Shell";
import { Card, Empty, Loading } from "@/components/ui";
import { WorkStrip } from "@/components/WorkStrip";
import { useApi } from "@/lib/api";
import { readiness, usable, type Readiness } from "@/lib/readiness";
import type { Dashboard, Equipment } from "@/lib/types";

const KEY: [Readiness, string][] = [
  ["ready", "/equipment/"],
  ["soon", "/equipment/?calibration=due_soon&status=operational"],
  ["overdue", "/equipment/?calibration=overdue&status=operational"],
  ["repair", "/equipment/?status=under_repair"],
];

function FleetBoard({ devices }: { devices: Equipment[] }) {
  const departments = [...new Set(devices.map((d) => d.department))].sort();
  return (
    <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
      {departments.map((department) => (
        <div key={department}>
          <h3 className="mb-2.5 text-sm font-semibold text-muted">{department}</h3>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.25rem,1fr))] gap-2">
            {devices.filter((d) => d.department === department).map((item) => {
              const { label, icon: Icon, tone, solid } = STATE[readiness(item)];
              return (
                <li key={item.id}>
                  <Link href={`/equipment/detail/?id=${item.id}`} className={`block h-full rounded-xl p-2.5 transition hover:-translate-y-0.5 hover:ring-2 hover:ring-current ${tone}`}>
                    <span className="flex items-center justify-between">
                      <DeviceIcon category={item.category} className="size-6" />
                      <span className={`grid size-5 place-items-center rounded-full ${solid}`}><Icon className="size-3" strokeWidth={3} aria-hidden /></span>
                    </span>
                    <span className="mt-2 block text-[13px] leading-tight font-semibold wrap-anywhere text-ink">{item.name}</span>
                    <span className="block text-xs wrap-anywhere text-ink">{item.asset_tag}</span>
                    <span className="sr-only">{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Figure(props: { label: string; value: string; unit?: string; href?: string }) {
  const body = (
    <>
      <span className="flex items-center gap-1 text-sm text-muted">
        {props.label}{props.href && <ArrowRight className="size-4 text-brand transition group-hover:translate-x-1" aria-hidden />}
      </span>
      <span className="text-2xl font-semibold whitespace-nowrap sm:mt-1 sm:block sm:text-3xl">
        {props.value}{props.unit && <span className="ml-1 text-base font-medium text-muted">{props.unit}</span>}
      </span>
    </>
  );
  const box = "card flex items-center justify-between gap-4 px-5 py-3.5 sm:block sm:p-5";
  return props.href ? (
    <Link href={props.href} className={`group transition hover:border-brand ${box}`}>{body}</Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

export default function DashboardPage() {
  const user = useUser();
  const { data, error, reload } = useApi<Dashboard>("/dashboard");
  const fleet = useApi<Equipment[]>("/equipment?limit=200");
  if (!data || !fleet.data) return <Loading as="dashboard" error={error ?? fleet.error} retry={() => { reload(); fleet.reload(); }} />;

  const devices = fleet.data.filter((d) => d.status !== "retired");
  const count = (state: Readiness) => devices.filter((d) => readiness(d) === state).length;
  const ready = devices.filter((d) => usable(readiness(d))).length;
  const attention = devices
    .filter((d) => readiness(d) !== "ready")
    .sort((a, b) => Number(usable(readiness(a))) - Number(usable(readiness(b))) || a.next_calibration_on.localeCompare(b.next_calibration_on));
  const longest = Math.max(...data.downtime_by_department.map((row) => row.hours), 1);
  const number = (n: number) => n.toLocaleString("en-GB");

  return (
    <>
      <div>
        <p className="text-muted">Hello, {user.name.split(" ")[0]}</p>
        <h1>{ready} of {devices.length} devices are ready to use</h1>
      </div>

      <WorkStrip user={user} devices={devices} />

      <Card className="rise">
        <ul className="-mt-2 mb-5 flex flex-wrap gap-x-6 border-b border-line pb-3" aria-label="Fleet status">
          {KEY.map(([state, href]) => {
            const { label, icon: Icon, solid } = STATE[state];
            return (
              <li key={state}>
                <Link href={href} className="flex min-h-11 items-center gap-2 text-sm hover:underline">
                  <span className={`grid size-5 place-items-center rounded-full ${solid}`}><Icon className="size-3" strokeWidth={3} aria-hidden /></span>
                  <strong className="text-base">{count(state)}</strong> {label}
                </Link>
              </li>
            );
          })}
        </ul>
        <h2 className="sr-only">Devices by department</h2>
        <FleetBoard devices={devices} />
      </Card>

      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <Figure label="Open tickets" value={number(data.open_tickets)} href="/tickets/" />
        <Figure label="Average repair time, 30 days" value={data.mean_repair_hours === null ? "None yet" : number(data.mean_repair_hours)} unit={data.mean_repair_hours === null ? undefined : "hours"} />
        <Figure label="Total downtime, 30 days" value={number(data.downtime_hours)} unit="hours" />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 pt-3 pb-1">
            <h2>Needs attention</h2>
            <Link href="/equipment/" className="link text-sm">All equipment <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
          {attention.length ? (
            <ul className="divide-y divide-line md:[&_a]:grid-cols-[2.25rem_1.5fr_1fr_11rem] md:[&_a>span:nth-child(3)]:hidden">
              {attention.slice(0, 7).map((item) => <DeviceRow key={item.id} item={item} />)}
            </ul>
          ) : (
            <Empty icon={PartyPopper} title="Everything is ready">Nothing is down or due in the next 30 days.</Empty>
          )}
        </section>
        <Card title="Downtime by department">
          <p className="-mt-3 mb-5 text-sm text-muted">Last 30 days, longest first</p>
          {data.downtime_by_department.length ? (
            <ul className="space-y-4">
              {data.downtime_by_department.map((row) => (
                <li key={row.department} className="group">
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <span>{row.department}</span>
                    <span className="font-semibold tabular-nums">{row.hours.toFixed(1)} <span className="text-sm font-normal text-muted">hours</span></span>
                  </div>
                  <div className="h-3 rounded-r-[4px] bg-sunken" aria-hidden>
                    <div className="h-full min-w-1 rounded-r-[4px] bg-brand transition group-hover:opacity-75" style={{ width: `${(row.hours / longest) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No downtime recorded.</p>
          )}
        </Card>
      </div>
    </>
  );
}

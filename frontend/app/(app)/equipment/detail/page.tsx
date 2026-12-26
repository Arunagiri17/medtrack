"use client";

import { Archive, ArrowLeft, ClipboardCheck, Printer, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CalibrationTag, DeviceIcon, STATE } from "@/components/device";
import { useToast, useUser } from "@/components/Shell";
import { TicketCard } from "@/components/tickets";
import { Card, Field, Form, History, Loading, Popup, Timeline } from "@/components/ui";
import { post, useApi } from "@/lib/api";
import { dueLabel, formatDate, todayISO, words } from "@/lib/format";
import { calibrationUsed, readiness, type Readiness } from "@/lib/readiness";
import type { EquipmentDetail } from "@/lib/types";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const VERDICT: Record<Readiness, [string, string]> = {
  ready: ["Ready to use", "Working, and its calibration is up to date."],
  soon: ["Ready to use, calibration due soon", "Still fine to use. Plan its calibration now."],
  overdue: ["Do not use: calibration overdue", "Use another device until a technician calibrates this one."],
  repair: ["Do not use: under repair", "Use another device until the repair is finished."],
  retired: ["Retired", "This device is no longer in use. Its history is kept."],
};

function Detail() {
  const id = Number(useSearchParams().get("id"));
  const user = useUser();
  const notify = useToast();
  const { data: item, error, reload } = useApi<EquipmentDetail>(`/equipment/${id}`);
  if (!item) return <Loading as="device" error={error} retry={reload} />;

  const state = readiness(item);
  const { icon: Icon, tone, solid } = STATE[state];
  const [verdict, advice] = VERDICT[state];
  const tag = <span className="inline-block max-w-full wrap-anywhere">{item.asset_tag}</span>;
  const inUse = state !== "retired";
  const done = (message: string, close: () => void) => () => {
    close();
    notify(message);
    reload();
  };
  const facts = [
    ["Category", item.category],
    ["Make and model", `${item.manufacturer} ${item.model}`],
    ["Serial number", item.serial_number],
    ["Calibrated every", `${item.calibration_interval_days} days`],
  ];

  return (
    // Extra space on phones, where the action bar sits above the navigation.
    <div className={`space-y-6 ${inUse ? "max-md:pb-16" : ""} print:p-0`}>
      <div className="print:hidden">
        <Link href="/equipment/" className="link text-sm"><ArrowLeft className="size-4" aria-hidden />Equipment</Link>
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><DeviceIcon category={item.category} className="size-7" /></span>
          <div className="min-w-0 flex-1 basis-52">
            <h1 className="wrap-anywhere">{item.name}</h1>
            <p className="wrap-anywhere text-muted">{item.asset_tag}, {item.department}</p>
          </div>
          {inUse && (
            <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 flex gap-2 border-t border-line bg-surface px-4 py-3 md:static md:border-0 md:bg-transparent md:p-0 [&>button]:flex-1 [&>button]:whitespace-nowrap max-md:[&>button]:px-2 md:[&>button]:flex-none">
              {user.role !== "staff" && (
                <Popup label="Record service" icon={ClipboardCheck} title={<>Record service for {tag}</>} quiet>
                  {(close) => (
                    <Form submit="Save record" wide onSubmit={(data) => post(`/equipment/${item.id}/services`, data).then(done("Service recorded", close))}>
                      <Field label="Type">
                        <select className="input" name="kind">
                          {["calibration", "preventive", "repair"].map((k) => <option key={k} value={k}>{words(k)}</option>)}
                        </select>
                      </Field>
                      <Field label="Date"><input className="input" type="date" name="performed_on" max={todayISO()} defaultValue={todayISO()} required /></Field>
                      <Field label="Notes"><textarea className="input" name="notes" rows={3} maxLength={2000} required /></Field>
                    </Form>
                  )}
                </Popup>
              )}
              <Popup label="Report a problem" icon={TriangleAlert} title={<>Report a problem with {tag}</>}>
                {(close) => (
                  <Form
                    submit="Send report"
                    wide
                    onSubmit={(data) =>
                      post("/tickets", { ...data, equipment_id: item.id, out_of_service: data.out_of_service === "on" })
                        .then(done("Problem reported", close))
                    }
                  >
                    <Field label="What's wrong?"><input className="input" name="title" maxLength={120} placeholder="Alarm keeps sounding" required /></Field>
                    <Field label="Details"><textarea className="input" name="description" rows={3} maxLength={4000} required /></Field>
                    <Field label="Priority">
                      <select className="input" name="priority" defaultValue="medium">
                        {["low", "medium", "high", "critical"].map((p) => <option key={p} value={p}>{words(p)}</option>)}
                      </select>
                    </Field>
                    <label className="flex items-center gap-3 rounded-xl bg-sunken p-4 text-sm">
                      <input type="checkbox" name="out_of_service" className="size-5 accent-brand" />
                      <span><strong className="block">Device can&apos;t be used</strong>Marks it &quot;Do not use&quot; until it&apos;s fixed</span>
                    </label>
                  </Form>
                )}
              </Popup>
            </div>
          )}
        </div>
      </div>

      <section className={`rise flex items-center gap-4 rounded-2xl p-5 sm:gap-5 sm:p-6 print:hidden ${tone}`}>
        <span className={`grid size-14 shrink-0 place-items-center rounded-full sm:size-16 ${solid}`}><Icon className="size-7 sm:size-8" strokeWidth={2.500} aria-hidden /></span>
        <div>
          <h2 className="text-2xl leading-tight text-balance sm:text-3xl">{verdict}</h2>
          <p className="mt-1 text-ink">{advice}</p>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_auto] print:block">
        <div className="grid justify-items-center gap-3 lg:sticky lg:top-9 lg:order-2">
          <CalibrationTag state={state} name={item.name} department={item.department} assetTag={item.asset_tag} last={item.last_calibrated_on} next={item.next_calibration_on} qr={`${SITE}/equipment/detail/?id=${item.id}`} />
          <button className="button-quiet w-64 print:hidden" onClick={() => window.print()}><Printer className="size-4" aria-hidden />Print tag</button>
        </div>
        <div className="min-w-0 space-y-6 print:hidden">
          <Card title="Calibration" action={inUse && <span className="text-sm font-semibold">{dueLabel(item.next_calibration_on)}</span>}>
            <div className="h-2.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
              <div className={`h-full rounded-full ${dueLabel(item.next_calibration_on).endsWith("overdue") ? "bg-bad" : "bg-brand"}`} style={{ width: `${calibrationUsed(item)}%` }} />
            </div>
            <dl className="mt-3 flex justify-between text-sm">
              <div><dt className="text-muted">Last calibrated</dt><dd className="font-semibold">{formatDate(item.last_calibrated_on)}</dd></div>
              <div className="text-right"><dt className="text-muted">Next due</dt><dd className="font-semibold">{formatDate(item.next_calibration_on)}</dd></div>
            </dl>
            <dl className="mt-5 grid gap-4 border-t border-line pt-5 text-sm sm:grid-cols-2">
              {facts.map(([label, value]) => (
                <div key={label}><dt className="text-muted">{label}</dt><dd className="font-semibold wrap-anywhere">{value}</dd></div>
              ))}
            </dl>
          </Card>
          <section>
            <h2 className="mb-3">Tickets</h2>
            {item.tickets.length ? (
              <ul className="grid gap-3 sm:grid-cols-2">{item.tickets.map((t) => <TicketCard key={t.id} ticket={t} showStatus />)}</ul>
            ) : (
              <p className="card p-5 text-sm text-muted">No problems reported.</p>
            )}
          </section>
          <div className="grid items-start gap-6 sm:grid-cols-2">
            <Card title="Service records">
              <Timeline
                items={item.services.map((s) => ({
                  id: s.id,
                  title: <><strong className="font-semibold">{words(s.kind)}</strong> by {s.performed_by.name}</>,
                  meta: formatDate(s.performed_on),
                  body: s.notes,
                }))}
              />
            </Card>
            <Card title="Audit trail"><History events={item.history} /></Card>
          </div>
          {inUse && user.role === "admin" && (
            <section className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <p className="text-sm text-muted">No longer in the hospital, or beyond repair?</p>
              <Popup label="Retire device" icon={Archive} title={<>Retire {tag}?</>} quiet>
                {(close) => (
                  <Form submit="Retire device" wide onSubmit={() => post(`/equipment/${item.id}/retire`).then(done("Device retired", close))}>
                    <p>It will leave the fleet for good. Its history is kept. This can&apos;t be undone.</p>
                  </Form>
                )}
              </Popup>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default function EquipmentDetailPage() {
  return <Suspense><Detail /></Suspense>;
}

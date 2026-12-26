"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useToast, useUser } from "@/components/Shell";
import { Field, Form } from "@/components/ui";
import { post } from "@/lib/api";
import { todayISO } from "@/lib/format";
import type { Equipment } from "@/lib/types";

const CATEGORIES = ["Respiratory", "Monitoring", "Infusion", "Emergency", "Diagnostics", "Surgical", "Imaging", "Neonatal", "Laboratory", "Other"];

function Text(props: { name: string; label: string; max: number; hint?: string; help?: string }) {
  const helpId = props.help && `${props.name}-help`;
  return (
    <Field label={props.label} help={props.help} helpId={helpId}>
      <input className="input" name={props.name} maxLength={props.max} placeholder={props.hint} aria-describedby={helpId} required />
    </Field>
  );
}

function Group({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  return (
    <fieldset className="card p-5 sm:p-6">
      <legend className="float-left w-full text-lg font-semibold">{title}</legend>
      <p className="clear-both mb-5 text-sm text-muted">{about}</p>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export default function NewEquipmentPage() {
  const router = useRouter();
  const user = useUser();
  const notify = useToast();
  if (user.role !== "admin") {
    return (
      <div>
        <h1>Register a device</h1>
        <p className="mt-2">Only an admin can register devices.</p>
        <Link href="/equipment/" className="link"><ArrowLeft className="size-4" aria-hidden />Back to equipment</Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <Link href="/equipment/" className="link text-sm"><ArrowLeft className="size-4" aria-hidden />Equipment</Link>
        <h1>Register a device</h1>
      </div>
      <Form
        submit="Register device"
        onSubmit={async (data) => {
          const item = await post<Equipment>("/equipment", {
            ...data,
            calibration_interval_days: Number(data.calibration_interval_days),
          });
          notify(`${item.asset_tag} registered`);
          router.push(`/equipment/detail/?id=${item.id}`);
        }}
      >
        <Group title="Identity" about="The maker, model and serial number are on the device's rating plate.">
          <Text name="asset_tag" label="Asset tag" max={30} hint="ICU-VEN-003" help="Department, device, then number. Each tag can be used once." />
          <Text name="name" label="Device name" max={120} hint="Ventilator" />
          <Field label="Category">
            <select className="input" name="category">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </Field>
          <Text name="manufacturer" label="Manufacturer" max={80} />
          <Text name="model" label="Model" max={80} />
          <Text name="serial_number" label="Serial number" max={80} />
        </Group>
        <Group title="Location" about="Where staff will find it.">
          <Text name="department" label="Department" max={80} hint="ICU" />
        </Group>
        <Group title="Calibration" about="Sets when the device is next due.">
          <Field label="Last calibrated">
            <input className="input" name="last_calibrated_on" type="date" max={todayISO()} required />
          </Field>
          <Field label="Days between calibrations" help="Use the interval in the manufacturer's manual." helpId="interval-help">
            <input className="input" name="calibration_interval_days" type="number" min={1} max={3650} defaultValue={180} aria-describedby="interval-help" required />
          </Field>
        </Group>
      </Form>
    </div>
  );
}

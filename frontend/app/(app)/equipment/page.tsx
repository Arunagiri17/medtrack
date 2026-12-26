"use client";

import { Plus, Search, SearchX } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { DeviceHeader, DeviceRow } from "@/components/device";
import { useUser } from "@/components/Shell";
import { Empty, Loading } from "@/components/ui";
import { useApi } from "@/lib/api";
import type { Equipment } from "@/lib/types";

const LIMIT = 200; // The most the API returns at once
const FILTERS = [
  ["", "All"],
  ["status=under_repair", "Under repair"],
  ["calibration=overdue", "Calibration overdue"],
  ["calibration=due_soon", "Due in 30 days"],
  ["status=retired", "Retired"],
] as const;

function EquipmentList() {
  const router = useRouter();
  const user = useUser();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const department = params.get("department") ?? "";
  const filter = FILTERS.find(([value]) => value && params.toString().includes(value))?.[0] ?? "";
  // Filters live in the address, so they survive a refresh and can be shared.
  // The API can't filter by department, so that part happens here.
  const query = new URLSearchParams(params);
  query.delete("department");
  query.set("limit", String(LIMIT));
  const { data, error, reload } = useApi<Equipment[]>(`/equipment?${query}`);
  const departments = [...new Set([...(data ?? []).map((d) => d.department), department])].filter(Boolean).sort();
  const shown = data?.filter((d) => !department || d.department === department);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  function apply(nextFilter: string, nextDepartment: string) {
    clearTimeout(timer.current);
    const next = new URLSearchParams(nextFilter);
    const term = search.current?.value.trim();
    if (term) next.set("q", term);
    if (nextDepartment) next.set("department", nextDepartment);
    router.replace(`/equipment/?${next}`, { scroll: false });
  }

  function type() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply(filter, department), 250);
  }

  function clear() {
    if (search.current) search.current.value = "";
    apply("", "");
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1>Equipment</h1>
          <span role="status" className="count empty:hidden">
            {shown && `${data?.length === LIMIT ? "First " : ""}${shown.length} ${shown.length === 1 ? "device" : "devices"}`}
          </span>
        </div>
        {user.role === "admin" && (
          <Link href="/equipment/new/" className="button"><Plus className="size-4" aria-hidden />Register device</Link>
        )}
      </div>
      <div className="space-y-2">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted" aria-hidden />
            <input ref={search} className="input pl-11" type="search" defaultValue={q} onChange={type} aria-label="Search" placeholder="Tag, name or department" />
          </div>
          <select className="input sm:w-52" aria-label="Department" value={department} onChange={(e) => apply(filter, e.target.value)}>
            <option value="">All departments</option>
            {departments.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div role="group" aria-label="Filter" className="chips">
          {FILTERS.map(([value, label]) => (
            <button key={value} className="chip" aria-pressed={filter === value} onClick={() => apply(value, department)}>{label}</button>
          ))}
        </div>
      </div>
      {!shown ? (
        <Loading error={error} retry={reload} />
      ) : (
        <section aria-label="Devices" className="card overflow-clip">
          {shown.length ? (
            <>
              <DeviceHeader />
              <ul className="divide-y divide-line">{shown.map((item) => <DeviceRow key={item.id} item={item} />)}</ul>
            </>
          ) : (
            <Empty icon={SearchX} title="No devices match">
              <p>Check the tag on the device, or start again.</p>
              <button className="button-quiet mt-4 text-ink" onClick={clear}>Clear search and filters</button>
            </Empty>
          )}
        </section>
      )}
    </>
  );
}

export default function EquipmentPage() {
  return <Suspense><EquipmentList /></Suspense>;
}

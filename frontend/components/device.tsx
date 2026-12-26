import {
  Activity,
  Baby,
  Check,
  CircleSlash,
  Clock,
  Droplets,
  FlaskConical,
  HeartPulse,
  type LucideIcon,
  ScanHeart,
  ScanLine,
  Slice,
  Stethoscope,
  TriangleAlert,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import Link from "next/link";
import type { ReactNode } from "react";
import { dueLabel, formatDate } from "@/lib/format";
import { readiness, type Readiness } from "@/lib/readiness";
import type { Equipment } from "@/lib/types";

const CATEGORY: Record<string, LucideIcon> = {
  respiratory: Wind,
  monitoring: Activity,
  infusion: Droplets,
  emergency: Zap,
  diagnostics: HeartPulse,
  surgical: Slice,
  imaging: ScanHeart,
  neonatal: Baby,
  laboratory: FlaskConical,
};

export function DeviceIcon({ category, className }: { category: string; className?: string }) {
  const Icon = CATEGORY[category.toLowerCase()] ?? Stethoscope;
  return <Icon className={className} aria-hidden />;
}

export const STATE: Record<
  Readiness,
  { label: string; icon: LucideIcon; tone: string; solid: string }
> = {
  ready: { label: "Ready", icon: Check, tone: "bg-good-soft text-good", solid: "bg-[#0a7a3d] text-white" },
  soon: { label: "Due soon", icon: Clock, tone: "bg-warn-soft text-warn", solid: "bg-[#ffc342] text-[#2c1c00]" },
  overdue: { label: "Calibration overdue", icon: TriangleAlert, tone: "bg-bad-soft text-bad", solid: "bg-[#b8212b] text-white" },
  repair: { label: "Under repair", icon: Wrench, tone: "bg-bad-soft text-bad", solid: "bg-[#b8212b] text-white" },
  retired: { label: "Retired", icon: CircleSlash, tone: "bg-sunken text-muted", solid: "bg-[#55617d] text-white" },
};

export function StateBadge({ state }: { state: Readiness }) {
  const { label, icon: Icon, tone } = STATE[state];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${tone}`}>
      <Icon className="size-3.5" aria-hidden />
      {state === "overdue" ? <span><span className="max-sm:sr-only">Calibration </span><span className="max-sm:capitalize">overdue</span></span> : label}
    </span>
  );
}

export function DeviceRow({ item }: { item: Equipment }) {
  const state = readiness(item);
  return (
    <li>
      <Link
        href={`/equipment/detail/?id=${item.id}`}
        className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 px-4 py-3 transition hover:bg-sunken/60 focus-visible:-outline-offset-2 sm:px-5 md:py-2 md:grid-cols-[2.25rem_1.5fr_1fr_1fr_11rem]"
      >
        <span className={`grid size-11 place-items-center rounded-xl md:size-9 md:rounded-lg ${STATE[state].tone}`}>
          <DeviceIcon category={item.category} className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold group-hover:text-brand">{item.name}</span>
          <span className="block truncate text-sm text-muted md:text-xs">
            {item.asset_tag}<span className="md:hidden"> · {item.department}</span>
          </span>
        </span>
        <span className="hidden text-sm md:block">{item.department}</span>
        <span className="hidden text-sm text-muted md:block">
          {state === "retired" ? "No calibration needed" : dueLabel(item.next_calibration_on)}
        </span>
        <span className="justify-self-end"><StateBadge state={state} /></span>
      </Link>
    </li>
  );
}

/** Column names for a list of DeviceRow. Hidden from screen readers, which hear each row in full. */
export function DeviceHeader() {
  return (
    <div aria-hidden className="sticky top-0 z-[5] hidden grid-cols-[2.25rem_1.5fr_1fr_1fr_11rem] gap-x-4 rounded-t-2xl border-b border-line bg-surface px-5 py-3 text-xs font-semibold text-muted md:grid">
      <span className="col-span-2">Device</span><span>Department</span><span>Calibration</span><span className="text-right">Status</span>
    </div>
  );
}

/**
 * The tag that hangs on the real device. On paper it says "Scan before use" instead of the
 * status, because a printed "Ready to use" would stay there after the device breaks.
 */
export function CalibrationTag(props: {
  name: string;
  assetTag: string;
  department: string;
  state: Readiness;
  /** Hides the status, as on paper, until the tag is scanned. */
  unscanned?: boolean;
  last: string;
  next: string;
  qr: string;
  className?: string;
  children?: ReactNode;
}) {
  const { solid, icon: Icon } = props.unscanned ? { solid: STATE.retired.solid, icon: ScanLine } : STATE[props.state];
  const stop = props.state === "overdue" || props.state === "repair" || props.state === "retired";
  return (
    <div className={`tag w-64 overflow-hidden rounded-2xl bg-white text-[#101a38] shadow-[0_18px_40px_-18px_rgb(5_10_30/.55)] ring-1 ring-black/10 print:shadow-none ${props.className ?? ""}`}>
      <div className={`px-5 pt-3 pb-4 transition-colors duration-500 print:bg-[#0f1b45] print:text-white print:[print-color-adjust:exact] ${solid}`}>
        <span className="mx-auto mb-2 block size-4 rounded-full bg-[#0f1b45] ring-4 ring-white/60" />
        <p className="flex items-center gap-2 text-2xl font-bold [font-stretch:85%] print:hidden">
          <Icon className="size-6 shrink-0" strokeWidth={2.5} aria-hidden />
          {props.unscanned ? "Scan before use" : stop ? "Do not use" : props.state === "soon" ? "Due soon" : "Ready to use"}
        </p>
        <p className="hidden text-2xl font-bold [font-stretch:85%] print:block">Scan before use</p>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-3 px-5 py-4">
        <div className="min-w-0">
          <p className="leading-tight font-semibold wrap-anywhere">{props.name}</p>
          <p className="text-sm text-[#55617d]">{props.department}</p>
        </div>
        <QRCodeSVG value={props.qr} size={76} title={`QR code for ${props.assetTag}`} />
        <dl className="col-span-2 grid grid-cols-2 border-t border-dashed border-[#c5cddd] pt-3 text-sm">
          <div><dt className="text-[#55617d]">Calibrated</dt><dd className="font-semibold">{formatDate(props.last)}</dd></div>
          <div><dt className="text-[#55617d]">Next due</dt><dd className="font-semibold">{formatDate(props.next)}</dd></div>
        </dl>
        <p className="col-span-2 min-w-0 text-xl font-bold tracking-wide wrap-anywhere [font-stretch:85%]">{props.assetTag}</p>
      </div>
      {props.children}
    </div>
  );
}

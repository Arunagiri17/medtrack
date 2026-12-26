import { daysUntil, todayISO } from "./format";
import type { Equipment } from "./types";

export type Readiness = "ready" | "soon" | "overdue" | "repair" | "retired";

/** One answer to "can I use this device?", worst problem first. */
export function readiness(
  item: Pick<Equipment, "status" | "next_calibration_on">,
  today = todayISO(),
): Readiness {
  if (item.status === "retired") return "retired";
  if (item.status === "under_repair") return "repair";
  const days = daysUntil(item.next_calibration_on, today);
  return days < 0 ? "overdue" : days <= 30 ? "soon" : "ready";
}

export const usable = (state: Readiness) => state === "ready" || state === "soon";

/** How much of the calibration period is used up, from 0 to 100. */
export function calibrationUsed(
  item: Pick<Equipment, "last_calibrated_on" | "next_calibration_on">,
  today = todayISO(),
): number {
  const total = daysUntil(item.next_calibration_on, item.last_calibrated_on);
  const used = daysUntil(today, item.last_calibrated_on);
  return Math.min(100, Math.max(0, Math.round((used / total) * 100)));
}

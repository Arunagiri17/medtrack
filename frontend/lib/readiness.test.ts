import { expect, it } from "vitest";
import { calibrationUsed, readiness } from "./readiness";

const today = "2026-05-10";

it.each([
  ["operational", "2026-05-09", "overdue"],
  ["operational", "2026-05-10", "soon"],
  ["operational", "2026-06-09", "soon"],
  ["operational", "2026-06-10", "ready"],
  ["under_repair", "2026-05-09", "repair"],
  ["retired", "2026-05-09", "retired"],
] as const)("%s, due %s is %s", (status, next_calibration_on, expected) => {
  expect(readiness({ status, next_calibration_on }, today)).toBe(expected);
});

it("measures the calibration period and stays within 0 to 100", () => {
  const used = (last_calibrated_on: string, next_calibration_on: string) =>
    calibrationUsed({ last_calibrated_on, next_calibration_on }, today);
  expect(used("2026-05-05", "2026-05-15")).toBe(50);
  expect(used("2026-01-01", "2026-02-01")).toBe(100);
  expect(used("2026-05-10", "2026-06-10")).toBe(0);
});

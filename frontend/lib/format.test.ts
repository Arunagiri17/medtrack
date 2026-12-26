import { describe, expect, it } from "vitest";
import { ageLabel, daysUntil, dueLabel, formatDate, safeNext, todayISO, words } from "./format";

describe("dates", () => {
  it("counts days across a month end", () => {
    expect(daysUntil("2026-03-02", "2026-02-27")).toBe(3);
  });
  it.each([
    ["2026-05-10", "Due today"],
    ["2026-05-11", "Due in 1 day"],
    ["2026-05-20", "Due in 10 days"],
    ["2026-05-09", "1 day overdue"],
  ])("labels %s", (date, label) => {
    expect(dueLabel(date, "2026-05-10")).toBe(label);
  });
  it("uses the local date", () => {
    expect(todayISO(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
  it("does not shift plain dates by time zone", () => {
    expect(formatDate("2026-01-05")).toBe("5 Jan 2026");
  });
});

it.each([
  ["2026-05-10T11:59:40Z", "Just now"],
  ["2026-05-10T11:59:00Z", "1 minute ago"],
  ["2026-05-10T10:30:00Z", "1 hour ago"],
  ["2026-05-08T13:00:00Z", "47 hours ago"],
  ["2026-05-08T11:00:00Z", "2 days ago"],
  ["2026-05-10T12:05:00Z", "Just now"],
])("describes the age of %s", (at, label) => {
  expect(ageLabel(at, Date.parse("2026-05-10T12:00:00Z"))).toBe(label);
});

it("turns codes into words", () => expect(words("under_repair")).toBe("Under repair"));

describe("safeNext", () => {
  it("keeps local paths", () => {
    expect(safeNext("/equipment/detail/?id=3")).toBe("/equipment/detail/?id=3");
  });
  it.each([null, "", "https://evil.example", "//evil.example", "/\\evil.example"])(
    "rejects %s",
    (next) => expect(safeNext(next)).toBe("/dashboard/"),
  );
});

const DAY = 86_400_000;

/** Today's date in the viewer's own time zone, as YYYY-MM-DD. */
export function todayISO(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Whole days from today to a YYYY-MM-DD date. Negative means it has passed. */
export function daysUntil(date: string, today = todayISO()): number {
  return Math.round((Date.parse(date) - Date.parse(today)) / DAY);
}

export function dueLabel(date: string, today = todayISO()): string {
  const days = daysUntil(date, today);
  if (days === 0) return "Due today";
  const unit = Math.abs(days) === 1 ? "day" : "days";
  return days < 0 ? `${-days} ${unit} overdue` : `Due in ${days} ${unit}`;
}

export function formatDate(date: string): string {
  // A plain date has no time zone, so format it in UTC to stop it shifting by a day.
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: date.length === 10 ? "UTC" : undefined,
  });
}

export function formatDateTime(at: string): string {
  return new Date(at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

/** How long ago something happened, for example "5 hours ago". */
export function ageLabel(at: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(at)) / 60_000));
  const hours = Math.floor(minutes / 60);
  const [n, unit] =
    minutes < 60 ? [minutes, "minute"] : hours < 48 ? [hours, "hour"] : [Math.floor(hours / 24), "day"];
  return n === 0 ? "Just now" : `${n} ${unit}${n === 1 ? "" : "s"} ago`;
}

export const words = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1).replaceAll("_", " ");

/** Only allow redirects to paths on this site. */
export function safeNext(next: string | null): string {
  return next && /^\/(?![/\\])/.test(next) ? next : "/dashboard/";
}

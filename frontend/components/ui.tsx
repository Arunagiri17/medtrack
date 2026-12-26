"use client";

import { CircleAlert, RotateCw, X, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { formatDateTime, words } from "@/lib/format";
import type { AuditEvent, Priority } from "@/lib/types";
import { Skeleton, type SkeletonKind } from "./skeletons";

// Bars show the level. No red or amber here: those colors only ever mean device status.
const PRIORITY: Priority[] = ["low", "medium", "high", "critical"];

export function PriorityMark({ value }: { value: Priority }) {
  const level = PRIORITY.indexOf(value);
  return (
    <span className={`inline-flex items-center gap-2 text-sm whitespace-nowrap ${level === 3 ? "font-bold" : "font-medium"}`}>
      <span className="flex items-end gap-0.5" aria-hidden>
        {[6, 9, 12, 15].map((height, i) => (
          <span key={height} style={{ height }} className={`w-1 rounded-full ${i <= level ? "bg-ink" : "bg-line"}`} />
        ))}
      </span>
      {words(value)}
    </span>
  );
}

export function Card(props: { title?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`card p-5 sm:p-6 ${props.className ?? ""}`}>
      {props.title && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2>{props.title}</h2>
          {props.action}
        </div>
      )}
      {props.children}
    </section>
  );
}

export function Button({ className = "", ...props }: ComponentProps<"button">) {
  return <button className={`button ${className}`} {...props} />;
}

/** With `help`, give the control aria-describedby={helpId} so screen readers announce it. */
export function Field(props: { label: string; help?: string; helpId?: string; children: ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-semibold">
        <span className="mb-1.5 block">{props.label}</span>
        {props.children}
      </label>
      {props.help && <p id={props.helpId} className="mt-1.5 text-sm text-muted">{props.help}</p>}
    </div>
  );
}

export function Message({ error }: { error?: { message: string } | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      {error.message}
    </p>
  );
}

/** A placeholder shaped like the content, or the error with a way to try again. */
export function Loading(props: { as?: SkeletonKind; error?: { message: string }; retry?: () => void }) {
  if (!props.error) return <Skeleton kind={props.as ?? "rows"} />;
  return (
    <div className="space-y-3">
      <Message error={props.error} />
      {props.retry && (
        <button className="button-quiet" onClick={props.retry}><RotateCw className="size-4" aria-hidden />Try again</button>
      )}
    </div>
  );
}

export function Empty(props: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center px-6 py-12 text-center">
      <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
        <props.icon className="size-6" aria-hidden />
      </span>
      <p className="font-semibold">{props.title}</p>
      <div className="mt-1 max-w-sm text-sm text-muted">{props.children}</div>
    </div>
  );
}

/** A form that blocks double submits and shows the API's error message. */
export function Form(props: {
  submit: string;
  wide?: boolean;
  onSubmit: (data: Record<string, string>) => Promise<unknown>;
  children?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    setError(null);
    try {
      await props.onSubmit(data);
      form.reset();
    } catch (caught) {
      setError(caught as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handle} className="space-y-4">
      {props.children}
      <Message error={error} />
      <Button disabled={busy} className={props.wide ? "w-full" : ""}>{busy ? "Saving…" : props.submit}</Button>
    </form>
  );
}

/** A button that opens its content in a dialog. Children get a function that closes it. */
export function Popup(props: {
  label: string;
  icon: LucideIcon;
  title: ReactNode;
  quiet?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    // Closing the dialog itself, not just removing it, returns focus to the button.
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" className={props.quiet ? "button-quiet" : "button"} onClick={() => setOpen(true)}>
        <props.icon className="size-4" aria-hidden />
        {props.label}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={close}
        onMouseDown={(event) => event.target === event.currentTarget && isOutside(event) && close()}
      >
        {open && (<>
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-xl">{props.title}</h2>
            <button type="button" aria-label="Close" onClick={close} className="-m-2 grid size-11 place-items-center rounded-xl text-muted hover:bg-sunken">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {props.children(close)}
        </>)}
      </dialog>
    </>
  );
}

function isOutside(event: { clientX: number; clientY: number; currentTarget: Element }) {
  const box = event.currentTarget.getBoundingClientRect();
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
}

export function Timeline({ items }: { items: { id: number; title: ReactNode; meta: string; body: string }[] }) {
  if (!items.length) return <p className="text-sm text-muted">Nothing recorded yet.</p>;
  return (
    <ol className="text-sm">
      {items.map((item) => (
        <li key={item.id} className="group relative pb-5 pl-6 last:pb-0">
          <span className="absolute top-3 bottom-[-0.5rem] left-[5px] w-0.5 bg-line group-last:hidden" aria-hidden />
          <span className="absolute top-1 left-0 size-3 rounded-full bg-brand" aria-hidden />
          <p>{item.title}</p>
          <p className="text-xs text-muted">{item.meta}</p>
          <p className="mt-1 wrap-anywhere">{item.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function History({ events }: { events: AuditEvent[] }) {
  return (
    <Timeline
      items={events.map((event) => ({
        id: event.id,
        title: <><strong className="font-semibold">{words(event.action)}</strong> by {event.actor.name}</>,
        meta: formatDateTime(event.at),
        body: event.detail,
      }))}
    />
  );
}

/** Placeholders with the same shape as each page, so nothing jumps when the data arrives. */
export type SkeletonKind = "dashboard" | "equipment" | "device" | "tickets" | "ticket" | "form" | "rows" | "columns" | "field";

const Bar = ({ className }: { className: string }) => <div className={`skeleton ${className}`} />;
const times = (n: number) => Array.from({ length: n }, (_, i) => i);

function Rows({ count = 6 }: { count?: number }) {
  return (
    <div className="card divide-y divide-line">
      {times(count).map((i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3">
          <Bar className="size-9" />
          <div className="flex-1 space-y-1.5"><Bar className="h-4 w-36" /><Bar className="h-3 w-24" /></div>
          <Bar className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}
function Columns() {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {times(3).map((c) => (
        <div key={c} className={`space-y-3 ${c ? "hidden lg:block" : ""}`}>
          {times(3 - c).map((i) => (
            <div key={i} className="card space-y-3 p-4"><Bar className="h-4 w-24" /><Bar className="h-5 w-3/4" /><Bar className="h-4 w-1/2" /></div>
          ))}
        </div>
      ))}
    </div>
  );
}
const Title = () => <Bar className="h-9 w-64 max-w-full" />;
const Block = ({ className }: { className: string }) => <div className={`card p-5 ${className}`}><Bar className="h-5 w-40" /></div>;

function Shape({ kind }: { kind: SkeletonKind }) {
  switch (kind) {
    case "dashboard":
      return (
        <>
          <Title />
          <div className="grid gap-4 lg:grid-cols-2"><Block className="h-44" /><Block className="hidden h-44 lg:block" /></div>
          <Block className="h-72" />
          <div className="grid gap-4 sm:grid-cols-3">{times(3).map((i) => <Block key={i} className="h-24" />)}</div>
        </>
      );
    case "equipment":
      return (<><Title /><Bar className="h-11 max-w-xl rounded-xl" /><Rows count={8} /></>);
    case "device":
      return (
        <>
          <div className="flex gap-4"><Bar className="size-14" /><Title /></div>
          <Bar className="h-28 rounded-2xl" />
          <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
            <Bar className="mx-auto h-72 w-64 rounded-2xl lg:order-2" /><Block className="h-64" />
          </div>
        </>
      );
    case "tickets":
      return (<><Title /><Bar className="h-11 max-w-xl rounded-xl" /><Columns /></>);
    case "ticket":
      return (
        <>
          <Title /><Block className="h-28" />
          <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]"><Block className="h-56 lg:order-2" /><Block className="h-56" /></div>
        </>
      );
    case "form":
      return (<div className="mx-auto max-w-2xl space-y-6"><Title /><Block className="h-80" /><Block className="h-36" /></div>);
    case "columns":
      return <Columns />;
    case "field":
      return <Bar className="h-11 rounded-xl" />;
    case "rows":
      return <Rows />;
  }
}

export function Skeleton({ kind }: { kind: SkeletonKind }) {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading…</span>
      <Shape kind={kind} />
    </div>
  );
}

export function skeletonFor(path: string): SkeletonKind {
  if (path.startsWith("/equipment/detail")) return "device";
  if (path.startsWith("/equipment/new")) return "form";
  if (path.startsWith("/equipment")) return "equipment";
  if (path.startsWith("/tickets/detail")) return "ticket";
  return path.startsWith("/tickets") ? "tickets" : "dashboard";
}

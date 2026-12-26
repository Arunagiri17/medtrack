"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Holds the `seen-*` animations inside it until it scrolls into view. */
export function Seen({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true), { threshold: 0.3 });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} data-seen={seen} className={className}>{children}</div>;
}

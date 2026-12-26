export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 text-lg font-bold tracking-tight ${className}`}>
      <svg viewBox="6 5 20 22" className="h-6" aria-hidden>
        <path d="M9 6h14a2 2 0 0 1 2 2v13l-5 5H9a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="#fff" />
        <circle cx="16" cy="10" r="1.700" fill="#1d49d6" />
        <path d="m11.500 17.500 3 3 6-6" fill="none" stroke="#1d49d6" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      MedTrack
    </span>
  );
}

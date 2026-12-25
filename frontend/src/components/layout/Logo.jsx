export function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 text-section font-bold ${className}`}>
      <img src="/favicon.svg" alt="" className="size-8" />
      PrintX
    </span>
  );
}

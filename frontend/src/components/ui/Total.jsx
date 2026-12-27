/** One figure in a <dl> of totals. */
export function Total({ label, value }) {
  return (
    <div className="flex flex-col justify-between">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-serif text-section leading-tight text-ink tabular-nums">{value}</dd>
    </div>
  );
}

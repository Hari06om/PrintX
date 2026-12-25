/** rows: [label, value] pairs. Empty values are left out. */
export function DetailList({ rows }) {
  return (
    <dl className="grid gap-2">
      {rows
        .filter(([, value]) => value !== undefined && value !== null)
        .map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="shrink-0 text-muted">{label}</dt>
            <dd className="min-w-0 text-right font-semibold wrap-anywhere text-ink tabular-nums">
              {value}
            </dd>
          </div>
        ))}
    </dl>
  );
}

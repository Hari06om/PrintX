import { statusMeta } from '../../utils/statusMeta.js';

export function Badge({ icon: Icon, className = '', children }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-sm leading-5 font-semibold whitespace-nowrap ${className}`}
    >
      {Icon && <Icon className="size-4" aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Always a word and an icon, never colour alone. */
export function StatusBadge({ status, forStudent = false }) {
  const meta = statusMeta[status];
  return (
    <Badge icon={meta.icon} className={meta.className}>
      {forStudent ? meta.studentLabel : meta.label}
    </Badge>
  );
}

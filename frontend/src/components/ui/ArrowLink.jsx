import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';

/** The main link of a page: a black pill with an arrow in a circle. */
export function ArrowLink({ small = false, className = '', children, ...props }) {
  return (
    <Link
      className={`group inline-flex items-center justify-between rounded-control bg-brand font-medium text-on-brand transition-colors select-none hover:bg-brand-strong ${
        small ? 'min-h-10 gap-3 py-1 pr-1 pl-5 text-xs' : 'min-h-12.5 gap-4 py-1 pr-1.25 pl-7.5'
      } ${className}`}
      {...props}
    >
      {children}
      <span
        aria-hidden="true"
        className={`grid shrink-0 place-items-center rounded-full bg-on-brand/25 transition-transform group-hover:translate-x-0.5 ${
          small ? 'size-7.5' : 'size-10'
        }`}
      >
        <ArrowRight className={small ? 'size-3.5' : 'size-4.5'} />
      </span>
    </Link>
  );
}

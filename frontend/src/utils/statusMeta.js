import { Check, CircleAlert, CircleSlash, Clock, PackageCheck, Printer } from 'lucide-react';

/** One map from status to label, colour and icon, used by every screen. */
export const statusMeta = {
  pending: {
    label: 'Pending',
    studentLabel: 'Waiting in queue',
    icon: Clock,
    className: 'text-wait bg-wait-soft',
  },
  printing: {
    label: 'Printing',
    studentLabel: 'Printing now',
    icon: Printer,
    className: 'text-print bg-brand-soft',
  },
  ready: {
    label: 'Ready',
    studentLabel: 'Ready to collect',
    icon: PackageCheck,
    className: 'text-ready bg-ready-soft',
  },
  collected: {
    label: 'Collected',
    studentLabel: 'Collected',
    icon: Check,
    className: 'text-done bg-done-soft',
  },
  not_collected: {
    label: 'Not collected',
    studentLabel: 'Not collected',
    icon: CircleSlash,
    className: 'text-done bg-done-soft',
  },
  cancelled: {
    label: 'Cancelled',
    studentLabel: 'Cancelled',
    icon: CircleSlash,
    className: 'text-done bg-done-soft',
  },
  rejected: {
    label: 'Rejected',
    studentLabel: 'Rejected',
    icon: CircleAlert,
    className: 'text-danger bg-danger-soft',
  },
};

export const ENDED = ['collected', 'not_collected', 'cancelled', 'rejected'];

export function paymentLabel({ status, paymentStatus, paidAt }, formatDateTime) {
  if (paymentStatus === 'paid') return `Paid at counter, ${formatDateTime(paidAt)}`;
  if (status === 'cancelled' || status === 'rejected') return 'No payment due';
  return status === 'not_collected' ? 'Not paid' : 'Pay at counter';
}

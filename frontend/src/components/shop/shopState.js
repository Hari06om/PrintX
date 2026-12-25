import { CircleCheck, DoorClosed, Users } from 'lucide-react';

export function shopState({ isOpen, accepting }) {
  if (accepting) {
    return { label: 'Open', icon: CircleCheck, className: 'bg-ready-soft text-ready' };
  }
  return isOpen
    ? {
        label: 'Full',
        icon: Users,
        className: 'bg-wait-soft text-wait',
        reason: 'Queue is full',
      }
    : {
        label: 'Closed',
        icon: DoorClosed,
        className: 'bg-done-soft text-done',
        reason: 'Closed for new orders',
      };
}

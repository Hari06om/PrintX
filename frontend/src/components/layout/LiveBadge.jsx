import { Radio, RefreshCw } from 'lucide-react';
import { useLive } from '../../context/live.js';
import { Badge } from '../ui/Badge.jsx';

export function LiveBadge() {
  return (
    <span role="status" className="shrink-0">
      {useLive() ? (
        <Badge icon={Radio} className="bg-ready-soft text-ready">
          Live
        </Badge>
      ) : (
        <Badge icon={RefreshCw} className="bg-wait-soft text-wait">
          <span className="max-[359px]:sr-only">Reconnecting</span>
        </Badge>
      )}
    </span>
  );
}

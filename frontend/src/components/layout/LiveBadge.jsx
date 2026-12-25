import { Radio, RefreshCw } from 'lucide-react';
import { useLive } from '../../context/live.js';
import { Badge } from '../ui/Badge.jsx';

export function LiveBadge() {
  return (
    <span role="status">
      {useLive() ? (
        <Badge icon={Radio} className="bg-ready-soft text-ready">
          Live
        </Badge>
      ) : (
        <Badge icon={RefreshCw} className="bg-wait-soft text-wait">
          Reconnecting
        </Badge>
      )}
    </span>
  );
}

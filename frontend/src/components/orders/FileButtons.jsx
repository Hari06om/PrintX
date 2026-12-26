import { Download, Eye } from 'lucide-react';
import { useDownloadFile, usePreviewFile } from '../../hooks/useOrders.js';
import { notifyError } from '../../utils/notify.js';
import { ENDED } from '../../utils/statusMeta.js';
import { Button } from '../ui/Button.jsx';

/**
 * For the shop and for the student who sent the file; the admin never gets these. They go away
 * when the order ends. The server checks who is asking, whatever the screen shows.
 */
export function FileButtons({ order, className = '' }) {
  const preview = usePreviewFile();
  const download = useDownloadFile();
  if (ENDED.includes(order.status)) return null;
  const kind = /\.pdf$/i.test(order.fileName) ? 'PDF' : 'photo';
  const button = (label, Icon, action, input) => (
    <Button
      variant="secondary"
      className="!min-h-11 flex-1 !px-4 !text-sm whitespace-nowrap"
      busy={action.isPending}
      aria-label={`${label} ${kind}, token ${order.tokenNumber}`}
      onClick={() => action.mutate(input, { onError: notifyError })}
    >
      <Icon className="size-4" aria-hidden="true" /> {label} {kind}
    </Button>
  );
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {button('Preview', Eye, preview, order.id)}
      {button('Download', Download, download, order)}
    </div>
  );
}

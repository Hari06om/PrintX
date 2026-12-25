import { Download, Eye } from 'lucide-react';
import { useDownloadFile, usePreviewFile } from '../../hooks/useOrders.js';
import { notifyError } from '../../utils/notify.js';
import { ENDED } from '../../utils/statusMeta.js';
import { Button } from '../ui/Button.jsx';

/** For the shop and for the student who sent the file. The server checks who is asking. */
export function FileButtons({ order }) {
  const preview = usePreviewFile();
  const download = useDownloadFile();
  if (ENDED.includes(order.status)) {
    return <p className="text-sm text-muted">The file was deleted when this order ended.</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button
        variant="secondary"
        className="!px-3"
        busy={preview.isPending}
        onClick={() => preview.mutate(order.id, { onError: notifyError })}
      >
        <Eye className="size-4" aria-hidden="true" /> Preview
      </Button>
      <Button
        variant="secondary"
        className="!px-3"
        busy={download.isPending}
        onClick={() => download.mutate(order, { onError: notifyError })}
      >
        <Download className="size-4" aria-hidden="true" /> Download
      </Button>
    </div>
  );
}

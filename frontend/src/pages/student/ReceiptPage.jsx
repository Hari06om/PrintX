import { ArrowLeft, Download, Printer } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Receipt } from '../../components/orders/Receipt.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { ErrorState, SkeletonList } from '../../components/ui/States.jsx';
import { buttonClass } from '../../components/ui/styles.js';
import { useAuth } from '../../context/auth.js';
import { useReceipt } from '../../hooks/useOrders.js';
import { receiptPdfUrl } from '../../services/api.js';

/** Open to the student and to the order's shopkeeper. Only the card itself is printed. */
export function ReceiptPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: receipt, error, refetch } = useReceipt(id);
  const back = user.role === 'student' ? `/orders/${id}` : `/shop/queue?order=${id}`;
  return (
    <div className="mx-auto max-w-[420px]">
      <div className="no-print">
        <Link
          to={back}
          className="mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-link"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to the order
        </Link>
        <PageHeader title="Receipt" />
      </div>
      {receipt && (
        <>
          <Receipt receipt={receipt} />
          <div className="no-print mt-4 grid gap-2">
            <Button onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden="true" /> Print or save as PDF
            </Button>
            <a href={receiptPdfUrl(id)} download className={buttonClass('secondary')}>
              <Download className="size-4" aria-hidden="true" /> Download PDF
            </a>
          </div>
        </>
      )}
      {!receipt && error && <ErrorState error={error} onRetry={refetch} />}
      {!receipt && !error && <SkeletonList count={1} className="h-96" label="Loading receipt" />}
    </div>
  );
}

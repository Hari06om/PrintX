import { colorLabel, formatDateTime, formatMoney, sidesLabel } from '../../utils/format.js';
import { paymentLabel, statusMeta } from '../../utils/statusMeta.js';
import { Card } from '../ui/Card.jsx';
import { DetailList } from '../ui/DetailList.jsx';

export function Receipt({ receipt }) {
  const { options } = receipt;
  return (
    <Card as="article" className="mx-auto w-full max-w-[420px] print:mt-12">
      <h2 className="text-title font-bold text-ink">PrintX receipt</h2>
      <p className="border-b border-line pb-4 text-sm text-muted">
        {receipt.number} · {formatDateTime(receipt.createdAt)}
      </p>
      <div className="border-b border-line py-4">
        <DetailList
          rows={[
            ['Shop', receipt.shop.name],
            ['Location', receipt.shop.location],
            ['Token', receipt.tokenNumber],
            ['Pages × copies', `${receipt.pageCount} × ${receipt.copies}`],
            ['Colour / sides', `${colorLabel(options.colorMode)}, ${sidesLabel(options.sides)}`],
            ['Rate', `${formatMoney(receipt.unitPricePaise)} per page`],
            ['Total', formatMoney(receipt.totalPricePaise)],
          ]}
        />
      </div>
      <div className="pt-4">
        <DetailList
          rows={[
            ['Status', statusMeta[receipt.status].studentLabel],
            ['Payment', paymentLabel(receipt, formatDateTime)],
            ['Transaction ID', receipt.transactionId],
          ]}
        />
      </div>
    </Card>
  );
}

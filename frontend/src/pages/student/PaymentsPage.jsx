import { useState } from 'react';
import { PaymentList, PaymentTotals } from '../../components/payments/PaymentHistory.jsx';
import { PAYMENT_OPTIONS } from '../../components/payments/labels.js';
import { Select } from '../../components/ui/Field.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';

export function PaymentsPage() {
  const [status, setStatus] = useState('');
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Payment history"
        subtitle="Your online payments. What you paid at the counter is on the receipt of the order."
      />
      <PaymentTotals area="student" period={{}} />
      <h2 className="mt-12 mb-4 text-heading font-bold text-ink">Transactions</h2>
      <div className="mb-6 max-w-sm">
        <Select
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={PAYMENT_OPTIONS}
        />
      </div>
      <PaymentList area="student" filters={{ status }} />
    </div>
  );
}

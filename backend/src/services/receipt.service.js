import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/** Built from saved values only. Current shop rates are never read. */
export const toReceipt = (order) => ({
  number: `PX-${order.tokenNumber}`,
  tokenNumber: order.tokenNumber,
  createdAt: order.createdAt,
  shop: order.shopSnapshot,
  pageCount: order.pageCount,
  copies: order.copies,
  options: order.options,
  unitPricePaise: order.unitPricePaise,
  totalPricePaise: order.totalPricePaise,
  status: order.status,
  paymentStatus: order.paymentStatus,
  paymentMethod: order.paymentMethod,
  paidAt: order.paidAt,
});

const STATUS = {
  pending: 'Waiting in queue',
  printing: 'Printing now',
  ready: 'Ready to collect',
  collected: 'Collected',
  not_collected: 'Not collected',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
};

// The built-in PDF fonts have no rupee sign, so amounts read "Rs 48".
const money = (paise) => `Rs ${(paise / 100).toFixed(paise % 100 ? 2 : 0)}`;
const date = (d) =>
  new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  })
    .format(d)
    .replace(/[\u202f\u00a0]/g, ' ');

export function paymentText({ status, paymentStatus, paymentMethod, paidAt }) {
  if (paymentStatus === 'refunded') return 'Paid online, refunded';
  if (paymentStatus === 'paid') {
    return `Paid ${paymentMethod === 'online' ? 'online' : 'at counter'}, ${date(paidAt)}`;
  }
  if (status === 'cancelled' || status === 'rejected') return 'No payment due';
  return status === 'not_collected' ? 'Not paid' : 'Pay at counter';
}

export async function buildReceiptPdf(receipt) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`PrintX receipt ${receipt.number}`);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([595.28, 841.89]); // A4
  const ink = rgb(0.08, 0.17, 0.29);
  const muted = rgb(0.36, 0.4, 0.45);
  const [left, right] = [140, 455];

  const known = new Set(regular.getCharacterSet());
  const safe = (text) =>
    [...String(text)].map((c) => (known.has(c.codePointAt(0)) ? c : '?')).join('');
  const fit = (text, font, size, width) => {
    let out = safe(text);
    if (font.widthOfTextAtSize(out, size) <= width) return out;
    while (out && font.widthOfTextAtSize(`${out}...`, size) > width) out = out.slice(0, -1);
    return `${out}...`;
  };

  let y = 740;
  page.drawText('PrintX receipt', { x: left, y, size: 22, font: bold, color: ink });
  y -= 22;
  page.drawText(safe(`${receipt.number}  ·  ${date(receipt.createdAt)}`), {
    x: left,
    y,
    size: 11,
    font: regular,
    color: muted,
  });
  const line = () => {
    y -= 14;
    page.drawLine({ start: { x: left, y }, end: { x: right, y }, color: rgb(0.84, 0.87, 0.91) });
    y -= 24;
  };
  const row = (label, value) => {
    page.drawText(label, { x: left, y, size: 11, font: regular, color: muted });
    const text = fit(value, bold, 11, 215);
    const x = right - bold.widthOfTextAtSize(text, 11);
    page.drawText(text, { x, y, size: 11, font: bold, color: ink });
    y -= 22;
  };

  line();
  row('Shop', receipt.shop.name);
  row('Location', receipt.shop.location);
  row('Token', receipt.tokenNumber);
  row('Pages × copies', `${receipt.pageCount} × ${receipt.copies}`);
  row('Colour', receipt.options.colorMode === 'color' ? 'Colour' : 'Black & white');
  row('Sides', receipt.options.sides === 'double' ? 'Double-sided' : 'Single-sided');
  row('Rate', `${money(receipt.unitPricePaise)} per page`);
  row('Total', money(receipt.totalPricePaise));
  line();
  row('Status', STATUS[receipt.status]);
  row('Payment', paymentText(receipt));
  if (receipt.transactionId) row('Transaction ID', receipt.transactionId);
  return Buffer.from(await pdf.save());
}

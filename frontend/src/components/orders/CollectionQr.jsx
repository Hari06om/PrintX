import { QRCodeSVG } from 'qrcode.react';
import { Card } from '../ui/Card.jsx';

/** Drawn in the browser, so no image is stored. Always dark on white, also in dark mode. */
export function CollectionQr({ code, shopName }) {
  return (
    <Card className="text-center">
      <h2 className="mb-4 text-section font-semibold text-ink">Show this at the counter</h2>
      <div className="mx-auto w-fit rounded-control bg-white p-4">
        <QRCodeSVG
          value={code}
          size={208}
          level="M"
          fgColor="#000000"
          bgColor="#ffffff"
          title="Collection QR code"
        />
      </div>
      <p className="mt-4 text-muted">{shopName}</p>
    </Card>
  );
}

import { BrowserQRCodeReader } from '@zxing/browser';
import { useEffect, useRef, useState } from 'react';

/** `children` is the hint under the picture, shown only while there is a camera. */
export function QrScanner({ onCode, children }) {
  const videoRef = useRef(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let controls;
    let done = false;
    const start = () =>
      new BrowserQRCodeReader(undefined, { delayBetweenScanAttempts: 150 })
        .decodeFromConstraints(
          { video: { facingMode: 'environment' } },
          videoRef.current,
          (result, _err, ctl) => {
            if (!result || done) return;
            done = true; // one scan, one request
            ctl.stop();
            onCode(result.getText());
          },
        )
        .then((c) => {
          controls = c;
          if (done) c.stop();
        })
        .catch(() => {
          if (!done) setBlocked(true); // no camera or permission denied
        });
    // Stopping a reader clears the shared <video>, so two quick mounts (React StrictMode)
    // would leave the second without a picture. Waiting one tick starts only the last one.
    const timer = setTimeout(start);
    return () => {
      done = true;
      clearTimeout(timer);
      controls?.stop();
    };
  }, [onCode]);

  if (blocked) {
    return (
      <p role="alert" className="rounded-card bg-wait-soft p-4 text-wait">
        Camera unavailable. Enter the token number below.
      </p>
    );
  }
  return (
    <div>
      {' '}
      <div className="relative overflow-hidden rounded-card bg-sidebar">
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="Camera view for scanning a QR code"
          className="aspect-square w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[20%] rounded-card border-4 border-white/90"
        />
      </div>
      <p className="mt-2 text-center text-muted">{children}</p>
    </div>
  );
}

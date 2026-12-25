import { act, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { expect, it, vi } from 'vitest';
import { QrScanner } from './QrScanner.jsx';

const camera = vi.hoisted(() => ({ starts: 0, stop: null }));
vi.mock('@zxing/browser', () => ({
  BrowserQRCodeReader: class {
    decodeFromConstraints() {
      camera.starts += 1;
      return Promise.resolve({ stop: camera.stop });
    }
  },
}));

// Regression: stopping a first reader late cleared the video of the second one.
it('starts one camera under StrictMode and stops it on leaving', async () => {
  camera.stop = vi.fn();
  const { unmount } = render(<QrScanner onCode={() => {}} />, { wrapper: StrictMode });
  await act(() => new Promise((r) => setTimeout(r, 20)));
  expect(camera.starts).toBe(1);
  expect(camera.stop).not.toHaveBeenCalled();
  unmount();
  expect(camera.stop).toHaveBeenCalledOnce();
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { FileDrop } from './FileDrop.jsx';

const upload = (file) =>
  userEvent.upload(screen.getByLabelText(/choose a pdf/i), file, { applyAccept: false });

it('refuses a file that cannot be printed', async () => {
  const onFile = vi.fn();
  render(<FileDrop file={null} onFile={onFile} />);
  await upload(new File(['x'], 'essay.docx'));
  expect(screen.getByRole('alert').textContent).toMatch(/only pdf/i);
  expect(onFile).not.toHaveBeenCalled();
});

it('refuses a file over 10 MB, then accepts a good one', async () => {
  const onFile = vi.fn();
  render(<FileDrop file={null} onFile={onFile} />);
  const big = new File(['x'], 'big.pdf');
  Object.defineProperty(big, 'size', { value: 10 * 1024 * 1024 + 1 });
  await upload(big);
  expect(screen.getByRole('alert').textContent).toMatch(/10 MB/);

  const good = new File(['x'], 'notes.pdf', { type: 'application/pdf' });
  await upload(good);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(onFile).toHaveBeenCalledExactlyOnceWith(good);
});

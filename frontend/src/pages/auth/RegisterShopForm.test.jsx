import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { api } from '../../services/api.js';
import { RegisterShopForm } from './RegisterShopForm.jsx';

vi.mock('../../services/api.js', () => ({ api: vi.fn() }));
vi.mock('../../utils/notify.js', () => ({ notifyError: vi.fn() }));

const send = () => userEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
beforeEach(() => {
  api.mockReset().mockResolvedValue({ status: 'pending' });
  render(<RegisterShopForm />, { wrapper: MemoryRouter });
});

it('sends the shop in paise and explains what happens next', async () => {
  await send();
  expect(api).not.toHaveBeenCalled();
  expect(screen.getAllByRole('alert')).toHaveLength(7);

  for (const [label, text] of [
    ['Shop name', 'Hostel Stationers'],
    ['Location on campus', 'BH-3 market'],
    ['B/W, ₹ per page', '1.50'],
    ['Colour, ₹ per page', '9'],
    ['Your name', 'Meera'],
    ['Email', 'meera@test.dev'],
    ['Password', 'long-enough'],
  ]) {
    await userEvent.type(screen.getByLabelText(label), text);
  }
  api.mockRejectedValueOnce(
    Object.assign(new Error('Already waiting.'), { code: 'REQUEST_PENDING' }),
  );
  await send();
  expect(screen.getByRole('alert').textContent).toBe('Already waiting.');

  await userEvent.type(screen.getByLabelText('Email'), 'x');
  await send();
  const [path, { body }] = api.mock.lastCall;
  expect(path).toBe('/auth/register-shop');
  expect(body).toMatchObject({
    shopName: 'Hostel Stationers',
    pricing: { bwPerPagePaise: 150, colorPerPagePaise: 900 },
  });
  expect(document.activeElement.textContent).toBe('Your request was sent');
});

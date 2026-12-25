import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { RootLayout } from '../../components/layout/RootLayout.jsx';
import { api } from '../../services/api.js';
import { PrivacyPage } from './PrivacyPage.jsx';

vi.mock('../../services/api.js', () => ({ api: vi.fn(async () => null) }));

const ID = 'a1b2c3d4e5f6a1b2c3d4e5f6';
function Start() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(`/orders/${ID}`)}>Open order</button>;
}
const show = () =>
  render(
    <MemoryRouter>
      <Routes>
        <Route element={<RootLayout />}>
          <Route index element={<Start />} />
          <Route path="/orders/:id" element={<PrivacyPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
beforeEach(() => vi.clearAllMocks());

it('counts nothing before a yes, never sends an id, and can be turned off', async () => {
  const user = userEvent.setup();
  show();
  expect(api).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Allow' }));
  expect(screen.queryByRole('button', { name: 'No thanks' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Open order' }));
  expect(api.mock.calls.map(([, { body }]) => body.page)).toEqual(['/', '/orders/:id']);

  await user.click(screen.getByRole('button', { name: 'Turn off visit counting' }));
  expect(screen.getByText('off')).toBeTruthy();
  expect(document.title).toBe('Privacy policy · PrintX');
  expect(document.querySelector('meta[name=description]').content).toMatch(/stores about you/);
});

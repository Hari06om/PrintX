import { act, render } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthContext } from '../../context/auth.js';
import { LoginPage } from '../../pages/auth/LoginPage.jsx';
import { RegisterPage } from '../../pages/auth/RegisterPage.jsx';
import { PublicLayout } from './PublicLayout.jsx';

afterEach(() => vi.unstubAllGlobals());

it.each(['/register', '/login'])('opens %s at the top, coming from the home page', async (path) => {
  const scrollTo = vi.fn();
  vi.stubGlobal('scrollTo', scrollTo);
  const router = createMemoryRouter([
    { element: <PublicLayout />, children: [{ index: true, element: <p>Home</p> }] },
    { path: '/register', element: <RegisterPage /> },
    { path: '/login', element: <LoginPage /> },
  ]);
  render(
    <AuthContext value={{ user: null }}>
      <RouterProvider router={router} />
    </AuthContext>,
  );
  scrollTo.mockClear();
  await act(() => router.navigate(path));
  expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { Notifications } from './components/layout/Notifications.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './styles/index.css';
import { router } from './router.jsx';
import { initTheme } from './utils/theme.js';

initTheme();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      // A refusal will not change by asking again; a broken connection might.
      retry: (count, error) => !(error.status >= 400 && error.status < 500) && count < 2,
    },
    mutations: { networkMode: 'always' }, // fail at once when offline, never send later
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
      <Notifications />
    </QueryClientProvider>
  </StrictMode>,
);

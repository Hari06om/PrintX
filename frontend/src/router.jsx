import { lazy } from 'react';
import { Navigate, createBrowserRouter } from 'react-router';
import { AppShell } from './components/layout/AppShell.jsx';
import { GuestRoute, HomeRedirect, ProtectedRoute } from './components/layout/ProtectedRoute.jsx';
import { PublicLayout } from './components/layout/PublicLayout.jsx';
import { RootLayout } from './components/layout/RootLayout.jsx';
import { RouteError } from './components/layout/RouteError.jsx';
import { SessionGate } from './components/layout/SessionGate.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { ChangePasswordPage } from './pages/auth/ChangePasswordPage.jsx';
import { LoginPage } from './pages/auth/LoginPage.jsx';
import { RegisterPage } from './pages/auth/RegisterPage.jsx';
import { PrivacyPage } from './pages/public/PrivacyPage.jsx';
import { TermsPage } from './pages/public/TermsPage.jsx';
import { MyOrdersPage } from './pages/student/MyOrdersPage.jsx';
import { NewOrderPage } from './pages/student/NewOrderPage.jsx';
import { OrderPage } from './pages/student/OrderPage.jsx';
import { ReceiptPage } from './pages/student/ReceiptPage.jsx';
import { ShopsPage } from './pages/student/ShopsPage.jsx';

// Students never download the shop and admin screens or the QR scanner.
const QueuePage = lazy(() => import('./pages/shop/QueuePage.jsx'));
const CollectPage = lazy(() => import('./pages/shop/CollectPage.jsx'));
const SettingsPage = lazy(() => import('./pages/shop/SettingsPage.jsx'));
const AdminPage = lazy(() => import('./pages/admin/AdminPage.jsx'));

const only = (roles, children) => ({ element: <ProtectedRoute roles={roles} />, children });

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { path: '/privacy', element: <PrivacyPage /> },
          { path: '/terms', element: <TermsPage /> },
        ],
      },
      {
        element: <SessionGate />,
        children: [
          { index: true, element: <HomeRedirect /> },
          {
            element: <GuestRoute />,
            children: [
              { path: '/login', element: <LoginPage /> },
              { path: '/register', element: <RegisterPage /> },
            ],
          },
          { path: '/password', element: <ChangePasswordPage /> },
          {
            element: <AppShell />,
            children: [
              only(
                ['student'],
                [
                  { path: '/shops', element: <ShopsPage /> },
                  { path: '/shops/:id/order', element: <NewOrderPage /> },
                  { path: '/orders', element: <MyOrdersPage /> },
                  { path: '/orders/:id', element: <OrderPage /> },
                ],
              ),
              only(
                ['student', 'shopkeeper'],
                [{ path: '/orders/:id/receipt', element: <ReceiptPage /> }],
              ),
              only(
                ['shopkeeper'],
                [
                  { path: '/shop', element: <Navigate to="/shop/queue" replace /> },
                  { path: '/shop/queue', element: <QueuePage /> },
                  { path: '/shop/collect', element: <CollectPage /> },
                  { path: '/shop/settings', element: <SettingsPage /> },
                ],
              ),
              only(['admin'], [{ path: '/admin', element: <AdminPage /> }]),
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

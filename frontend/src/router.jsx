import { lazy } from 'react';
import { Navigate, createBrowserRouter } from 'react-router';
import { GuestRoute, ProtectedRoute } from './components/layout/ProtectedRoute.jsx';
import { PublicLayout } from './components/layout/PublicLayout.jsx';
import { RootLayout } from './components/layout/RootLayout.jsx';
import { RouteError } from './components/layout/RouteError.jsx';
import { SessionGate } from './components/layout/SessionGate.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { ChangePasswordPage } from './pages/auth/ChangePasswordPage.jsx';
import { LoginPage } from './pages/auth/LoginPage.jsx';
import { RegisterPage } from './pages/auth/RegisterPage.jsx';
import { RegisterShopPage } from './pages/auth/RegisterShopPage.jsx';
import { HomePage } from './pages/public/HomePage.jsx';
import { PrivacyPage } from './pages/public/PrivacyPage.jsx';
import { TermsPage } from './pages/public/TermsPage.jsx';

// Visitors download only the public pages, and each role only its own screens.
const page = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));
const AppShell = page(() => import('./components/layout/AppShell.jsx'), 'AppShell');
const ShopsPage = page(() => import('./pages/student/ShopsPage.jsx'), 'ShopsPage');
const NewOrderPage = page(() => import('./pages/student/NewOrderPage.jsx'), 'NewOrderPage');
const MyOrdersPage = page(() => import('./pages/student/MyOrdersPage.jsx'), 'MyOrdersPage');
const OrderPage = page(() => import('./pages/student/OrderPage.jsx'), 'OrderPage');
const ReceiptPage = page(() => import('./pages/student/ReceiptPage.jsx'), 'ReceiptPage');
const MyPaymentsPage = page(() => import('./pages/student/PaymentsPage.jsx'), 'PaymentsPage');
const QueuePage = lazy(() => import('./pages/shop/QueuePage.jsx'));
const CollectPage = lazy(() => import('./pages/shop/CollectPage.jsx'));
const SettingsPage = lazy(() => import('./pages/shop/SettingsPage.jsx'));
const PaymentsPage = lazy(() => import('./pages/shop/PaymentsPage.jsx'));
const AdminPage = lazy(() => import('./pages/admin/AdminPage.jsx'));
const PeoplePage = lazy(() => import('./pages/admin/PeoplePage.jsx'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage.jsx'));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage.jsx'));

const only = (roles, children) => ({ element: <ProtectedRoute roles={roles} />, children });

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: '/privacy', element: <PrivacyPage /> },
          { path: '/terms', element: <TermsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <SessionGate />,
        children: [
          {
            element: <GuestRoute />,
            children: [
              { path: '/login', element: <LoginPage /> },
              { path: '/register', element: <RegisterPage /> },
              { path: '/register/shop', element: <RegisterShopPage /> },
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
                  { path: '/payments', element: <MyPaymentsPage /> },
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
                  { path: '/shop/payments', element: <PaymentsPage /> },
                  { path: '/shop/settings', element: <SettingsPage /> },
                ],
              ),
              only(
                ['admin'],
                [
                  { path: '/admin', element: <AdminPage /> },
                  { path: '/admin/people', element: <PeoplePage /> },
                  { path: '/admin/orders', element: <AdminOrdersPage /> },
                  { path: '/admin/payments', element: <AdminPaymentsPage /> },
                ],
              ),
            ],
          },
        ],
      },
    ],
  },
]);

import { lazy, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { Navigate, Route, Routes } from 'react-router-dom';
import { authenticateAsyncThunk, sessionExpired } from '@/redux/pagesSlices/authSlice';
import { setSessionExpiredHandler } from '@/service';
import Authenticated from '@/layouts/Authenticated';
import UnAuthenticated from '@/layouts/UnAuthenticated';
import DashboardLayout from '@/layouts/DashboardLayout';
import LoginPage from '@/pages/auth/LoginPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import DashboardPage from '@/pages/dashboard/DashboardPage';
import NotFoundPage from '@/pages/NotFoundPage';

// Route-level code splitting: each page downloads on first visit.
const UsersPage = lazy(() => import('@/pages/users/UsersPage'));
const UserDetailsPage = lazy(() => import('@/pages/users/UserDetailsPage'));
const RolesPage = lazy(() => import('@/pages/roles/RolesPage'));
const ActivityPage = lazy(() => import('@/pages/activity/ActivityPage'));
const ProfilePage = lazy(() => import('@/pages/profile/ProfilePage'));
const MyPermissionsPage = lazy(() => import('@/pages/profile/MyPermissionsPage'));
const DemosPage = lazy(() => import('@/pages/demos/DemosPage'));
const SupportPage = lazy(() => import('@/pages/support/SupportPage'));
const TicketPage = lazy(() => import('@/pages/support/TicketPage'));
const NewsletterPage = lazy(() => import('@/pages/newsletter/NewsletterPage'));
const BooksPage = lazy(() => import('@/pages/books/BooksPage'));
const ArticlesPage = lazy(() => import('@/pages/articles/ArticlesPage'));
const InquiriesOverviewPage = lazy(() => import('@/pages/inquiries/InquiriesOverviewPage'));
const InboxPage = lazy(() => import('@/pages/inquiries/InboxPage'));
const InquiryPage = lazy(() => import('@/pages/inquiries/InquiryPage'));
const OrdersPage = lazy(() => import('@/pages/orders/OrdersPage'));
const OrderPage = lazy(() => import('@/pages/orders/OrderPage'));
const ArticleViewPage = lazy(() => import('@/pages/articles/ArticleViewPage'));
const ArticleEditorPage = lazy(() => import('@/pages/articles/ArticleEditorPage'));
const ProductsPage = lazy(() => import('@/pages/products/ProductsPage'));
const ProductEditorPage = lazy(() => import('@/pages/products/ProductEditorPage'));
const SalesPage = lazy(() => import('@/pages/sales/SalesPage'));
const DealPage = lazy(() => import('@/pages/sales/DealPage'));
const LeadsPage = lazy(() => import('@/pages/leads/LeadsPage'));
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage'));
const NotificationsPage = lazy(() => import('@/pages/notifications/NotificationsPage'));

export default function App() {
  const dispatch = useDispatch();

  // Runs once on boot. (Don't depend on useNavigate here: its identity changes on every
  // route change, which would re-run the session check on each navigation.)
  useEffect(() => {
    // refresh token expired/revoked → clear the user; the <Authenticated> guard redirects to /login
    setSessionExpiredHandler(() => dispatch(sessionExpired()));
    dispatch(authenticateAsyncThunk());
  }, [dispatch]);

  return (
    <Routes>
      <Route element={<UnAuthenticated />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route element={<Authenticated />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/permissions" element={<MyPermissionsPage />} />

          <Route element={<Authenticated permission="inquiries:read" />}>
            <Route path="/inquiries" element={<InquiriesOverviewPage />} />
            <Route path="/inquiries/:inboxKey" element={<InboxPage />} />
            <Route path="/inquiries/:inboxKey/:inquiryId" element={<InquiryPage />} />
          </Route>
          <Route element={<Authenticated permission="demos:read" />}>
            <Route path="/demos" element={<DemosPage />} />
          </Route>
          <Route element={<Authenticated permission="orders:read" />}>
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/orders/:orderId" element={<OrderPage />} />
          </Route>
          <Route element={<Authenticated permission="support:read" />}>
            <Route path="/support" element={<SupportPage />} />
            <Route path="/support/:ticketId" element={<TicketPage />} />
          </Route>
          <Route element={<Authenticated permission="newsletter:read" />}>
            <Route path="/newsletter" element={<NewsletterPage />} />
          </Route>
          <Route element={<Authenticated permission="articles:read" />}>
            <Route path="/articles" element={<ArticlesPage />} />
            <Route path="/articles/:articleId" element={<ArticleViewPage />} />
          </Route>
          <Route element={<Authenticated permission="articles:create" />}>
            <Route path="/articles/new" element={<ArticleEditorPage />} />
          </Route>
          <Route element={<Authenticated permission="articles:update" />}>
            <Route path="/articles/:articleId/edit" element={<ArticleEditorPage />} />
          </Route>
          <Route element={<Authenticated permission="books:read" />}>
            <Route path="/books" element={<BooksPage />} />
          </Route>
          <Route element={<Authenticated permission="sales:read" />}>
            <Route path="/sales" element={<SalesPage />} />
            <Route path="/sales/:dealId" element={<DealPage />} />
          </Route>
          <Route element={<Authenticated permission="leads:read" />}>
            <Route path="/leads" element={<LeadsPage />} />
          </Route>
          <Route element={<Authenticated permission="products:read" />}>
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/:productId" element={<ProductEditorPage />} />
          </Route>
          <Route element={<Authenticated permission="products:create" />}>
            <Route path="/products/new" element={<ProductEditorPage />} />
          </Route>

          <Route element={<Authenticated permission="users:read" />}>
            <Route path="/users" element={<UsersPage />} />
            <Route path="/users/:userId" element={<UserDetailsPage />} />
          </Route>
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route element={<Authenticated permission="*" />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
          </Route>
          <Route element={<Authenticated permission="roles:read" />}>
            <Route path="/roles" element={<RolesPage />} />
          </Route>
          <Route element={<Authenticated permission="activity:read" />}>
            <Route path="/activity" element={<ActivityPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

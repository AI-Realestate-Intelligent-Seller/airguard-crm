import apiService from './index';
import { APIurls } from './constants';

const { users, roles, contacts, bookings, tickets, newsletter, books, articles, inquiries, orders, products, deals, leads } = APIurls;

/** Every backend call lives here, grouped by module. */
export const ApiRequests = {
  // auth
  login: (data) => apiService.post(APIurls.login, data),
  logout: (data) => apiService.post(APIurls.logout, data),
  getMe: () => apiService.get(APIurls.me),
  updateMe: (data) => apiService.patch(APIurls.me, data),
  changePassword: (data) => apiService.post(APIurls.changePassword, data),
  uploadAvatar: (file) => {
    const form = new FormData();
    form.append('file', file);
    return apiService.put(`${APIurls.me}/avatar`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  removeAvatar: () => apiService.delete(`${APIurls.me}/avatar`),

  // forgot password (public)
  forgotPassword: (email) => apiService.post('/auth/forgot-password', { email }),
  verifyResetCode: (data) => apiService.post('/auth/forgot-password/verify', data),
  resetPassword: (data) => apiService.post('/auth/reset-password', data),

  // two-factor authentication
  verifyLogin: (data) => apiService.post('/auth/login/verify', data),
  sendLoginCode: (challengeToken) => apiService.post('/auth/login/send-code', { challengeToken }),
  getTwoFactor: () => apiService.get('/auth/2fa'),
  startTotpSetup: () => apiService.post('/auth/2fa/totp/setup'),
  confirmTotp: (code) => apiService.post('/auth/2fa/totp/confirm', { code }),
  sendEnableEmailCode: () => apiService.post('/auth/2fa/email/send-code'),
  confirmEmailTwoFactor: (code) => apiService.post('/auth/2fa/email/confirm', { code }),
  disableTwoFactor: (method, password) => apiService.post(`/auth/2fa/${method}/disable`, { password }),

  // lookups
  getMeta: () => apiService.get(APIurls.meta),

  // users
  getUsers: (params) => apiService.get(users, { params }),
  getUserStats: () => apiService.get(`${users}/stats`),
  getUser: (id) => apiService.get(`${users}/${id}`),
  createUser: (data) => apiService.post(users, data),
  updateUser: (id, data) => apiService.patch(`${users}/${id}`, data),
  changeUserRole: (id, roleId) => apiService.patch(`${users}/${id}/role`, { roleId }),
  setUserStatus: (id, isActive) => apiService.patch(`${users}/${id}/status`, { isActive }),
  resetUserPassword: (id, password) => apiService.post(`${users}/${id}/reset-password`, { password }),
  resetUserTwoFactor: (id) => apiService.post(`${users}/${id}/reset-2fa`),
  revokeUserSessions: (id) => apiService.post(`${users}/${id}/revoke-sessions`),
  deleteUser: (id) => apiService.delete(`${users}/${id}`),
  getUserActivity: (id, params) => apiService.get(`${users}/${id}/activity`, { params }),

  // roles
  getRoles: () => apiService.get(roles),
  getRole: (id) => apiService.get(`${roles}/${id}`),
  createRole: (data) => apiService.post(roles, data),
  updateRole: (id, data) => apiService.patch(`${roles}/${id}`, data),
  deleteRole: (id) => apiService.delete(`${roles}/${id}`),

  // activity
  getActivity: (params) => apiService.get(APIurls.activity, { params }),

  // global search (⌘K)
  search: (q, limit = 5) => apiService.get('/search', { params: { q, limit } }),

  // staff pickers (active members whose role grants `permission`)
  getStaff: (permission) => apiService.get(APIurls.staff, { params: { permission } }),

  // contacts (customer records)
  getContacts: (params) => apiService.get(contacts, { params }),
  getContact: (id) => apiService.get(`${contacts}/${id}`),
  createContact: (data) => apiService.post(contacts, data),
  updateContact: (id, data) => apiService.patch(`${contacts}/${id}`, data),

  // demo bookings
  getBookings: (params) => apiService.get(bookings, { params }),
  getBookingStats: () => apiService.get(`${bookings}/stats`),
  getBookingAgenda: (params) => apiService.get(`${bookings}/agenda`, { params }),
  getBooking: (id) => apiService.get(`${bookings}/${id}`),
  createBooking: (data) => apiService.post(bookings, data),
  updateBooking: (id, data) => apiService.patch(`${bookings}/${id}`, data),
  scheduleBooking: (id, data) => apiService.post(`${bookings}/${id}/schedule`, data),
  updateBookingMembers: (id, data) => apiService.put(`${bookings}/${id}/members`, data),
  assignBooking: (id, ownerId) => apiService.patch(`${bookings}/${id}/owner`, { ownerId }),
  transitionBooking: (id, data) => apiService.post(`${bookings}/${id}/transition`, data),
  deleteBooking: (id) => apiService.delete(`${bookings}/${id}`),
  getBookingActivity: (id) => apiService.get(`${bookings}/${id}/activity`),

  // support
  getTickets: (params) => apiService.get(tickets, { params }),
  getTicketStats: () => apiService.get(`${tickets}/stats`),
  getTicket: (id) => apiService.get(`${tickets}/${id}`),
  createTicket: (data) => apiService.post(tickets, data),
  updateTicket: (id, data) => apiService.patch(`${tickets}/${id}`, data),
  setTicketStatus: (id, status) => apiService.patch(`${tickets}/${id}/status`, { status }),
  assignTicket: (id, assigneeId) => apiService.patch(`${tickets}/${id}/assignee`, { assigneeId }),
  addTicketMessage: (id, data) => apiService.post(`${tickets}/${id}/messages`, data),
  deleteTicket: (id) => apiService.delete(`${tickets}/${id}`),
  getTicketActivity: (id) => apiService.get(`${tickets}/${id}/activity`),

  // newsletter
  getSubscribers: (params) => apiService.get(`${newsletter}/subscribers`, { params }),
  getNewsletterStats: (days) => apiService.get(`${newsletter}/stats`, { params: { days } }),
  exportSubscribers: (params) => apiService.get(`${newsletter}/subscribers/export`, { params, responseType: 'blob' }),
  addSubscriber: (data) => apiService.post(`${newsletter}/subscribers`, data),
  setSubscriberStatus: (id, data) => apiService.patch(`${newsletter}/subscribers/${id}/status`, data),
  deleteSubscribers: (ids) => apiService.post(`${newsletter}/subscribers/bulk-delete`, { ids }),
  deleteSubscriber: (id) => apiService.delete(`${newsletter}/subscribers/${id}`),

  // inquiry inbox
  getInboxes: (params) => apiService.get(`${inquiries}/inboxes`, { params }),
  createInbox: (data) => apiService.post(`${inquiries}/inboxes`, data),
  updateInbox: (id, data) => apiService.patch(`${inquiries}/inboxes/${id}`, data),
  checkInboxEmail: () => apiService.post(`${inquiries}/inboxes/check-email`),
  getInquiries: (params) => apiService.get(inquiries, { params }),
  getInquiryStats: (inbox) => apiService.get(`${inquiries}/stats`, { params: inbox ? { inbox } : {} }),
  getInquiry: (id) => apiService.get(`${inquiries}/${id}`),
  createInquiry: (data) => apiService.post(inquiries, data),
  updateInquiry: (id, data) => apiService.patch(`${inquiries}/${id}`, data),
  assignInquiry: (id, assigneeId) => apiService.patch(`${inquiries}/${id}/assignee`, { assigneeId }),
  setInquiryStatus: (id, status) => apiService.patch(`${inquiries}/${id}/status`, { status }),
  addInquiryMessage: (id, data) => apiService.post(`${inquiries}/${id}/messages`, data),
  deleteInquiry: (id) => apiService.delete(`${inquiries}/${id}`),
  getInquiryActivity: (id) => apiService.get(`${inquiries}/${id}/activity`),
  getInquiryAttachment: (id, attachmentId) => apiService.get(`${inquiries}/${id}/attachments/${attachmentId}`, { responseType: 'blob', timeout: 120000 }),

  // articles
  getArticles: (params) => apiService.get(articles, { params }),
  getArticle: (id) => apiService.get(`${articles}/${id}`),
  getArticleTags: () => apiService.get(`${articles}/tags`),
  createArticle: (data) => apiService.post(articles, data),
  updateArticle: (id, data) => apiService.patch(`${articles}/${id}`, data),
  setArticleStatus: (id, data) => apiService.patch(`${articles}/${id}/status`, data),
  deleteArticle: (id) => apiService.delete(`${articles}/${id}`),
  getArticleActivity: (id) => apiService.get(`${articles}/${id}/activity`),

  // bookstore
  getBooks: (params) => apiService.get(books, { params }),
  getBook: (id) => apiService.get(`${books}/${id}`),
  createBook: (data) => apiService.post(books, data),
  updateBook: (id, data) => apiService.patch(`${books}/${id}`, data),
  setBookStatus: (id, status) => apiService.patch(`${books}/${id}/status`, { status }),
  reorderBooks: (ids) => apiService.put(`${books}/order`, { ids }),
  deleteBook: (id) => apiService.delete(`${books}/${id}`),
  getBookActivity: (id) => apiService.get(`${books}/${id}/activity`),

  // orders & deliveries
  getOrders: (params) => apiService.get(orders, { params }),
  getOrderStats: () => apiService.get(`${orders}/stats`),
  getOrder: (id) => apiService.get(`${orders}/${id}`),
  createOrder: (data) => apiService.post(orders, data),
  updateOrder: (id, data) => apiService.patch(`${orders}/${id}`, data),
  setOrderStatus: (id, data) => apiService.post(`${orders}/${id}/status`, data),
  updateOrderPayment: (id, data) => apiService.patch(`${orders}/${id}/payment`, data),
  deleteOrder: (id) => apiService.delete(`${orders}/${id}`),
  getOrderActivity: (id) => apiService.get(`${orders}/${id}/activity`),
  addShipment: (id, data) => apiService.post(`${orders}/${id}/shipments`, data),
  updateShipment: (id, shipmentId, data) => apiService.patch(`${orders}/${id}/shipments/${shipmentId}`, data),
  deleteShipment: (id, shipmentId) => apiService.delete(`${orders}/${id}/shipments/${shipmentId}`),

  // product catalog
  getProducts: (params) => apiService.get(products, { params }),
  getProduct: (id) => apiService.get(`${products}/${id}`),
  createProduct: (data) => apiService.post(products, data),
  updateProduct: (id, data) => apiService.patch(`${products}/${id}`, data),
  setProductStatus: (id, status) => apiService.patch(`${products}/${id}/status`, { status }),
  reorderProducts: (brandId, ids) => apiService.put(`${products}/order`, { brandId, ids }),
  deleteProduct: (id) => apiService.delete(`${products}/${id}`),
  getProductActivity: (id) => apiService.get(`${products}/${id}/activity`),
  getBrands: () => apiService.get(`${products}/brands`),
  updateBrand: (id, data) => apiService.patch(`${products}/brands/${id}`, data),

  // sales pipeline
  getDeals: (params) => apiService.get(deals, { params }),
  getDealStats: () => apiService.get(`${deals}/stats`),
  getDeal: (id) => apiService.get(`${deals}/${id}`),
  createDeal: (data) => apiService.post(deals, data),
  updateDeal: (id, data) => apiService.patch(`${deals}/${id}`, data),
  setDealStage: (id, data) => apiService.post(`${deals}/${id}/stage`, data),
  deleteDeal: (id) => apiService.delete(`${deals}/${id}`),
  getDealActivity: (id) => apiService.get(`${deals}/${id}/activity`),
  getProposals: (dealId) => apiService.get(`${deals}/${dealId}/proposals`),
  createProposal: (dealId, data) => apiService.post(`${deals}/${dealId}/proposals`, data),
  updateProposal: (dealId, id, data) => apiService.patch(`${deals}/${dealId}/proposals/${id}`, data),
  sendProposal: (dealId, id) => apiService.post(`${deals}/${dealId}/proposals/${id}/send`),
  cancelProposal: (dealId, id) => apiService.post(`${deals}/${dealId}/proposals/${id}/cancel`),
  deleteProposal: (dealId, id) => apiService.delete(`${deals}/${dealId}/proposals/${id}`),
  uploadProposalFile: (dealId, file, onUploadProgress) => {
    const form = new FormData();
    form.append('file', file);
    return apiService.post(`${deals}/${dealId}/proposals/files`, form, { headers: { 'Content-Type': 'multipart/form-data' }, onUploadProgress, timeout: 120000 });
  },
  getProposalFile: (dealId, fileId) => apiService.get(`${deals}/${dealId}/proposals/files/${fileId}`, { responseType: 'blob', timeout: 120000 }),

  // marketing leads
  getLeads: (params) => apiService.get(leads, { params }),
  getLeadStats: () => apiService.get(`${leads}/stats`),
  getLead: (id) => apiService.get(`${leads}/${id}`),
  createLead: (data) => apiService.post(leads, data),
  updateLead: (id, data) => apiService.patch(`${leads}/${id}`, data),
  convertLead: (id, data) => apiService.post(`${leads}/${id}/convert`, data),
  deleteLead: (id) => apiService.delete(`${leads}/${id}`),
  getLeadActivity: (id) => apiService.get(`${leads}/${id}/activity`),
  deleteLeads: (ids) => apiService.post(`${leads}/bulk-delete`, { ids }),
  importLeads: (data) => apiService.post(`${leads}/import`, data, { timeout: 120000 }),

  // notifications (the signed-in person's own)
  getNotifications: (params) => apiService.get('/notifications', { params }),
  getUnreadCount: () => apiService.get('/notifications/unread-count'),
  markNotificationsRead: (data) => apiService.post('/notifications/read', data),
  deleteNotifications: (data) => apiService.post('/notifications/delete', data),
  getNotificationPrefs: () => apiService.get('/notifications/preferences'),
  updateNotificationPrefs: (data) => apiService.patch('/notifications/preferences', data),

  // admin dashboard (Super Admin)
  getAdminOverview: (days) => apiService.get('/admin/overview', { params: { days } }),

  // media (images)
  uploadImage: (file, onUploadProgress) => {
    const form = new FormData();
    form.append('file', file);
    return apiService.post(APIurls.media, form, { headers: { 'Content-Type': 'multipart/form-data' }, onUploadProgress });
  },
};

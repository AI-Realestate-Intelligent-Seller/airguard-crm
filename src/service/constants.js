export const basePath = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export const APIurls = {
  // auth
  login: '/auth/login',
  logout: '/auth/logout',
  refreshTokens: '/auth/refresh-tokens',
  me: '/auth/me',
  changePassword: '/auth/change-password',
  // modules
  meta: '/meta',
  users: '/users',
  roles: '/roles',
  activity: '/activity',
  staff: '/meta/staff',
  contacts: '/contacts',
  bookings: '/bookings',
  tickets: '/support/tickets',
  newsletter: '/newsletter',
  books: '/books',
  articles: '/articles',
  inquiries: '/inquiries',
  orders: '/orders',
  products: '/products',
  deals: '/deals',
  leads: '/leads',
  media: '/media',
  health: '/health',
};

/** Absolute/relative URL for an API-served file path like "/api/v1/media/<id>". */
export const mediaUrl = (path) => {
  if (!path || /^https?:\/\//.test(path)) return path || null;
  const origin = /^https?:\/\//.test(basePath) ? new URL(basePath).origin : '';
  return `${origin}${path}`;
};

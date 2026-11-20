/** Auth token persistence (single place to change if we move to cookies later). */
const ACCESS_KEY = 'airguard-crm-access-token';
const REFRESH_KEY = 'airguard-crm-refresh-token';

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set: (tokens) => {
    if (tokens?.access?.token) localStorage.setItem(ACCESS_KEY, tokens.access.token);
    if (tokens?.refresh?.token) localStorage.setItem(REFRESH_KEY, tokens.refresh.token);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

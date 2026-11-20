import axios from 'axios';
import { basePath, APIurls } from './constants';
import { tokenStorage } from '@/utils/storage';

const apiService = axios.create({
  baseURL: basePath,
  timeout: 30000,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
});

// Attach the access token to every request
apiService.interceptors.request.use((config) => {
  const token = tokenStorage.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/**
 * On 401, refresh the access token once and replay the request.
 * Concurrent 401s share the same refresh call.
 */
let refreshPromise = null;
let onSessionExpired = () => {};
export const setSessionExpiredHandler = (fn) => {
  onSessionExpired = fn;
};

const refreshTokens = async () => {
  const refreshToken = tokenStorage.getRefresh();
  if (!refreshToken) throw new Error('No refresh token');
  // plain axios: must not go through this interceptor again
  const { data } = await axios.post(`${basePath}${APIurls.refreshTokens}`, { refreshToken });
  tokenStorage.set(data.tokens);
  return data.tokens.access.token;
};

apiService.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthCall = [APIurls.login, APIurls.refreshTokens, APIurls.logout, '/auth/login/verify', '/auth/login/send-code', '/auth/forgot-password', '/auth/forgot-password/verify', '/auth/reset-password'].some((u) => original?.url?.endsWith(u));

    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        refreshPromise = refreshPromise || refreshTokens();
        const newAccessToken = await refreshPromise;
        original.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiService(original);
      } catch (refreshError) {
        tokenStorage.clear();
        onSessionExpired();
        return Promise.reject(error);
      } finally {
        refreshPromise = null;
      }
    }
    return Promise.reject(error);
  }
);

export default apiService;

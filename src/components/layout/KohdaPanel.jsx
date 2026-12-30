import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import apiService from '@/service';
import { basePath } from '@/service/constants';
import { tokenStorage } from '@/utils/storage';

const PANEL_SRC = 'https://kohda-agent.onrender.com/kohda-panel.js';
const TOKEN_URL = '/api/kohda-panel/token';
// where the API lives: '' when the CRM calls /api/v1 on its own site (Vite proxy, Vercel rewrite)
const apiBase = basePath.replace(/\/api\/v1\/?$/, '');

/** Kohda's chat panel, for signed-in staff. The panel asks for a short-lived pass from the API. */
export default function KohdaPanel() {
  const user = useSelector((s) => s.auth.user);

  useEffect(() => {
    // the access token lives in localStorage (no cookies), so the pass is fetched through the API client
    window.KohdaPanel = Object.assign(window.KohdaPanel || {}, {
      token: async () => {
        if (!user || !tokenStorage.getAccess()) return null;
        try {
          const { data } = await apiService.get(TOKEN_URL, { baseURL: apiBase });
          return { token: data.token, name: user.fullName, email: user.email };
        } catch {
          return null;
        }
      },
    });
  }, [user]);

  useEffect(() => {
    if (document.querySelector(`script[src="${PANEL_SRC}"]`)) return;
    const script = document.createElement('script');
    script.src = PANEL_SRC;
    script.dataset.panel = 'pnl_WQ2wyMoUSlE_IhFh';
    script.dataset.tokenUrl = TOKEN_URL;
    script.dataset.apiBase = apiBase;
    script.defer = true;
    document.body.appendChild(script); // last thing in <body>
  }, []);

  return null;
}

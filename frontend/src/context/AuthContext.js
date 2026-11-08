/* eslint-disable */
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { extractAndCleanExchangeToken, redeemExchangeToken } from '../services/subdomainAuth';

const AuthContext = createContext(null);

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Session warning time - 5 minutes before expiry
const SESSION_WARNING_MINUTES = 5;

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState(false);
  const [impersonating, setImpersonating] = useState(null); // Original user when impersonating
  const [sessionExpiresAt, setSessionExpiresAt] = useState(null);
  const [showSessionWarning, setShowSessionWarning] = useState(false);
  const [sessionTimeLeft, setSessionTimeLeft] = useState(null);
  const sessionTimerRef = useRef(null);
  const warningTimerRef = useRef(null);
  // When switchToUser / exitImpersonation set a fresh user manually, flip this
  // flag so the token-watching useEffect does not fire a second /auth/me call
  // (which can race the state swap and briefly nuke the user).
  const skipNextTokenFetchRef = useRef(false);

  // Clear all session timers
  const clearSessionTimers = useCallback(() => {
    if (sessionTimerRef.current) {
      clearTimeout(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
    if (warningTimerRef.current) {
      clearInterval(warningTimerRef.current);
      warningTimerRef.current = null;
    }
  }, []);

  // Setup session expiration timers
  const setupSessionTimers = useCallback((expiresAt) => {
    clearSessionTimers();
    
    if (!expiresAt) return;
    
    const now = Date.now();
    const expiryTime = expiresAt * 1000; // Convert to milliseconds
    const timeUntilExpiry = expiryTime - now;
    const warningTime = SESSION_WARNING_MINUTES * 60 * 1000;
    
    if (timeUntilExpiry <= 0) {
      // Already expired
      logout();
      return;
    }
    
    // Set up warning timer (5 minutes before expiry)
    const timeUntilWarning = timeUntilExpiry - warningTime;
    if (timeUntilWarning > 0) {
      sessionTimerRef.current = setTimeout(() => {
        setShowSessionWarning(true);
        // Start countdown
        warningTimerRef.current = setInterval(() => {
          const remaining = Math.max(0, Math.floor((expiryTime - Date.now()) / 1000));
          setSessionTimeLeft(remaining);
          if (remaining <= 0) {
            clearSessionTimers();
            logout();
          }
        }, 1000);
      }, timeUntilWarning);
    } else if (timeUntilExpiry > 0) {
      // Less than 5 minutes left, show warning immediately
      setShowSessionWarning(true);
      warningTimerRef.current = setInterval(() => {
        const remaining = Math.max(0, Math.floor((expiryTime - Date.now()) / 1000));
        setSessionTimeLeft(remaining);
        if (remaining <= 0) {
          clearSessionTimers();
          logout();
        }
      }, 1000);
    }
    
    // Set up auto-logout timer
    sessionTimerRef.current = setTimeout(() => {
      logout();
    }, timeUntilExpiry);
    
  }, [clearSessionTimers]);

  useEffect(() => {
    // Check for exchange token in URL (cross-subdomain auth)
    const exchangeToken = extractAndCleanExchangeToken();
    if (exchangeToken) {
      redeemExchangeToken(exchangeToken).then(result => {
        if (result?.token) {
          localStorage.setItem('token', result.token);
          if (result.expires_at) {
            localStorage.setItem('session_expires_at', result.expires_at.toString());
            setSessionExpiresAt(result.expires_at);
            setupSessionTimers(result.expires_at);
          }
          axios.defaults.headers.common['Authorization'] = `Bearer ${result.token}`;
          setToken(result.token);
          setUser(result.user);
          setLoading(false);
          // Trigger login wizard for exchange token logins too
          sessionStorage.setItem('show_login_wizard', 'true');
          window.dispatchEvent(new Event('show-login-wizard'));
        } else {
          setLoading(false);
        }
      }).catch(() => setLoading(false));
      return;
    }

    // Guard against stale impersonation tokens:
    // If there's a token but no 'impersonating' flag in localStorage,
    // check if the token was created by impersonation (has 'impersonated_by' claim).
    // If so, clear it — the impersonation session was not properly ended.
    if (token) {
      try {
        const parts = token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          if (payload.impersonated_by && !localStorage.getItem('impersonating')) {
            console.warn('Stale impersonation token detected, clearing session');
            localStorage.removeItem('token');
            localStorage.removeItem('session_expires_at');
            delete axios.defaults.headers.common['Authorization'];
            setToken(null);
            setUser(null);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Token decode failed, let fetchUser handle it
      }

      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      if (skipNextTokenFetchRef.current) {
        // switchToUser / exitImpersonation already applied the user payload.
        skipNextTokenFetchRef.current = false;
        setLoading(false);
      } else {
        fetchUser();
      }
      
      // Restore session expiration from localStorage
      const storedExpiry = localStorage.getItem('session_expires_at');
      if (storedExpiry) {
        const expiresAt = parseFloat(storedExpiry);
        setSessionExpiresAt(expiresAt);
        setupSessionTimers(expiresAt);
      }
    } else {
      setLoading(false);
    }
    
    return () => clearSessionTimers();
  }, [token, setupSessionTimers, clearSessionTimers]);

  const fetchUser = async (opts = {}) => {
    const { silent = false } = opts;
    try {
      let response;
      // Retry transient failures (timeouts / 5xx / network) instead of logging the user out.
      for (let attempt = 1; ; attempt += 1) {
        try {
          response = await axios.get(`${API}/auth/me`, {
            headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' },
            timeout: 15000,
          });
          break;
        } catch (err) {
          const st = err?.response?.status;
          if (st === 401 || st === 403 || attempt >= 3) throw err;
          await new Promise((r) => setTimeout(r, 1500 * attempt));
        }
      }
      setConnectionError(false);
      setUser(response.data);
      
      // Check if we're impersonating (stored in localStorage)
      const impersonatingData = localStorage.getItem('impersonating');
      if (impersonatingData) {
        setImpersonating(JSON.parse(impersonatingData));
      }
    } catch (error) {
      console.error('Failed to fetch user:', error);
      const status = error?.response?.status;
      // Only hard-logout on auth failures. A transient 5xx / network glitch
      // during impersonation must NOT redirect the admin to the login page.
      if (status === 401 || status === 403) {
        logout();
      } else if (!silent) {
        // Server unreachable or overloaded: keep the session and show a retry screen.
        setConnectionError(true);
      } else if (silent) {
        // Keep whatever user we already have (switchToUser already set it)
        // so the UI doesn't flash the loading state.
      }
    } finally {
      setLoading(false);
    }
  };

  const retryConnection = useCallback(() => {
    fetchUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async (email, password, totpCode = null, backupCode = null) => {
    const response = await axios.post(`${API}/auth/login`, { 
      email, 
      password,
      totp_code: totpCode,
      backup_code: backupCode
    });
    
    const { requires_2fa, token: newToken, user: userData, expires_at, temp_token, force_password_change, force_2fa } = response.data;
    
    // If 2FA is required and no code was provided, return the flag
    if (requires_2fa && !newToken) {
      return { requires_2fa: true, temp_token };
    }
    
    // Full login successful
    localStorage.setItem('token', newToken);
    localStorage.removeItem('impersonating'); // Clear any impersonation
    if (expires_at) {
      localStorage.setItem('session_expires_at', expires_at.toString());
      setSessionExpiresAt(expires_at);
      setupSessionTimers(expires_at);
    }
    axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
    setToken(newToken);
    setUser({ ...userData, force_password_change: force_password_change || false, force_2fa: force_2fa || false });
    setImpersonating(null);
    setShowSessionWarning(false);
    return { ...userData, force_password_change: force_password_change || false, force_2fa: force_2fa || false };
  };

  const register = async (email, password, name, teamName) => {
    const response = await axios.post(`${API}/auth/register`, { 
      email, 
      password, 
      name,
      team_name: teamName 
    });
    const { token: newToken, user: userData, expires_at } = response.data;
    localStorage.setItem('token', newToken);
    if (expires_at) {
      localStorage.setItem('session_expires_at', expires_at.toString());
      setSessionExpiresAt(expires_at);
      setupSessionTimers(expires_at);
    }
    axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
    setToken(newToken);
    setUser(userData);
    setShowSessionWarning(false);
    return userData;
  };

  const logout = useCallback(() => {
    clearSessionTimers();
    const currentToken = localStorage.getItem('token');
    if (currentToken) {
      // End the server-side session too (audited as Logout); ignore failures on expired tokens
      axios.post(`${API}/auth/logout`, {}, { headers: { Authorization: `Bearer ${currentToken}` } }).catch(() => {});
    }
    localStorage.removeItem('token');
    localStorage.removeItem('impersonating');
    localStorage.removeItem('session_expires_at');
    sessionStorage.removeItem('login_wizard_shown');
    sessionStorage.removeItem('show_login_wizard');
    delete axios.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
    setImpersonating(null);
    setSessionExpiresAt(null);
    setShowSessionWarning(false);
    setSessionTimeLeft(null);
  }, [clearSessionTimers]);

  // Country allow-list: a GEO_BLOCKED response anywhere ends the session immediately
  useEffect(() => {
    const id = axios.interceptors.response.use(
      (r) => r,
      (err) => {
        const detail = err?.response?.data?.detail;
        if (err?.response?.status === 403 && typeof detail === 'string' && detail.startsWith('GEO_BLOCKED')) {
          sessionStorage.setItem('geo_block_message', detail.replace('GEO_BLOCKED: ', ''));
          logout();
        }
        return Promise.reject(err);
      }
    );
    return () => axios.interceptors.response.eject(id);
  }, [logout]);

  // Dismiss session warning (user acknowledges but doesn't extend)
  const dismissSessionWarning = () => {
    setShowSessionWarning(false);
  };

  // Refresh user data from API
  const refreshUser = async () => {
    if (!token) return;
    try {
      const response = await axios.get(`${API}/auth/me`, {
        headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' }
      });
      setUser(response.data);
      return response.data;
    } catch (error) {
      console.error('Failed to refresh user:', error);
    }
  };

  // Admin: Switch to another user's account
  const switchToUser = async (userId) => {
    try {
      // Build the switch-user request. In multisite context, include the
      // X-Main-Site-ID header so the backend scopes the access check to the
      // site the admin is currently viewing. Falls back to the legacy
      // team-based lookup when no header is present.
      let headers = {};
      try {
        // Peek at the current main site slug from the URL (first path segment)
        const seg = window.location.pathname.split('/').filter(Boolean)[0];
        if (seg && !['network', 'login', 'auth'].includes(seg)) {
          // Resolve slug → id via a quick lookup (cheap even on cold cache)
          const r = await axios.get(`${API}/main-sites/by-slug/${seg}`);
          if (r.data?.id) headers['X-Main-Site-ID'] = r.data.id;
        }
      } catch (_e) {
        // No main site in URL — skip header, backend will fall back to team scope.
      }

      const response = await axios.post(`${API}/admin/switch-user/${userId}`, undefined, { headers });
      const { token: newToken, user: targetUser, original_user, expires_at } = response.data;

      // Flag the useEffect token-watcher so it does NOT trigger a redundant
      // fetchUser() — we already have the fresh user payload from the backend.
      skipNextTokenFetchRef.current = true;

      // Store original user info for returning later
      localStorage.setItem('impersonating', JSON.stringify(original_user));
      localStorage.setItem('token', newToken);
      if (expires_at) {
        localStorage.setItem('session_expires_at', expires_at.toString());
        setSessionExpiresAt(expires_at);
        setupSessionTimers(expires_at);
      }
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;

      setImpersonating(original_user);
      setToken(newToken);
      setUser(targetUser);
      setShowSessionWarning(false);
      setLoading(false);

      return targetUser;
    } catch (error) {
      throw error;
    }
  };

  // Return to original admin account
  const exitImpersonation = async () => {
    try {
      const response = await axios.post(`${API}/admin/exit-impersonation`);
      const { token: newToken, user: originalUser, expires_at } = response.data;

      skipNextTokenFetchRef.current = true;

      localStorage.removeItem('impersonating');
      localStorage.setItem('token', newToken);
      if (expires_at) {
        localStorage.setItem('session_expires_at', expires_at.toString());
        setSessionExpiresAt(expires_at);
        setupSessionTimers(expires_at);
      }
      axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;

      setImpersonating(null);
      setToken(newToken);
      setUser(originalUser);
      setShowSessionWarning(false);
      setLoading(false);

      return originalUser;
    } catch (error) {
      throw error;
    }
  };

  // Update user preferences locally
  const updateUserPreferences = (preferences) => {
    setUser(prev => ({
      ...prev,
      preferences: { ...prev?.preferences, ...preferences }
    }));
  };

  const isAdmin = user?.role === 'admin';
  const isNewsAdmin = user?.role === 'news_admin';
  const isEditor = user?.role === 'editor' || user?.role === 'admin' || user?.role === 'news_admin';
  const isPresenter = user?.role === 'presenter';
  const isViewer = user?.role === 'viewer';
  const canEditContent = isAdmin || isNewsAdmin || isEditor || isPresenter;
  const canApproveContent = isAdmin || isNewsAdmin;

  return (
    <AuthContext.Provider value={{ 
      user, 
      token, 
      loading, 
      connectionError,
      retryConnection,
      login, 
      register, 
      logout,
      isAdmin,
      isNewsAdmin,
      isEditor,
      isPresenter,
      isViewer,
      canEditContent,
      canApproveContent,
      switchToUser,
      exitImpersonation,
      impersonating,
      updateUserPreferences,
      sessionExpiresAt,
      showSessionWarning,
      sessionTimeLeft,
      dismissSessionWarning,
      refreshUser
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

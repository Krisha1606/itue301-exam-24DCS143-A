import { createContext, useCallback, useContext, useState } from 'react';

const AUTH_STORAGE_KEY = 'swiftparcel_auth';
const EMPTY_AUTH = {
  customer: null,
  token: null,
  role: null,
};

function isTokenExpiredOrMalformed(token) {
  if (typeof token !== 'string') {
    return true;
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return true;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (typeof payload?.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

function sanitizeCustomer(customer) {
  if (!customer || typeof customer !== 'object') {
    return null;
  }
  return {
    id: customer.id || customer._id || null,
    name: customer.name || '',
    email: customer.email || '',
    phone: customer.phone || '',
    role: customer.role || '',
  };
}

function readStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return { auth: EMPTY_AUTH, expired: false };
    }

    const parsed = JSON.parse(raw);
    const safeCustomer = sanitizeCustomer(parsed?.customer);
    const resolvedRole = parsed?.role || safeCustomer?.role || null;
    const token = parsed?.token || null;

    if (!token || !safeCustomer || !resolvedRole) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return { auth: EMPTY_AUTH, expired: false };
    }

    if (isTokenExpiredOrMalformed(token)) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return { auth: EMPTY_AUTH, expired: true };
    }

    return {
      auth: {
        customer: safeCustomer,
        token,
        role: resolvedRole,
      },
      expired: false,
    };
  } catch {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore storage access errors
    }
    return { auth: EMPTY_AUTH, expired: false };
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [initialSession] = useState(() => readStoredAuth());
  const [auth, setAuth] = useState(initialSession.auth);
  const [authNotice, setAuthNotice] = useState(
    initialSession.expired ? 'Your session has expired. Please sign in again.' : ''
  );
  const authReady = true;

  const login = useCallback(({ customer, token, role }) => {
    const safeCustomer = sanitizeCustomer(customer);
    const resolvedRole = role || safeCustomer?.role || null;
    const nextAuth = {
      customer: safeCustomer,
      token: token ?? null,
      role: resolvedRole,
    };

    try {
      if (nextAuth.token && nextAuth.customer && nextAuth.role) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextAuth));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }

    setAuthNotice('');
    setAuth(nextAuth);
  }, []);

  const logout = useCallback((noticeMessage = '') => {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }

    setAuth(EMPTY_AUTH);
    setAuthNotice(typeof noticeMessage === 'string' ? noticeMessage : '');
  }, []);

  const value = {
    customer: auth.customer,
    token: auth.token,
    role: auth.role,
    authReady,
    authNotice,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;

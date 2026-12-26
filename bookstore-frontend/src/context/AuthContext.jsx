import { createContext, useContext, useState } from 'react';

const AuthContext = createContext();

function parseJwt(token) {
  try {
    if (!token || typeof token !== 'string' || !token.includes('.')) return {};
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(window.atob(base64));
  } catch {
    return {};
  }
}

function extractToken(data, tokenArg) {
  if (typeof tokenArg === 'string' && tokenArg.includes('.')) return tokenArg;
  if (typeof data === 'string' && data.includes('.')) return data;
  if (!data || typeof data !== 'object') return '';

  const candidates = [
    data.token,
    data.accessToken,
    data.jwt,
    data.access_token,
    data.data?.token,
    data.data?.accessToken,
  ];
  return candidates.find((t) => typeof t === 'string' && t.includes('.')) || '';
}

function normalizeUser(data, tokenArg) {
  if (!data) return null;
  const token = extractToken(data, tokenArg) || localStorage.getItem('token') || '';
  const base =
    typeof data === 'object'
      ? data.user && typeof data.user === 'object'
        ? data.user
        : data
      : {};
  const jwtPayload = parseJwt(token);

  const username =
    base.username ||
    base.userName ||
    jwtPayload.sub ||
    jwtPayload.username ||
    '';

  const role =
    base.role ||
    (Array.isArray(base.roles) ? base.roles[0] : '') ||
    jwtPayload.role ||
    (Array.isArray(jwtPayload.roles) ? jwtPayload.roles[0] : '') ||
    (username === 'admin' ? 'ROLE_ADMIN' : 'ROLE_USER');

  return {
    ...base,
    token: token || undefined,
    username,
    role,
    fullName: base.fullName || base.name || username,
    avatarUrl: base.avatarUrl || base.avatar_url || null,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved ? normalizeUser(JSON.parse(saved)) : null;
    } catch {
      return null;
    }
  });

  const login = (data, tokenArg) => {
    const token = extractToken(data, tokenArg);
    if (token) {
      localStorage.setItem('token', token);
    }

    const normalized = normalizeUser(data, token);
    localStorage.setItem('user', JSON.stringify(normalized));
    setUser(normalized);
  };

  const updateUser = (partialData) => {
    setUser((prev) => {
      if (!prev) return prev;
      const merged = normalizeUser({ ...prev, ...partialData }, prev.token);
      localStorage.setItem('user', JSON.stringify(merged));
      return merged;
    });
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  const isAdmin = Boolean(
    user &&
      (user.role === 'ROLE_ADMIN' ||
        user.role === 'ADMIN' ||
        (Array.isArray(user.roles) &&
          (user.roles.includes('ROLE_ADMIN') || user.roles.includes('ADMIN'))) ||
        user.username === 'admin')
  );

  return (
    <AuthContext.Provider value={{ user, isAdmin, login, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
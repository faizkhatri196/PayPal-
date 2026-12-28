import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export interface OrganizationInfo {
  id: string;
  name: string;
  slug: string;
  paypalMode: 'SANDBOX' | 'LIVE';
  aiProvider: string;
  role: 'OWNER' | 'ADMIN' | 'MANAGER' | 'OPERATOR' | 'VIEWER';
}

interface AuthContextValue {
  user: UserProfile | null;
  organizations: OrganizationInfo[];
  activeOrg: OrganizationInfo | null;
  loading: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string, organizationName?: string) => Promise<void>;
  logout: () => Promise<void>;
  switchOrg: (orgId: string) => void;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationInfo[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(api.getOrgId());
  const [loading, setLoading] = useState<boolean>(true);
  const [theme, setTheme] = useState<'light' | 'dark'>(
    () => (localStorage.getItem('hf_theme') as 'light' | 'dark') || 'light'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('hf_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const refreshSession = async () => {
    if (!api.getAccessToken()) {
      setLoading(false);
      return;
    }
    try {
      const data = await api.me();
      setUser(data.user);
      setOrganizations(data.organizations || []);
      const preferred =
        data.organizations?.find((o: OrganizationInfo) => o.id === activeOrgId)?.id ||
        data.activeOrganizationId ||
        data.organizations?.[0]?.id ||
        null;
      setActiveOrgId(preferred);
      api.setOrgId(preferred);
    } catch {
      api.setAccessToken(null);
      api.setOrgId(null);
      setUser(null);
      setOrganizations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshSession();
  }, []);

  const login = async (email: string, password: string) => {
    const data = await api.login({ email, password });
    api.setAccessToken(data.accessToken);
    api.setOrgId(data.activeOrganizationId);
    setUser(data.user);
    setOrganizations(data.organizations || []);
    setActiveOrgId(data.activeOrganizationId);
  };

  const register = async (email: string, password: string, fullName: string, organizationName?: string) => {
    const data = await api.register({ email, password, fullName, organizationName });
    api.setAccessToken(data.accessToken);
    api.setOrgId(data.activeOrganizationId);
    setUser(data.user);
    setOrganizations(data.organizations || []);
    setActiveOrgId(data.activeOrganizationId);
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    api.setAccessToken(null);
    api.setOrgId(null);
    setUser(null);
    setOrganizations([]);
    setActiveOrgId(null);
  };

  const switchOrg = (orgId: string) => {
    setActiveOrgId(orgId);
    api.setOrgId(orgId);
  };

  const activeOrg = organizations.find((o) => o.id === activeOrgId) || organizations[0] || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        organizations,
        activeOrg,
        loading,
        theme,
        toggleTheme,
        login,
        register,
        logout,
        switchOrg,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

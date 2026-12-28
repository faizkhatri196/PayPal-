import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck, LayoutDashboard, Briefcase, Table, CheckSquare, Cpu,
  Sliders, FileCheck, RefreshCw, Settings, Terminal, Users, Building2,
  User, Bell, HelpCircle, Menu, X, LogOut, Sun, Moon, Compass,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_GROUPS = [
  {
    label: 'Operations',
    items: [
      { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/app/workspace', label: 'Workspace', icon: Briefcase },
      { to: '/app/transactions', label: 'Transaction Explorer', icon: Table },
      { to: '/app/approvals', label: 'Approval Center', icon: CheckSquare },
      { to: '/app/reconciliation', label: 'Reconciliation', icon: RefreshCw },
    ],
  },
  {
    label: 'Verification & Proof',
    items: [
      { to: '/app/ai', label: 'AI Intelligence', icon: Cpu },
      { to: '/app/policies', label: 'Policy Engine', icon: Sliders },
      { to: '/app/evidence', label: 'Evidence Vault', icon: FileCheck },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/app/team', label: 'Team Management', icon: Users },
      { to: '/app/org-settings', label: 'Organization', icon: Building2 },
      { to: '/app/providers', label: 'Provider Settings', icon: Settings },
      { to: '/app/developers', label: 'Developer Center', icon: Terminal },
    ],
  },
  {
    label: 'Account & Support',
    items: [
      { to: '/app/onboarding', label: 'Onboarding Guide', icon: Compass },
      { to: '/app/notifications', label: 'Notifications', icon: Bell },
      { to: '/app/profile', label: 'User Profile', icon: User },
      { to: '/help', label: 'Help Center', icon: HelpCircle },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, organizations, activeOrg, switchOrg, logout, theme, toggleTheme } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="hf-shell">
      {sidebarOpen && <div className="hf-sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      <aside className={`hf-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div style={{ height: 64, padding: '0 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)' }}>
          <Link to="/app/dashboard" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: 'var(--text-primary)', textDecoration: 'none' }}>
            <ShieldCheck size={22} style={{ color: 'var(--accent)' }} />
            <span>Holdfast 2.0</span>
          </Link>
          <button className="hf-btn hf-btn-sm hf-mobile-only" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar">
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border-color)' }}>
          <label className="hf-label" htmlFor="org-switcher">Active Organization</label>
          <select
            id="org-switcher"
            className="hf-select"
            value={activeOrg?.id || ''}
            onChange={(e) => switchOrg(e.target.value)}
          >
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name} ({org.role})
              </option>
            ))}
          </select>
        </div>

        <nav style={{ flex: 1, overflowY: 'auto', padding: '0.75rem' }}>
          {NAV_GROUPS.map((group) => (
            <div key={group.label} style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', padding: '0 0.75rem 0.35rem' }}>
                {group.label}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={`hf-nav-item ${active ? 'active' : ''}`}
                    >
                      <Icon size={17} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.8125rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.fullName}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.email}
            </div>
          </div>
          <button onClick={handleLogout} className="hf-btn hf-btn-sm" title="Sign out" aria-label="Sign out">
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <div className="hf-main-wrap">
        <header className="hf-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              className="hf-btn hf-btn-sm hf-mobile-only"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <span className={`hf-badge ${activeOrg?.paypalMode === 'LIVE' ? 'hf-badge-danger' : 'hf-badge-accent'}`}>
              {activeOrg?.paypalMode === 'LIVE' ? 'PayPal Live' : 'PayPal Sandbox'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Link to="/app/notifications" className="hf-btn hf-btn-sm" aria-label="Notifications">
              <Bell size={16} />
            </Link>
            <button onClick={toggleTheme} className="hf-btn hf-btn-sm" aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="hf-content">{children}</main>
      </div>
    </div>
  );
}

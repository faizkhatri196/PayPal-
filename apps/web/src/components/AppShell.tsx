import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Briefcase, Table, CheckSquare, Sliders, FileCheck,
  RefreshCw, Settings, Terminal, Users, Building2, User, Bell,
  HelpCircle, Menu, X, LogOut, Sun, Moon, Key, Webhook, BookOpen, Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_GROUPS = [
  {
    label: 'PAYMENTS',
    items: [
      { to: '/app/dashboard', label: 'Overview', icon: LayoutDashboard },
      { to: '/app/transactions', label: 'Transactions', icon: Table },
      { to: '/app/workspace', label: 'Authorizations', icon: Briefcase },
      { to: '/app/approvals', label: 'Approvals', icon: CheckSquare },
    ],
  },
  {
    label: 'SETTLEMENT & AUDIT',
    items: [
      { to: '/app/reconciliation', label: 'Reconciliation', icon: RefreshCw },
      { to: '/app/policies', label: 'Verification Rules', icon: Sliders },
      { to: '/app/evidence', label: 'Evidence Vault', icon: FileCheck },
      { to: '/app/ai', label: 'Security Checks', icon: Settings },
    ],
  },
  {
    label: 'DEVELOPERS',
    items: [
      { to: '/app/developers', label: 'API & MCP', icon: Terminal },
      { to: '/app/developers#keys', label: 'API Credentials', icon: Key },
      { to: '/app/providers', label: 'Webhooks', icon: Webhook },
      { to: '/docs', label: 'Documentation', icon: BookOpen },
    ],
  },
  {
    label: 'ORGANIZATION',
    items: [
      { to: '/app/team', label: 'Team', icon: Users },
      { to: '/app/providers', label: 'Providers', icon: Settings },
      { to: '/app/org-settings', label: 'Settings', icon: Building2 },
      { to: '/help', label: 'Help Center', icon: HelpCircle },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const { user, organizations, activeOrg, switchOrg, logout, theme, toggleTheme } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (globalQuery.trim()) {
      navigate(`/app/transactions?q=${encodeURIComponent(globalQuery.trim())}`);
    }
  };

  return (
    <div className="hf-shell">
      {sidebarOpen && <div className="hf-sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      <aside className={`hf-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div style={{ height: 60, padding: '0 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <Link to="/app/dashboard" style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.2rem', color: '#FFFFFF', textDecoration: 'none', letterSpacing: '-0.03em' }}>
            holdfast<span style={{ color: '#14B8A6' }}>.</span>
          </Link>
          <button className="hf-btn hf-btn-sm hf-mobile-only" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar">
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <label style={{ display: 'block', fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.06em', color: '#94A3B8', marginBottom: 4 }} htmlFor="org-switcher">
            ACCOUNT
          </label>
          <select
            id="org-switcher"
            style={{ width: '100%', padding: '0.4rem 0.6rem', borderRadius: 6, background: 'rgba(255,255,255,0.08)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.14)', fontSize: '0.82rem' }}
            value={activeOrg?.id || ''}
            onChange={(e) => switchOrg(e.target.value)}
          >
            {organizations.map((org) => (
              <option key={org.id} value={org.id} style={{ color: '#0A2540' }}>
                {org.name} ({org.role})
              </option>
            ))}
          </select>
        </div>

        <nav style={{ flex: 1, overflowY: 'auto', padding: '0.75rem' }}>
          {NAV_GROUPS.map((group) => (
            <div key={group.label} style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.08em', color: '#64748B', padding: '0 0.75rem 0.35rem' }}>
                {group.label}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.label}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={`hf-nav-item ${active ? 'active' : ''}`}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <Link to="/app/profile" style={{ minWidth: 0, textDecoration: 'none', color: '#F8FAFC' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.fullName}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#94A3B8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.email}
            </div>
          </Link>
          <button onClick={handleLogout} style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)', color: '#F8FAFC', borderRadius: 6, padding: '0.4rem', cursor: 'pointer' }} title="Sign out" aria-label="Sign out">
            <LogOut size={14} />
          </button>
        </div>
      </aside>

      <div className="hf-main-wrap">
        <header className="hf-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
            <button
              className="hf-btn hf-btn-sm hf-mobile-only"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={17} />
            </button>

            <form onSubmit={handleSearchSubmit} className="hf-desktop-only" style={{ position: 'relative', maxWidth: 320, width: '100%' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                className="hf-input"
                style={{ paddingLeft: 30, minHeight: 34, fontSize: '0.82rem' }}
                placeholder="Search payments, orders, or IDs..."
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
              />
            </form>

            <span className={`hf-badge ${activeOrg?.paypalMode === 'LIVE' ? 'hf-badge-danger' : 'hf-badge-accent'}`}>
              {activeOrg?.paypalMode === 'LIVE' ? 'LIVE' : 'SANDBOX'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Link to="/app/onboarding" className="hf-btn hf-btn-sm hf-desktop-only">
              Setup Guide
            </Link>
            <Link to="/app/notifications" className="hf-btn hf-btn-sm" aria-label="Notifications">
              <Bell size={15} />
            </Link>
            <Link to="/app/profile" className="hf-btn hf-btn-sm" aria-label="Profile">
              <User size={15} />
            </Link>
            <button onClick={toggleTheme} className="hf-btn hf-btn-sm" aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button onClick={handleLogout} className="hf-btn hf-btn-sm" aria-label="Sign out">
              <LogOut size={15} /> <span className="hf-desktop-only">Sign out</span>
            </button>
          </div>
        </header>

        <main className="hf-content">{children}</main>
      </div>

      <nav className="hf-bottom-nav" aria-label="Mobile quick navigation">
        <Link to="/app/dashboard" className={`hf-bottom-nav-item ${location.pathname === '/app/dashboard' ? 'active' : ''}`}>
          <LayoutDashboard size={18} />
          <span>Overview</span>
        </Link>
        <Link to="/app/transactions" className={`hf-bottom-nav-item ${location.pathname === '/app/transactions' ? 'active' : ''}`}>
          <Table size={18} />
          <span>Transactions</span>
        </Link>
        <Link to="/app/workspace" className={`hf-bottom-nav-item ${location.pathname === '/app/workspace' ? 'active' : ''}`}>
          <Briefcase size={18} />
          <span>Authorizations</span>
        </Link>
        <Link to="/app/evidence" className={`hf-bottom-nav-item ${location.pathname === '/app/evidence' ? 'active' : ''}`}>
          <FileCheck size={18} />
          <span>Evidence</span>
        </Link>
      </nav>
    </div>
  );
}

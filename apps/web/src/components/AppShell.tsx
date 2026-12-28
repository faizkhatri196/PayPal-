import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldCheck, LayoutDashboard, Briefcase, Table, CheckSquare, Cpu,
  Sliders, FileCheck, RefreshCw, Settings, Terminal, Users, Building2,
  User, Bell, HelpCircle, Menu, X, LogOut, Sun, Moon, Key, Webhook, BookOpen, Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_GROUPS = [
  {
    label: 'WORKSPACE',
    items: [
      { to: '/app/dashboard', label: 'Overview', icon: LayoutDashboard },
      { to: '/app/transactions', label: 'Transactions', icon: Table },
      { to: '/app/workspace', label: 'Contracts', icon: Briefcase },
      { to: '/app/approvals', label: 'Approvals', icon: CheckSquare },
    ],
  },
  {
    label: 'INTELLIGENCE',
    items: [
      { to: '/app/ai', label: 'AI Verification', icon: Cpu },
      { to: '/app/policies', label: 'Policies', icon: Sliders },
      { to: '/app/evidence', label: 'Evidence', icon: FileCheck },
      { to: '/app/reconciliation', label: 'Reconciliation', icon: RefreshCw },
    ],
  },
  {
    label: 'DEVELOPERS',
    items: [
      { to: '/app/developers', label: 'API & MCP', icon: Terminal },
      { to: '/app/developers#keys', label: 'API Keys', icon: Key },
      { to: '/app/providers', label: 'Webhooks', icon: Webhook },
      { to: '/docs', label: 'Documentation', icon: BookOpen },
    ],
  },
  {
    label: 'ADMINISTRATION',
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
        <div style={{ height: 60, padding: '0 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)' }}>
          <Link to="/app/dashboard" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--text-ivory)', textDecoration: 'none' }}>
            <ShieldCheck size={20} style={{ color: 'var(--signal-orange)' }} />
            <span>HOLDFAST</span>
          </Link>
          <button className="hf-btn hf-btn-sm hf-mobile-only" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar">
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border-subtle)' }}>
          <label className="hf-label" htmlFor="org-switcher">Workspace</label>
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
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.66rem', fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-muted)', padding: '0 0.65rem 0.35rem' }}>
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

        <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <Link to="/app/profile" style={{ minWidth: 0, textDecoration: 'none', color: 'inherit' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.fullName}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.email}
            </div>
          </Link>
          <button onClick={handleLogout} className="hf-btn hf-btn-sm" title="Sign out" aria-label="Sign out">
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
                placeholder="Search contracts or transactions..."
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
              />
            </form>

            <span className={`hf-badge ${activeOrg?.paypalMode === 'LIVE' ? 'hf-badge-danger' : 'hf-badge-accent'}`}>
              {activeOrg?.paypalMode === 'LIVE' ? 'LIVE MODE' : 'SANDBOX'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Link to="/app/onboarding" className="hf-btn hf-btn-sm hf-desktop-only">
              Guide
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
          </div>
        </header>

        <main className="hf-content">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="hf-bottom-nav" aria-label="Mobile quick navigation">
        <Link to="/app/dashboard" className={`hf-bottom-nav-item ${location.pathname === '/app/dashboard' ? 'active' : ''}`}>
          <LayoutDashboard size={18} />
          <span>Overview</span>
        </Link>
        <Link to="/app/workspace" className={`hf-bottom-nav-item ${location.pathname === '/app/workspace' ? 'active' : ''}`}>
          <Briefcase size={18} />
          <span>Contracts</span>
        </Link>
        <Link to="/app/transactions" className={`hf-bottom-nav-item ${location.pathname === '/app/transactions' ? 'active' : ''}`}>
          <Table size={18} />
          <span>Txns</span>
        </Link>
        <Link to="/app/evidence" className={`hf-bottom-nav-item ${location.pathname === '/app/evidence' ? 'active' : ''}`}>
          <FileCheck size={18} />
          <span>Evidence</span>
        </Link>
      </nav>
    </div>
  );
}

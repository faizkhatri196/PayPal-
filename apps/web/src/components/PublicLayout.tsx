import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, Menu, X, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, theme, toggleTheme } = useAuth();
  const location = useLocation();

  const navLinks = [
    { to: '/how-it-works', label: 'Architecture' },
    { to: '/docs', label: 'Developers' },
    { to: '/security', label: 'Security' },
    { to: '/help', label: 'Help Center' },
    { to: '/faq', label: 'FAQ' },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-obsidian)' }}>
      <header style={{ background: 'var(--bg-graphite)', borderBottom: '1px solid var(--border-subtle)', position: 'sticky', top: 0, zIndex: 40 }}>
        <div className="hf-container" style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-ivory)', textDecoration: 'none' }}>
            <ShieldCheck size={20} style={{ color: 'var(--signal-orange)' }} />
            <span>HOLDFAST</span>
            <span className="hf-badge hf-badge-accent" style={{ fontSize: '0.65rem' }}>2.0</span>
          </Link>

          <nav className="hf-desktop-only" style={{ alignItems: 'center', gap: '1.5rem' }}>
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                style={{
                  fontSize: '0.85rem',
                  fontWeight: location.pathname === link.to ? 600 : 500,
                  color: location.pathname === link.to ? 'var(--text-ivory)' : 'var(--text-muted)',
                  textDecoration: 'none',
                }}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button onClick={toggleTheme} className="hf-btn hf-btn-sm" aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <div className="hf-desktop-only" style={{ gap: '0.5rem' }}>
              {user ? (
                <Link to="/app/dashboard" className="hf-btn hf-btn-primary hf-btn-sm">
                  Open Console
                </Link>
              ) : (
                <>
                  <Link to="/login" className="hf-btn hf-btn-sm">Sign In</Link>
                  <Link to="/register" className="hf-btn hf-btn-primary hf-btn-sm">Explore Platform</Link>
                </>
              )}
            </div>
            <button
              className="hf-btn hf-btn-sm hf-mobile-only"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div style={{ padding: '1rem', borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-graphite)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {navLinks.map((link) => (
                <Link key={link.to} to={link.to} onClick={() => setMenuOpen(false)} className="hf-nav-item">
                  {link.label}
                </Link>
              ))}
              <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', margin: '0.5rem 0' }} />
              {user ? (
                <Link to="/app/dashboard" onClick={() => setMenuOpen(false)} className="hf-btn hf-btn-primary">
                  Open Console
                </Link>
              ) : (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="hf-btn" style={{ flex: 1 }}>Sign In</Link>
                  <Link to="/register" onClick={() => setMenuOpen(false)} className="hf-btn hf-btn-primary" style={{ flex: 1 }}>Explore Platform</Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main style={{ flex: 1 }}>{children}</main>

      <footer style={{ background: 'var(--bg-graphite)', borderTop: '1px solid var(--border-subtle)', padding: '2.5rem 0', marginTop: '4rem' }}>
        <div className="hf-container" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '2rem', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          <div style={{ maxWidth: 460 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-ivory)', fontFamily: 'var(--font-display)', fontWeight: 700, marginBottom: '0.5rem' }}>
              <ShieldCheck size={18} style={{ color: 'var(--signal-orange)' }} />
              HOLDFAST PROTOCOL
            </div>
            <p style={{ margin: 0 }}>
              Payment authorization, evidence verification, and milestone-based release infrastructure for AI-powered commerce on PayPal.
              Authorization holds reserve buyer funds up to 29 days and do not constitute regulated custodial escrow.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <Link to="/how-it-works" style={{ color: 'var(--text-secondary)' }}>Architecture</Link>
            <Link to="/docs" style={{ color: 'var(--text-secondary)' }}>API & MCP Docs</Link>
            <Link to="/security" style={{ color: 'var(--text-secondary)' }}>Security</Link>
            <Link to="/help" style={{ color: 'var(--text-secondary)' }}>Help Center</Link>
            <Link to="/faq" style={{ color: 'var(--text-secondary)' }}>FAQ</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

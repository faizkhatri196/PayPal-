import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, theme, toggleTheme } = useAuth();
  const location = useLocation();

  const navLinks = [
    { to: '/how-it-works', label: 'Payments' },
    { to: '/docs', label: 'Developers' },
    { to: '/security', label: 'Security' },
    { to: '/help', label: 'Help Center' },
    { to: '/faq', label: 'FAQ' },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-page)' }}>
      <header style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', position: 'sticky', top: 0, zIndex: 40 }}>
        <div className="hf-container" style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.25rem', color: 'var(--text-primary)', textDecoration: 'none', letterSpacing: '-0.03em' }}>
            holdfast<span style={{ color: 'var(--accent)' }}>.</span>
          </Link>

          <nav className="hf-desktop-only" style={{ alignItems: 'center', gap: '1.75rem' }}>
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                style={{
                  fontSize: '0.875rem',
                  fontWeight: location.pathname === link.to ? 600 : 500,
                  color: location.pathname === link.to ? 'var(--text-primary)' : 'var(--text-secondary)',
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
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/login" className="hf-btn hf-btn-sm">Sign in</Link>
                  <Link to="/register" className="hf-btn hf-btn-primary hf-btn-sm">Get started →</Link>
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
          <div style={{ padding: '1rem', borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {navLinks.map((link) => (
                <Link key={link.to} to={link.to} onClick={() => setMenuOpen(false)} style={{ padding: '0.5rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {link.label}
                </Link>
              ))}
              <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', margin: '0.5rem 0' }} />
              {user ? (
                <Link to="/app/dashboard" onClick={() => setMenuOpen(false)} className="hf-btn hf-btn-primary">
                  Dashboard
                </Link>
              ) : (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="hf-btn" style={{ flex: 1 }}>Sign in</Link>
                  <Link to="/register" onClick={() => setMenuOpen(false)} className="hf-btn hf-btn-primary" style={{ flex: 1 }}>Get started →</Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main style={{ flex: 1 }}>{children}</main>

      <footer style={{ background: 'var(--bg-surface)', borderTop: '1px solid var(--border-subtle)', padding: '2.5rem 0', marginTop: '4rem' }}>
        <div className="hf-container" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '2rem', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          <div style={{ maxWidth: 460 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
              holdfast<span style={{ color: 'var(--accent)' }}>.</span>
            </div>
            <p style={{ margin: 0 }}>
              Payment infrastructure built for confident commerce. Authorization holds, transaction control, and milestone-based settlement on PayPal.
              Authorization holds reserve funds up to 29 days and do not constitute regulated custodial escrow.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <Link to="/how-it-works" style={{ color: 'var(--text-secondary)' }}>Payments</Link>
            <Link to="/docs" style={{ color: 'var(--text-secondary)' }}>Documentation</Link>
            <Link to="/security" style={{ color: 'var(--text-secondary)' }}>Security</Link>
            <Link to="/help" style={{ color: 'var(--text-secondary)' }}>Help Center</Link>
            <Link to="/faq" style={{ color: 'var(--text-secondary)' }}>FAQ</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

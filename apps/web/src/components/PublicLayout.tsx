import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, Menu, X, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, theme, toggleTheme } = useAuth();
  const location = useLocation();

  const navLinks = [
    { to: '/how-it-works', label: 'How It Works' },
    { to: '/docs', label: 'API Docs' },
    { to: '/help', label: 'Help Center' },
    { to: '/faq', label: 'FAQ' },
    { to: '/security', label: 'Security' },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-page)' }}>
      <header style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-color)', position: 'sticky', top: 0, zIndex: 40 }}>
        <div className="hf-container" style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', textDecoration: 'none' }}>
            <ShieldCheck size={24} style={{ color: 'var(--accent)' }} />
            <span>Holdfast Protocol</span>
          </Link>

          <nav className="hf-desktop-only" style={{ alignItems: 'center', gap: '1.25rem' }}>
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                style={{
                  fontSize: '0.875rem',
                  fontWeight: location.pathname === link.to ? 700 : 500,
                  color: location.pathname === link.to ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button onClick={toggleTheme} className="hf-btn hf-btn-sm" aria-label="Toggle theme">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div className="hf-desktop-only" style={{ gap: '0.5rem' }}>
              {user ? (
                <Link to="/app/dashboard" className="hf-btn hf-btn-primary hf-btn-sm">
                  Open Console
                </Link>
              ) : (
                <>
                  <Link to="/login" className="hf-btn hf-btn-sm">Sign In</Link>
                  <Link to="/register" className="hf-btn hf-btn-primary hf-btn-sm">Get Started</Link>
                </>
              )}
            </div>
            <button
              className="hf-btn hf-btn-sm hf-mobile-only"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div style={{ padding: '1rem', borderTop: '1px solid var(--border-color)', background: 'var(--bg-surface)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {navLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMenuOpen(false)}
                  className="hf-nav-item"
                >
                  {link.label}
                </Link>
              ))}
              <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '0.5rem 0' }} />
              {user ? (
                <Link to="/app/dashboard" onClick={() => setMenuOpen(false)} className="hf-btn hf-btn-primary">
                  Open Console
                </Link>
              ) : (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="hf-btn" style={{ flex: 1 }}>Sign In</Link>
                  <Link to="/register" onClick={() => setMenuOpen(false)} className="hf-btn hf-btn-primary" style={{ flex: 1 }}>Get Started</Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main style={{ flex: 1 }}>{children}</main>

      <footer style={{ background: 'var(--bg-surface)', borderTop: '1px solid var(--border-color)', padding: '2rem 0', marginTop: '3rem' }}>
        <div className="hf-container" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '1.5rem', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>Holdfast Protocol</strong>
            <p style={{ margin: '0.35rem 0 0', maxWidth: 420 }}>
              Payment authorization and milestone-based capture infrastructure for AI-powered commerce on PayPal.
              Authorization holds reserve funds up to 29 days and do not constitute regulated custodial escrow.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
            <Link to="/how-it-works">How It Works</Link>
            <Link to="/docs">API Docs</Link>
            <Link to="/help">Help Center</Link>
            <Link to="/faq">FAQ</Link>
            <Link to="/security">Security & Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

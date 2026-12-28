import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/app/dashboard');
    } catch (err: any) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem', display: 'flex', justifyContent: 'center' }}>
        <div className="hf-card" style={{ width: '100%', maxWidth: 420 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <ShieldCheck size={22} style={{ color: 'var(--accent)' }} />
            <h1 style={{ margin: 0, fontSize: '1.35rem' }}>Sign in to holdfast.</h1>
          </div>

          {error && (
            <div className="hf-badge hf-badge-danger" style={{ display: 'block', padding: '0.65rem', borderRadius: 8, marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label className="hf-label" htmlFor="login-email">Email</label>
              <input id="login-email" type="email" required className="hf-input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="hf-label" htmlFor="login-password">Password</label>
              <input id="login-password" type="password" required className="hf-input" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <button type="submit" disabled={submitting} className="hf-btn hf-btn-primary">
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div style={{ marginTop: '1rem', fontSize: '0.875rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <Link to="/forgot-password">Forgot password?</Link>
            <Link to="/register">Create account</Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await register(email, password, fullName, organizationName || undefined);
      navigate('/app/onboarding');
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem', display: 'flex', justifyContent: 'center' }}>
        <div className="hf-card" style={{ width: '100%', maxWidth: 440 }}>
          <h1 style={{ margin: '0 0 0.35rem', fontSize: '1.35rem' }}>Create Holdfast Account</h1>
          <p style={{ margin: '0 0 1.25rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Includes a dedicated Sandbox workspace for PayPal payment authorizations and settlement workflows.
          </p>

          {error && (
            <div className="hf-badge hf-badge-danger" style={{ display: 'block', padding: '0.65rem', borderRadius: 8, marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label className="hf-label" htmlFor="reg-name">Full Name</label>
              <input id="reg-name" required className="hf-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <label className="hf-label" htmlFor="reg-email">Work Email</label>
              <input id="reg-email" type="email" required className="hf-input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="hf-label" htmlFor="reg-org">Organization Name</label>
              <input id="reg-org" placeholder="Acme AI Commerce" className="hf-input" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} />
            </div>
            <div>
              <label className="hf-label" htmlFor="reg-password">Password (min 8 chars)</label>
              <input id="reg-password" type="password" required minLength={8} className="hf-input" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <button type="submit" disabled={submitting} className="hf-btn hf-btn-primary">
              {submitting ? 'Creating workspace...' : 'Create Account'}
            </button>
          </form>

          <div style={{ marginTop: '1rem', fontSize: '0.875rem', textAlign: 'center' }}>
            Already have an account? <Link to="/login">Sign in</Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await api.forgotPassword(email);
      setMessage(res.message + (res.devResetToken ? ` (Dev token: ${res.devResetToken})` : ''));
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem', display: 'flex', justifyContent: 'center' }}>
        <div className="hf-card" style={{ width: '100%', maxWidth: 420 }}>
          <h1 style={{ margin: '0 0 1rem', fontSize: '1.35rem' }}>Reset Password</h1>
          {message && <div className="hf-badge hf-badge-success" style={{ display: 'block', padding: '0.65rem', borderRadius: 8, marginBottom: '1rem' }}>{message}</div>}
          {error && <div className="hf-badge hf-badge-danger" style={{ display: 'block', padding: '0.65rem', borderRadius: 8, marginBottom: '1rem' }}>{error}</div>}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label className="hf-label" htmlFor="fp-email">Email</label>
              <input id="fp-email" type="email" required className="hf-input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button type="submit" className="hf-btn hf-btn-primary">Send Reset Link</button>
          </form>
          <div style={{ marginTop: '1rem', fontSize: '0.875rem' }}>
            <Link to="/reset-password">Have a reset token?</Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.resetPassword(token, newPassword);
      setDone(true);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem', display: 'flex', justifyContent: 'center' }}>
        <div className="hf-card" style={{ width: '100%', maxWidth: 420 }}>
          <h1 style={{ margin: '0 0 1rem', fontSize: '1.35rem' }}>Set New Password</h1>
          {done ? (
            <div>
              <p>Password updated successfully.</p>
              <Link to="/login" className="hf-btn hf-btn-primary">Sign In</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {error && <div className="hf-badge hf-badge-danger" style={{ display: 'block', padding: '0.65rem', borderRadius: 8 }}>{error}</div>}
              <div>
                <label className="hf-label" htmlFor="rp-token">Reset Token</label>
                <input id="rp-token" required className="hf-input" value={token} onChange={(e) => setToken(e.target.value)} />
              </div>
              <div>
                <label className="hf-label" htmlFor="rp-pass">New Password (min 8 chars)</label>
                <input id="rp-pass" type="password" required minLength={8} className="hf-input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </div>
              <button type="submit" className="hf-btn hf-btn-primary">Update Password</button>
            </form>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}

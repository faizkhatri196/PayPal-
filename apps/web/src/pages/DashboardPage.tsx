import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, AlertTriangle, ArrowRight, CheckCircle2, Circle, Lock, FileCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function DashboardPage() {
  const { activeOrg } = useAuth();
  const [contracts, setContracts] = useState<any[]>([]);
  const [expiring, setExpiring] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [systemStatus, setSystemStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeOrg) return;
    setLoading(true);
    Promise.all([
      api.listContracts(activeOrg.id).catch(() => ({ contracts: [] })),
      api.listExpiringAuthorizations(activeOrg.id).catch(() => ({ alerts: [] })),
      api.listReceipts(activeOrg.id).catch(() => ({ receipts: [] })),
      api.getStatus().catch(() => null),
    ]).then(([cRes, eRes, rRes, sRes]) => {
      setContracts(cRes.contracts || []);
      setExpiring(eRes.alerts || []);
      setReceipts(rRes.receipts || []);
      setSystemStatus(sRes);
      setLoading(false);
    });
  }, [activeOrg?.id]);

  const heldCount = contracts.filter((c) => c.status === 'ESCROW_HELD' || c.status === 'PARTIALLY_SETTLED').length;
  const completedCount = contracts.filter((c) => c.status === 'COMPLETED').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Dashboard</h1>
          <p style={{ margin: '0.2rem 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Organization: <strong>{activeOrg?.name}</strong> • Role: <span className="hf-badge">{activeOrg?.role}</span>
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link to="/app/onboarding" className="hf-btn hf-btn-sm">Onboarding Guide</Link>
          <Link to="/app/workspace" className="hf-btn hf-btn-primary hf-btn-sm">
            Open Workspace <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      {expiring.length > 0 && (
        <div className="hf-card" style={{ borderColor: 'var(--warning)', background: 'var(--warning-soft)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: 'var(--warning)' }}>
            <AlertTriangle size={18} />
            <span>Authorization Expiry Alert ({expiring.length})</span>
          </div>
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.875rem' }}>
            {expiring.map((a) => `${a.title} (${a.expired ? 'EXPIRED' : `${a.hours_remaining}h left`})`).join(' • ')}
          </p>
        </div>
      )}

      {loading ? (
        <div className="hf-grid hf-grid-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="hf-card">
              <div className="hf-skeleton" style={{ height: 18, width: '60%', marginBottom: '0.5rem' }} />
              <div className="hf-skeleton" style={{ height: 32, width: '40%' }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="hf-grid hf-grid-4">
          <div className="hf-card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>TOTAL CONTRACTS</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.25rem' }}>{contracts.length}</div>
          </div>
          <div className="hf-card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>ACTIVE HOLDS</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.25rem', color: 'var(--accent)' }}>{heldCount}</div>
          </div>
          <div className="hf-card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>SETTLED CONTRACTS</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.25rem', color: 'var(--success)' }}>{completedCount}</div>
          </div>
          <div className="hf-card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>SIGNED RECEIPTS</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.25rem' }}>{receipts.length}</div>
          </div>
        </div>
      )}

      <div className="hf-grid hf-grid-2">
        <div className="hf-card">
          <div className="hf-card-header">
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Lock size={18} /> PayPal & AI Engine Status
            </h2>
            <Link to="/app/providers" className="hf-btn hf-btn-sm">Configure</Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>PayPal Connection</span>
              <span className={`hf-badge ${systemStatus?.paypal?.connected ? 'hf-badge-success' : 'hf-badge-warning'}`}>
                {systemStatus?.paypal?.status || 'Checking...'}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Organization Mode</span>
              <span className="hf-badge hf-badge-accent">{activeOrg?.paypalMode || 'SANDBOX'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Active AI Arbiter</span>
              <span className="hf-badge">{activeOrg?.aiProvider || systemStatus?.ai?.active_provider || 'gemini'}</span>
            </div>
          </div>
        </div>

        <div className="hf-card">
          <div className="hf-card-header">
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <FileCheck size={18} /> Recent Contracts
            </h2>
            <Link to="/app/workspace" className="hf-btn hf-btn-sm">View All</Link>
          </div>
          {contracts.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No contracts in this organization yet.{' '}
              <Link to="/app/workspace">Create your first contract</Link> or follow the{' '}
              <Link to="/app/onboarding">Onboarding Guide</Link>.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {contracts.slice(0, 4).map((c) => (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', padding: '0.5rem', borderRadius: 8, background: 'var(--bg-subtle)' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>${c.total_amount} {c.currency}</div>
                  </div>
                  <span className="hf-badge">{c.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function OnboardingPage() {
  const { user, activeOrg } = useAuth();
  const [status, setStatus] = useState<any>(null);
  const [contractsCount, setContractsCount] = useState(0);
  const [receiptsCount, setReceiptsCount] = useState(0);

  useEffect(() => {
    if (!activeOrg) return;
    api.getStatus().then(setStatus).catch(() => {});
    api.listContracts(activeOrg.id).then((r) => setContractsCount((r.contracts || []).length)).catch(() => {});
    api.listReceipts(activeOrg.id).then((r) => setReceiptsCount((r.receipts || []).length)).catch(() => {});
  }, [activeOrg?.id]);

  const steps = [
    { num: 1, title: 'Create account', desc: 'Register your operator account and verify your email.', done: Boolean(user), link: '/app/profile' },
    { num: 2, title: 'Create organization', desc: 'Set up your isolated tenant workspace and invite team members.', done: Boolean(activeOrg), link: '/app/org-settings' },
    { num: 3, title: 'Configure AI provider', desc: 'Select Gemini, Groq, or OpenAI for Gate 2 adversarial auditing.', done: Boolean(activeOrg?.aiProvider), link: '/app/providers' },
    { num: 4, title: 'Connect PayPal Sandbox', desc: 'Verify server-side PayPal Sandbox OAuth credentials.', done: Boolean(status?.paypal?.connected), link: '/app/providers' },
    { num: 5, title: 'Create first contract', desc: 'Define milestones, minor-unit amounts, and deterministic criteria.', done: contractsCount > 0, link: '/app/workspace' },
    { num: 6, title: 'Submit deliverable evidence', desc: 'Run Gate 1 deterministic checks and Gate 2 adversarial audit.', done: receiptsCount > 0, link: '/app/workspace' },
    { num: 7, title: 'Review verification & receipt', desc: 'Inspect HMAC-SHA256 Acceptance Receipt in Evidence Vault.', done: receiptsCount > 0, link: '/app/evidence' },
    { num: 8, title: 'Understand the payment lifecycle', desc: 'Review Authorization Hold, Partial Capture, Void, and Reconciliation rules.', done: false, link: '/how-it-works' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Guided Onboarding</h1>
        <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)' }}>
          Follow these 8 steps to configure PayPal Sandbox, AI verification, and your first milestone contract.
        </p>
      </div>

      <div className="hf-grid hf-grid-2">
        {steps.map((s) => (
          <div key={s.num} className="hf-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {s.done ? (
                <CheckCircle2 size={22} style={{ color: 'var(--success)', flexShrink: 0, marginTop: 2 }} />
              ) : (
                <Circle size={22} style={{ color: 'var(--text-muted)', flexShrink: 0, marginTop: 2 }} />
              )}
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Step {s.num}: {s.title}</div>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{s.desc}</p>
              </div>
            </div>
            <Link to={s.link} className="hf-btn hf-btn-sm">Open</Link>
          </div>
        ))}
      </div>
    </div>
  );
}

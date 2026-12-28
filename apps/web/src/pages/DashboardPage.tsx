import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Lock, Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function DashboardPage() {
  const { activeOrg } = useAuth();
  const [contracts, setContracts] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [expiring, setExpiring] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [systemStatus, setSystemStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeOrg) return;
    setLoading(true);
    Promise.all([
      api.listContracts(activeOrg.id).catch(() => ({ contracts: [] })),
      api.listApprovals(activeOrg.id).catch(() => ({ approvals: [] })),
      api.listExpiringAuthorizations(activeOrg.id).catch(() => ({ alerts: [] })),
      api.listReceipts(activeOrg.id).catch(() => ({ receipts: [] })),
      api.getStatus().catch(() => null),
    ]).then(([cRes, aRes, eRes, rRes, sRes]) => {
      setContracts(cRes.contracts || []);
      setApprovals(aRes.approvals || []);
      setExpiring(eRes.alerts || []);
      setReceipts(rRes.receipts || []);
      setSystemStatus(sRes);
      setLoading(false);
    });
  }, [activeOrg?.id]);

  const toCents = (v: any) => Math.round(parseFloat(v || '0') * 100);
  const totalVolumeCents = contracts.reduce((sum, c) => sum + toCents(c.total_amount), 0);
  const authorizedCents = contracts
    .filter((c) => c.status === 'ESCROW_HELD' || c.status === 'PARTIALLY_SETTLED')
    .reduce((sum, c) => sum + toCents(c.total_amount), 0);
  const capturedCents = receipts.reduce((sum, r) => sum + toCents(r.settled_amount), 0);
  const voidedCount = contracts.filter((c) => c.status === 'VOIDED').length;
  const pendingApprovals = approvals.filter((a) => a.status === 'PENDING');
  const attentionCount = expiring.length + pendingApprovals.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Payment Overview
          </div>
          <h1 style={{ margin: '0.15rem 0 0', fontSize: '1.5rem' }}>{activeOrg?.name}</h1>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link to="/app/onboarding" className="hf-btn hf-btn-sm">Setup Guide</Link>
          <Link to="/app/workspace" className="hf-btn hf-btn-primary hf-btn-sm">
            New Authorization <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {attentionCount > 0 && (
        <div className="hf-card" style={{ borderColor: 'var(--amber)', background: 'var(--amber-soft)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, color: 'var(--amber)' }}>
              <AlertTriangle size={17} />
              <span>{attentionCount} payment item(s) require operational review</span>
            </div>
            {pendingApprovals.length > 0 && (
              <Link to="/app/approvals" className="hf-btn hf-btn-sm">Review Approvals ({pendingApprovals.length})</Link>
            )}
          </div>
        </div>
      )}

      {/* Payment Overview + Settlement Status */}
      <div className="hf-grid hf-grid-asymmetric">
        <div className="hf-card">
          <div className="hf-card-header">
            <div>
              <div className="hf-label">Total Payment Volume</div>
              {loading ? (
                <div className="hf-skeleton" style={{ height: 36, width: 170 }} />
              ) : (
                <div className="hf-mono" style={{ fontSize: '2rem', fontWeight: 700, lineHeight: 1.1 }}>
                  ${(totalVolumeCents / 100).toFixed(2)} <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>USD</span>
                </div>
              )}
            </div>
            <span className={`hf-badge ${systemStatus?.paypal?.connected ? 'hf-badge-success' : 'hf-badge-warning'}`}>
              PayPal: {systemStatus?.paypal?.status || 'Checking'}
            </span>
          </div>

          <div className="hf-grid hf-grid-4" style={{ paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
            <div>
              <div className="hf-label">Authorized</div>
              <div className="hf-mono" style={{ fontWeight: 700, fontSize: '1.05rem' }}>${(authorizedCents / 100).toFixed(2)}</div>
            </div>
            <div>
              <div className="hf-label">Captured</div>
              <div className="hf-mono" style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--emerald)' }}>${(capturedCents / 100).toFixed(2)}</div>
            </div>
            <div>
              <div className="hf-label">Pending Review</div>
              <div className="hf-mono" style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--amber)' }}>{pendingApprovals.length}</div>
            </div>
            <div>
              <div className="hf-label">Voided</div>
              <div className="hf-mono" style={{ fontWeight: 700, fontSize: '1.05rem' }}>{voidedCount}</div>
            </div>
          </div>
        </div>

        <div className="hf-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
          <div>
            <div className="hf-card-header" style={{ marginBottom: '0.65rem' }}>
              <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Activity size={16} style={{ color: 'var(--accent)' }} /> Gateway Status
              </span>
              <Link to="/app/providers" className="hf-btn hf-btn-sm">Configure</Link>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.86rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Environment</span>
                <span className="hf-badge hf-badge-accent">{activeOrg?.paypalMode || 'SANDBOX'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Settlement Receipts</span>
                <span className="hf-mono" style={{ fontWeight: 600 }}>{receipts.length}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Expiring Holds</span>
                <span className={`hf-badge ${expiring.length > 0 ? 'hf-badge-warning' : 'hf-badge-success'}`}>{expiring.length}</span>
              </div>
            </div>
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.6rem' }}>
            <Lock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Role: <strong style={{ color: 'var(--text-primary)' }}>{activeOrg?.role}</strong>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="hf-card">
        <div className="hf-card-header">
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Recent Transactions</h2>
          <Link to="/app/transactions" className="hf-btn hf-btn-sm">View all</Link>
        </div>
        {contracts.length === 0 ? (
          <div className="hf-card-elevated" style={{ textAlign: 'center', padding: '2rem 1rem' }}>
            <p style={{ margin: '0 0 0.75rem', color: 'var(--text-muted)' }}>
              No payment authorizations or transactions recorded yet.
            </p>
            <Link to="/app/workspace" className="hf-btn hf-btn-primary hf-btn-sm">Create First Authorization</Link>
          </div>
        ) : (
          <div className="hf-table-wrap">
            <table className="hf-table">
              <thead>
                <tr>
                  <th>Payment / Contract</th>
                  <th>Counterparty</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>PayPal Order</th>
                </tr>
              </thead>
              <tbody>
                {contracts.slice(0, 6).map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.title}</div>
                      <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{c.id}</div>
                    </td>
                    <td className="hf-mono" style={{ fontSize: '0.8rem' }}>{c.worker_agent_id}</td>
                    <td className="hf-mono" style={{ fontWeight: 600 }}>${c.total_amount} {c.currency}</td>
                    <td><span className="hf-badge">{c.status}</span></td>
                    <td className="hf-mono" style={{ fontSize: '0.78rem' }}>{c.paypal_order_id || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
    { num: 2, title: 'Set up organization', desc: 'Configure your isolated workspace and invite team members.', done: Boolean(activeOrg), link: '/app/org-settings' },
    { num: 3, title: 'Configure verification provider', desc: 'Select your supporting verification provider in settings.', done: Boolean(activeOrg?.aiProvider), link: '/app/providers' },
    { num: 4, title: 'Connect PayPal Sandbox', desc: 'Verify server-side PayPal Sandbox OAuth credentials.', done: Boolean(status?.paypal?.connected), link: '/app/providers' },
    { num: 5, title: 'Create first authorization', desc: 'Define milestones, minor-unit amounts, and release criteria.', done: contractsCount > 0, link: '/app/workspace' },
    { num: 6, title: 'Submit delivery evidence', desc: 'Run deterministic verification checks before capture.', done: receiptsCount > 0, link: '/app/workspace' },
    { num: 7, title: 'Inspect settlement receipt', desc: 'Verify HMAC-SHA256 Acceptance Receipt in Evidence Vault.', done: receiptsCount > 0, link: '/app/evidence' },
    { num: 8, title: 'Review payment lifecycle', desc: 'Understand Authorization Hold, Partial Capture, Void, and Reconciliation.', done: false, link: '/how-it-works' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Account Setup Guide</h1>
        <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          Complete these steps to configure PayPal Sandbox and start processing milestone authorizations.
        </p>
      </div>

      <div className="hf-grid hf-grid-2">
        {steps.map((s) => (
          <div key={s.num} className="hf-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {s.done ? (
                <CheckCircle2 size={20} style={{ color: 'var(--emerald)', flexShrink: 0, marginTop: 2 }} />
              ) : (
                <Circle size={20} style={{ color: 'var(--text-muted)', flexShrink: 0, marginTop: 2 }} />
              )}
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>Step {s.num}: {s.title}</div>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{s.desc}</p>
              </div>
            </div>
            <Link to={s.link} className="hf-btn hf-btn-sm">Open</Link>
          </div>
        ))}
      </div>
    </div>
  );
}

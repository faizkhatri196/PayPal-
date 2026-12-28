import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Lock, Activity, Cpu } from 'lucide-react';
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

  const totalVolumeCents = contracts.reduce((sum, c) => sum + Math.round(parseFloat(c.total_amount || '0') * 100), 0);
  const heldVolumeCents = contracts
    .filter((c) => c.status === 'ESCROW_HELD' || c.status === 'PARTIALLY_SETTLED')
    .reduce((sum, c) => sum + Math.round(parseFloat(c.total_amount || '0') * 100), 0);
  const pendingApprovals = approvals.filter((a) => a.status === 'PENDING');
  const attentionCount = expiring.length + pendingApprovals.length;

  const lifecycleCounts = [
    { label: 'AWAITING APPROVAL', count: contracts.filter((c) => c.status === 'AWAITING_APPROVAL').length },
    { label: 'AUTHORIZED HOLD', count: contracts.filter((c) => c.status === 'ESCROW_HELD').length },
    { label: 'PARTIAL SETTLED', count: contracts.filter((c) => c.status === 'PARTIALLY_SETTLED').length },
    { label: 'COMPLETED', count: contracts.filter((c) => c.status === 'COMPLETED').length },
    { label: 'VOIDED', count: contracts.filter((c) => c.status === 'VOIDED').length },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--signal-orange)' }}>OPERATIONAL OVERVIEW</div>
          <h1 style={{ margin: '0.15rem 0 0', fontSize: '1.55rem' }}>{activeOrg?.name}</h1>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link to="/app/onboarding" className="hf-btn hf-btn-sm">Setup Checklist</Link>
          <Link to="/app/workspace" className="hf-btn hf-btn-primary hf-btn-sm">
            New Contract <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {attentionCount > 0 && (
        <div className="hf-card" style={{ borderColor: 'var(--status-amber)', background: 'var(--status-amber-soft)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, color: 'var(--status-amber)' }}>
              <AlertTriangle size={17} />
              <span>{attentionCount} item(s) require operational attention</span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {pendingApprovals.length > 0 && (
                <Link to="/app/approvals" className="hf-btn hf-btn-sm">Review Approvals ({pendingApprovals.length})</Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Asymmetric Financial Overview + Operational Status */}
      <div className="hf-grid hf-grid-asymmetric">
        <div className="hf-card">
          <div className="hf-card-header">
            <div>
              <div className="hf-label">Contracted Authorization Volume</div>
              {loading ? (
                <div className="hf-skeleton" style={{ height: 38, width: 180 }} />
              ) : (
                <div className="hf-mono" style={{ fontSize: '2.15rem', fontWeight: 700, lineHeight: 1.1 }}>
                  ${(totalVolumeCents / 100).toFixed(2)} <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>USD</span>
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="hf-label">Active Held Funds</div>
              <div className="hf-mono" style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--signal-orange)' }}>
                ${(heldVolumeCents / 100).toFixed(2)}
              </div>
            </div>
          </div>

          <div className="hf-label" style={{ marginTop: '0.5rem' }}>Lifecycle Distribution</div>
          <div className="hf-timeline">
            {lifecycleCounts.map((item) => (
              <div key={item.label} className="hf-timeline-step" style={{ padding: '0.65rem' }}>
                <div className="hf-mono" style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{item.label}</div>
                <div className="hf-mono" style={{ fontSize: '1.2rem', fontWeight: 700, marginTop: 2 }}>{item.count}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="hf-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <div className="hf-card-header" style={{ marginBottom: '0.75rem' }}>
              <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Activity size={16} style={{ color: 'var(--signal-orange)' }} /> System & Verification Posture
              </span>
              <Link to="/app/providers" className="hf-btn hf-btn-sm">Configure</Link>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.86rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>PayPal Engine</span>
                <span className={`hf-badge ${systemStatus?.paypal?.connected ? 'hf-badge-success' : 'hf-badge-warning'}`}>
                  {systemStatus?.paypal?.status || 'CHECKING'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>AI Arbiter</span>
                <span className="hf-badge">
                  <Cpu size={12} /> {(activeOrg?.aiProvider || 'gemini').toUpperCase()}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Signed Receipts</span>
                <span className="hf-mono" style={{ fontWeight: 600 }}>{receipts.length}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Human Reviews Pending</span>
                <span className={`hf-badge ${pendingApprovals.length > 0 ? 'hf-badge-warning' : 'hf-badge-success'}`}>
                  {pendingApprovals.length}
                </span>
              </div>
            </div>
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.65rem' }}>
            <Lock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Role: <strong style={{ color: 'var(--text-ivory)' }}>{activeOrg?.role}</strong> • Mode: <strong style={{ color: 'var(--text-ivory)' }}>{activeOrg?.paypalMode}</strong>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="hf-card">
        <div className="hf-card-header">
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Recent Contracts & Transactions</h2>
          <Link to="/app/transactions" className="hf-btn hf-btn-sm">Open Explorer</Link>
        </div>
        {contracts.length === 0 ? (
          <div className="hf-card-elevated" style={{ textAlign: 'center', padding: '2rem 1rem' }}>
            <p style={{ margin: '0 0 0.75rem', color: 'var(--text-muted)' }}>
              No contracts recorded in this workspace yet.
            </p>
            <Link to="/app/workspace" className="hf-btn hf-btn-primary hf-btn-sm">Create First Contract</Link>
          </div>
        ) : (
          <div className="hf-table-wrap">
            <table className="hf-table">
              <thead>
                <tr>
                  <th>Contract</th>
                  <th>Worker Agent</th>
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
        <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--signal-orange)' }}>GUIDED SETUP</div>
        <h1 style={{ margin: '0.15rem 0 0', fontSize: '1.5rem' }}>Onboarding Checklist</h1>
      </div>

      <div className="hf-grid hf-grid-2">
        {steps.map((s) => (
          <div key={s.num} className="hf-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {s.done ? (
                <CheckCircle2 size={20} style={{ color: 'var(--status-green)', flexShrink: 0, marginTop: 2 }} />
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

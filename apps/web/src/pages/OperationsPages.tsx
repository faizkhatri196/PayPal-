import React, { useEffect, useState } from 'react';
import { Table, CheckSquare, Cpu, Sliders, FileCheck, RefreshCw, Settings, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function TransactionsPage() {
  const { activeOrg } = useAuth();
  const [contracts, setContracts] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!activeOrg) return;
    api.listContracts(activeOrg.id, { search }).then((r) => setContracts(r.contracts || [])).catch(() => {});
  }, [activeOrg?.id, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Table size={22} /> Transaction Explorer
      </h1>
      <div style={{ maxWidth: 400 }}>
        <input className="hf-input" placeholder="Search contracts or agents..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="hf-card">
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
              {contracts.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No transactions found.</td></tr>
              ) : (
                contracts.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.title}</strong><div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{c.id}</div></td>
                    <td>{c.worker_agent_id}</td>
                    <td>${c.total_amount} {c.currency}</td>
                    <td><span className="hf-badge">{c.status}</span></td>
                    <td><code>{c.paypal_order_id || '—'}</code></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ApprovalsPage() {
  const { activeOrg } = useAuth();
  const [approvals, setApprovals] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    if (!activeOrg) return;
    const res = await api.listApprovals(activeOrg.id).catch(() => ({ approvals: [] }));
    setApprovals(res.approvals || []);
  };

  useEffect(() => {
    load();
  }, [activeOrg?.id]);

  const handleApproveCapture = async (contractId: string, milestoneId: string) => {
    if (!activeOrg) return;
    setErr('');
    setMsg('');
    try {
      await api.approveMilestoneCapture(activeOrg.id, contractId, milestoneId);
      setMsg(`Capture approved for milestone ${milestoneId}.`);
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <CheckSquare size={22} /> Approval Center
      </h1>
      {err && <div className="hf-badge hf-badge-danger" style={{ padding: '0.75rem', borderRadius: 8 }}>{err}</div>}
      {msg && <div className="hf-badge hf-badge-success" style={{ padding: '0.75rem', borderRadius: 8 }}>{msg}</div>}
      <div className="hf-card">
        {approvals.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No pending human review approvals.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {approvals.map((a) => (
              <div key={a.id} style={{ padding: '1rem', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{a.contract_title}</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{a.ai_recommendation_summary}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>Amount: ${a.amount} {a.currency} • Status: {a.status}</div>
                </div>
                {a.status === 'PENDING' && a.milestone_id && (
                  <button onClick={() => handleApproveCapture(a.contract_id, a.milestone_id)} className="hf-btn hf-btn-primary hf-btn-sm">
                    Approve & Capture
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AiIntelligencePage() {
  const { activeOrg } = useAuth();
  const [status, setStatus] = useState<any>(null);

  useEffect(() => {
    api.getStatus().then(setStatus).catch(() => {});
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Cpu size={22} /> AI Intelligence & Safety
      </h1>
      <div className="hf-grid hf-grid-3">
        {(['gemini', 'groq', 'openai'] as const).map((p) => {
          const info = status?.ai?.providers?.[p];
          const isActive = (activeOrg?.aiProvider || status?.ai?.active_provider) === p;
          return (
            <div key={p} className="hf-card">
              <div className="hf-card-header">
                <strong style={{ textTransform: 'uppercase' }}>{p}</strong>
                {isActive && <span className="hf-badge hf-badge-accent">Selected</span>}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Model: <code>{info?.model || '—'}</code>
              </div>
              <div style={{ marginTop: '0.5rem' }}>
                <span className={`hf-badge ${info?.configured ? 'hf-badge-success' : 'hf-badge-warning'}`}>
                  {info?.configured ? 'API Key Configured' : 'Unconfigured (Safe Review Fallback)'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PolicyEnginePage() {
  const rules = [
    { name: 'NON_EMPTY_PAYLOAD', gate: 'Gate 1 (Deterministic)', desc: 'Rejects null or empty deliverables before AI or payment execution.' },
    { name: 'SCHEMA_REQUIRED_KEYS', gate: 'Gate 1 (Deterministic)', desc: 'Enforces exact required JSON keys specified on the milestone.' },
    { name: 'MINOR_UNIT_BOUNDS', gate: 'Financial Engine', desc: 'All amounts use integer cents; capture cannot exceed remaining authorized hold.' },
    { name: 'ADVERSARIAL_INJECTION_SHIELD', gate: 'Gate 2 (AI + Heuristic)', desc: 'Detects prompt injection patterns and enters VETO or REVIEW_REQUIRED.' },
    { name: 'SAFE_PROVIDER_OUTAGE_FALLBACK', gate: 'Gate 2 (Fail-Safe)', desc: 'If AI provider is unavailable, milestone enters VERIFICATION_PENDING instead of auto-capturing.' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Sliders size={22} /> Policy Engine
      </h1>
      <div className="hf-grid">
        {rules.map((r) => (
          <div key={r.name} className="hf-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong><code>{r.name}</code></strong>
              <span className="hf-badge hf-badge-accent">{r.gate}</span>
            </div>
            <p style={{ margin: '0.5rem 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{r.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EvidenceVaultPage() {
  const { activeOrg } = useAuth();
  const [receipts, setReceipts] = useState<any[]>([]);
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<any>(null);

  useEffect(() => {
    if (!activeOrg) return;
    api.listReceipts(activeOrg.id).then((r) => setReceipts(r.receipts || [])).catch(() => {});
  }, [activeOrg?.id]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = JSON.parse(verifyInput);
      const res = await api.verifyReceipt(parsed);
      setVerifyResult(res);
    } catch (err: any) {
      setVerifyResult({ valid: false, error: err.message });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <FileCheck size={22} /> Evidence Vault
      </h1>

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Signed Acceptance Receipts ({receipts.length})</h2>
        {receipts.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No receipts minted yet. Complete a milestone in Workspace to generate one.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {receipts.map((r) => (
              <div key={r.receipt_id} style={{ padding: '0.85rem', borderRadius: 8, background: 'var(--bg-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <strong>{r.milestone_title}</strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {r.receipt_id} • ${r.settled_amount} {r.currency} • v{r.receipt_version || 1} ({r.key_id || 'v1'})
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <span className={`hf-badge ${r.signature_valid ? 'hf-badge-success' : 'hf-badge-danger'}`}>
                    {r.signature_valid ? 'HMAC Valid' : 'Invalid'}
                  </span>
                  <button onClick={() => setVerifyInput(JSON.stringify(r, null, 2))} className="hf-btn hf-btn-sm">
                    Inspect / Verify
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Independent Receipt Signature Verifier</h2>
        <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <textarea
            className="hf-textarea"
            rows={6}
            placeholder="Paste Acceptance Receipt JSON here to verify HMAC-SHA256 signature..."
            style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}
            value={verifyInput}
            onChange={(e) => setVerifyInput(e.target.value)}
          />
          <button type="submit" className="hf-btn hf-btn-primary" style={{ alignSelf: 'flex-start' }}>
            Verify Signature
          </button>
        </form>
        {verifyResult && (
          <div style={{ marginTop: '0.75rem' }} className={`hf-badge ${verifyResult.valid ? 'hf-badge-success' : 'hf-badge-danger'}`}>
            {verifyResult.valid ? (
              <><CheckCircle2 size={15} /> Signature VALID (v{verifyResult.receipt_version}, key: {verifyResult.key_id})</>
            ) : (
              <><ShieldAlert size={15} /> Signature INVALID {verifyResult.error ? `— ${verifyResult.error}` : ''}</>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ReconciliationPage() {
  const { activeOrg } = useAuth();
  const [contracts, setContracts] = useState<any[]>([]);
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!activeOrg) return;
    api.listContracts(activeOrg.id).then((r) => setContracts(r.contracts || [])).catch(() => {});
  }, [activeOrg?.id]);

  const handleReconcile = async (contractId: string) => {
    if (!activeOrg) return;
    setErr('');
    try {
      const res = await api.reconcileContract(activeOrg.id, contractId);
      setResult(res);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <RefreshCw size={22} /> Reconciliation Center
      </h1>
      {err && <div className="hf-badge hf-badge-danger" style={{ padding: '0.75rem', borderRadius: 8 }}>{err}</div>}
      {result && (
        <pre className="hf-card" style={{ overflowX: 'auto', fontSize: '0.82rem' }}>{JSON.stringify(result, null, 2)}</pre>
      )}
      <div className="hf-card">
        {contracts.filter((c) => c.paypal_auth_id).length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No authorized contracts available to reconcile.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {contracts.filter((c) => c.paypal_auth_id).map((c) => (
              <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', borderRadius: 8, background: 'var(--bg-subtle)', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <strong>{c.title}</strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Auth: {c.paypal_auth_id} • State: {c.operation_state || c.status}</div>
                </div>
                <button onClick={() => handleReconcile(c.id)} className="hf-btn hf-btn-sm">Reconcile with PayPal</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ProviderSettingsPage() {
  const [status, setStatus] = useState<any>(null);
  const [testing, setTesting] = useState(false);

  const probe = async () => {
    setTesting(true);
    try {
      const res = await api.testPayPalConnection();
      setStatus(res);
    } finally {
      setTesting(false);
    }
  };

  useEffect(() => {
    api.getStatus().then((s) => setStatus(s.paypal)).catch(() => {});
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Settings size={22} /> Provider Settings
      </h1>
      <div className="hf-card">
        <div className="hf-card-header">
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>PayPal Connectivity</h2>
          <button onClick={probe} disabled={testing} className="hf-btn hf-btn-primary hf-btn-sm">
            {testing ? 'Testing...' : 'Test PayPal Connection'}
          </button>
        </div>
        <div style={{ fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div>Status: <span className={`hf-badge ${status?.connected ? 'hf-badge-success' : 'hf-badge-warning'}`}>{status?.status || 'Unknown'}</span></div>
          <div>Environment: <strong>{status?.environment || 'Unconfigured'}</strong></div>
          {status?.error && <div style={{ color: 'var(--warning)', fontSize: '0.85rem' }}>{status.error}</div>}
        </div>
      </div>
    </div>
  );
}

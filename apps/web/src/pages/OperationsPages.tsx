import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Table, CheckSquare, Cpu, Sliders, FileCheck, RefreshCw,
  Settings, CheckCircle2, ShieldAlert, Download, Search, Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

function getLifecycleStepIndex(status: string): number {
  switch (status) {
    case 'DRAFT':
    case 'AWAITING_APPROVAL':
      return 1;
    case 'ESCROW_HELD':
      return 2;
    case 'IN_PROGRESS':
      return 3;
    case 'PARTIALLY_SETTLED':
      return 4;
    case 'COMPLETED':
      return 5;
    default:
      return 1;
  }
}

export function TransactionsPage() {
  const { activeOrg } = useAuth();
  const [searchParams] = useSearchParams();
  const [contracts, setContracts] = useState<any[]>([]);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<any | null>(null);

  useEffect(() => {
    if (!activeOrg) return;
    api
      .listContracts(activeOrg.id, { search, status: statusFilter || undefined })
      .then((r) => {
        const list = r.contracts || [];
        setContracts(list);
        if (!selected && list.length > 0) setSelected(list[0]);
      })
      .catch(() => {});
  }, [activeOrg?.id, search, statusFilter]);

  const stages = [
    { idx: 1, label: '01 AGREEMENT' },
    { idx: 2, label: '02 PAYMENT HOLD' },
    { idx: 3, label: '03 DELIVERY' },
    { idx: 4, label: '04 VERIFICATION' },
    { idx: 5, label: '05 RELEASE' },
  ];

  const activeStage = selected ? getLifecycleStepIndex(selected.status) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--signal-orange)' }}>TRANSACTION LEDGER</div>
        <h1 style={{ margin: '0.15rem 0 0', fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Table size={20} /> Transaction Explorer
        </h1>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 260px', maxWidth: 380, position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="hf-input"
            style={{ paddingLeft: 30 }}
            placeholder="Filter by contract, ID, or agent..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="hf-select" style={{ width: 'auto', minWidth: 180 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All States</option>
          <option value="AWAITING_APPROVAL">AWAITING_APPROVAL</option>
          <option value="ESCROW_HELD">ESCROW_HELD</option>
          <option value="PARTIALLY_SETTLED">PARTIALLY_SETTLED</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="VOIDED">VOIDED</option>
        </select>
      </div>

      <div className="hf-card">
        <div className="hf-table-wrap">
          <table className="hf-table">
            <thead>
              <tr>
                <th>Contract / ID</th>
                <th>Counterparties</th>
                <th>Amount</th>
                <th>Status</th>
                <th>PayPal Order</th>
              </tr>
            </thead>
            <tbody>
              {contracts.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                    No transactions match the current filter.
                  </td>
                </tr>
              ) : (
                contracts.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelected(c)}
                    style={{
                      cursor: 'pointer',
                      background: selected?.id === c.id ? 'var(--bg-elevated)' : undefined,
                    }}
                  >
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.title}</div>
                      <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{c.id}</div>
                    </td>
                    <td className="hf-mono" style={{ fontSize: '0.76rem' }}>
                      {c.buyer_agent_id} → {c.worker_agent_id}
                    </td>
                    <td className="hf-mono" style={{ fontWeight: 600 }}>${c.total_amount} {c.currency}</td>
                    <td><span className="hf-badge">{c.status}</span></td>
                    <td className="hf-mono" style={{ fontSize: '0.76rem' }}>{c.paypal_order_id || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="hf-card">
          <div className="hf-card-header">
            <div>
              <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--signal-orange)' }}>TRANSACTION DETAIL • {selected.id}</div>
              <h2 style={{ margin: '0.15rem 0 0', fontSize: '1.15rem' }}>{selected.title}</h2>
            </div>
            <div className="hf-mono" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
              ${selected.total_amount} {selected.currency}
            </div>
          </div>

          <div className="hf-timeline" style={{ marginBottom: '1.25rem' }}>
            {stages.map((st) => (
              <div
                key={st.label}
                className={`hf-timeline-step ${st.idx === activeStage ? 'active' : st.idx < activeStage ? 'done' : ''}`}
              >
                <div className="hf-mono" style={{ fontSize: '0.7rem', color: st.idx <= activeStage ? 'var(--signal-orange)' : 'var(--text-muted)' }}>
                  {st.label}
                </div>
              </div>
            ))}
          </div>

          <div className="hf-grid hf-grid-3">
            <div className="hf-card-elevated">
              <div className="hf-label">PayPal Order</div>
              <div className="hf-mono" style={{ fontSize: '0.8rem' }}>{selected.paypal_order_id || 'Not created'}</div>
            </div>
            <div className="hf-card-elevated">
              <div className="hf-label">PayPal Authorization</div>
              <div className="hf-mono" style={{ fontSize: '0.8rem' }}>{selected.paypal_auth_id || 'Pending approval'}</div>
            </div>
            <div className="hf-card-elevated">
              <div className="hf-label">Operation State</div>
              <div className="hf-mono" style={{ fontSize: '0.8rem' }}>{selected.operation_state || selected.status}</div>
            </div>
          </div>
        </div>
      )}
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
    if (!window.confirm('Confirm deliberate PayPal capture for this milestone?')) return;
    setErr('');
    setMsg('');
    try {
      await api.approveMilestoneCapture(activeOrg.id, contractId, milestoneId);
      setMsg(`Capture approved and executed for milestone ${milestoneId}.`);
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--signal-orange)' }}>HUMAN-IN-THE-LOOP</div>
        <h1 style={{ margin: '0.15rem 0 0', fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckSquare size={20} /> Approval Center
        </h1>
      </div>
      {err && <div className="hf-badge hf-badge-danger" style={{ padding: '0.75rem', borderRadius: 8 }}>{err}</div>}
      {msg && <div className="hf-badge hf-badge-success" style={{ padding: '0.75rem', borderRadius: 8 }}>{msg}</div>}
      <div className="hf-card">
        {approvals.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No pending operational approvals.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {approvals.map((a) => (
              <div key={a.id} className="hf-card-elevated" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{a.contract_title}</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 2 }}>{a.ai_recommendation_summary}</div>
                  <div className="hf-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    ${a.amount} {a.currency} • REQUIRED ROLE: {a.required_role} • STATUS: {a.status}
                  </div>
                </div>
                {a.status === 'PENDING' && a.milestone_id && (
                  <button onClick={() => handleApproveCapture(a.contract_id, a.milestone_id)} className="hf-btn hf-btn-primary hf-btn-sm">
                    Confirm & Capture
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
      <div>
        <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--signal-orange)' }}>EVIDENCE-FIRST VERIFICATION</div>
        <h1 style={{ margin: '0.15rem 0 0', fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Cpu size={20} /> AI Verification Workspace
        </h1>
      </div>

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>Two-Gate Verification Architecture</h2>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
          Gate 1 validates deterministic JSON schemas, keys, and numeric bounds. Gate 2 runs adversarial prompt-injection and anomaly auditing in Veto-Only mode. If the selected provider is unavailable, deliverables enter <code>VERIFICATION_PENDING</code> for human review.
        </p>
      </div>

      <div className="hf-grid hf-grid-3">
        {(['gemini', 'groq', 'openai'] as const).map((p) => {
          const info = status?.ai?.providers?.[p];
          const isActive = (activeOrg?.aiProvider || status?.ai?.active_provider) === p;
          return (
            <div key={p} className="hf-card">
              <div className="hf-card-header">
                <strong className="hf-mono" style={{ textTransform: 'uppercase' }}>{p}</strong>
                {isActive && <span className="hf-badge hf-badge-accent">ACTIVE</span>}
              </div>
              <div className="hf-mono" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Model: {info?.model || '—'}
              </div>
              <div style={{ marginTop: '0.65rem' }}>
                <span className={`hf-badge ${info?.configured ? 'hf-badge-success' : 'hf-badge-warning'}`}>
                  {info?.configured ? 'KEY CONFIGURED' : 'UNCONFIGURED (SAFE REVIEW)'}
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
    { name: 'NON_EMPTY_PAYLOAD', gate: 'GATE 1 • DETERMINISTIC', desc: 'Rejects null or empty deliverables before AI or payment execution.' },
    { name: 'SCHEMA_REQUIRED_KEYS', gate: 'GATE 1 • DETERMINISTIC', desc: 'Enforces exact required JSON keys specified on the milestone.' },
    { name: 'MINOR_UNIT_BOUNDS', gate: 'FINANCIAL INVARIANT', desc: 'All amounts use integer cents; capture cannot exceed remaining authorized hold.' },
    { name: 'ADVERSARIAL_INJECTION_SHIELD', gate: 'GATE 2 • VETO-ONLY', desc: 'Detects prompt injection patterns and enters VETO or REVIEW_REQUIRED.' },
    { name: 'SAFE_PROVIDER_OUTAGE_FALLBACK', gate: 'GATE 2 • FAIL-SAFE', desc: 'If AI provider is unavailable, milestone enters VERIFICATION_PENDING instead of auto-capturing.' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--signal-orange)' }}>DETERMINISTIC SAFEGUARDS</div>
        <h1 style={{ margin: '0.15rem 0 0', fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Sliders size={20} /> Policy Engine
        </h1>
      </div>
      <div className="hf-grid">
        {rules.map((r) => (
          <div key={r.name} className="hf-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <strong className="hf-mono">{r.name}</strong>
              <span className="hf-badge hf-badge-accent">{r.gate}</span>
            </div>
            <p style={{ margin: '0.45rem 0 0', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>{r.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EvidenceVaultPage() {
  const { activeOrg } = useAuth();
  const [receipts, setReceipts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<any>(null);

  useEffect(() => {
    if (!activeOrg) return;
    api.listReceipts(activeOrg.id).then((r) => setReceipts(r.receipts || [])).catch(() => {});
  }, [activeOrg?.id]);

  const filtered = receipts.filter(
    (r) =>
      r.receipt_id.toLowerCase().includes(search.toLowerCase()) ||
      r.milestone_title.toLowerCase().includes(search.toLowerCase()) ||
      r.contract_id.toLowerCase().includes(search.toLowerCase())
  );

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

  const handleDownload = (receipt: any) => {
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receipt.receipt_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--signal-orange)' }}>CRYPTOGRAPHIC AUDIT</div>
        <h1 style={{ margin: '0.15rem 0 0', fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileCheck size={20} /> Evidence Vault
        </h1>
      </div>

      <div style={{ maxWidth: 400, position: 'relative' }}>
        <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        <input className="hf-input" style={{ paddingLeft: 30 }} placeholder="Search receipts by ID or milestone..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Acceptance Receipts ({filtered.length})</h2>
        {filtered.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No signed receipts found in this workspace.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {filtered.map((r) => (
              <div key={r.receipt_id} className="hf-card-elevated" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{r.milestone_title}</div>
                  <div className="hf-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {r.receipt_id} • ${r.settled_amount} {r.currency} • v{r.receipt_version || 1} ({r.key_id || 'v1'})
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className={`hf-badge ${r.signature_valid ? 'hf-badge-success' : 'hf-badge-danger'}`}>
                    {r.signature_valid ? 'HMAC VALID' : 'INVALID'}
                  </span>
                  <button onClick={() => setVerifyInput(JSON.stringify(r, null, 2))} className="hf-btn hf-btn-sm">
                    Inspect
                  </button>
                  <button onClick={() => handleDownload(r)} className="hf-btn hf-btn-sm">
                    <Download size={14} /> JSON
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Independent Signature Verifier</h2>
        <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <textarea
            className="hf-textarea hf-mono"
            rows={6}
            placeholder="Paste Acceptance Receipt JSON here to verify HMAC-SHA256 signature in constant time..."
            style={{ fontSize: '0.78rem' }}
            value={verifyInput}
            onChange={(e) => setVerifyInput(e.target.value)}
          />
          <button type="submit" className="hf-btn hf-btn-primary" style={{ alignSelf: 'flex-start' }}>
            <Lock size={14} /> Verify HMAC-SHA256 Signature
          </button>
        </form>
        {verifyResult && (
          <div style={{ marginTop: '0.75rem' }} className={`hf-badge ${verifyResult.valid ? 'hf-badge-success' : 'hf-badge-danger'}`}>
            {verifyResult.valid ? (
              <><CheckCircle2 size={14} /> VALID (v{verifyResult.receipt_version}, key: {verifyResult.key_id})</>
            ) : (
              <><ShieldAlert size={14} /> INVALID {verifyResult.error ? `— ${verifyResult.error}` : ''}</>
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
      <div>
        <div className="hf-mono" style={{ fontSize: '0.72rem', color: 'var(--signal-orange)' }}>STATE RECOVERY</div>
        <h1 style={{ margin: '0.15rem 0 0', fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <RefreshCw size={20} /> Reconciliation Center
        </h1>
      </div>
      {err && <div className="hf-badge hf-badge-danger" style={{ padding: '0.75rem', borderRadius: 8 }}>{err}</div>}
      {result && (
        <pre className="hf-card hf-mono" style={{ overflowX: 'auto', fontSize: '0.78rem' }}>{JSON.stringify(result, null, 2)}</pre>
      )}
      <div className="hf-card">
        {contracts.filter((c) => c.paypal_auth_id).length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No authorized contracts require reconciliation.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {contracts.filter((c) => c.paypal_auth_id).map((c) => (
              <div key={c.id} className="hf-card-elevated" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{c.title}</div>
                  <div className="hf-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    AUTH: {c.paypal_auth_id} • STATE: {c.operation_state || c.status}
                  </div>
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
  const { activeOrg } = useAuth();
  const [status, setStatus] = useState<any>(null);
  const [providers, setProviders] = useState<any[]>([]);
  const [health, setHealth] = useState<any[]>([]);
  const [webhooks, setWebhooks] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [createdSecret, setCreatedSecret] = useState('');
  const [testing, setTesting] = useState(false);

  const loadAll = async () => {
    api.getStatus().then((s) => setStatus(s.paypal)).catch(() => {});
    api.listProviders().then((r) => setProviders(r.providers || [])).catch(() => {});
    if (activeOrg) {
      api.getProvidersHealth(activeOrg.id).then((r) => setHealth(r.health || [])).catch(() => {});
      api.listWebhooks(activeOrg.id).then((r) => {
        setWebhooks(r.webhooks || []);
        setDeliveries(r.deliveries || []);
      }).catch(() => {});
    }
  };

  useEffect(() => {
    loadAll();
  }, [activeOrg?.id]);

  const probe = async () => {
    setTesting(true);
    try {
      const res = await api.testPayPalConnection();
      setStatus(res);
      if (activeOrg) {
        const h = await api.getProvidersHealth(activeOrg.id).catch(() => ({ health: [] }));
        setHealth(h.health || []);
      }
    } finally {
      setTesting(false);
    }
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !webhookUrl) return;
    const res = await api.createWebhook(activeOrg.id, webhookUrl, ['*']);
    setCreatedSecret(res.secret);
    setWebhookUrl('');
    await loadAll();
  };

  const handleDeleteWebhook = async (id: string) => {
    if (!activeOrg) return;
    await api.deleteWebhook(activeOrg.id, id);
    await loadAll();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Payment Orchestration & Webhooks
        </div>
        <h1 style={{ margin: '0.15rem 0 0', fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Settings size={20} /> Providers & Webhooks
        </h1>
      </div>

      <div className="hf-card">
        <div className="hf-card-header">
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Primary PayPal Connectivity</h2>
          <button onClick={probe} disabled={testing} className="hf-btn hf-btn-primary hf-btn-sm">
            {testing ? 'Testing...' : 'Test Connections'}
          </button>
        </div>
        <div style={{ fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div>Status: <span className={`hf-badge ${status?.connected ? 'hf-badge-success' : 'hf-badge-warning'}`}>{status?.status || 'UNKNOWN'}</span></div>
          <div>Environment: <strong>{status?.environment || 'Unconfigured'}</strong></div>
          <div>Incoming PayPal Webhook: <code className="hf-mono">/api/v1/webhooks/paypal</code></div>
          {status?.error && <div style={{ color: 'var(--amber)', fontSize: '0.84rem' }}>{status.error}</div>}
        </div>
      </div>

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Multi-Provider Capability Matrix</h2>
        <div className="hf-table-wrap">
          <table className="hf-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Integration Stage</th>
                <th>Currencies</th>
                <th>Methods</th>
                <th>Live Health</th>
              </tr>
            </thead>
            <tbody>
              {providers.map((p) => {
                const h = health.find((x) => x.provider === p.id);
                return (
                  <tr key={p.id}>
                    <td><strong>{p.name}</strong></td>
                    <td>
                      <span className={`hf-badge ${p.stage === 'SANDBOX_TESTED' ? 'hf-badge-success' : p.stage === 'IMPLEMENTED' ? 'hf-badge-accent' : ''}`}>
                        {p.stage}
                      </span>
                    </td>
                    <td className="hf-mono" style={{ fontSize: '0.76rem' }}>{p.supportedCurrencies.join(', ')}</td>
                    <td className="hf-mono" style={{ fontSize: '0.76rem' }}>{p.supportedMethods.join(', ')}</td>
                    <td>
                      {h ? (
                        <span className={`hf-badge ${h.healthy ? 'hf-badge-success' : 'hf-badge-warning'}`}>
                          {h.healthy ? `HEALTHY (${h.latencyMs || 0}ms)` : h.configured ? 'ERROR' : 'UNCONFIGURED'}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Outbound Webhook Endpoints</h2>
        {createdSecret && (
          <div className="hf-badge hf-badge-success" style={{ display: 'block', padding: '0.75rem', borderRadius: 8, marginBottom: '0.75rem' }}>
            Signing secret (shown once): <code className="hf-mono">{createdSecret}</code>
          </div>
        )}
        <form onSubmit={handleCreateWebhook} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <input
            type="url"
            required
            className="hf-input"
            style={{ flex: '1 1 280px' }}
            placeholder="https://your-app.com/webhooks/holdfast"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
          />
          <button type="submit" className="hf-btn hf-btn-primary hf-btn-sm">Register Webhook</button>
        </form>
        {webhooks.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.86rem' }}>No outbound webhooks registered yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {webhooks.map((w) => (
              <div key={w.id} className="hf-card-elevated" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <div className="hf-mono" style={{ fontSize: '0.82rem', fontWeight: 600 }}>{w.url}</div>
                  <div className="hf-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Secret: {w.secretPrefix} • Events: {w.events.join(', ')}</div>
                </div>
                <button onClick={() => handleDeleteWebhook(w.id)} className="hf-btn hf-btn-sm hf-btn-danger">Remove</button>
              </div>
            ))}
          </div>
        )}
        {deliveries.length > 0 && (
          <div style={{ marginTop: '1rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Recent deliveries: {deliveries.slice(0, 5).map((d) => `${d.eventType} (${d.success ? 'OK' : d.error})`).join(' • ')}
          </div>
        )}
      </div>
    </div>
  );
}

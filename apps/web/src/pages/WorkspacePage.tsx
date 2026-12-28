import React, { useEffect, useState } from 'react';
import { Plus, Play, ShieldAlert, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function WorkspacePage() {
  const { activeOrg } = useAuth();
  const [contracts, setContracts] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Create Contract Form
  const [title, setTitle] = useState('Retail Pricing Extraction');
  const [description, setDescription] = useState('Collect verified distributor pricing records.');
  const [workerAgentId, setWorkerAgentId] = useState('agent_crawler_node_4');
  const [milestoneTitle, setMilestoneTitle] = useState('Pricing Dataset JSON');
  const [milestoneAmount, setMilestoneAmount] = useState('15.00');
  const [isDemo, setIsDemo] = useState(true);

  // Submit Deliverable Modal
  const [submitTarget, setSubmitTarget] = useState<{ contractId: string; milestoneId: string } | null>(null);
  const [payloadText, setPayloadText] = useState(
    JSON.stringify(
      {
        market_id: 'US_EAST_RETAIL',
        timestamp: new Date().toISOString(),
        items: [
          { sku: 'ITEM-101', price: 29.99, currency: 'USD' },
          { sku: 'ITEM-102', price: 49.5, currency: 'USD' },
        ],
      },
      null,
      2
    )
  );

  const loadContracts = async () => {
    if (!activeOrg) return;
    setLoading(true);
    try {
      const res = await api.listContracts(activeOrg.id);
      const list = res.contracts || [];
      setContracts(list);
      if (!selectedId && list.length > 0) setSelectedId(list[0].id);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContracts();
  }, [activeOrg?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg) return;
    setError('');
    setNotice('');
    try {
      const res = await api.createContract(activeOrg.id, {
        title,
        description,
        buyer_agent_id: `org_${activeOrg.slug}`,
        worker_agent_id: workerAgentId,
        is_demo: isDemo,
        milestones: [
          {
            title: milestoneTitle,
            description: 'Verified JSON deliverable',
            amount: milestoneAmount,
            criteria: {
              schema_type: 'pricing_report',
              required_keys: ['market_id', 'items', 'timestamp'],
              min_items: 2,
            },
          },
        ],
      });
      setShowCreate(false);
      setSelectedId(res.contract.id);
      setNotice(`Contract ${res.contract.id} created.`);
      await loadContracts();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAuthorize = async (contractId: string) => {
    if (!activeOrg) return;
    setError('');
    setNotice('');
    try {
      await api.authorizeContract(activeOrg.id, contractId);
      setNotice(`Authorization hold confirmed for ${contractId}.`);
      await loadContracts();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSubmitDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !submitTarget) return;
    setError('');
    setNotice('');
    try {
      const parsed = JSON.parse(payloadText);
      const res = await api.submitMilestone(activeOrg.id, submitTarget.contractId, submitTarget.milestoneId, parsed);
      setSubmitTarget(null);
      if (res.accepted) {
        setNotice(`Milestone verified & captured! Receipt: ${res.receipt?.receipt_id}`);
      } else if (res.pending_review) {
        setNotice(`Entered safe human review: ${res.reason}`);
      } else {
        setError(`Verification rejected (${res.gate}): ${res.reason}`);
      }
      await loadContracts();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleVoid = async (contractId: string) => {
    if (!activeOrg || !window.confirm('Void remaining uncaptured authorization hold?')) return;
    setError('');
    try {
      await api.voidContract(activeOrg.id, contractId);
      setNotice(`Contract ${contractId} voided.`);
      await loadContracts();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const activeContract = contracts.find((c) => c.id === selectedId) || contracts[0] || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Contract Workspace</h1>
          <p style={{ margin: '0.2rem 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Create authorization contracts, submit deliverables, and track milestone captures.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={loadContracts} className="hf-btn hf-btn-sm">
            <RefreshCw size={15} /> Refresh
          </button>
          <button onClick={() => setShowCreate(true)} className="hf-btn hf-btn-primary hf-btn-sm">
            <Plus size={15} /> New Contract
          </button>
        </div>
      </div>

      {error && <div className="hf-badge hf-badge-danger" style={{ padding: '0.75rem', borderRadius: 8 }}>{error}</div>}
      {notice && <div className="hf-badge hf-badge-success" style={{ padding: '0.75rem', borderRadius: 8 }}>{notice}</div>}

      <div className="hf-grid hf-grid-3">
        <div className="hf-card" style={{ gridColumn: 'span 1' }}>
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>Contracts ({contracts.length})</h2>
          {loading ? (
            <div className="hf-skeleton" style={{ height: 120 }} />
          ) : contracts.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              No contracts yet. Click <strong>New Contract</strong> to begin.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {contracts.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  style={{
                    textAlign: 'left',
                    padding: '0.75rem',
                    borderRadius: 8,
                    border: `1px solid ${activeContract?.id === c.id ? 'var(--accent)' : 'var(--border-color)'}`,
                    background: activeContract?.id === c.id ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{c.title}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {c.id} • ${c.total_amount} • {c.status}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="hf-card" style={{ gridColumn: 'span 2' }}>
          {!activeContract ? (
            <div style={{ color: 'var(--text-muted)', padding: '2rem 0', textAlign: 'center' }}>
              Select or create a contract to inspect milestones and execute actions.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="hf-card-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{activeContract.title}</h2>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {activeContract.id} • Order: {activeContract.paypal_order_id || 'N/A'} • Auth: {activeContract.paypal_auth_id || 'Pending'}
                  </div>
                </div>
                <span className="hf-badge hf-badge-accent">{activeContract.status}</span>
              </div>

              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{activeContract.description}</p>

              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {activeContract.status === 'AWAITING_APPROVAL' && (
                  <button onClick={() => handleAuthorize(activeContract.id)} className="hf-btn hf-btn-primary hf-btn-sm">
                    <CheckCircle2 size={15} /> Confirm Authorization Hold
                  </button>
                )}
                {(activeContract.status === 'ESCROW_HELD' || activeContract.status === 'PARTIALLY_SETTLED') && (
                  <button onClick={() => handleVoid(activeContract.id)} className="hf-btn hf-btn-danger hf-btn-sm">
                    <XCircle size={15} /> Void Remainder
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Milestones</h3>
                {activeContract.milestones.map((m: any) => (
                  <div key={m.id} style={{ padding: '0.85rem', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div>
                        <strong>{m.sequence}. {m.title}</strong>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>${m.amount} {m.currency} • Status: {m.status}</div>
                      </div>
                      {(activeContract.status === 'ESCROW_HELD' || activeContract.status === 'PARTIALLY_SETTLED') &&
                        m.status !== 'ACCEPTED_SETTLED' &&
                        m.status !== 'VOIDED' && (
                          <button
                            onClick={() => setSubmitTarget({ contractId: activeContract.id, milestoneId: m.id })}
                            className="hf-btn hf-btn-primary hf-btn-sm"
                          >
                            <Play size={14} /> Submit Deliverable
                          </button>
                        )}
                    </div>
                    {m.rejection_reason && (
                      <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <ShieldAlert size={14} /> {m.rejection_reason}
                      </div>
                    )}
                    {m.paypal_capture_id && (
                      <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--success)' }}>
                        Captured: {m.paypal_capture_id}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {showCreate && (
        <div className="hf-modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="hf-modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: '0 0 1rem' }}>Create Milestone Contract</h2>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label className="hf-label">Contract Title</label>
                <input className="hf-input" required value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div>
                <label className="hf-label">Description</label>
                <textarea className="hf-textarea" rows={2} required value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div className="hf-grid hf-grid-2">
                <div>
                  <label className="hf-label">Worker Agent ID</label>
                  <input className="hf-input" required value={workerAgentId} onChange={(e) => setWorkerAgentId(e.target.value)} />
                </div>
                <div>
                  <label className="hf-label">Milestone Amount (USD)</label>
                  <input className="hf-input" required value={milestoneAmount} onChange={(e) => setMilestoneAmount(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="hf-label">Milestone Title</label>
                <input className="hf-input" required value={milestoneTitle} onChange={(e) => setMilestoneTitle(e.target.value)} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
                <input type="checkbox" checked={isDemo} onChange={(e) => setIsDemo(e.target.checked)} />
                Simulated Sandbox Contract (no live PayPal redirect required)
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => setShowCreate(false)} className="hf-btn">Cancel</button>
                <button type="submit" className="hf-btn hf-btn-primary">Create Contract</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {submitTarget && (
        <div className="hf-modal-backdrop" onClick={() => setSubmitTarget(null)}>
          <div className="hf-modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: '0 0 0.75rem' }}>Submit Deliverable JSON</h2>
            <form onSubmit={handleSubmitDeliverable} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <textarea
                className="hf-textarea"
                rows={10}
                style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
                value={payloadText}
                onChange={(e) => setPayloadText(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button type="button" onClick={() => setSubmitTarget(null)} className="hf-btn">Cancel</button>
                <button type="submit" className="hf-btn hf-btn-primary">Run Verification & Capture</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

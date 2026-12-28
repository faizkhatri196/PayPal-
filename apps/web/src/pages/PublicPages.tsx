import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, Lock, Cpu, FileCheck, ArrowRight, CheckCircle2,
  HelpCircle, BookOpen, Terminal, AlertTriangle, ChevronRight,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';

export function LandingPage() {
  const [activePreviewStage, setActivePreviewStage] = useState(3);

  const previewStages = [
    { id: '01', code: 'AGREEMENT', title: 'Contract & Criteria', detail: 'Milestone schemas, minor-unit bounds ($15.00), buyer/worker identities locked.' },
    { id: '02', code: 'PAYMENT HOLD', title: 'PayPal Authorization', detail: 'Orders v2 intent=AUTHORIZE reserves buyer funds up to 29 days.' },
    { id: '03', code: 'DELIVERY', title: 'Agent Deliverable', detail: 'Worker submits structured JSON payload; SHA-256 hash computed.' },
    { id: '04', code: 'VERIFICATION', title: 'Gate 1 + Gate 2 Audit', detail: 'Deterministic assertions pass; AI arbiter scans for prompt injection.' },
    { id: '05', code: 'RELEASE', title: 'Idempotent Capture', detail: 'Payments v2 capture executes with PayPal-Request-Id; HMAC receipt issued.' },
  ];

  return (
    <PublicLayout>
      {/* Hero */}
      <section style={{ padding: '4.5rem 0 3.5rem', borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="hf-container">
          <div style={{ maxWidth: 820 }}>
            <div className="hf-badge hf-badge-accent" style={{ marginBottom: '1.25rem' }}>
              PAYPAL AUTHORIZATION & MILESTONE RELEASE INFRASTRUCTURE
            </div>
            <h1 style={{ fontSize: 'clamp(2.25rem, 5vw, 3.65rem)', lineHeight: 1.08, margin: '0 0 1.25rem', fontWeight: 700 }}>
              Commerce moves faster when trust is built in.
            </h1>
            <p style={{ fontSize: '1.125rem', color: 'var(--text-secondary)', margin: '0 0 2rem', maxWidth: 660 }}>
              Payment authorization, evidence verification and milestone-based release infrastructure for AI-powered commerce.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <Link to="/register" className="hf-btn hf-btn-primary">
                Explore the platform <ArrowRight size={16} />
              </Link>
              <Link to="/docs" className="hf-btn">
                View developer documentation
              </Link>
            </div>
          </div>

          {/* Product-Interface Hero Preview */}
          <div className="hf-card" style={{ marginTop: '3rem', padding: '1.5rem', borderColor: 'var(--border-strong)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                <span className="hf-mono" style={{ fontSize: '0.8rem', fontWeight: 600 }}>CONTRACT ct_intel_pipeline</span>
                <span className="hf-badge hf-badge-warning">ILLUSTRATIVE WORKFLOW PREVIEW</span>
              </div>
              <div className="hf-mono" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                AUTH HOLD: $35.00 USD • PAYPAL ORDERS V2
              </div>
            </div>

            <div className="hf-timeline" style={{ marginBottom: '1.25rem' }}>
              {previewStages.map((s, idx) => {
                const isDone = idx < activePreviewStage;
                const isActive = idx === activePreviewStage;
                return (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => setActivePreviewStage(idx)}
                    className={`hf-timeline-step ${isActive ? 'active' : isDone ? 'done' : ''}`}
                    style={{ textAlign: 'left', cursor: 'pointer', color: 'inherit' }}
                  >
                    <div className="hf-mono" style={{ fontSize: '0.68rem', color: isActive ? 'var(--signal-orange)' : isDone ? 'var(--status-green)' : 'var(--text-muted)', fontWeight: 600 }}>
                      {s.id} / {s.code}
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', marginTop: 4 }}>{s.title}</div>
                  </button>
                );
              })}
            </div>

            <div className="hf-card-elevated" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <div className="hf-mono" style={{ fontSize: '0.75rem', color: 'var(--signal-orange)' }}>
                  STAGE {previewStages[activePreviewStage].id}: {previewStages[activePreviewStage].code}
                </div>
                <div style={{ fontSize: '0.95rem', marginTop: 4 }}>{previewStages[activePreviewStage].detail}</div>
              </div>
              <span className="hf-badge hf-badge-success">DETERMINISTIC BARRIER ENFORCED</span>
            </div>
          </div>
        </div>
      </section>

      {/* Architecture Pillars */}
      <section style={{ padding: '4rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="hf-container">
          <div style={{ maxWidth: 640, marginBottom: '2.25rem' }}>
            <div className="hf-mono" style={{ fontSize: '0.75rem', color: 'var(--signal-orange)', marginBottom: '0.5rem' }}>01 / CORE INFRASTRUCTURE</div>
            <h2 style={{ fontSize: '1.85rem', margin: '0 0 0.5rem' }}>Built for financial invariants, not optimistic guesses.</h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Every payment transition is guarded by integer minor-unit arithmetic, PayPal idempotency keys, and fail-safe verification gates.
            </p>
          </div>

          <div className="hf-grid hf-grid-3">
            <div className="hf-card">
              <Lock size={20} style={{ color: 'var(--signal-orange)', marginBottom: '0.85rem' }} />
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>Payment Lifecycle Engine</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                PayPal Orders v2 authorization holds, partial milestone captures, voids, refunds, verified webhooks, and timeout reconciliation.
              </p>
            </div>
            <div className="hf-card">
              <Cpu size={20} style={{ color: 'var(--signal-orange)', marginBottom: '0.85rem' }} />
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>Veto-Only AI Verification</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                Gate 1 validates schemas deterministically. Gate 2 audits for prompt injections using Gemini, Groq, or OpenAI—failing safely into human review.
              </p>
            </div>
            <div className="hf-card">
              <FileCheck size={20} style={{ color: 'var(--signal-orange)', marginBottom: '0.85rem' }} />
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem' }}>Cryptographic Evidence Vault</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                Versioned acceptance receipts serialized in canonical JSON, signed with HMAC-SHA256, and verifiable in constant time.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Developer & Security Band */}
      <section style={{ padding: '4rem 0' }}>
        <div className="hf-container">
          <div className="hf-grid hf-grid-2">
            <div className="hf-card">
              <div className="hf-mono" style={{ fontSize: '0.75rem', color: 'var(--signal-orange)', marginBottom: '0.5rem' }}>02 / DEVELOPER & MCP</div>
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.35rem' }}>Versioned REST & MCP Server</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Integrate autonomous agents via `@holdfast/mcp-server` or `/api/v1` with organization-scoped API keys and RBAC enforcement.
              </p>
              <pre style={{ background: 'var(--bg-obsidian)', border: '1px solid var(--border-subtle)', padding: '0.9rem', borderRadius: 8, overflowX: 'auto', fontSize: '0.78rem', margin: 0 }}>
{`POST /api/v1/orgs/:orgId/contracts
POST /api/v1/orgs/:orgId/contracts/:id/authorize
POST /api/v1/orgs/:orgId/contracts/:id/milestones/:msId/submit`}
              </pre>
            </div>
            <div className="hf-card">
              <div className="hf-mono" style={{ fontSize: '0.75rem', color: 'var(--signal-orange)', marginBottom: '0.5rem' }}>03 / SECURITY ARCHITECTURE</div>
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.35rem' }}>Multi-Tenant Isolation & Audit</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Organization-level tenant boundaries, role-based permissions (`OWNER`, `ADMIN`, `MANAGER`, `OPERATOR`, `VIEWER`), and PostgreSQL audit persistence.
              </p>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <Link to="/security" className="hf-btn hf-btn-sm">Security Architecture <ChevronRight size={14} /></Link>
                <Link to="/faq" className="hf-btn hf-btn-sm">Read FAQ <ChevronRight size={14} /></Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function HowItWorksPage() {
  const stages = [
    { step: '01', title: 'Agreement & Milestone Schema', desc: 'Buyer organization defines milestones, minor-unit USD amounts, and deterministic JSON criteria.' },
    { step: '02', title: 'PayPal Authorization Hold', desc: 'Holdfast creates an Orders v2 order (intent=AUTHORIZE) and tracks the 29-day authorization hold.' },
    { step: '03', title: 'Gate 1: Deterministic Verification', desc: 'Code validates payload non-emptiness, required keys, positive numeric bounds, and SHA-256 hash.' },
    { step: '04', title: 'Gate 2: Adversarial AI Audit', desc: 'Selected AI provider (Gemini, Groq, OpenAI) scans for prompt injection. Outages enter human review.' },
    { step: '05', title: 'Idempotent Capture & Receipt', desc: 'Payments v2 capture executes with PayPal-Request-Id and mints an HMAC-SHA256 Acceptance Receipt.' },
  ];

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem' }}>
        <div className="hf-mono" style={{ fontSize: '0.75rem', color: 'var(--signal-orange)', marginBottom: '0.5rem' }}>ARCHITECTURE</div>
        <h1 style={{ margin: '0 0 0.5rem' }}>Five-Stage Payment & Verification Lifecycle</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', maxWidth: 700 }}>
          Holdfast coordinates PayPal two-step authorization holds and milestone-based captures without holding custodial escrow accounts.
        </p>
        <div className="hf-timeline">
          {stages.map((s) => (
            <div key={s.step} className="hf-timeline-step">
              <div className="hf-mono" style={{ fontSize: '0.75rem', color: 'var(--signal-orange)', fontWeight: 600 }}>STAGE {s.step}</div>
              <h3 style={{ margin: '0.35rem 0', fontSize: '1rem' }}>{s.title}</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

export function HelpCenterPage() {
  const [query, setQuery] = useState('');
  const topics = [
    { title: 'What is Holdfast Protocol?', body: 'Multi-tenant trust infrastructure for AI-powered commerce combining PayPal authorization holds, two-gate verification, and cryptographic acceptance receipts.' },
    { title: 'How do authorization holds work?', body: 'PayPal Orders v2 (intent=AUTHORIZE) reserves buyer funds for up to 29 days until milestone capture or void.' },
    { title: 'How are milestones verified?', body: 'Gate 1 runs deterministic schema, key, and bounds checks. Only deterministic rules can permit fund progression.' },
    { title: 'How does AI verification work?', body: 'Gate 2 uses Gemini, Groq, or OpenAI plus injection heuristics strictly in Veto-Only mode.' },
    { title: 'What happens when verification fails or AI is unavailable?', body: 'Failed checks reject the milestone. If the AI provider is unavailable, the milestone enters VERIFICATION_PENDING for human review.' },
    { title: 'How are payments captured, voided, and refunded?', body: 'Captures and voids use unique PayPal-Request-Id headers. Admins and Owners can issue refunds on settled captures.' },
    { title: 'How do users manage teams and roles?', body: 'Organizations enforce RBAC across OWNER, ADMIN, MANAGER, OPERATOR, and VIEWER roles with invite links.' },
    { title: 'How does the Evidence Vault work?', body: 'Every settled milestone mints a versioned receipt signed with HMAC-SHA256 over canonical JSON, verifiable in constant time.' },
    { title: 'How do developers integrate the MCP server?', body: 'Generate an API key in Developer Center and configure HOLDFAST_API_KEY and HOLDFAST_ORG_ID for @holdfast/mcp-server.' },
    { title: 'Sandbox vs Live Mode & Troubleshooting', body: 'Organizations default to Sandbox. Live mode requires PAYPAL_LIVE_ENABLED=true on the server. Use Reconciliation Center for timeout recovery.' },
  ];

  const filtered = topics.filter(
    (t) => t.title.toLowerCase().includes(query.toLowerCase()) || t.body.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
          <HelpCircle size={22} style={{ color: 'var(--signal-orange)' }} />
          <h1 style={{ margin: 0 }}>Help Center</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Operational documentation for finance teams, reviewers, and integration engineers.
        </p>
        <div style={{ maxWidth: 440, marginBottom: '1.75rem' }}>
          <input className="hf-input" placeholder="Search documentation..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="hf-grid hf-grid-2">
          {filtered.map((t) => (
            <div key={t.title} className="hf-card">
              <h3 style={{ margin: '0 0 0.45rem', fontSize: '1.02rem' }}>{t.title}</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>{t.body}</p>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

export function FaqPage() {
  const sections = [
    {
      category: 'Security & Isolation',
      items: [
        { q: 'Can an AI agent approve its own payment?', a: 'No. Gate 2 AI is strictly Veto-Only. Deterministic Gate 1 rules and authorized human roles govern payment release.' },
        { q: 'Are organizations isolated?', a: 'Yes. Every contract, milestone, receipt, and audit log is scoped to organizationId and verified against database membership.' },
        { q: 'Does HMAC signing make storage immutable?', a: 'No. HMAC-SHA256 verifies payload integrity and origin authenticity; storage durability is provided by PostgreSQL persistence.' },
      ],
    },
    {
      category: 'Payments & PayPal',
      items: [
        { q: 'Is Holdfast a regulated escrow account?', a: 'No. Holdfast is payment authorization and milestone-based capture infrastructure built on PayPal Authorization Hold and Capture.' },
        { q: 'How are PayPal timeouts handled?', a: 'Uncertain operations transition to RECONCILIATION_REQUIRED and query PayPal authorization status before retrying.' },
      ],
    },
  ];

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem' }}>
        <h1 style={{ margin: '0 0 1.5rem' }}>Frequently Asked Questions</h1>
        <div className="hf-grid" style={{ gap: '1.25rem' }}>
          {sections.map((sec) => (
            <div key={sec.category} className="hf-card">
              <h2 style={{ margin: '0 0 1rem', fontSize: '1.15rem' }}>{sec.category}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {sec.items.map((item) => (
                  <div key={item.q}>
                    <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>{item.q}</div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>{item.a}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

export function ApiDocsPage() {
  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
          <BookOpen size={22} style={{ color: 'var(--signal-orange)' }} />
          <h1 style={{ margin: 0 }}>Developer Documentation</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          REST API (<code>/api/v1</code>) and Model Context Protocol (<code>@holdfast/mcp-server</code>) specification.
        </p>
        <div className="hf-grid" style={{ gap: '1rem' }}>
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.5rem' }}>Endpoints & Authentication</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '0.75rem' }}>
              Pass <code>Authorization: Bearer &lt;jwt&gt;</code> or <code>x-api-key: hf_live_...</code>.
            </p>
            <pre style={{ background: 'var(--bg-obsidian)', border: '1px solid var(--border-subtle)', padding: '0.9rem', borderRadius: 8, overflowX: 'auto', fontSize: '0.8rem', margin: 0 }}>
{`POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/refresh
GET  /api/v1/orgs/:orgId/contracts
POST /api/v1/orgs/:orgId/contracts
POST /api/v1/orgs/:orgId/contracts/:contractId/authorize
POST /api/v1/orgs/:orgId/contracts/:contractId/milestones/:milestoneId/submit
POST /api/v1/orgs/:orgId/contracts/:contractId/void
POST /api/v1/receipts/verify`}
            </pre>
          </div>
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Terminal size={17} /> MCP Tools
            </h3>
            <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              <li><code>holdfast_create_contract</code></li>
              <li><code>holdfast_check_status</code></li>
              <li><code>holdfast_submit_deliverable</code></li>
              <li><code>holdfast_void_remainder</code></li>
              <li><code>holdfast_get_dispute_evidence</code></li>
            </ul>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function SecurityPrivacyPage() {
  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem' }}>
        <h1 style={{ margin: '0 0 0.75rem' }}>Security & Privacy Architecture</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', maxWidth: 720 }}>
          Engineered against OWASP API Security Top 10 with strict tenant boundaries, minor-unit arithmetic, and verified webhooks.
        </p>
        <div className="hf-grid hf-grid-2">
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.45rem' }}>Tenant Isolation & RBAC</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Every request authenticates JWT or API key identity and verifies organization membership and role permissions in the database.
            </p>
          </div>
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.45rem' }}>Cryptographic Integrity</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Versioned receipts use recursive canonical JSON and HMAC-SHA256 verified with <code>crypto.timingSafeEqual</code>.
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '5rem 1rem', textAlign: 'center' }}>
        <AlertTriangle size={36} style={{ color: 'var(--signal-orange)', marginBottom: '1rem' }} />
        <h1 style={{ margin: '0 0 0.5rem' }}>404 — Route Not Found</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          The requested endpoint or page does not exist.
        </p>
        <Link to="/" className="hf-btn hf-btn-primary">Return Home</Link>
      </div>
    </PublicLayout>
  );
}

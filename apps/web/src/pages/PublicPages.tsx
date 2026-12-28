import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Lock, FileCheck, ArrowRight, CheckCircle2, HelpCircle,
  BookOpen, Terminal, AlertTriangle, RefreshCw, ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';

export function LandingPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section style={{ padding: '4.5rem 0 4rem', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="hf-container">
          <div className="hf-grid hf-grid-asymmetric" style={{ alignItems: 'center', gap: '2.5rem' }}>
            <div>
              <div className="hf-mono" style={{ fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.08em', color: 'var(--accent)', marginBottom: '0.85rem' }}>
                PAYMENTS INFRASTRUCTURE
              </div>
              <h1 style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.35rem)', lineHeight: 1.08, margin: '0 0 1.15rem', fontWeight: 800 }}>
                Move money with confidence.
              </h1>
              <p style={{ fontSize: '1.1rem', color: 'var(--text-secondary)', margin: '0 0 2rem', maxWidth: 540 }}>
                One reliable platform for payment authorization, transaction control and settlement workflows.
              </p>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <Link to="/register" className="hf-btn hf-btn-primary">
                  Get started →
                </Link>
                <Link to="/docs" className="hf-btn">
                  Documentation
                </Link>
              </div>
            </div>

            {/* Conceptual Payment Overview Card */}
            <div className="hf-card" style={{ padding: '1.5rem', borderColor: 'var(--border-strong)', boxShadow: 'var(--shadow-md)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <span className="hf-mono" style={{ fontSize: '0.74rem', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
                  PAYMENT OVERVIEW
                </span>
                <span className="hf-badge hf-badge-success">Operational</span>
              </div>

              <div className="hf-mono" style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.15 }}>
                ₹12,48,500.00
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 4, marginBottom: '1.25rem' }}>
                Illustrative transaction volume
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.75rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Authorized</div>
                  <div className="hf-mono" style={{ fontWeight: 700, fontSize: '0.95rem', marginTop: 2 }}>₹8,25,000</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Captured</div>
                  <div className="hf-mono" style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--emerald)', marginTop: 2 }}>₹3,80,000</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Under review</div>
                  <div className="hf-mono" style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--amber)', marginTop: 2 }}>₹43,500</div>
                </div>
              </div>

              <div style={{ marginTop: '1.1rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-subtle)', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Conceptual visual direction — figures are illustrative.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Payment Capabilities */}
      <section style={{ padding: '4rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="hf-container">
          <div style={{ maxWidth: 640, marginBottom: '2.25rem' }}>
            <h2 style={{ fontSize: '1.75rem', margin: '0 0 0.5rem' }}>Payment infrastructure built for confident commerce.</h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Control every stage from buyer authorization hold through partial milestone capture, reconciliation, and dispute-ready proof.
            </p>
          </div>

          <div className="hf-grid hf-grid-3">
            <div className="hf-card">
              <Lock size={20} style={{ color: 'var(--accent)', marginBottom: '0.75rem' }} />
              <h3 style={{ margin: '0 0 0.45rem', fontSize: '1.05rem' }}>Authorization & Capture</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Reserve buyer funds with PayPal Orders v2 authorization holds, execute partial or full captures, void uncaptured balances, and issue refunds.
              </p>
            </div>
            <div className="hf-card">
              <RefreshCw size={20} style={{ color: 'var(--accent)', marginBottom: '0.75rem' }} />
              <h3 style={{ margin: '0 0 0.45rem', fontSize: '1.05rem' }}>Idempotency & Reconciliation</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Minor-unit integer arithmetic, PayPal-Request-Id idempotency, verified webhooks, and live authorization reconciliation on network timeouts.
              </p>
            </div>
            <div className="hf-card">
              <FileCheck size={20} style={{ color: 'var(--accent)', marginBottom: '0.75rem' }} />
              <h3 style={{ margin: '0 0 0.45rem', fontSize: '1.05rem' }}>Verification & Settlement Proof</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Deterministic delivery checks backed by automated security screening and HMAC-SHA256 signed acceptance receipts for dispute resolution.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow & Developer Section */}
      <section style={{ padding: '4rem 0' }}>
        <div className="hf-container">
          <div className="hf-grid hf-grid-2">
            <div className="hf-card">
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.2rem' }}>Authorization & Settlement Workflow</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '1rem' }}>
                Each transaction moves through explicit, auditable states from agreement to final capture.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem' }}>
                <div><strong>1. Authorize:</strong> Create PayPal order with <code>intent=AUTHORIZE</code> (29-day hold).</div>
                <div><strong>2. Verify:</strong> Validate milestone deliverables against deterministic policy rules.</div>
                <div><strong>3. Capture:</strong> Settle approved tranches idempotently and mint signed receipts.</div>
                <div><strong>4. Reconcile:</strong> Verify live PayPal state and handle voids or refunds cleanly.</div>
              </div>
            </div>

            <div className="hf-card">
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.2rem' }}>Developer Integration</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '1rem' }}>
                Connect your backend or autonomous workflows via versioned REST endpoints, signed webhooks, and the Holdfast MCP server.
              </p>
              <pre style={{ background: 'var(--bg-subtle)', padding: '0.85rem', borderRadius: 6, overflowX: 'auto', fontSize: '0.78rem', margin: '0 0 1rem' }}>
{`POST /api/v1/orgs/:orgId/contracts
POST /api/v1/orgs/:orgId/contracts/:id/authorize
POST /api/v1/orgs/:orgId/contracts/:id/milestones/:msId/submit`}
              </pre>
              <Link to="/docs" className="hf-btn hf-btn-sm">Read API Documentation <ArrowRight size={14} /></Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function HowItWorksPage() {
  const stages = [
    { step: '01', title: 'Agreement & Schedule', desc: 'Define payment amount, currency, counterparties, and milestone release criteria.' },
    { step: '02', title: 'Authorization Hold', desc: 'Buyer approves PayPal Orders v2 authorization, reserving funds up to 29 days.' },
    { step: '03', title: 'Delivery & Policy Check', desc: 'Submitted deliverables undergo deterministic schema and bounds verification.' },
    { step: '04', title: 'Security Screening', desc: 'Automated risk checks flag anomalies or route uncertain items to manual review.' },
    { step: '05', title: 'Capture & Receipt', desc: 'Payments v2 capture executes idempotently and issues an HMAC-SHA256 receipt.' },
  ];

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem' }}>
        <h1 style={{ margin: '0 0 0.5rem' }}>Authorization & Capture Workflow</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', maxWidth: 680 }}>
          Holdfast coordinates PayPal two-step authorization holds and milestone-based captures without holding custodial escrow accounts.
        </p>
        <div className="hf-timeline">
          {stages.map((s) => (
            <div key={s.step} className="hf-timeline-step">
              <div className="hf-mono" style={{ fontSize: '0.74rem', color: 'var(--accent)', fontWeight: 600 }}>STEP {s.step}</div>
              <h3 style={{ margin: '0.35rem 0', fontSize: '0.98rem' }}>{s.title}</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.84rem' }}>{s.desc}</p>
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
    { title: 'What is Holdfast?', body: 'Holdfast is payment gateway and transaction control infrastructure for authorization holds, milestone-based captures, and verifiable settlement receipts.' },
    { title: 'How do authorization holds work?', body: 'PayPal Orders v2 (intent=AUTHORIZE) reserves buyer funds for up to 29 days until milestone capture or void.' },
    { title: 'How are milestones verified?', body: 'Deterministic rules check payload schemas, required keys, and numeric bounds before any capture is permitted.' },
    { title: 'How does automated security screening work?', body: 'Supporting verification checks inspect deliverables for anomalies and prompt injection, routing uncertain cases to human review.' },
    { title: 'What happens when verification fails or is unavailable?', body: 'Failed checks reject the milestone without moving funds. Provider unavailability enters VERIFICATION_PENDING for manual approval.' },
    { title: 'How are captures, voids, and refunds handled?', body: 'Captures and voids use unique PayPal-Request-Id headers. Admins and Owners can issue refunds on settled captures.' },
    { title: 'How do teams and permissions work?', body: 'Organizations enforce role-based access control across OWNER, ADMIN, MANAGER, OPERATOR, and VIEWER roles.' },
    { title: 'How does the Evidence Vault work?', body: 'Every settled milestone mints a versioned receipt signed with HMAC-SHA256 over canonical JSON, verifiable in constant time.' },
    { title: 'Developer API & MCP integration', body: 'Generate an organization API key in Developer Credentials and use /api/v1 or @holdfast/mcp-server.' },
    { title: 'Sandbox vs Live Mode & Reconciliation', body: 'Accounts default to Sandbox. Live mode requires explicit server configuration. Use Reconciliation Center for timeout recovery.' },
  ];

  const filtered = topics.filter(
    (t) => t.title.toLowerCase().includes(query.toLowerCase()) || t.body.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '3rem 1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
          <HelpCircle size={22} style={{ color: 'var(--accent)' }} />
          <h1 style={{ margin: 0 }}>Help Center</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Guides for finance teams, reviewers, and developers using Holdfast.
        </p>
        <div style={{ maxWidth: 440, marginBottom: '1.75rem' }}>
          <input className="hf-input" placeholder="Search help topics..." value={query} onChange={(e) => setQuery(e.target.value)} />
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
      category: 'Payments & PayPal',
      items: [
        { q: 'Is Holdfast a legally regulated escrow account?', a: 'No. Holdfast uses PayPal two-step Authorization Hold and Capture. It reserves funds up to 29 days and does not hold custodial trust accounts.' },
        { q: 'How are PayPal timeouts handled?', a: 'Uncertain operations enter RECONCILIATION_REQUIRED and query PayPal authorization status before retrying.' },
      ],
    },
    {
      category: 'Security & Isolation',
      items: [
        { q: 'Are organizations isolated from each other?', a: 'Yes. Every payment, contract, receipt, and audit log is scoped to organizationId and verified against database membership.' },
        { q: 'Can automated verification release funds on its own?', a: 'No. Deterministic policy rules and authorized human roles govern payment capture.' },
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
          <BookOpen size={22} style={{ color: 'var(--accent)' }} />
          <h1 style={{ margin: 0 }}>Developer Documentation</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          REST API (<code>/api/v1</code>) and Model Context Protocol (<code>@holdfast/mcp-server</code>) reference.
        </p>
        <div className="hf-grid" style={{ gap: '1rem' }}>
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.5rem' }}>Authentication & Endpoints</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '0.75rem' }}>
              Authenticate with <code>Authorization: Bearer &lt;jwt&gt;</code> or <code>x-api-key: hf_live_...</code>.
            </p>
            <pre style={{ background: 'var(--bg-subtle)', padding: '0.9rem', borderRadius: 8, overflowX: 'auto', fontSize: '0.8rem', margin: 0 }}>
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
          <ShieldCheck size={22} style={{ color: 'var(--accent)' }} />
          <h1 style={{ margin: 0 }}>Security & Reliability</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', maxWidth: 720 }}>
          Built around OWASP API Security Top 10, minor-unit financial arithmetic, verified PayPal webhooks, and strict tenant isolation.
        </p>
        <div className="hf-grid hf-grid-2">
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.45rem' }}>Tenant Isolation & RBAC</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Every request verifies JWT or API key identity and checks live organization membership and role permissions in PostgreSQL.
            </p>
          </div>
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.45rem' }}>Cryptographic Receipts</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Versioned acceptance receipts use canonical JSON and HMAC-SHA256 verified with <code>crypto.timingSafeEqual</code>.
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
        <AlertTriangle size={36} style={{ color: 'var(--amber)', marginBottom: '1rem' }} />
        <h1 style={{ margin: '0 0 0.5rem' }}>404 — Page Not Found</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          The requested page does not exist or has moved.
        </p>
        <Link to="/" className="hf-btn hf-btn-primary">Return Home</Link>
      </div>
    </PublicLayout>
  );
}

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, Cpu, FileCheck, ArrowRight, CheckCircle2, HelpCircle, BookOpen, Terminal, AlertTriangle } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';

export function LandingPage() {
  return (
    <PublicLayout>
      <section style={{ padding: '4rem 0 3rem', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-surface)' }}>
        <div className="hf-container">
          <div style={{ maxWidth: 780 }}>
            <span className="hf-badge hf-badge-accent" style={{ marginBottom: '1rem' }}>
              Holdfast Protocol 2.0 • PayPal Authorization & Milestone Capture
            </span>
            <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3.1rem)', lineHeight: 1.15, margin: '0 0 1.25rem', fontWeight: 800 }}>
              Trust Infrastructure for AI-Powered Commerce
            </h1>
            <p style={{ fontSize: '1.125rem', color: 'var(--text-secondary)', margin: '0 0 2rem', maxWidth: 660 }}>
              Authorize buyer funds on PayPal, verify AI agent deliverables through deterministic schema assertions and adversarial security checks, and capture milestone tranches with HMAC-SHA256 signed acceptance receipts.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <Link to="/register" className="hf-btn hf-btn-primary">
                Create Workspace <ArrowRight size={16} />
              </Link>
              <Link to="/how-it-works" className="hf-btn">
                How It Works
              </Link>
              <Link to="/docs" className="hf-btn">
                API & MCP Docs
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section style={{ padding: '3rem 0' }}>
        <div className="hf-container">
          <div className="hf-grid hf-grid-3">
            <div className="hf-card">
              <Lock size={24} style={{ color: 'var(--accent)', marginBottom: '0.75rem' }} />
              <h3 style={{ margin: '0 0 0.5rem' }}>Idempotent PayPal Lifecycle</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.925rem' }}>
                Orders v2 authorization holds, partial milestone captures, voids, refunds, verified webhooks, and automatic reconciliation using integer minor-unit arithmetic.
              </p>
            </div>
            <div className="hf-card">
              <Cpu size={24} style={{ color: 'var(--accent)', marginBottom: '0.75rem' }} />
              <h3 style={{ margin: '0 0 0.5rem' }}>Two-Gate Verification</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.925rem' }}>
                Gate 1 enforces deterministic schema and bounds checks. Gate 2 runs adversarial prompt-injection auditing (Gemini, Groq, OpenAI) that fails safely into human review.
              </p>
            </div>
            <div className="hf-card">
              <FileCheck size={24} style={{ color: 'var(--accent)', marginBottom: '0.75rem' }} />
              <h3 style={{ margin: '0 0 0.5rem' }}>Verifiable Evidence Vault</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.925rem' }}>
                Every settled milestone mints a versioned acceptance receipt signed with HMAC-SHA256 over canonical JSON and formatted for PayPal dispute resolution.
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function HowItWorksPage() {
  const stages = [
    { step: '1', title: 'Contract & PayPal Order Creation', desc: 'A buyer organization defines milestones, acceptance criteria, and minor-unit amounts. Holdfast creates a PayPal Orders v2 order with intent=AUTHORIZE.' },
    { step: '2', title: 'Buyer Authorization Hold', desc: 'The buyer approves the PayPal order. Holdfast authorizes the hold (up to 29 days) and tracks expiration alerts.' },
    { step: '3', title: 'Gate 1: Deterministic Verification', desc: 'When a worker agent submits a deliverable, Gate 1 validates JSON schema, required keys, positive numeric bounds, and computes a canonical SHA-256 hash.' },
    { step: '4', title: 'Gate 2: Adversarial AI Audit (Veto-Only)', desc: 'Gate 2 scans for prompt injections and fabricated data. If the AI provider is unavailable or uncertain, the milestone enters human review — never silent approval.' },
    { step: '5', title: 'Idempotent Capture & Acceptance Receipt', desc: 'Holdfast captures the milestone tranche using a unique PayPal-Request-Id and issues an HMAC-SHA256 signed acceptance receipt.' },
  ];

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '2.5rem 1rem' }}>
        <h1 style={{ margin: '0 0 0.5rem' }}>How Holdfast Protocol Works</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', maxWidth: 720 }}>
          Holdfast provides payment authorization and milestone-based capture infrastructure on top of PayPal Orders v2 and Payments v2.
        </p>
        <div className="hf-grid" style={{ gap: '1rem' }}>
          {stages.map((s) => (
            <div key={s.step} className="hf-card" style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
              <div className="hf-badge hf-badge-accent" style={{ fontSize: '0.9rem', padding: '0.4rem 0.75rem' }}>
                Stage {s.step}
              </div>
              <div>
                <h3 style={{ margin: '0 0 0.35rem' }}>{s.title}</h3>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>{s.desc}</p>
              </div>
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
    { title: 'What is Holdfast Protocol?', body: 'Holdfast is multi-tenant trust infrastructure for AI-powered commerce. It coordinates PayPal authorization holds, deterministic + AI deliverable verification, and cryptographic acceptance receipts.' },
    { title: 'How do authorization holds work?', body: 'Holdfast creates a PayPal order with intent=AUTHORIZE. Once approved by the buyer, funds are reserved on the buyer payment method for up to 29 days until captured or voided.' },
    { title: 'How are milestones verified?', body: 'Gate 1 runs deterministic checks (non-empty payload, required keys, positive prices, minimum item thresholds, SHA-256 hash). Only deterministic code can permit fund progression.' },
    { title: 'How does AI verification work?', body: 'Gate 2 uses your configured provider (Gemini, Groq, or OpenAI) plus regex heuristics to detect prompt injections and anomalies. AI operates strictly as a Veto-Only safeguard.' },
    { title: 'What happens when verification fails or AI is unavailable?', body: 'If Gate 1 fails or Gate 2 vetoes, the milestone is REJECTED and no funds move. If the AI provider is unavailable or times out, the milestone enters VERIFICATION_PENDING for human review.' },
    { title: 'How are payments captured, voided, and refunded?', body: 'Approved milestones trigger idempotent PayPal Payments v2 captures with a unique PayPal-Request-Id. Remaining holds can be voided, and settled captures can be refunded by Admins/Owners.' },
    { title: 'How do users manage teams and roles?', body: 'Owners and Admins can invite members with RBAC roles: OWNER, ADMIN, MANAGER, OPERATOR, and VIEWER. All sensitive resources enforce organization-level isolation.' },
    { title: 'How does the Evidence Vault work?', body: 'Each settled milestone generates a versioned receipt signed with HMAC-SHA256 over canonical JSON. Anyone can verify the signature independently using constant-time comparison.' },
    { title: 'How do developers integrate the MCP server?', body: 'Create an organization API key in Developer Center, set HOLDFAST_API_KEY and HOLDFAST_ORG_ID, and connect @holdfast/mcp-server to your AI agent client.' },
    { title: 'Troubleshooting & Sandbox vs Live Mode', body: 'Organizations default to PayPal Sandbox. Live mode requires explicit server-side PAYPAL_LIVE_ENABLED=true and live PayPal credentials. Use Reconciliation Center if a network timeout occurs.' },
  ];

  const filtered = topics.filter(
    (t) =>
      t.title.toLowerCase().includes(query.toLowerCase()) ||
      t.body.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '2.5rem 1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
          <HelpCircle size={24} style={{ color: 'var(--accent)' }} />
          <h1 style={{ margin: 0 }}>Help Center</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Guides for operators, managers, and developers integrating Holdfast Protocol 2.0.
        </p>
        <div style={{ maxWidth: 460, marginBottom: '1.5rem' }}>
          <input
            className="hf-input"
            placeholder="Search help topics..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="hf-grid hf-grid-2">
          {filtered.map((t) => (
            <div key={t.title} className="hf-card">
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>{t.title}</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.925rem' }}>{t.body}</p>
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
      category: 'Security FAQ',
      items: [
        { q: 'Can an AI agent approve its own payment?', a: 'No. Gate 2 AI is strictly Veto-Only. Only deterministic Gate 1 rules and authorized human roles (Manager/Admin/Owner) can trigger capture.' },
        { q: 'Are organizations isolated from each other?', a: 'Yes. Every contract, milestone, receipt, and audit log is scoped to an organizationId and verified against database membership on every request.' },
        { q: 'Does HMAC signing make storage immutable?', a: 'No. HMAC-SHA256 proves payload integrity and authenticity against server-managed keys; storage durability comes from PostgreSQL audit persistence.' },
      ],
    },
    {
      category: 'Payment FAQ',
      items: [
        { q: 'Is Holdfast a legally regulated escrow account?', a: 'No. Holdfast uses PayPal two-step Authorization Hold and Capture. It reserves funds up to 29 days and does not hold custodial trust accounts.' },
        { q: 'What happens if a PayPal capture request times out?', a: 'Holdfast marks the operation RECONCILIATION_REQUIRED instead of blindly retrying, and queries PayPal authorization status before any retry.' },
      ],
    },
    {
      category: 'Account FAQ',
      items: [
        { q: 'What roles are supported?', a: 'OWNER, ADMIN, MANAGER, OPERATOR, and VIEWER.' },
        { q: 'How do I switch between Sandbox and Live?', a: 'Organizations start in Sandbox. Admins/Owners can switch in Organization Settings once Live mode is enabled on the server.' },
      ],
    },
  ];

  return (
    <PublicLayout>
      <div className="hf-container" style={{ padding: '2.5rem 1rem' }}>
        <h1 style={{ margin: '0 0 1.5rem' }}>Frequently Asked Questions</h1>
        <div className="hf-grid" style={{ gap: '1.5rem' }}>
          {sections.map((sec) => (
            <div key={sec.category} className="hf-card">
              <h2 style={{ margin: '0 0 1rem', fontSize: '1.2rem' }}>{sec.category}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {sec.items.map((item) => (
                  <div key={item.q}>
                    <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{item.q}</div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.925rem' }}>{item.a}</div>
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
      <div className="hf-container" style={{ padding: '2.5rem 1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
          <BookOpen size={24} style={{ color: 'var(--accent)' }} />
          <h1 style={{ margin: 0 }}>API & MCP Documentation</h1>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          Versioned REST API (<code>/api/v1</code>) and Model Context Protocol (MCP) integration reference.
        </p>
        <div className="hf-grid" style={{ gap: '1rem' }}>
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.5rem' }}>Authentication</h3>
            <p style={{ color: 'var(--text-secondary)', margin: '0 0 0.75rem' }}>
              Authenticate with a user JWT (<code>Authorization: Bearer &lt;token&gt;</code>) or an organization API key (<code>x-api-key: hf_live_...</code>).
            </p>
            <pre style={{ background: 'var(--bg-subtle)', padding: '0.85rem', borderRadius: 8, overflowX: 'auto', fontSize: '0.82rem' }}>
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
              <Terminal size={18} /> MCP Server Tools
            </h3>
            <p style={{ color: 'var(--text-secondary)', margin: '0 0 0.75rem' }}>
              The <code>@holdfast/mcp-server</code> enforces the exact same API key permissions and RBAC checks as the web console.
            </p>
            <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'var(--text-secondary)' }}>
              <li><code>holdfast_create_contract</code> — Create milestone contract with PayPal authorization hold</li>
              <li><code>holdfast_check_status</code> — Inspect contract status, hold balance, and milestones</li>
              <li><code>holdfast_submit_deliverable</code> — Submit deliverable through Gate 1 + Gate 2 verification</li>
              <li><code>holdfast_void_remainder</code> — Void remaining uncaptured authorization hold</li>
              <li><code>holdfast_get_dispute_evidence</code> — Retrieve signed receipt and PayPal evidence packet</li>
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
      <div className="hf-container" style={{ padding: '2.5rem 1rem' }}>
        <h1 style={{ margin: '0 0 0.75rem' }}>Security & Privacy Architecture</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', maxWidth: 740 }}>
          Holdfast Protocol 2.0 is designed around OWASP API Security Top 10 principles, strict tenant isolation, and fail-safe financial controls.
        </p>
        <div className="hf-grid hf-grid-2">
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.5rem' }}>Access Control & Tenant Isolation</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.925rem' }}>
              Every protected endpoint verifies JWT or API key identity and checks live organization membership and RBAC permissions in the database. Untrusted user or role headers are never honored.
            </p>
          </div>
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.5rem' }}>Financial & Webhook Integrity</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.925rem' }}>
              All monetary calculations use integer minor units (cents). PayPal webhooks undergo signature verification and event-ID deduplication.
            </p>
          </div>
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.5rem' }}>Cryptographic Receipts</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.925rem' }}>
              Receipts are versioned, serialized in canonical JSON, and signed with HMAC-SHA256 using constant-time verification (<code>timingSafeEqual</code>) with key-ID rotation support.
            </p>
          </div>
          <div className="hf-card">
            <h3 style={{ margin: '0 0 0.5rem' }}>AI Safety Boundaries</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.925rem' }}>
              AI outages or low-confidence evaluations enter <code>UNAVAILABLE</code> / <code>REVIEW_REQUIRED</code> states requiring human approval—never silent payment capture.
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
      <div className="hf-container" style={{ padding: '4rem 1rem', textAlign: 'center' }}>
        <AlertTriangle size={40} style={{ color: 'var(--warning)', marginBottom: '1rem' }} />
        <h1 style={{ margin: '0 0 0.5rem' }}>404 — Page Not Found</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          The page you requested does not exist or has moved.
        </p>
        <Link to="/" className="hf-btn hf-btn-primary">Return Home</Link>
      </div>
    </PublicLayout>
  );
}

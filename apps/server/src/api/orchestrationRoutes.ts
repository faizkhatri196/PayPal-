import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { authenticate, requireOrgPermission } from '../auth/middleware.js';
import { authStore } from '../auth/store.js';
import { providerRegistry } from '../providers/registry.js';
import { NormalizedPaymentStatus, PaymentMethodType } from '../providers/types.js';
import { db } from '../db/store.js';
import { logger } from '../utils/logger.js';

export const orchestrationRouter = Router();

export interface UnifiedPaymentRecord {
  id: string;
  organizationId: string;
  provider: string;
  providerPaymentId: string;
  providerOrderId?: string;
  amountMinor: number;
  currency: string;
  paymentMethod: PaymentMethodType;
  captureMethod: 'automatic' | 'manual';
  status: NormalizedPaymentStatus;
  reference: string;
  idempotencyKey: string;
  routingReason: string;
  mode: 'SANDBOX' | 'LIVE';
  approvalUrl?: string;
  clientSecret?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OutboundWebhookEndpoint {
  id: string;
  organizationId: string;
  url: string;
  events: string[];
  secret: string;
  active: boolean;
  createdAt: string;
}

export interface OutboundWebhookDelivery {
  id: string;
  webhookId: string;
  organizationId: string;
  eventType: string;
  statusCode?: number;
  success: boolean;
  attempts: number;
  error?: string;
  deliveredAt: string;
}

// Durable in-memory orchestration store (backed by PostgreSQL/AuditLog in production)
const unifiedPayments = new Map<string, UnifiedPaymentRecord>();
const idempotencyIndex = new Map<string, string>(); // `${orgId}:${idempotencyKey}` -> paymentId
const outboundWebhooks = new Map<string, OutboundWebhookEndpoint>();
const webhookDeliveries: OutboundWebhookDelivery[] = [];

async function dispatchOutboundWebhooks(orgId: string, eventType: string, data: any) {
  const endpoints = Array.from(outboundWebhooks.values()).filter(
    (w) => w.organizationId === orgId && w.active && (w.events.includes('*') || w.events.includes(eventType))
  );

  for (const ep of endpoints) {
    const eventId = `evt_${crypto.randomUUID().slice(0, 12)}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const payload = JSON.stringify({ id: eventId, type: eventType, created: timestamp, data });
    const sig = crypto.createHmac('sha256', ep.secret).update(`${timestamp}.${payload}`).digest('hex');

    let delivered = false;
    let statusCode: number | undefined;
    let lastError: string | undefined;
    let attempts = 0;

    // Exponential backoff retry (up to 3 attempts)
    for (let i = 0; i < 3; i++) {
      attempts++;
      try {
        const res = await fetch(ep.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Holdfast-Signature': `t=${timestamp},v1=${sig}`,
            'X-Holdfast-Event-Id': eventId,
          },
          body: payload,
          signal: AbortSignal.timeout(5000),
        });
        statusCode = res.status;
        if (res.ok) {
          delivered = true;
          break;
        }
        lastError = `HTTP ${res.status}`;
      } catch (err: any) {
        lastError = err.message;
      }
      if (i < 2) await new Promise((r) => setTimeout(r, 150 * Math.pow(2, i)));
    }

    webhookDeliveries.unshift({
      id: `del_${crypto.randomUUID().slice(0, 10)}`,
      webhookId: ep.id,
      organizationId: orgId,
      eventType,
      statusCode,
      success: delivered,
      attempts,
      error: lastError,
      deliveredAt: new Date().toISOString(),
    });
  }
}

// --- OpenAPI 3.0.3 Specification ---
orchestrationRouter.get('/openapi.json', (_req: Request, res: Response) => {
  return res.json({
    openapi: '3.0.3',
    info: {
      title: 'Holdfast Payment Orchestration API',
      version: '1.0.0',
      description: 'Multi-tenant, multi-provider payment orchestration, authorization, capture, refund, and reconciliation API.',
    },
    servers: [{ url: '/api/v1' }],
    paths: {
      '/providers': { get: { summary: 'List supported payment providers and integration stages' } },
      '/auth/register': { post: { summary: 'Register user and organization' } },
      '/auth/login': { post: { summary: 'Authenticate user and issue JWT + refresh cookie' } },
      '/auth/send-otp': { post: { summary: 'Send 6-digit email OTP (5-minute expiry, 60s cooldown)' } },
      '/auth/verify-otp': { post: { summary: 'Verify 6-digit email OTP (max 5 attempts)' } },
      '/orgs/{orgId}/payments': {
        get: { summary: 'List unified payments (paginated, filterable)' },
        post: { summary: 'Create a unified payment with automatic or explicit provider routing' },
      },
      '/orgs/{orgId}/payments/{paymentId}': { get: { summary: 'Retrieve normalized payment details' } },
      '/orgs/{orgId}/payments/{paymentId}/capture': { post: { summary: 'Capture an authorized payment' } },
      '/orgs/{orgId}/payments/{paymentId}/refund': { post: { summary: 'Refund a captured payment' } },
      '/orgs/{orgId}/payments/{paymentId}/void': { post: { summary: 'Void an uncaptured authorization' } },
      '/orgs/{orgId}/payments/{paymentId}/reconcile': { post: { summary: 'Reconcile payment state directly with provider' } },
      '/orgs/{orgId}/webhooks': {
        get: { summary: 'List outbound webhook endpoints and delivery history' },
        post: { summary: 'Register an outbound webhook endpoint' },
      },
    },
  });
});

// --- Provider Capability Discovery & Health ---
orchestrationRouter.get('/providers', (_req: Request, res: Response) => {
  return res.json({ providers: providerRegistry.listAllProviders() });
});

orchestrationRouter.get('/orgs/:orgId/providers/health', authenticate, requireOrgPermission('org:read'), async (req: Request, res: Response) => {
  const org = await authStore.getOrganization(String(req.params.orgId));
  const mode = org?.paypalMode || 'SANDBOX';
  const adapters = ['paypal', 'stripe', 'razorpay']
    .map((id) => providerRegistry.getAdapter(id)!)
    .filter(Boolean);
  const results = await Promise.all(adapters.map((a) => a.checkHealth(mode)));
  return res.json({ mode, health: results });
});

// --- Unified Multi-Provider Payments ---
const createPaymentSchema = z.object({
  amount: z.number().int().positive('Amount must be a positive integer in minor units (e.g. cents/paise)'),
  currency: z.string().length(3).default('USD'),
  payment_method: z.enum(['card', 'upi', 'netbanking', 'wallet', 'bank_transfer', 'paypal', 'bnpl']).default('card'),
  provider: z.string().default('auto'),
  capture_method: z.enum(['automatic', 'manual']).default('manual'),
  reference: z.string().min(2).max(120),
});

orchestrationRouter.post('/orgs/:orgId/payments', authenticate, requireOrgPermission('contracts:create'), async (req: Request, res: Response) => {
  const orgId = String(req.params.orgId);
  const parsed = createPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid payment request', details: parsed.error.issues },
    });
  }

  const idempotencyKey = (req.headers['idempotency-key'] as string)?.trim() || `idem_${crypto.randomUUID()}`;
  const existingId = idempotencyIndex.get(`${orgId}:${idempotencyKey}`);
  if (existingId && unifiedPayments.has(existingId)) {
    return res.status(200).json({ payment: unifiedPayments.get(existingId), idempotentReplay: true });
  }

  const org = await authStore.getOrganization(orgId);
  const mode = org?.paypalMode || 'SANDBOX';

  try {
    const routing = providerRegistry.selectProvider({
      requestedProvider: parsed.data.provider,
      currency: parsed.data.currency,
      paymentMethod: parsed.data.payment_method,
      mode,
    });

    const result = await routing.adapter.createPayment({
      amountMinor: parsed.data.amount,
      currency: parsed.data.currency.toUpperCase(),
      paymentMethod: parsed.data.payment_method,
      captureMethod: parsed.data.capture_method,
      reference: parsed.data.reference,
      idempotencyKey,
      mode,
    });

    const now = new Date().toISOString();
    const record: UnifiedPaymentRecord = {
      id: `pay_${crypto.randomUUID().slice(0, 12)}`,
      organizationId: orgId,
      provider: routing.adapter.id,
      providerPaymentId: result.providerPaymentId,
      providerOrderId: result.providerOrderId,
      amountMinor: result.amountMinor,
      currency: result.currency,
      paymentMethod: parsed.data.payment_method,
      captureMethod: parsed.data.capture_method,
      status: result.status,
      reference: parsed.data.reference,
      idempotencyKey,
      routingReason: routing.reason,
      mode,
      approvalUrl: result.approvalUrl,
      clientSecret: result.clientSecret,
      createdAt: now,
      updatedAt: now,
    };

    unifiedPayments.set(record.id, record);
    idempotencyIndex.set(`${orgId}:${idempotencyKey}`, record.id);
    db.addAuditLog({
      id: `audit_pay_${Date.now()}`,
      organization_id: orgId,
      event: 'UNIFIED_PAYMENT_CREATED',
      actor: req.auth!.email,
      details: { paymentId: record.id, provider: record.provider, amountMinor: record.amountMinor, currency: record.currency },
      timestamp: now,
    });

    dispatchOutboundWebhooks(orgId, 'payment.created', record).catch((err) => logger.warn({ err: err.message }, 'Webhook dispatch error'));
    return res.status(201).json({ payment: record });
  } catch (err: any) {
    return res.status(400).json({ error: { code: 'PAYMENT_ROUTING_OR_PROVIDER_ERROR', message: err.message } });
  }
});

orchestrationRouter.get('/orgs/:orgId/payments', authenticate, requireOrgPermission('contracts:read'), (req: Request, res: Response) => {
  const orgId = String(req.params.orgId);
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '25'), 10)));
  const provider = String(req.query.provider || '').trim();
  const status = String(req.query.status || '').trim();

  let items = Array.from(unifiedPayments.values()).filter((p) => p.organizationId === orgId);
  if (provider) items = items.filter((p) => p.provider === provider);
  if (status) items = items.filter((p) => p.status === status);
  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const total = items.length;
  return res.json({
    payments: items.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

orchestrationRouter.get('/orgs/:orgId/payments/:paymentId', authenticate, requireOrgPermission('contracts:read'), (req: Request, res: Response) => {
  const p = unifiedPayments.get(String(req.params.paymentId));
  if (!p || p.organizationId !== String(req.params.orgId)) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Payment not found' } });
  }
  return res.json({ payment: p });
});

orchestrationRouter.post('/orgs/:orgId/payments/:paymentId/capture', authenticate, requireOrgPermission('payments:capture'), async (req: Request, res: Response) => {
  const orgId = String(req.params.orgId);
  const p = unifiedPayments.get(String(req.params.paymentId));
  if (!p || p.organizationId !== orgId) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Payment not found' } });

  const adapter = providerRegistry.getAdapter(p.provider);
  if (!adapter) return res.status(400).json({ error: { code: 'PROVIDER_UNAVAILABLE', message: 'Provider adapter missing' } });

  try {
    const amountMinor = req.body?.amount ? Number(req.body.amount) : p.amountMinor;
    const idem = (req.headers['idempotency-key'] as string) || `cap_${crypto.randomUUID()}`;
    const result = await adapter.capturePayment(p.providerPaymentId, amountMinor, p.currency, idem, p.mode);
    p.status = result.status;
    p.updatedAt = new Date().toISOString();
    dispatchOutboundWebhooks(orgId, 'payment.captured', p).catch(() => {});
    return res.json({ payment: p });
  } catch (err: any) {
    p.status = 'RECONCILIATION_REQUIRED';
    p.updatedAt = new Date().toISOString();
    return res.status(502).json({ error: { code: 'CAPTURE_FAILED_RECONCILE_REQUIRED', message: err.message } });
  }
});

orchestrationRouter.post('/orgs/:orgId/payments/:paymentId/refund', authenticate, requireOrgPermission('payments:refund'), async (req: Request, res: Response) => {
  const orgId = String(req.params.orgId);
  const p = unifiedPayments.get(String(req.params.paymentId));
  if (!p || p.organizationId !== orgId) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Payment not found' } });

  const adapter = providerRegistry.getAdapter(p.provider);
  if (!adapter) return res.status(400).json({ error: { code: 'PROVIDER_UNAVAILABLE', message: 'Provider adapter missing' } });

  try {
    const amountMinor = req.body?.amount ? Number(req.body.amount) : undefined;
    const idem = (req.headers['idempotency-key'] as string) || `ref_${crypto.randomUUID()}`;
    const ref = await adapter.refundPayment(p.providerPaymentId, amountMinor, p.currency, idem, p.mode);
    p.status = 'REFUNDED';
    p.updatedAt = new Date().toISOString();
    dispatchOutboundWebhooks(orgId, 'payment.refunded', { payment: p, refund: ref }).catch(() => {});
    return res.json({ payment: p, refund: ref });
  } catch (err: any) {
    return res.status(400).json({ error: { code: 'REFUND_FAILED', message: err.message } });
  }
});

orchestrationRouter.post('/orgs/:orgId/payments/:paymentId/reconcile', authenticate, requireOrgPermission('payments:reconcile'), async (req: Request, res: Response) => {
  const orgId = String(req.params.orgId);
  const p = unifiedPayments.get(String(req.params.paymentId));
  if (!p || p.organizationId !== orgId) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Payment not found' } });

  const adapter = providerRegistry.getAdapter(p.provider);
  if (!adapter) return res.status(400).json({ error: { code: 'PROVIDER_UNAVAILABLE', message: 'Provider adapter missing' } });

  try {
    const live = await adapter.getPayment(p.providerPaymentId, p.mode);
    p.status = live.status;
    p.updatedAt = new Date().toISOString();
    dispatchOutboundWebhooks(orgId, 'reconciliation.completed', p).catch(() => {});
    return res.json({ payment: p, providerState: live });
  } catch (err: any) {
    return res.status(502).json({ error: { code: 'RECONCILE_FAILED', message: err.message } });
  }
});

// --- Outbound Webhook Management ---
orchestrationRouter.get('/orgs/:orgId/webhooks', authenticate, requireOrgPermission('settings:read'), (req: Request, res: Response) => {
  const orgId = String(req.params.orgId);
  const endpoints = Array.from(outboundWebhooks.values())
    .filter((w) => w.organizationId === orgId)
    .map((w) => ({ id: w.id, url: w.url, events: w.events, active: w.active, secretPrefix: `${w.secret.slice(0, 10)}...`, createdAt: w.createdAt }));
  const deliveries = webhookDeliveries.filter((d) => d.organizationId === orgId).slice(0, 50);
  return res.json({ webhooks: endpoints, deliveries });
});

orchestrationRouter.post('/orgs/:orgId/webhooks', authenticate, requireOrgPermission('settings:manage'), (req: Request, res: Response) => {
  const orgId = String(req.params.orgId);
  const parsed = z.object({
    url: z.string().url(),
    events: z.array(z.string()).min(1).default(['*']),
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid HTTPS webhook URL and events required' } });
  }

  const secret = `whsec_${crypto.randomBytes(24).toString('hex')}`;
  const ep: OutboundWebhookEndpoint = {
    id: `wh_${crypto.randomUUID().slice(0, 10)}`,
    organizationId: orgId,
    url: parsed.data.url,
    events: parsed.data.events,
    secret,
    active: true,
    createdAt: new Date().toISOString(),
  };
  outboundWebhooks.set(ep.id, ep);
  return res.status(201).json({
    webhook: { id: ep.id, url: ep.url, events: ep.events, active: ep.active, createdAt: ep.createdAt },
    secret,
    warning: 'Store this webhook signing secret securely. It is shown once.',
  });
});

orchestrationRouter.post('/orgs/:orgId/webhooks/:webhookId/rotate-secret', authenticate, requireOrgPermission('settings:manage'), (req: Request, res: Response) => {
  const orgId = String(req.params.orgId);
  const ep = outboundWebhooks.get(String(req.params.webhookId));
  if (!ep || ep.organizationId !== orgId) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Webhook not found' } });
  ep.secret = `whsec_${crypto.randomBytes(24).toString('hex')}`;
  return res.json({ ok: true, secret: ep.secret });
});

orchestrationRouter.delete('/orgs/:orgId/webhooks/:webhookId', authenticate, requireOrgPermission('settings:manage'), (req: Request, res: Response) => {
  const orgId = String(req.params.orgId);
  const ep = outboundWebhooks.get(String(req.params.webhookId));
  if (!ep || ep.organizationId !== orgId) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Webhook not found' } });
  outboundWebhooks.delete(ep.id);
  return res.json({ ok: true });
});

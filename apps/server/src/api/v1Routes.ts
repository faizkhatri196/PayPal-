import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { db } from '../db/store.js';
import { orchestrator } from '../engine/orchestrator.js';
import { verifyReceiptSignature, formatDisputeEvidencePacket } from '../engine/receipt.js';
import { aiIntelligenceService } from '../ai/service.js';
import { AiProviderName } from '../ai/types.js';
import { paypal } from '../paypal/client.js';
import { authenticate, requireOrgPermission } from '../auth/middleware.js';
import { authStore } from '../auth/store.js';
import { logger } from '../utils/logger.js';

export const v1Router = Router();

// --- Real-time SSE clients per organization ---
const sseClients = new Map<string, Set<Response>>();

export function broadcastOrgEvent(orgId: string, event: string, data: any) {
  const clients = sseClients.get(orgId);
  if (!clients || clients.size === 0) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

v1Router.get('/orgs/:orgId/events', authenticate, requireOrgPermission('org:read'), (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const orgId = String(req.params.orgId);
  if (!sseClients.has(orgId)) sseClients.set(orgId, new Set());
  sseClients.get(orgId)!.add(res);

  res.write(`event: connected\ndata: ${JSON.stringify({ orgId, timestamp: new Date().toISOString() })}\n\n`);

  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.get(orgId)?.delete(res);
  });
});

// --- PayPal Webhook Handler (Verified + Idempotent) ---
v1Router.post('/webhooks/paypal', async (req: Request, res: Response) => {
  try {
    const event = req.body;
    const paypalEventId = event?.id as string | undefined;
    const eventType = event?.event_type as string | undefined;

    if (!paypalEventId || !eventType) {
      return res.status(400).json({ error: { code: 'INVALID_WEBHOOK', message: 'Missing PayPal event id or event_type' } });
    }

    // Duplicate-event protection
    if (db.hasWebhookEvent(paypalEventId)) {
      return res.status(200).json({ ok: true, status: 'DUPLICATE_IGNORED', eventId: paypalEventId });
    }

    // Verify PayPal webhook signature
    const verification = await paypal.verifyWebhookSignature(req.headers, event);
    if (!verification.verified) {
      logger.warn({ paypalEventId, eventType, reason: verification.reason }, 'Rejected unverified PayPal webhook');
      return res.status(401).json({
        error: { code: 'WEBHOOK_SIGNATURE_INVALID', message: verification.reason || 'Webhook signature verification failed' },
      });
    }

    const resourceId = event?.resource?.id;
    db.recordWebhookEvent({
      id: `wh_${crypto.randomUUID().slice(0, 10)}`,
      paypal_event_id: paypalEventId,
      event_type: eventType,
      resource_id: resourceId,
      verified: true,
      status: 'PROCESSED',
      payload: event,
      received_at: new Date().toISOString(),
    });

    // Reconcile matching contract if found
    if (resourceId) {
      const matchingContract = db.getAllContracts().find(
        (c) => c.paypal_order_id === resourceId || c.paypal_auth_id === resourceId
      );
      if (matchingContract) {
        if (eventType === 'PAYMENT.AUTHORIZATION.VOIDED') {
          db.updateContract(matchingContract.id, { status: 'VOIDED', operation_state: 'VOIDED' });
        } else if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
          db.updateContract(matchingContract.id, { operation_state: 'CAPTURED' });
        }
        if (matchingContract.organization_id) {
          broadcastOrgEvent(matchingContract.organization_id, 'webhook_processed', {
            contractId: matchingContract.id,
            eventType,
            paypalEventId,
          });
        }
      }
    }

    return res.status(200).json({ ok: true, status: 'PROCESSED', eventId: paypalEventId });
  } catch (err: any) {
    logger.error({ err: err.message }, 'Webhook processing error');
    return res.status(500).json({ error: { code: 'WEBHOOK_ERROR', message: err.message } });
  }
});

// --- Tenant-Isolated Contract Endpoints ---

const createContractSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(3).max(2000),
  buyer_agent_id: z.string().min(2).max(100),
  worker_agent_id: z.string().min(2).max(100),
  is_demo: z.boolean().optional().default(false),
  milestones: z.array(
    z.object({
      title: z.string().min(2).max(160),
      description: z.string().max(1000).optional().default(''),
      amount: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a positive decimal string'),
      criteria: z.object({
        schema_type: z.enum(['pricing_report', 'code_review', 'data_extraction', 'custom_json']),
        required_keys: z.array(z.string()).default([]),
        min_items: z.number().int().positive().optional(),
        max_latency_sec: z.number().int().positive().optional(),
      }),
    })
  ).min(1).max(20),
});

v1Router.get('/orgs/:orgId/contracts', authenticate, requireOrgPermission('contracts:read'), (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '25'), 10)));
  const search = String(req.query.search || '').trim().toLowerCase();
  const status = String(req.query.status || '').trim();

  let items = db.getContractsByOrg(String(req.params.orgId));
  if (status) items = items.filter((c) => c.status === status);
  if (search) {
    items = items.filter(
      (c) =>
        c.title.toLowerCase().includes(search) ||
        c.id.toLowerCase().includes(search) ||
        c.worker_agent_id.toLowerCase().includes(search)
    );
  }

  const total = items.length;
  const paged = items.slice((page - 1) * limit, page * limit);

  return res.json({ contracts: paged, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

v1Router.get('/orgs/:orgId/contracts/:contractId', authenticate, requireOrgPermission('contracts:read'), (req: Request, res: Response) => {
  const contract = db.getContract(String(req.params.contractId));
  if (!contract || contract.organization_id !== String(req.params.orgId)) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contract not found' } });
  }
  const receipts = db.getReceiptsForContract(contract.id);
  const operations = db.getPaymentOperations(contract.id);
  return res.json({ contract, receipts, operations });
});

v1Router.post('/orgs/:orgId/contracts', authenticate, requireOrgPermission('contracts:create'), async (req: Request, res: Response) => {
  try {
    const parsed = createContractSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid contract payload', details: parsed.error.issues },
      });
    }

    if (parsed.data.is_demo) {
      const contractId = `ct_demo_${crypto.randomUUID().slice(0, 8)}`;
      const contractHash = `hash_demo_${crypto.randomBytes(6).toString('hex')}`;
      const totalCents = parsed.data.milestones.reduce((acc, m) => acc + Math.round(parseFloat(m.amount) * 100), 0);
      const totalAmount = (totalCents / 100).toFixed(2);
      const contract = db.createContract({
        id: contractId,
        organization_id: String(req.params.orgId),
        title: parsed.data.title,
        description: parsed.data.description,
        buyer_agent_id: parsed.data.buyer_agent_id,
        worker_agent_id: parsed.data.worker_agent_id,
        total_amount: totalAmount,
        currency: 'USD',
        status: 'AWAITING_APPROVAL',
        operation_state: 'PENDING',
        paypal_order_id: `DEMO_ORDER_${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        custom_contract_hash: contractHash,
        milestones: parsed.data.milestones.map((m, idx) => ({
          id: `ms_${crypto.randomUUID().slice(0, 8)}`,
          contract_id: contractId,
          sequence: idx + 1,
          title: m.title,
          description: m.description || '',
          amount: parseFloat(m.amount).toFixed(2),
          currency: 'USD',
          status: 'PENDING',
          criteria: m.criteria,
        })),
      });
      broadcastOrgEvent(String(req.params.orgId), 'contract_created', { contractId: contract.id });
      return res.status(201).json({ contract });
    }

    const contract = await orchestrator.createContract({
      organization_id: String(req.params.orgId),
      title: parsed.data.title,
      description: parsed.data.description,
      buyer_agent_id: parsed.data.buyer_agent_id,
      worker_agent_id: parsed.data.worker_agent_id,
      milestones: parsed.data.milestones,
    });
    broadcastOrgEvent(String(req.params.orgId), 'contract_created', { contractId: contract.id });
    return res.status(201).json({ contract });
  } catch (err: any) {
    return res.status(400).json({ error: { code: 'CONTRACT_CREATE_FAILED', message: err.message } });
  }
});

v1Router.post('/orgs/:orgId/contracts/:contractId/authorize', authenticate, requireOrgPermission('payments:approve'), async (req: Request, res: Response) => {
  try {
    const contract = db.getContract(String(req.params.contractId));
    if (!contract || contract.organization_id !== String(req.params.orgId)) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contract not found' } });
    }
    const result = await orchestrator.confirmHold(contract.id);
    broadcastOrgEvent(String(req.params.orgId), 'contract_authorized', { contractId: contract.id });
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: { code: 'AUTHORIZE_FAILED', message: err.message } });
  }
});

v1Router.post('/orgs/:orgId/contracts/:contractId/milestones/:milestoneId/submit', authenticate, requireOrgPermission('milestones:submit'), async (req: Request, res: Response) => {
  try {
    const contract = db.getContract(String(req.params.contractId));
    if (!contract || contract.organization_id !== String(req.params.orgId)) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contract not found' } });
    }
    const payload = req.body?.payload !== undefined ? req.body.payload : req.body;
    const org = await authStore.getOrganization(String(req.params.orgId));
    const preferredProvider = (req.body?.ai_provider || org?.aiProvider || aiIntelligenceService.getActiveProvider()) as AiProviderName;

    const result = await orchestrator.submitAndVerifyMilestone(
      contract.id,
      String(req.params.milestoneId),
      payload,
      preferredProvider
    );
    broadcastOrgEvent(String(req.params.orgId), 'milestone_processed', {
      contractId: contract.id,
      milestoneId: String(req.params.milestoneId),
      accepted: result.accepted,
    });
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: { code: 'MILESTONE_SUBMIT_FAILED', message: err.message } });
  }
});

v1Router.post('/orgs/:orgId/contracts/:contractId/milestones/:milestoneId/approve-capture', authenticate, requireOrgPermission('payments:capture'), async (req: Request, res: Response) => {
  try {
    const contract = db.getContract(String(req.params.contractId));
    if (!contract || contract.organization_id !== String(req.params.orgId)) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contract not found' } });
    }
    const result = await orchestrator.approveAndCaptureMilestone(contract.id, String(req.params.milestoneId), req.auth!.userId);
    broadcastOrgEvent(String(req.params.orgId), 'milestone_captured', { contractId: contract.id, milestoneId: String(req.params.milestoneId) });
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: { code: 'CAPTURE_APPROVE_FAILED', message: err.message } });
  }
});

v1Router.post('/orgs/:orgId/contracts/:contractId/void', authenticate, requireOrgPermission('payments:void'), async (req: Request, res: Response) => {
  try {
    const contract = db.getContract(String(req.params.contractId));
    if (!contract || contract.organization_id !== String(req.params.orgId)) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contract not found' } });
    }
    const result = await orchestrator.voidRemainder(contract.id);
    broadcastOrgEvent(String(req.params.orgId), 'contract_voided', { contractId: contract.id });
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: { code: 'VOID_FAILED', message: err.message } });
  }
});

v1Router.post('/orgs/:orgId/contracts/:contractId/milestones/:milestoneId/refund', authenticate, requireOrgPermission('payments:refund'), async (req: Request, res: Response) => {
  try {
    const contract = db.getContract(String(req.params.contractId));
    if (!contract || contract.organization_id !== String(req.params.orgId)) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contract not found' } });
    }
    const result = await orchestrator.refundMilestoneCapture(contract.id, String(req.params.milestoneId), req.body?.amount);
    broadcastOrgEvent(String(req.params.orgId), 'milestone_refunded', { contractId: contract.id, milestoneId: String(req.params.milestoneId) });
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: { code: 'REFUND_FAILED', message: err.message } });
  }
});

v1Router.post('/orgs/:orgId/contracts/:contractId/reconcile', authenticate, requireOrgPermission('payments:reconcile'), async (req: Request, res: Response) => {
  try {
    const contract = db.getContract(String(req.params.contractId));
    if (!contract || contract.organization_id !== String(req.params.orgId)) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Contract not found' } });
    }
    const result = await orchestrator.reconcile(contract.id);
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: { code: 'RECONCILE_FAILED', message: err.message } });
  }
});

// --- Tenant-Isolated Receipts, Verification & Expiry Monitoring ---

v1Router.get('/orgs/:orgId/receipts', authenticate, requireOrgPermission('contracts:read'), (req: Request, res: Response) => {
  const receipts = db.getReceiptsByOrg(String(req.params.orgId)).map((r) => ({
    ...r,
    signature_valid: verifyReceiptSignature(r),
  }));
  return res.json({ receipts });
});

v1Router.get('/orgs/:orgId/receipts/:receiptId', authenticate, requireOrgPermission('contracts:read'), (req: Request, res: Response) => {
  const receipt = db.getReceipt(String(req.params.receiptId));
  if (!receipt || receipt.organization_id !== String(req.params.orgId)) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Receipt not found' } });
  }
  const contract = db.getContract(receipt.contract_id);
  const signature_valid = verifyReceiptSignature(receipt);
  const evidence_packet = contract ? formatDisputeEvidencePacket(receipt, contract) : '';
  return res.json({ receipt, signature_valid, evidence_packet });
});

// Independent receipt signature verification endpoint
v1Router.post('/receipts/verify', (req: Request, res: Response) => {
  const receipt = req.body?.receipt || req.body;
  if (!receipt || !receipt.receipt_id || !receipt.digital_signature) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid receipt object is required' } });
  }
  const valid = verifyReceiptSignature(receipt);
  return res.json({
    valid,
    receipt_id: receipt.receipt_id,
    receipt_version: receipt.receipt_version || 1,
    key_id: receipt.key_id || 'v1-default',
    verified_at: new Date().toISOString(),
  });
});

// Authorization expiry monitoring for an organization
v1Router.get('/orgs/:orgId/expiring-authorizations', authenticate, requireOrgPermission('contracts:read'), (req: Request, res: Response) => {
  const now = Date.now();
  const warnWindowMs = 72 * 3600 * 1000;
  const contracts = db.getContractsByOrg(String(req.params.orgId));
  const alerts = contracts
    .filter((c) => (c.status === 'ESCROW_HELD' || c.status === 'PARTIALLY_SETTLED') && c.auth_expires_at)
    .map((c) => {
      const expiresMs = new Date(c.auth_expires_at!).getTime();
      const remainingMs = expiresMs - now;
      return {
        contract_id: c.id,
        title: c.title,
        paypal_auth_id: c.paypal_auth_id,
        auth_expires_at: c.auth_expires_at,
        expired: remainingMs <= 0,
        expiring_soon: remainingMs > 0 && remainingMs <= warnWindowMs,
        hours_remaining: Math.max(0, Math.round(remainingMs / 3600000)),
      };
    })
    .filter((a) => a.expired || a.expiring_soon);

  return res.json({ alerts });
});

v1Router.get('/orgs/:orgId/approvals', authenticate, requireOrgPermission('contracts:read'), (req: Request, res: Response) => {
  return res.json({ approvals: db.getApprovalsByOrg(String(req.params.orgId)) });
});

v1Router.get('/orgs/:orgId/audit-logs', authenticate, requireOrgPermission('audit:read'), (req: Request, res: Response) => {
  return res.json({ audit_logs: db.getAuditLogsByOrg(String(req.params.orgId)) });
});

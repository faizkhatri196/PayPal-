import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import app from '../apps/server/src/index.js';
import { db } from '../apps/server/src/db/store.js';
import { orchestrator } from '../apps/server/src/engine/orchestrator.js';
import { canonicalJson, verifyReceiptSignature } from '../apps/server/src/engine/receipt.js';

let server: http.Server;
let baseUrl: string;

beforeAll(async () => {
  db.clear();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as any;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

async function apiReq(path: string, options: RequestInit = {}) {
  const res = await fetch(`${baseUrl}${path}`, options);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
}

describe('Phase 9: Security, Multi-Tenant Isolation, RBAC, AI Safety & Receipt Integrity', () => {
  let aliceToken = '';
  let aliceOrgId = '';
  let bobToken = '';
  let bobOrgId = '';
  let aliceContractId = '';
  let bobApiKey = '';

  it('registers two independent users with isolated organizations', async () => {
    const r1 = await apiReq('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@org-a.test',
        password: 'StrongPassword123!',
        fullName: 'Alice Owner',
        organizationName: 'Org Alpha',
      }),
    });
    expect(r1.status).toBe(201);
    expect(r1.data.accessToken).toBeDefined();
    aliceToken = r1.data.accessToken;
    aliceOrgId = r1.data.activeOrganizationId;

    const r2 = await apiReq('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'bob@org-b.test',
        password: 'StrongPassword123!',
        fullName: 'Bob Owner',
        organizationName: 'Org Beta',
      }),
    });
    expect(r2.status).toBe(201);
    bobToken = r2.data.accessToken;
    bobOrgId = r2.data.activeOrganizationId;
    expect(aliceOrgId).not.toBe(bobOrgId);
  });

  it('rejects unauthenticated requests and ignores spoofed x-user-id / x-agent-role headers', async () => {
    const unauth = await apiReq(`/api/v1/orgs/${aliceOrgId}/contracts`, {
      headers: {
        'x-user-id': 'usr_spoofed',
        'x-agent-role': 'OWNER',
      },
    });
    expect(unauth.status).toBe(401);
  });

  it('prevents cross-tenant access (BOLA) between Org Alpha and Org Beta', async () => {
    // Alice creates a contract in Org Alpha
    const created = await apiReq(`/api/v1/orgs/${aliceOrgId}/contracts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({
        title: 'Alpha Confidential Contract',
        description: 'Tenant-isolated pricing job',
        buyer_agent_id: 'agent_alpha',
        worker_agent_id: 'worker_alpha',
        is_demo: true,
        milestones: [
          {
            title: 'Deliver JSON',
            amount: '25.00',
            criteria: { schema_type: 'pricing_report', required_keys: ['market_id', 'items', 'timestamp'], min_items: 1 },
          },
        ],
      }),
    });
    expect(created.status).toBe(201);
    aliceContractId = created.data.contract.id;

    // Bob tries to list Org Alpha contracts -> 403 CROSS_TENANT_DENIED
    const bobListAlpha = await apiReq(`/api/v1/orgs/${aliceOrgId}/contracts`, {
      headers: { Authorization: `Bearer ${bobToken}` },
    });
    expect(bobListAlpha.status).toBe(403);
    expect(bobListAlpha.data.error.code).toBe('CROSS_TENANT_DENIED');

    // Bob tries to fetch Alice's contract via Org Beta path -> 404
    const bobGetViaBeta = await apiReq(`/api/v1/orgs/${bobOrgId}/contracts/${aliceContractId}`, {
      headers: { Authorization: `Bearer ${bobToken}` },
    });
    expect(bobGetViaBeta.status).toBe(404);
  });

  it('enforces RBAC on API keys (VIEWER cannot create contracts; revoked key rejected)', async () => {
    const keyRes = await apiReq(`/api/v1/orgs/${bobOrgId}/api-keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${bobToken}`,
      },
      body: JSON.stringify({ name: 'ReadOnly Key', role: 'VIEWER' }),
    });
    expect(keyRes.status).toBe(201);
    bobApiKey = keyRes.data.rawKey;
    const keyId = keyRes.data.apiKey.id;

    // VIEWER can read contracts
    const readRes = await apiReq(`/api/v1/orgs/${bobOrgId}/contracts`, {
      headers: { 'x-api-key': bobApiKey },
    });
    expect(readRes.status).toBe(200);

    // VIEWER cannot create contracts -> 403 FORBIDDEN
    const writeRes = await apiReq(`/api/v1/orgs/${bobOrgId}/contracts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': bobApiKey },
      body: JSON.stringify({
        title: 'Unauthorized Create',
        description: 'Should fail',
        buyer_agent_id: 'a',
        worker_agent_id: 'b',
        is_demo: true,
        milestones: [{ title: 'm1', amount: '10.00', criteria: { schema_type: 'custom_json', required_keys: ['ok'] } }],
      }),
    });
    expect(writeRes.status).toBe(403);
    expect(writeRes.data.error.code).toBe('FORBIDDEN');

    // Revoke key -> subsequent request fails with 401
    const revokeRes = await apiReq(`/api/v1/orgs/${bobOrgId}/api-keys/${keyId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${bobToken}` },
    });
    expect(revokeRes.status).toBe(200);

    const afterRevoke = await apiReq(`/api/v1/orgs/${bobOrgId}/contracts`, {
      headers: { 'x-api-key': bobApiKey },
    });
    expect(afterRevoke.status).toBe(401);
  });

  it('rejects unverified PayPal webhook forgery with 401', async () => {
    const res = await apiReq('/api/v1/webhooks/paypal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'WH-FORGED-001',
        event_type: 'PAYMENT.CAPTURE.COMPLETED',
        resource: { id: 'CAP_FAKE' },
      }),
    });
    expect(res.status).toBe(401);
    expect(res.data.error.code).toBe('WEBHOOK_SIGNATURE_INVALID');
  });

  it('fails safely into VERIFICATION_PENDING (never silent capture) when AI provider is unavailable on real contracts', async () => {
    const realContract = db.createContract({
      id: 'ct_real_safe_review',
      organization_id: aliceOrgId,
      title: 'Live AI Safety Check',
      description: 'Must enter review if AI is unavailable',
      buyer_agent_id: 'agent_buyer',
      worker_agent_id: 'agent_worker',
      total_amount: '20.00',
      currency: 'USD',
      status: 'ESCROW_HELD',
      operation_state: 'AUTHORIZED',
      paypal_order_id: 'ORD_LIVE_TEST_1',
      paypal_auth_id: 'AUTH_LIVE_TEST_1',
      custom_contract_hash: 'hash_live_safe',
      milestones: [
        {
          id: 'ms_safe_1',
          contract_id: 'ct_real_safe_review',
          sequence: 1,
          title: 'Pricing JSON',
          description: 'Deliver pricing',
          amount: '20.00',
          currency: 'USD',
          status: 'PENDING',
          criteria: { schema_type: 'pricing_report', required_keys: ['market_id', 'items', 'timestamp'], min_items: 1 },
        },
      ],
    });

    const result = await orchestrator.submitAndVerifyMilestone(realContract.id, 'ms_safe_1', {
      market_id: 'US',
      timestamp: new Date().toISOString(),
      items: [{ sku: 'A1', price: 10 }],
    });

    expect(result.accepted).toBe(false);
    expect((result as any).pending_review).toBe(true);
    expect(result.gate).toBe('GATE_2_SAFE_REVIEW');
  });

  it('verifies canonical JSON serialization and detects receipt tampering via constant-time check', async () => {
    const a = canonicalJson({ b: 1, a: { d: 4, c: 3 } });
    const b = canonicalJson({ a: { c: 3, d: 4 }, b: 1 });
    expect(a).toBe(b);

    // Authorize & settle Alice's demo contract to mint a v2 receipt
    await apiReq(`/api/v1/orgs/${aliceOrgId}/contracts/${aliceContractId}/authorize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${aliceToken}` },
    });

    const msId = db.getContract(aliceContractId)!.milestones[0].id;
    const submitRes = await apiReq(`/api/v1/orgs/${aliceOrgId}/contracts/${aliceContractId}/milestones/${msId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aliceToken}` },
      body: JSON.stringify({
        payload: {
          market_id: 'US_EAST',
          timestamp: new Date().toISOString(),
          items: [{ sku: 'SKU-1', price: 19.99 }],
        },
      }),
    });
    expect(submitRes.status).toBe(200);
    expect(submitRes.data.accepted).toBe(true);
    const receipt = submitRes.data.receipt;
    expect(receipt.receipt_version).toBe(2);
    expect(verifyReceiptSignature(receipt)).toBe(true);

    // Tamper with amount -> verification must fail
    const tampered = { ...receipt, settled_amount: '9999.00' };
    expect(verifyReceiptSignature(tampered)).toBe(false);

    const verifyEndpoint = await apiReq('/api/v1/receipts/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receipt: tampered }),
    });
    expect(verifyEndpoint.data.valid).toBe(false);
  });

  it('sends and verifies 6-digit email OTP only for existing registered accounts', async () => {
    const missingRes = await apiReq('/api/v1/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'does-not-exist@example.com' }),
    });
    expect(missingRes.status).toBe(404);

    const sendRes = await apiReq('/api/v1/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@org-a.test' }),
    });
    expect(sendRes.status).toBe(200);
    expect(sendRes.data.devOtp).toMatch(/^\d{6}$/);

    const badVerify = await apiReq('/api/v1/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@org-a.test', otp: '000000' }),
    });
    expect(badVerify.status).toBe(400);

    const okVerify = await apiReq('/api/v1/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@org-a.test', otp: sendRes.data.devOtp }),
    });
    expect(okVerify.status).toBe(200);
    expect(okVerify.data.user.emailVerified).toBe(true);
  });
});

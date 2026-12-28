import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import app from '../apps/server/src/index.js';
import { db } from '../apps/server/src/db/store.js';
import { providerRegistry } from '../apps/server/src/providers/registry.js';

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
  return { status: res.status, data };
}

describe('Multi-Provider Orchestration, OpenAPI, Webhooks & Hardened OTP', () => {
  let token = '';
  let orgId = '';
  let otherToken = '';

  it('lists implemented vs planned providers and serves OpenAPI 3.0.3 spec', async () => {
    const provRes = await apiReq('/api/v1/providers');
    expect(provRes.status).toBe(200);
    const ids = provRes.data.providers.map((p: any) => p.id);
    expect(ids).toContain('paypal');
    expect(ids).toContain('stripe');
    expect(ids).toContain('razorpay');
    expect(ids).toContain('adyen');

    const paypal = provRes.data.providers.find((p: any) => p.id === 'paypal');
    const adyen = provRes.data.providers.find((p: any) => p.id === 'adyen');
    expect(paypal.stage).toBe('SANDBOX_TESTED');
    expect(adyen.stage).toBe('PLANNED');

    const specRes = await apiReq('/api/v1/openapi.json');
    expect(specRes.status).toBe(200);
    expect(specRes.data.openapi).toBe('3.0.3');
    expect(specRes.data.paths['/orgs/{orgId}/payments']).toBeDefined();
  });

  it('enforces honest routing rules and rejects unimplemented or incompatible providers', () => {
    expect(() =>
      providerRegistry.selectProvider({
        requestedProvider: 'adyen',
        currency: 'USD',
        paymentMethod: 'card',
        mode: 'SANDBOX',
      })
    ).toThrow(/not implemented yet/);

    expect(() =>
      providerRegistry.selectProvider({
        requestedProvider: 'paypal',
        currency: 'INR',
        paymentMethod: 'upi',
        mode: 'SANDBOX',
      })
    ).toThrow(/does not support/);
  });

  it('enforces 5-attempt OTP limit and supports session revocation', async () => {
    const r1 = await apiReq('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'orch-owner@holdfast.test',
        password: 'StrongPassword123!',
        fullName: 'Orch Owner',
        organizationName: 'Orch Org',
      }),
    });
    expect(r1.status).toBe(201);
    token = r1.data.accessToken;
    orgId = r1.data.activeOrganizationId;

    const r2 = await apiReq('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'other-org@holdfast.test',
        password: 'StrongPassword123!',
        fullName: 'Other Owner',
        organizationName: 'Other Org',
      }),
    });
    otherToken = r2.data.accessToken;

    // Issue OTP
    const send = await apiReq('/api/v1/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'orch-owner@holdfast.test' }),
    });
    expect(send.status).toBe(200);
    const validOtp = send.data.devOtp;

    // 5 failed attempts invalidate the OTP
    for (let i = 0; i < 5; i++) {
      const bad = await apiReq('/api/v1/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'orch-owner@holdfast.test', otp: '999999' }),
      });
      expect(bad.status).toBe(400);
    }

    // Even the original valid OTP must now be rejected after 5 failed attempts
    const afterLock = await apiReq('/api/v1/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'orch-owner@holdfast.test', otp: validOtp }),
    });
    expect(afterLock.status).toBe(400);

    // Session revocation
    const rev = await apiReq('/api/v1/auth/sessions/revoke-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(rev.status).toBe(200);
  });

  it('manages tenant-isolated outbound webhooks and secret rotation', async () => {
    const createRes = await apiReq(`/api/v1/orgs/${orgId}/webhooks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ url: 'https://example.com/webhooks/holdfast', events: ['payment.created', 'payment.captured'] }),
    });
    expect(createRes.status).toBe(201);
    expect(createRes.data.secret).toMatch(/^whsec_/);
    const whId = createRes.data.webhook.id;

    // Cross-tenant access blocked
    const crossList = await apiReq(`/api/v1/orgs/${orgId}/webhooks`, {
      headers: { Authorization: `Bearer ${otherToken}` },
    });
    expect(crossList.status).toBe(403);

    // Rotate secret
    const rot = await apiReq(`/api/v1/orgs/${orgId}/webhooks/${whId}/rotate-secret`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(rot.status).toBe(200);
    expect(rot.data.secret).not.toBe(createRes.data.secret);

    // Delete webhook
    const del = await apiReq(`/api/v1/orgs/${orgId}/webhooks/${whId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(del.status).toBe(200);
  });
});

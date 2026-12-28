import crypto from 'node:crypto';
import {
  NormalizedPaymentResult,
  PaymentProviderAdapter,
  ProviderHealthResult,
  UnifiedPaymentInput,
} from './types.js';

export class StripeProviderAdapter implements PaymentProviderAdapter {
  id = 'stripe';
  name = 'Stripe';
  stage = 'IMPLEMENTED' as const;
  supportedCurrencies = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'SGD'];
  supportedMethods = ['card', 'wallet', 'bank_transfer', 'bnpl'] as const as any;
  supportsAuthorizeCapture = true;
  supportsRefund = true;

  private getSecretKey(mode: 'SANDBOX' | 'LIVE'): string {
    if (mode === 'LIVE') return process.env.STRIPE_LIVE_SECRET_KEY || '';
    return process.env.STRIPE_SECRET_KEY || '';
  }

  isConfigured(mode: 'SANDBOX' | 'LIVE'): boolean {
    return Boolean(this.getSecretKey(mode));
  }

  private async stripeFetch(path: string, method: string, mode: 'SANDBOX' | 'LIVE', params?: URLSearchParams, idempotencyKey?: string) {
    const key = this.getSecretKey(mode);
    if (!key) throw new Error(`Stripe ${mode} secret key is not configured`);

    const headers: Record<string, string> = {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    };
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

    const res = await fetch(`https://api.stripe.com/v1${path}`, {
      method,
      headers,
      body: params ? params.toString() : undefined,
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Stripe HTTP ${res.status}`);
    }
    return data;
  }

  async checkHealth(mode: 'SANDBOX' | 'LIVE'): Promise<ProviderHealthResult> {
    if (!this.isConfigured(mode)) {
      return {
        provider: this.id,
        configured: false,
        healthy: false,
        stage: this.stage,
        error: `STRIPE_${mode === 'LIVE' ? 'LIVE_' : ''}SECRET_KEY not configured`,
      };
    }
    const start = Date.now();
    try {
      await this.stripeFetch('/balance', 'GET', mode);
      return { provider: this.id, configured: true, healthy: true, stage: this.stage, latencyMs: Date.now() - start };
    } catch (err: any) {
      return { provider: this.id, configured: true, healthy: false, stage: this.stage, latencyMs: Date.now() - start, error: err.message };
    }
  }

  async createPayment(input: UnifiedPaymentInput): Promise<NormalizedPaymentResult> {
    const params = new URLSearchParams();
    params.set('amount', String(input.amountMinor));
    params.set('currency', input.currency.toLowerCase());
    params.set('capture_method', input.captureMethod === 'manual' ? 'manual' : 'automatic');
    params.set('metadata[holdfast_reference]', input.reference);

    const pi = await this.stripeFetch('/payment_intents', 'POST', input.mode, params, input.idempotencyKey);
    return {
      providerPaymentId: pi.id,
      status: pi.status === 'succeeded' ? 'CAPTURED' : pi.status === 'requires_capture' ? 'AUTHORIZED' : 'REQUIRES_ACTION',
      amountMinor: pi.amount,
      currency: String(pi.currency).toUpperCase(),
      clientSecret: pi.client_secret,
      rawStatus: pi.status,
    };
  }

  async getPayment(providerPaymentId: string, mode: 'SANDBOX' | 'LIVE'): Promise<NormalizedPaymentResult> {
    const pi = await this.stripeFetch(`/payment_intents/${providerPaymentId}`, 'GET', mode);
    let status: NormalizedPaymentResult['status'] = 'REQUIRES_ACTION';
    if (pi.status === 'succeeded') status = 'CAPTURED';
    else if (pi.status === 'requires_capture') status = 'AUTHORIZED';
    else if (pi.status === 'canceled') status = 'VOIDED';
    return {
      providerPaymentId: pi.id,
      status,
      amountMinor: pi.amount,
      currency: String(pi.currency).toUpperCase(),
      rawStatus: pi.status,
    };
  }

  async capturePayment(providerPaymentId: string, amountMinor: number, currency: string, idempotencyKey: string, mode: 'SANDBOX' | 'LIVE'): Promise<NormalizedPaymentResult> {
    const params = new URLSearchParams();
    params.set('amount_to_capture', String(amountMinor));
    const pi = await this.stripeFetch(`/payment_intents/${providerPaymentId}/capture`, 'POST', mode, params, idempotencyKey);
    return {
      providerPaymentId: pi.id,
      status: pi.status === 'succeeded' ? 'CAPTURED' : 'FAILED',
      amountMinor: pi.amount_received || amountMinor,
      currency,
      rawStatus: pi.status,
    };
  }

  async refundPayment(providerPaymentId: string, amountMinor: number | undefined, _currency: string, idempotencyKey: string, mode: 'SANDBOX' | 'LIVE'): Promise<{ refundId: string; status: string }> {
    const params = new URLSearchParams();
    params.set('payment_intent', providerPaymentId);
    if (amountMinor) params.set('amount', String(amountMinor));
    const ref = await this.stripeFetch('/refunds', 'POST', mode, params, idempotencyKey);
    return { refundId: ref.id, status: ref.status };
  }

  async voidPayment(providerPaymentId: string, idempotencyKey: string, mode: 'SANDBOX' | 'LIVE'): Promise<{ status: string }> {
    const pi = await this.stripeFetch(`/payment_intents/${providerPaymentId}/cancel`, 'POST', mode, undefined, idempotencyKey);
    return { status: pi.status };
  }

  async verifyWebhook(headers: Record<string, string | string[] | undefined>, rawBody: string) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET || '';
    if (!secret) return { verified: false, reason: 'STRIPE_WEBHOOK_SECRET is not configured' };
    const sigHeader = String(headers['stripe-signature'] || '');
    const parts = Object.fromEntries(sigHeader.split(',').map((p) => p.split('=')));
    if (!parts.t || !parts.v1) return { verified: false, reason: 'Missing Stripe-Signature timestamp or v1' };

    const expected = crypto.createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');
    const actualBuf = Buffer.from(parts.v1, 'hex');
    const expectedBuf = Buffer.from(expected, 'hex');
    if (actualBuf.length !== expectedBuf.length || actualBuf.length === 0) {
      return { verified: false, reason: 'Signature length mismatch' };
    }
    return { verified: crypto.timingSafeEqual(actualBuf, expectedBuf) };
  }
}

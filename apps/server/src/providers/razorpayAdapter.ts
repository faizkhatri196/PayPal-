import crypto from 'node:crypto';
import {
  NormalizedPaymentResult,
  PaymentProviderAdapter,
  ProviderHealthResult,
  UnifiedPaymentInput,
} from './types.js';

export class RazorpayProviderAdapter implements PaymentProviderAdapter {
  id = 'razorpay';
  name = 'Razorpay';
  stage = 'IMPLEMENTED' as const;
  supportedCurrencies = ['INR', 'USD'];
  supportedMethods = ['upi', 'card', 'netbanking', 'wallet'] as const as any;
  supportsAuthorizeCapture = true;
  supportsRefund = true;

  private getCreds(mode: 'SANDBOX' | 'LIVE') {
    if (mode === 'LIVE') {
      return {
        keyId: process.env.RAZORPAY_LIVE_KEY_ID || '',
        keySecret: process.env.RAZORPAY_LIVE_KEY_SECRET || '',
      };
    }
    return {
      keyId: process.env.RAZORPAY_KEY_ID || '',
      keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    };
  }

  isConfigured(mode: 'SANDBOX' | 'LIVE'): boolean {
    const { keyId, keySecret } = this.getCreds(mode);
    return Boolean(keyId && keySecret);
  }

  private async rzpFetch(path: string, method: string, mode: 'SANDBOX' | 'LIVE', body?: any) {
    const { keyId, keySecret } = this.getCreds(mode);
    if (!keyId || !keySecret) throw new Error(`Razorpay ${mode} credentials are not configured`);

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const res = await fetch(`https://api.razorpay.com/v1${path}`, {
      method,
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.description || `Razorpay HTTP ${res.status}`);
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
        error: 'RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not configured',
      };
    }
    const start = Date.now();
    try {
      await this.rzpFetch('/orders?count=1', 'GET', mode);
      return { provider: this.id, configured: true, healthy: true, stage: this.stage, latencyMs: Date.now() - start };
    } catch (err: any) {
      return { provider: this.id, configured: true, healthy: false, stage: this.stage, latencyMs: Date.now() - start, error: err.message };
    }
  }

  async createPayment(input: UnifiedPaymentInput): Promise<NormalizedPaymentResult> {
    const order = await this.rzpFetch('/orders', 'POST', input.mode, {
      amount: input.amountMinor,
      currency: input.currency,
      receipt: input.reference.slice(0, 40),
      payment_capture: input.captureMethod === 'automatic' ? 1 : 0,
    });
    return {
      providerPaymentId: order.id,
      providerOrderId: order.id,
      status: 'REQUIRES_ACTION',
      amountMinor: order.amount,
      currency: order.currency,
      rawStatus: order.status,
    };
  }

  async getPayment(providerPaymentId: string, mode: 'SANDBOX' | 'LIVE'): Promise<NormalizedPaymentResult> {
    const isOrder = providerPaymentId.startsWith('order_');
    const data = await this.rzpFetch(isOrder ? `/orders/${providerPaymentId}` : `/payments/${providerPaymentId}`, 'GET', mode);
    let status: NormalizedPaymentResult['status'] = 'REQUIRES_ACTION';
    if (data.status === 'captured' || data.status === 'paid') status = 'CAPTURED';
    else if (data.status === 'authorized') status = 'AUTHORIZED';
    else if (data.status === 'refunded') status = 'REFUNDED';
    else if (data.status === 'failed') status = 'FAILED';
    return {
      providerPaymentId: data.id,
      status,
      amountMinor: data.amount,
      currency: data.currency || 'INR',
      rawStatus: data.status,
    };
  }

  async capturePayment(providerPaymentId: string, amountMinor: number, currency: string, _idempotencyKey: string, mode: 'SANDBOX' | 'LIVE'): Promise<NormalizedPaymentResult> {
    const cap = await this.rzpFetch(`/payments/${providerPaymentId}/capture`, 'POST', mode, { amount: amountMinor, currency });
    return {
      providerPaymentId: cap.id,
      status: cap.status === 'captured' ? 'CAPTURED' : 'FAILED',
      amountMinor: cap.amount,
      currency: cap.currency,
      rawStatus: cap.status,
    };
  }

  async refundPayment(providerPaymentId: string, amountMinor: number | undefined, _currency: string, _idempotencyKey: string, mode: 'SANDBOX' | 'LIVE'): Promise<{ refundId: string; status: string }> {
    const ref = await this.rzpFetch(`/payments/${providerPaymentId}/refund`, 'POST', mode, amountMinor ? { amount: amountMinor } : {});
    return { refundId: ref.id, status: ref.status };
  }

  async voidPayment(_providerPaymentId: string): Promise<{ status: string }> {
    throw new Error('Razorpay uncaptured authorizations expire automatically; explicit void is not supported.');
  }

  async verifyWebhook(headers: Record<string, string | string[] | undefined>, rawBody: string) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
    if (!secret) return { verified: false, reason: 'RAZORPAY_WEBHOOK_SECRET is not configured' };
    const sig = String(headers['x-razorpay-signature'] || '');
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(sig, 'hex');
    const b = Buffer.from(expected, 'hex');
    if (a.length !== b.length || a.length === 0) return { verified: false, reason: 'Invalid Razorpay signature' };
    return { verified: crypto.timingSafeEqual(a, b) };
  }
}

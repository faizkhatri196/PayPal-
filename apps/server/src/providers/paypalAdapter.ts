import { CONFIG } from '../config.js';
import { paypal } from '../paypal/client.js';
import { toDecimalString } from '../utils/money.js';
import {
  NormalizedPaymentResult,
  PaymentProviderAdapter,
  ProviderHealthResult,
  UnifiedPaymentInput,
} from './types.js';

export class PayPalProviderAdapter implements PaymentProviderAdapter {
  id = 'paypal';
  name = 'PayPal';
  stage = 'SANDBOX_TESTED' as const;
  supportedCurrencies = ['USD', 'EUR', 'GBP', 'AUD', 'CAD'];
  supportedMethods = ['paypal', 'wallet', 'card'] as const as any;
  supportsAuthorizeCapture = true;
  supportsRefund = true;

  isConfigured(mode: 'SANDBOX' | 'LIVE'): boolean {
    if (mode === 'LIVE' && !CONFIG.PAYPAL.LIVE_ENABLED) return false;
    return Boolean(CONFIG.PAYPAL.CLIENT_ID && CONFIG.PAYPAL.CLIENT_SECRET);
  }

  async checkHealth(mode: 'SANDBOX' | 'LIVE'): Promise<ProviderHealthResult> {
    if (!this.isConfigured(mode)) {
      return {
        provider: this.id,
        configured: false,
        healthy: false,
        stage: this.stage,
        error: mode === 'LIVE' ? 'PayPal Live mode not enabled' : 'PayPal credentials not configured',
      };
    }
    const res = await paypal.checkConnection();
    return {
      provider: this.id,
      configured: true,
      healthy: res.connected,
      stage: this.stage,
      latencyMs: res.latencyMs,
      error: res.error,
    };
  }

  async createPayment(input: UnifiedPaymentInput): Promise<NormalizedPaymentResult> {
    const amountStr = toDecimalString(input.amountMinor);
    const order = await paypal.createAuthorizeOrder(
      input.reference,
      input.reference,
      amountStr,
      [{ title: `Payment ${input.reference}`, amount: amountStr }],
      input.currency,
      input.idempotencyKey,
      input.mode
    );
    return {
      providerPaymentId: order.orderId,
      providerOrderId: order.orderId,
      status: 'REQUIRES_ACTION',
      amountMinor: input.amountMinor,
      currency: input.currency,
      approvalUrl: order.approveUrl,
      rawStatus: order.status,
    };
  }

  async getPayment(providerPaymentId: string, mode: 'SANDBOX' | 'LIVE'): Promise<NormalizedPaymentResult> {
    const order = await paypal.getOrder(providerPaymentId, mode);
    const unit = order.purchase_units?.[0];
    const auth = unit?.payments?.authorizations?.[0];
    const cap = unit?.payments?.captures?.[0];
    const amountVal = unit?.amount?.value || '0.00';
    const amountMinor = Math.round(parseFloat(amountVal) * 100);

    let status: NormalizedPaymentResult['status'] = 'CREATED';
    if (cap?.status === 'COMPLETED') status = 'CAPTURED';
    else if (auth?.status === 'CREATED') status = 'AUTHORIZED';
    else if (auth?.status === 'VOIDED') status = 'VOIDED';
    else if (order.status === 'APPROVED' || order.status === 'CREATED') status = 'REQUIRES_ACTION';

    return {
      providerPaymentId: auth?.id || order.id,
      providerOrderId: order.id,
      status,
      amountMinor,
      currency: unit?.amount?.currency_code || 'USD',
      rawStatus: order.status,
    };
  }

  async capturePayment(
    providerPaymentId: string,
    amountMinor: number,
    currency: string,
    idempotencyKey: string,
    mode: 'SANDBOX' | 'LIVE'
  ): Promise<NormalizedPaymentResult> {
    const amountStr = toDecimalString(amountMinor);
    const cap = await paypal.captureTranche(providerPaymentId, amountStr, true, idempotencyKey, currency, mode);
    return {
      providerPaymentId: cap.id,
      status: cap.status === 'COMPLETED' ? 'CAPTURED' : 'FAILED',
      amountMinor,
      currency,
      rawStatus: cap.status,
    };
  }

  async refundPayment(
    providerPaymentId: string,
    amountMinor: number | undefined,
    currency: string,
    idempotencyKey: string,
    mode: 'SANDBOX' | 'LIVE'
  ): Promise<{ refundId: string; status: string }> {
    const amountStr = amountMinor ? toDecimalString(amountMinor) : undefined;
    const res = await paypal.refundCapture(providerPaymentId, amountStr, currency, idempotencyKey, mode);
    return { refundId: res.id, status: res.status };
  }

  async voidPayment(providerPaymentId: string, idempotencyKey: string, mode: 'SANDBOX' | 'LIVE'): Promise<{ status: string }> {
    await paypal.voidAuthorization(providerPaymentId, idempotencyKey, mode);
    return { status: 'VOIDED' };
  }

  async verifyWebhook(headers: Record<string, string | string[] | undefined>, _rawBody: string, parsedBody: any) {
    return paypal.verifyWebhookSignature(headers, parsedBody);
  }
}

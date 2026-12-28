import crypto from 'node:crypto';
import { CONFIG } from '../config.js';

export interface PayPalAuthResult {
  id: string;
  status: string;
  amount: {
    currency_code: string;
    value: string;
  };
  expiration_time: string;
}

export interface PayPalCaptureResult {
  id: string;
  status: 'COMPLETED' | 'PENDING' | 'DECLINED' | 'FAILED';
  amount: {
    currency_code: string;
    value: string;
  };
  final_capture: boolean;
  create_time: string;
}

export interface PayPalRefundResult {
  id: string;
  status: 'COMPLETED' | 'PENDING' | 'CANCELLED' | 'FAILED';
  amount?: {
    currency_code: string;
    value: string;
  };
}

class PayPalClient {
  private cachedToken: string | null = null;
  private tokenExpiresAt = 0;

  private getBaseUrl(mode: 'SANDBOX' | 'LIVE' = 'SANDBOX'): string {
    if (mode === 'LIVE') {
      if (!CONFIG.PAYPAL.LIVE_ENABLED) {
        throw new Error('PayPal Live mode is disabled on this server (set PAYPAL_LIVE_ENABLED=true to enable).');
      }
      return 'https://api-m.paypal.com';
    }
    return CONFIG.PAYPAL.BASE_URL || 'https://api-m.sandbox.paypal.com';
  }

  private async fetchAPI(endpoint: string, options: RequestInit = {}, useToken = true, mode: 'SANDBOX' | 'LIVE' = 'SANDBOX') {
    const url = `${this.getBaseUrl(mode)}${endpoint}`;
    const headers = new Headers(options.headers || {});

    if (useToken) {
      const token = await this.getAccessToken(mode);
      headers.set('Authorization', `Bearer ${token}`);
    }

    const start = Date.now();
    const signal = options.signal || AbortSignal.timeout(8000);
    const res = await fetch(url, { ...options, headers, signal });
    const latencyMs = Date.now() - start;

    let body: any = null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      body = await res.json();
    } else {
      body = await res.text();
    }

    return {
      status: res.status,
      ok: res.ok,
      latencyMs,
      headers: Object.fromEntries(res.headers.entries()),
      body,
    };
  }

  clearCache() {
    this.cachedToken = null;
    this.tokenExpiresAt = 0;
  }

  async checkConnection(): Promise<{
    status: 'CONNECTED' | 'CONNECTION_FAILED' | 'NOT_CONFIGURED';
    connected: boolean;
    environment: 'PayPal Sandbox' | 'PayPal Live' | 'Unconfigured';
    clientIdConfigured: boolean;
    clientSecretConfigured: boolean;
    liveEnabled: boolean;
    latencyMs?: number;
    error?: string;
    checkedAt: string;
  }> {
    const clientId = CONFIG.PAYPAL.CLIENT_ID?.trim();
    const clientSecret = CONFIG.PAYPAL.CLIENT_SECRET?.trim();
    const isSandbox = CONFIG.PAYPAL.BASE_URL.includes('sandbox');
    const environment = !clientId ? 'Unconfigured' : isSandbox ? 'PayPal Sandbox' : 'PayPal Live';

    if (!clientId || !clientSecret) {
      return {
        status: 'NOT_CONFIGURED',
        connected: false,
        environment: 'Unconfigured',
        clientIdConfigured: Boolean(clientId),
        clientSecretConfigured: Boolean(clientSecret),
        liveEnabled: CONFIG.PAYPAL.LIVE_ENABLED,
        error: 'PayPal credentials not set. Set PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET in server environment.',
        checkedAt: new Date().toISOString(),
      };
    }

    try {
      const start = Date.now();
      const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const res = await this.fetchAPI(
        '/v1/oauth2/token',
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: 'grant_type=client_credentials',
        },
        false
      );

      const latencyMs = Date.now() - start;

      if (!res.ok || !res.body?.access_token) {
        const errorDesc = res.body?.error_description || res.body?.message || `HTTP ${res.status}`;
        return {
          status: 'CONNECTION_FAILED',
          connected: false,
          environment,
          clientIdConfigured: true,
          clientSecretConfigured: true,
          liveEnabled: CONFIG.PAYPAL.LIVE_ENABLED,
          latencyMs,
          error: `PayPal Authentication Failed: ${errorDesc}`,
          checkedAt: new Date().toISOString(),
        };
      }

      this.cachedToken = res.body.access_token as string;
      this.tokenExpiresAt = Date.now() + (res.body.expires_in || 3600) * 1000;

      return {
        status: 'CONNECTED',
        connected: true,
        environment,
        clientIdConfigured: true,
        clientSecretConfigured: true,
        liveEnabled: CONFIG.PAYPAL.LIVE_ENABLED,
        latencyMs,
        checkedAt: new Date().toISOString(),
      };
    } catch (err: any) {
      return {
        status: 'CONNECTION_FAILED',
        connected: false,
        environment,
        clientIdConfigured: true,
        clientSecretConfigured: true,
        liveEnabled: CONFIG.PAYPAL.LIVE_ENABLED,
        error: err.message || 'Network error reaching PayPal endpoint',
        checkedAt: new Date().toISOString(),
      };
    }
  }

  async getAccessToken(mode: 'SANDBOX' | 'LIVE' = 'SANDBOX'): Promise<string> {
    if (!CONFIG.PAYPAL.CLIENT_ID || !CONFIG.PAYPAL.CLIENT_SECRET) {
      throw new Error('[PayPal Client Error] PayPal Client ID or Secret is not configured in environment.');
    }

    const now = Date.now();
    if (this.cachedToken && now < this.tokenExpiresAt - 300_000) {
      return this.cachedToken;
    }

    const authHeader = Buffer.from(`${CONFIG.PAYPAL.CLIENT_ID}:${CONFIG.PAYPAL.CLIENT_SECRET}`).toString('base64');
    const res = await this.fetchAPI(
      '/v1/oauth2/token',
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      },
      false,
      mode
    );

    if (!res.ok || !res.body?.access_token) {
      throw new Error(`[PayPal OAuth Failed] HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    }

    this.cachedToken = res.body.access_token as string;
    this.tokenExpiresAt = now + (res.body.expires_in || 3600) * 1000;
    return this.cachedToken;
  }

  async createAuthorizeOrder(
    contractId: string,
    contractHash: string,
    totalAmount: string,
    milestones: Array<{ title: string; amount: string }>,
    currency = 'USD',
    requestId?: string,
    mode: 'SANDBOX' | 'LIVE' = 'SANDBOX'
  ) {
    const items = milestones.map((m, idx) => ({
      name: `Milestone ${idx + 1}: ${m.title}`.slice(0, 127),
      unit_amount: { currency_code: currency, value: m.amount },
      quantity: '1',
      category: 'DIGITAL_GOODS',
    }));

    const payload = {
      intent: 'AUTHORIZE',
      purchase_units: [
        {
          reference_id: `holdfast_${contractId}`,
          custom_id: contractHash,
          description: `Holdfast Authorization Hold for Contract ${contractId}`,
          amount: {
            currency_code: currency,
            value: totalAmount,
            breakdown: {
              item_total: { currency_code: currency, value: totalAmount },
            },
          },
          items,
        },
      ],
      application_context: {
        brand_name: 'Holdfast Protocol',
        landing_page: 'NO_PREFERENCE',
        user_action: 'CONTINUE',
        return_url: `${CONFIG.APP_URL}/api/paypal/return?contractId=${contractId}`,
        cancel_url: `${CONFIG.APP_URL}/api/paypal/cancel?contractId=${contractId}`,
      },
    };

    const reqId = requestId || crypto.randomUUID();
    const res = await this.fetchAPI(
      '/v2/checkout/orders',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'PayPal-Request-Id': reqId,
        },
        body: JSON.stringify(payload),
      },
      true,
      mode
    );

    if (!res.ok) {
      throw new Error(`[PayPal Create Order Failed] HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    }

    return {
      orderId: res.body.id as string,
      status: res.body.status as string,
      approveUrl: res.body.links?.find((l: any) => l.rel === 'approve')?.href as string | undefined,
      requestId: reqId,
    };
  }

  async getOrder(orderId: string, mode: 'SANDBOX' | 'LIVE' = 'SANDBOX'): Promise<any> {
    const res = await this.fetchAPI(`/v2/checkout/orders/${orderId}`, { method: 'GET' }, true, mode);
    if (!res.ok) {
      throw new Error(`[PayPal Get Order Failed] HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    }
    return res.body;
  }

  async authorizeOrder(orderId: string, requestId?: string, mode: 'SANDBOX' | 'LIVE' = 'SANDBOX'): Promise<PayPalAuthResult> {
    const reqId = requestId || crypto.randomUUID();
    const res = await this.fetchAPI(
      `/v2/checkout/orders/${orderId}/authorize`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'PayPal-Request-Id': reqId,
        },
      },
      true,
      mode
    );

    if (!res.ok) {
      const errDetail = res.body?.details?.[0]?.issue || res.body?.message || 'AUTHORIZE_FAILED';
      throw new Error(`[PayPal Authorize Failed] HTTP ${res.status} (${errDetail}): ${JSON.stringify(res.body)}`);
    }

    const auth = res.body.purchase_units?.[0]?.payments?.authorizations?.[0];
    if (!auth) {
      throw new Error(`[PayPal Authorize Failed] No authorization object in response: ${JSON.stringify(res.body)}`);
    }

    return {
      id: auth.id,
      status: auth.status,
      amount: auth.amount,
      expiration_time: auth.expiration_time,
    };
  }

  async captureTranche(
    authId: string,
    amount: string,
    isFinal: boolean,
    requestId?: string,
    currency = 'USD',
    mode: 'SANDBOX' | 'LIVE' = 'SANDBOX'
  ): Promise<PayPalCaptureResult> {
    const reqId = requestId || crypto.randomUUID();
    const payload = {
      amount: { currency_code: currency, value: amount },
      final_capture: isFinal,
      note_to_payer: 'Holdfast Milestone Verified: Acceptance Receipt Issued',
    };

    const res = await this.fetchAPI(
      `/v2/payments/authorizations/${authId}/capture`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'PayPal-Request-Id': reqId,
        },
        body: JSON.stringify(payload),
      },
      true,
      mode
    );

    if (!res.ok) {
      const errName = res.body?.name || 'CAPTURE_FAILED';
      const issue = res.body?.details?.[0]?.issue || res.body?.message;
      throw new Error(`[PayPal Capture Failed] HTTP ${res.status} (${errName} - ${issue}): ${JSON.stringify(res.body)}`);
    }

    return {
      id: res.body.id,
      status: res.body.status,
      amount: res.body.amount,
      final_capture: res.body.final_capture,
      create_time: res.body.create_time,
    };
  }

  async voidAuthorization(authId: string, requestId?: string, mode: 'SANDBOX' | 'LIVE' = 'SANDBOX'): Promise<{ success: boolean; status: number }> {
    const reqId = requestId || crypto.randomUUID();
    const res = await this.fetchAPI(
      `/v2/payments/authorizations/${authId}/void`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'PayPal-Request-Id': reqId,
        },
      },
      true,
      mode
    );

    if (res.status === 204 || res.status === 200 || res.ok) {
      return { success: true, status: res.status };
    }

    throw new Error(`[PayPal Void Failed] HTTP ${res.status}: ${JSON.stringify(res.body)}`);
  }

  async refundCapture(
    captureId: string,
    amount?: string,
    currency = 'USD',
    requestId?: string,
    mode: 'SANDBOX' | 'LIVE' = 'SANDBOX'
  ): Promise<PayPalRefundResult> {
    const reqId = requestId || crypto.randomUUID();
    const payload = amount ? { amount: { value: amount, currency_code: currency } } : {};
    const res = await this.fetchAPI(
      `/v2/payments/captures/${captureId}/refund`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'PayPal-Request-Id': reqId,
        },
        body: JSON.stringify(payload),
      },
      true,
      mode
    );

    if (!res.ok) {
      throw new Error(`[PayPal Refund Failed] HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    }

    return {
      id: res.body.id,
      status: res.body.status,
      amount: res.body.amount,
    };
  }

  async reconcileAuthorization(authId: string, mode: 'SANDBOX' | 'LIVE' = 'SANDBOX') {
    const res = await this.fetchAPI(`/v2/payments/authorizations/${authId}`, { method: 'GET' }, true, mode);
    if (!res.ok) {
      throw new Error(`[PayPal Reconcile Failed] HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    }
    return {
      id: res.body.id,
      status: res.body.status,
      amount: res.body.amount,
      expiration_time: res.body.expiration_time,
      custom_id: res.body.custom_id,
      links: res.body.links,
    };
  }

  async verifyWebhookSignature(
    headers: Record<string, string | string[] | undefined>,
    webhookEvent: any,
    mode: 'SANDBOX' | 'LIVE' = 'SANDBOX'
  ): Promise<{ verified: boolean; reason?: string }> {
    const webhookId = CONFIG.PAYPAL.WEBHOOK_ID?.trim();
    if (!webhookId) {
      return { verified: false, reason: 'PAYPAL_WEBHOOK_ID is not configured' };
    }

    const getHeader = (name: string) => {
      const val = headers[name.toLowerCase()] || headers[name];
      return Array.isArray(val) ? val[0] : val;
    };

    const transmissionId = getHeader('paypal-transmission-id');
    const transmissionTime = getHeader('paypal-transmission-time');
    const certUrl = getHeader('paypal-cert-url');
    const authAlgo = getHeader('paypal-auth-algo');
    const transmissionSig = getHeader('paypal-transmission-sig');

    if (!transmissionId || !transmissionTime || !certUrl || !authAlgo || !transmissionSig) {
      return { verified: false, reason: 'Missing required PayPal webhook signature headers' };
    }

    const res = await this.fetchAPI(
      '/v1/notifications/verify-webhook-signature',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth_algo: authAlgo,
          cert_url: certUrl,
          transmission_id: transmissionId,
          transmission_sig: transmissionSig,
          transmission_time: transmissionTime,
          webhook_id: webhookId,
          webhook_event: webhookEvent,
        }),
      },
      true,
      mode
    );

    if (!res.ok) {
      return { verified: false, reason: `PayPal verify API error HTTP ${res.status}` };
    }

    return {
      verified: res.body?.verification_status === 'SUCCESS',
      reason: res.body?.verification_status !== 'SUCCESS' ? `Status: ${res.body?.verification_status}` : undefined,
    };
  }
}

export const paypal = new PayPalClient();

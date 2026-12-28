export type ProviderIntegrationStage = 'PLANNED' | 'IMPLEMENTED' | 'SANDBOX_TESTED' | 'PRODUCTION_ENABLED';

export type NormalizedPaymentStatus =
  | 'CREATED'
  | 'REQUIRES_ACTION'
  | 'AUTHORIZED'
  | 'CAPTURED'
  | 'PARTIALLY_CAPTURED'
  | 'VOIDED'
  | 'REFUNDED'
  | 'FAILED'
  | 'RECONCILIATION_REQUIRED';

export type PaymentMethodType =
  | 'card'
  | 'upi'
  | 'netbanking'
  | 'wallet'
  | 'bank_transfer'
  | 'paypal'
  | 'bnpl';

export interface UnifiedPaymentInput {
  amountMinor: number; // Integer minor units (e.g. cents / paise)
  currency: string;
  paymentMethod: PaymentMethodType;
  captureMethod: 'automatic' | 'manual';
  reference: string;
  idempotencyKey: string;
  mode: 'SANDBOX' | 'LIVE';
  metadata?: Record<string, string>;
}

export interface NormalizedPaymentResult {
  providerPaymentId: string;
  providerOrderId?: string;
  status: NormalizedPaymentStatus;
  amountMinor: number;
  currency: string;
  approvalUrl?: string;
  clientSecret?: string;
  rawStatus: string;
}

export interface ProviderHealthResult {
  provider: string;
  configured: boolean;
  healthy: boolean;
  stage: ProviderIntegrationStage;
  latencyMs?: number;
  error?: string;
}

export interface PaymentProviderAdapter {
  id: string;
  name: string;
  stage: ProviderIntegrationStage;
  supportedCurrencies: string[];
  supportedMethods: PaymentMethodType[];
  supportsAuthorizeCapture: boolean;
  supportsRefund: boolean;
  isConfigured(mode: 'SANDBOX' | 'LIVE'): boolean;
  checkHealth(mode: 'SANDBOX' | 'LIVE'): Promise<ProviderHealthResult>;
  createPayment(input: UnifiedPaymentInput): Promise<NormalizedPaymentResult>;
  getPayment(providerPaymentId: string, mode: 'SANDBOX' | 'LIVE'): Promise<NormalizedPaymentResult>;
  capturePayment(providerPaymentId: string, amountMinor: number, currency: string, idempotencyKey: string, mode: 'SANDBOX' | 'LIVE'): Promise<NormalizedPaymentResult>;
  refundPayment(providerPaymentId: string, amountMinor: number | undefined, currency: string, idempotencyKey: string, mode: 'SANDBOX' | 'LIVE'): Promise<{ refundId: string; status: string }>;
  voidPayment(providerPaymentId: string, idempotencyKey: string, mode: 'SANDBOX' | 'LIVE'): Promise<{ status: string }>;
  verifyWebhook(headers: Record<string, string | string[] | undefined>, rawBody: string, parsedBody: any): Promise<{ verified: boolean; reason?: string }>;
}

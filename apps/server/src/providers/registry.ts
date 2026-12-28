import { PayPalProviderAdapter } from './paypalAdapter.js';
import { StripeProviderAdapter } from './stripeAdapter.js';
import { RazorpayProviderAdapter } from './razorpayAdapter.js';
import { PaymentMethodType, PaymentProviderAdapter, ProviderIntegrationStage } from './types.js';

export interface ProviderDescriptor {
  id: string;
  name: string;
  stage: ProviderIntegrationStage;
  configuredSandbox: boolean;
  configuredLive: boolean;
  supportedCurrencies: string[];
  supportedMethods: PaymentMethodType[];
  supportsAuthorizeCapture: boolean;
  supportsRefund: boolean;
}

const PLANNED_PROVIDERS: ProviderDescriptor[] = [
  { id: 'adyen', name: 'Adyen', stage: 'PLANNED', configuredSandbox: false, configuredLive: false, supportedCurrencies: ['USD', 'EUR', 'GBP'], supportedMethods: ['card', 'wallet', 'bank_transfer'], supportsAuthorizeCapture: true, supportsRefund: true },
  { id: 'checkout', name: 'Checkout.com', stage: 'PLANNED', configuredSandbox: false, configuredLive: false, supportedCurrencies: ['USD', 'EUR', 'GBP'], supportedMethods: ['card', 'wallet'], supportsAuthorizeCapture: true, supportsRefund: true },
  { id: 'worldpay', name: 'Worldpay', stage: 'PLANNED', configuredSandbox: false, configuredLive: false, supportedCurrencies: ['USD', 'EUR', 'GBP'], supportedMethods: ['card'], supportsAuthorizeCapture: true, supportsRefund: true },
  { id: 'braintree', name: 'Braintree', stage: 'PLANNED', configuredSandbox: false, configuredLive: false, supportedCurrencies: ['USD', 'EUR'], supportedMethods: ['card', 'paypal', 'wallet'], supportsAuthorizeCapture: true, supportsRefund: true },
  { id: 'payu', name: 'PayU', stage: 'PLANNED', configuredSandbox: false, configuredLive: false, supportedCurrencies: ['INR'], supportedMethods: ['upi', 'card', 'netbanking'], supportsAuthorizeCapture: false, supportsRefund: true },
  { id: 'cashfree', name: 'Cashfree', stage: 'PLANNED', configuredSandbox: false, configuredLive: false, supportedCurrencies: ['INR'], supportedMethods: ['upi', 'card', 'netbanking'], supportsAuthorizeCapture: false, supportsRefund: true },
  { id: 'phonepe', name: 'PhonePe Payment Gateway', stage: 'PLANNED', configuredSandbox: false, configuredLive: false, supportedCurrencies: ['INR'], supportedMethods: ['upi'], supportsAuthorizeCapture: false, supportsRefund: true },
  { id: 'square', name: 'Square', stage: 'PLANNED', configuredSandbox: false, configuredLive: false, supportedCurrencies: ['USD', 'CAD', 'GBP', 'AUD'], supportedMethods: ['card', 'wallet'], supportsAuthorizeCapture: true, supportsRefund: true },
  { id: 'mollie', name: 'Mollie', stage: 'PLANNED', configuredSandbox: false, configuredLive: false, supportedCurrencies: ['EUR'], supportedMethods: ['card', 'bank_transfer', 'bnpl'], supportsAuthorizeCapture: false, supportsRefund: true },
];

class ProviderRegistry {
  private adapters = new Map<string, PaymentProviderAdapter>();
  private circuitOpenUntil = new Map<string, number>();

  constructor() {
    this.register(new PayPalProviderAdapter());
    this.register(new StripeProviderAdapter());
    this.register(new RazorpayProviderAdapter());
  }

  register(adapter: PaymentProviderAdapter) {
    this.adapters.set(adapter.id, adapter);
  }

  getAdapter(id: string): PaymentProviderAdapter | null {
    return this.adapters.get(id) || null;
  }

  recordFailure(providerId: string) {
    // Open circuit breaker for 60 seconds after repeated provider failure
    this.circuitOpenUntil.set(providerId, Date.now() + 60_000);
  }

  isCircuitOpen(providerId: string): boolean {
    const until = this.circuitOpenUntil.get(providerId) || 0;
    return Date.now() < until;
  }

  listAllProviders(): ProviderDescriptor[] {
    const active: ProviderDescriptor[] = Array.from(this.adapters.values()).map((a) => ({
      id: a.id,
      name: a.name,
      stage: a.stage,
      configuredSandbox: a.isConfigured('SANDBOX'),
      configuredLive: a.isConfigured('LIVE'),
      supportedCurrencies: a.supportedCurrencies,
      supportedMethods: a.supportedMethods,
      supportsAuthorizeCapture: a.supportsAuthorizeCapture,
      supportsRefund: a.supportsRefund,
    }));
    return [...active, ...PLANNED_PROVIDERS];
  }

  /**
   * Intelligent routing selector: matches currency, payment method, configuration, and circuit breaker state.
   */
  selectProvider(params: {
    requestedProvider: string;
    currency: string;
    paymentMethod: PaymentMethodType;
    mode: 'SANDBOX' | 'LIVE';
  }): { adapter: PaymentProviderAdapter; reason: string; fallbackProviders: string[] } {
    const cur = params.currency.toUpperCase();

    if (params.requestedProvider && params.requestedProvider !== 'auto') {
      const explicit = this.getAdapter(params.requestedProvider);
      if (!explicit) {
        throw new Error(`Provider '${params.requestedProvider}' is not implemented yet (status: PLANNED or unknown).`);
      }
      if (!explicit.supportedCurrencies.includes(cur)) {
        throw new Error(`Provider '${explicit.id}' does not support currency ${cur}.`);
      }
      if (!explicit.supportedMethods.includes(params.paymentMethod)) {
        throw new Error(`Provider '${explicit.id}' does not support payment method '${params.paymentMethod}'.`);
      }
      return {
        adapter: explicit,
        reason: `Explicitly routed to ${explicit.name}`,
        fallbackProviders: [],
      };
    }

    const candidates = Array.from(this.adapters.values()).filter(
      (a) =>
        a.supportedCurrencies.includes(cur) &&
        a.supportedMethods.includes(params.paymentMethod) &&
        !this.isCircuitOpen(a.id)
    );

    const configured = candidates.filter((a) => a.isConfigured(params.mode));
    if (configured.length > 0) {
      return {
        adapter: configured[0],
        reason: `Auto-routed by currency (${cur}) and method (${params.paymentMethod}) to configured provider ${configured[0].name}`,
        fallbackProviders: configured.slice(1).map((c) => c.id),
      };
    }

    if (candidates.length > 0) {
      throw new Error(
        `Eligible providers (${candidates.map((c) => c.id).join(', ')}) exist for ${cur}/${params.paymentMethod}, but none have ${params.mode} credentials configured.`
      );
    }

    throw new Error(`No implemented provider supports ${cur} with payment method '${params.paymentMethod}'.`);
  }
}

export const providerRegistry = new ProviderRegistry();

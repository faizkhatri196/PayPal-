import crypto from 'node:crypto';
import { CONFIG } from '../config.js';
import { AcceptanceReceipt, db, Milestone, Contract } from '../db/store.js';
import { DeterministicResult } from '../verifier/deterministic.js';
import { AdversarialResult } from '../verifier/adversarial.js';

/**
 * Recursive canonical JSON serializer for deterministic hashing and HMAC signing.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const keys = Object.keys(value as Record<string, unknown>).sort();
  const entries = keys.map(
    (k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`
  );
  return `{${entries.join(',')}}`;
}

function getSigningSecretForKey(keyId?: string): string {
  if (keyId && keyId !== CONFIG.SECURITY.RECEIPT_KEY_ID && CONFIG.SECURITY.RECEIPT_LEGACY_SECRET) {
    return CONFIG.SECURITY.RECEIPT_LEGACY_SECRET;
  }
  return CONFIG.SECURITY.RECEIPT_SECRET;
}

function buildCanonicalReceiptPayload(receipt: {
  receipt_id: string;
  contract_id: string;
  milestone_id: string;
  paypal_order_id: string;
  paypal_auth_id: string;
  paypal_capture_id: string;
  settled_amount: string;
  currency: string;
  deliverable_hash: string;
  issued_at: string;
  receipt_version?: number;
  key_id?: string;
}): string {
  if (receipt.receipt_version === 2) {
    return canonicalJson({
      version: 2,
      key_id: receipt.key_id || CONFIG.SECURITY.RECEIPT_KEY_ID,
      receipt_id: receipt.receipt_id,
      contract_id: receipt.contract_id,
      milestone_id: receipt.milestone_id,
      paypal_order_id: receipt.paypal_order_id,
      paypal_auth_id: receipt.paypal_auth_id,
      paypal_capture_id: receipt.paypal_capture_id,
      settled_amount: receipt.settled_amount,
      currency: receipt.currency,
      deliverable_hash: receipt.deliverable_hash,
      issued_at: receipt.issued_at,
    });
  }

  // Legacy v1 pipe-delimited format for backwards compatibility
  return [
    receipt.receipt_id,
    receipt.contract_id,
    receipt.milestone_id,
    receipt.paypal_order_id,
    receipt.paypal_auth_id,
    receipt.paypal_capture_id,
    receipt.settled_amount,
    receipt.currency,
    receipt.deliverable_hash,
    receipt.issued_at,
  ].join('|');
}

export function issueAcceptanceReceipt(
  contract: Contract,
  milestone: Milestone,
  captureId: string,
  deterministicResult: DeterministicResult,
  adversarialResult: AdversarialResult
): AcceptanceReceipt {
  const receiptId = `rcpt_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const keyId = CONFIG.SECURITY.RECEIPT_KEY_ID;
  const receiptVersion = 2;

  const checks = deterministicResult.checks_run.map(
    (c) => `${c.name}: ${c.passed ? 'PASS' : 'FAIL'} - ${c.message}`
  );

  const payloadToSign = buildCanonicalReceiptPayload({
    receipt_id: receiptId,
    contract_id: contract.id,
    milestone_id: milestone.id,
    paypal_order_id: contract.paypal_order_id || 'UNKNOWN',
    paypal_auth_id: contract.paypal_auth_id || 'UNKNOWN',
    paypal_capture_id: captureId,
    settled_amount: milestone.amount,
    currency: milestone.currency,
    deliverable_hash: deterministicResult.deliverable_hash,
    issued_at: now,
    receipt_version: receiptVersion,
    key_id: keyId,
  });

  const secret = getSigningSecretForKey(keyId);
  const signature = crypto
    .createHmac('sha256', secret)
    .update(payloadToSign)
    .digest('hex');

  const receipt: AcceptanceReceipt = {
    receipt_id: receiptId,
    contract_id: contract.id,
    milestone_id: milestone.id,
    milestone_title: milestone.title,
    settled_amount: milestone.amount,
    currency: milestone.currency,
    paypal_order_id: contract.paypal_order_id || 'UNKNOWN',
    paypal_auth_id: contract.paypal_auth_id || 'UNKNOWN',
    paypal_capture_id: captureId,
    deliverable_hash: deterministicResult.deliverable_hash,
    verifier_summary: {
      gate1_deterministic_passed: deterministicResult.passed,
      gate2_adversarial_veto_passed: !adversarialResult.vetoed,
      checks,
    },
    issued_at: now,
    receipt_version: receiptVersion,
    key_id: keyId,
    digital_signature: signature,
  };

  db.saveReceipt(receipt);
  return receipt;
}

export function verifyReceiptSignature(receipt: AcceptanceReceipt): boolean {
  if (!receipt.digital_signature || typeof receipt.digital_signature !== 'string') {
    return false;
  }

  const payloadToSign = buildCanonicalReceiptPayload(receipt);
  const secret = getSigningSecretForKey(receipt.key_id);
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(payloadToSign)
    .digest('hex');

  const actualBuf = Buffer.from(receipt.digital_signature, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length || actualBuf.length === 0) {
    return false;
  }

  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function formatDisputeEvidencePacket(receipt: AcceptanceReceipt, contract: Contract): string {
  const sigValid = verifyReceiptSignature(receipt);
  return `=== PAYPAL DISPUTE EVIDENCE PACKET: ACCEPTANCE PROOF ===
Receipt ID: ${receipt.receipt_id}
Receipt Version: v${receipt.receipt_version || 1} (Key ID: ${receipt.key_id || 'v1-default'})
Issued At: ${receipt.issued_at}

1. TRANSACTION IDENTIFIERS
- PayPal Order ID: ${receipt.paypal_order_id}
- PayPal Authorization ID: ${receipt.paypal_auth_id}
- PayPal Capture ID: ${receipt.paypal_capture_id}
- Settled Amount: $${receipt.settled_amount} ${receipt.currency}

2. COUNTERPARTY DETAILS
- Buyer Agent: ${contract.buyer_agent_id}
- Worker Agent: ${contract.worker_agent_id}
- Contract Description: ${contract.description}
- Milestone: ${receipt.milestone_title}

3. PROOF OF ACCEPTANCE & VERIFICATION
- SHA-256 Deliverable Hash: ${receipt.deliverable_hash}
- Deterministic Assertions Passed: ${receipt.verifier_summary.gate1_deterministic_passed ? 'YES' : 'NO'}
- Adversarial Anti-Fraud Review: ${receipt.verifier_summary.gate2_adversarial_veto_passed ? 'APPROVED' : 'REJECTED'}
- Check Traces:
  ${receipt.verifier_summary.checks.map((c) => `  * ${c}`).join('\n')}

4. CRYPTOGRAPHIC INTEGRITY VERIFICATION
- Digital Signature (HMAC-SHA256): ${receipt.digital_signature}
- Signature Verified: ${sigValid ? 'VALID' : 'INVALID'}
- Integrity Note: HMAC-SHA256 verifies payload integrity and origin authenticity against server-managed signing keys; storage durability is enforced by PostgreSQL audit persistence.
========================================================`;
}

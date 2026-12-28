import crypto from 'node:crypto';
import { db, Contract, Milestone, MilestoneCriteria } from '../db/store.js';
import { paypal } from '../paypal/client.js';
import { runDeterministicVerification } from '../verifier/deterministic.js';
import { runAdversarialAudit } from '../verifier/adversarial.js';
import { issueAcceptanceReceipt } from './receipt.js';
import {
  toCents,
  toDecimalString,
  validateMilestonesSum,
  validateCaptureBounds,
} from '../utils/money.js';
import { AiProviderName } from '../ai/types.js';

export interface CreateContractParams {
  organization_id?: string;
  title: string;
  description: string;
  buyer_agent_id: string;
  worker_agent_id: string;
  milestones: Array<{
    title: string;
    description: string;
    amount: string;
    criteria: MilestoneCriteria;
  }>;
}

export class EscrowOrchestrator {
  private inFlightLocks = new Set<string>();

  private acquireLock(contractId: string) {
    if (this.inFlightLocks.has(contractId)) {
      throw new Error(`[CONCURRENCY CONFLICT] An operation is already in progress for contract ${contractId}`);
    }
    this.inFlightLocks.add(contractId);
  }

  private releaseLock(contractId: string) {
    this.inFlightLocks.delete(contractId);
  }

  async createContract(params: CreateContractParams) {
    const contractId = `ct_${crypto.randomUUID().slice(0, 8)}`;
    const contractHash = `hash_${crypto.randomBytes(6).toString('hex')}`;

    const milestoneAmounts = params.milestones.map((m) => toDecimalString(toCents(m.amount)));
    const totalCents = milestoneAmounts.reduce((sum, amt) => sum + toCents(amt), 0);
    const totalAmount = toDecimalString(totalCents);

    validateMilestonesSum(milestoneAmounts, totalAmount);

    const milestones: Milestone[] = params.milestones.map((m, idx) => ({
      id: `ms_${crypto.randomUUID().slice(0, 8)}`,
      contract_id: contractId,
      sequence: idx + 1,
      title: m.title,
      description: m.description,
      amount: milestoneAmounts[idx],
      currency: 'USD',
      status: 'PENDING',
      criteria: m.criteria,
    }));

    const orderReqId = `ord_${crypto.randomUUID()}`;
    const orderResult = await paypal.createAuthorizeOrder(
      contractId,
      contractHash,
      totalAmount,
      milestones.map((m) => ({ title: m.title, amount: m.amount })),
      'USD',
      orderReqId
    );

    const contract = db.createContract({
      id: contractId,
      organization_id: params.organization_id,
      title: params.title,
      description: params.description,
      buyer_agent_id: params.buyer_agent_id,
      worker_agent_id: params.worker_agent_id,
      total_amount: totalAmount,
      currency: 'USD',
      status: 'AWAITING_APPROVAL',
      operation_state: 'PENDING',
      paypal_order_id: orderResult.orderId,
      paypal_approve_url: orderResult.approveUrl,
      custom_contract_hash: contractHash,
      milestones,
    });

    db.recordPaymentOperation({
      id: `op_${crypto.randomUUID().slice(0, 10)}`,
      organization_id: params.organization_id,
      contract_id: contractId,
      type: 'ORDER_CREATE',
      state: 'PENDING',
      amount: totalAmount,
      currency: 'USD',
      paypal_request_id: orderReqId,
      paypal_resource_id: orderResult.orderId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    return contract;
  }

  async confirmHold(contractId: string) {
    this.acquireLock(contractId);
    try {
      const contract = db.getContract(contractId);
      if (!contract) throw new Error(`Contract ${contractId} not found`);
      if (!contract.paypal_order_id) throw new Error('Contract missing PayPal order ID');

      const isDemo = contract.paypal_order_id.startsWith('DEMO_') || contract.id.startsWith('ct_demo_');
      const authReqId = `auth_${crypto.randomUUID()}`;
      let authResult: any;

      if (isDemo) {
        authResult = {
          id: `AUTH_DEMO_${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          status: 'CREATED',
          amount: { currency_code: contract.currency, value: contract.total_amount },
          expiration_time: new Date(Date.now() + 29 * 86400 * 1000).toISOString(),
        };
      } else {
        try {
          authResult = await paypal.authorizeOrder(contract.paypal_order_id, authReqId);
        } catch (err: any) {
          db.updateContract(contractId, { operation_state: 'RECONCILIATION_REQUIRED' });
          db.recordPaymentOperation({
            id: `op_${crypto.randomUUID().slice(0, 10)}`,
            organization_id: contract.organization_id,
            contract_id: contractId,
            type: 'AUTHORIZE',
            state: 'RECONCILIATION_REQUIRED',
            amount: contract.total_amount,
            currency: contract.currency,
            paypal_request_id: authReqId,
            error_message: err.message,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
          throw err;
        }
      }

      const updated = db.updateContract(contractId, {
        status: 'ESCROW_HELD',
        operation_state: 'AUTHORIZED',
        paypal_auth_id: authResult.id,
        auth_expires_at: authResult.expiration_time || new Date(Date.now() + 29 * 86400 * 1000).toISOString(),
      });

      db.recordPaymentOperation({
        id: `op_${crypto.randomUUID().slice(0, 10)}`,
        organization_id: contract.organization_id,
        contract_id: contractId,
        type: 'AUTHORIZE',
        state: 'AUTHORIZED',
        amount: contract.total_amount,
        currency: contract.currency,
        paypal_request_id: authReqId,
        paypal_resource_id: authResult.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      return {
        contract: updated,
        authorization: authResult,
      };
    } finally {
      this.releaseLock(contractId);
    }
  }

  async submitAndVerifyMilestone(
    contractId: string,
    milestoneId: string,
    payload: any,
    preferredProvider?: AiProviderName
  ) {
    this.acquireLock(contractId);
    try {
      const contract = db.getContract(contractId);
      if (!contract) throw new Error(`Contract ${contractId} not found`);
      if (contract.status !== 'ESCROW_HELD' && contract.status !== 'PARTIALLY_SETTLED') {
        throw new Error(`Cannot submit deliverable in contract status ${contract.status}`);
      }

      const milestone = contract.milestones.find((m) => m.id === milestoneId);
      if (!milestone) throw new Error(`Milestone ${milestoneId} not found`);
      if (milestone.status === 'ACCEPTED_SETTLED') {
        throw new Error(`Milestone ${milestoneId} is already settled`);
      }

      const settledMilestones = contract.milestones
        .filter((m) => m.status === 'ACCEPTED_SETTLED')
        .map((m) => m.amount);

      validateCaptureBounds(contract.total_amount, settledMilestones, milestone.amount);

      db.updateMilestone(contractId, milestoneId, {
        status: 'VERIFYING',
        deliverable_payload: payload,
      });
      db.updateContract(contractId, { operation_state: 'VERIFICATION_PENDING' });

      // GATE 1: Deterministic Verifier (sole authority to permit fund progression)
      const deterministicResult = runDeterministicVerification(payload, milestone.criteria);
      if (!deterministicResult.passed) {
        db.updateMilestone(contractId, milestoneId, {
          status: 'REJECTED',
          deliverable_hash: deterministicResult.deliverable_hash,
          verification_trace: deterministicResult,
          rejection_reason: deterministicResult.failure_reason,
        });
        db.updateContract(contractId, { operation_state: 'REJECTED' });
        return {
          accepted: false,
          gate: 'GATE_1_DETERMINISTIC',
          reason: deterministicResult.failure_reason,
          trace: deterministicResult,
        };
      }

      // GATE 2: Adversarial Auditor (Veto-Only + Fail-Safe on Unavailability)
      const adversarialResult = await runAdversarialAudit(
        payload,
        `${milestone.title}: ${milestone.description}`,
        preferredProvider
      );

      if (adversarialResult.vetoed) {
        db.updateMilestone(contractId, milestoneId, {
          status: 'REJECTED',
          deliverable_hash: deterministicResult.deliverable_hash,
          verification_trace: { deterministic: deterministicResult, adversarial: adversarialResult },
          rejection_reason: adversarialResult.veto_reason,
        });
        db.updateContract(contractId, { operation_state: 'REJECTED' });
        return {
          accepted: false,
          gate: 'GATE_2_ADVERSARIAL_VETO',
          reason: adversarialResult.veto_reason,
          injection_detected: adversarialResult.injection_detected,
          trace: adversarialResult,
        };
      }

      const isDemo = contract.paypal_order_id?.startsWith('DEMO_') || contract.id.startsWith('ct_demo_');

      // Critical fail-safe: For real (non-demo) transactions, AI unavailability or uncertainty
      // must NEVER silently approve a payment. Enter REVIEW_REQUIRED / human approval queue.
      if (!isDemo && (adversarialResult.state === 'UNAVAILABLE' || adversarialResult.state === 'REVIEW_REQUIRED' || adversarialResult.requires_human_review)) {
        db.updateMilestone(contractId, milestoneId, {
          status: 'DELIVERED',
          deliverable_hash: deterministicResult.deliverable_hash,
          verification_trace: { deterministic: deterministicResult, adversarial: adversarialResult },
        });
        db.updateContract(contractId, { operation_state: 'VERIFICATION_PENDING' });

        db.createApproval({
          organization_id: contract.organization_id,
          operation: 'TRANCHE_CAPTURE',
          contract_id: contractId,
          milestone_id: milestoneId,
          contract_title: `${contract.title} — ${milestone.title}`,
          amount: milestone.amount,
          currency: milestone.currency,
          requested_by: 'SYSTEM_VERIFIER',
          required_role: 'MANAGER',
          policy_checks: deterministicResult.checks_run.map((c) => ({
            code: c.name,
            passed: c.passed,
            message: c.message,
          })),
          ai_risk_severity: adversarialResult.state === 'UNAVAILABLE' ? 'medium' : 'high',
          ai_recommendation_summary: adversarialResult.veto_reason || 'Manual review required before capture.',
        });

        return {
          accepted: false,
          pending_review: true,
          gate: 'GATE_2_SAFE_REVIEW',
          reason: adversarialResult.veto_reason || 'AI verification unavailable or flagged for human review',
          trace: { deterministic: deterministicResult, adversarial: adversarialResult },
        };
      }

      return await this.executeCaptureInternal(contract, milestone, deterministicResult, adversarialResult, isDemo);
    } finally {
      this.releaseLock(contractId);
    }
  }

  async approveAndCaptureMilestone(contractId: string, milestoneId: string, approverId: string) {
    this.acquireLock(contractId);
    try {
      const contract = db.getContract(contractId);
      if (!contract) throw new Error(`Contract ${contractId} not found`);
      const milestone = contract.milestones.find((m) => m.id === milestoneId);
      if (!milestone) throw new Error(`Milestone ${milestoneId} not found`);
      if (milestone.status === 'ACCEPTED_SETTLED') {
        throw new Error(`Milestone ${milestoneId} is already settled`);
      }

      const settledMilestones = contract.milestones
        .filter((m) => m.status === 'ACCEPTED_SETTLED')
        .map((m) => m.amount);
      validateCaptureBounds(contract.total_amount, settledMilestones, milestone.amount);

      const deterministicResult = milestone.verification_trace?.deterministic ||
        runDeterministicVerification(milestone.deliverable_payload, milestone.criteria);
      if (!deterministicResult.passed) {
        throw new Error('Cannot approve capture: deterministic checks did not pass');
      }

      const adversarialResult = milestone.verification_trace?.adversarial || {
        state: 'PASS',
        vetoed: false,
        requires_human_review: false,
        injection_detected: false,
        prompt_version: 'manual-override',
        confidence: 1.0,
      };

      const isDemo = contract.paypal_order_id?.startsWith('DEMO_') || contract.id.startsWith('ct_demo_');
      db.logAudit(contractId, 'HUMAN_CAPTURE_APPROVED', { milestoneId, approverId });
      return await this.executeCaptureInternal(contract, milestone, deterministicResult, adversarialResult, isDemo);
    } finally {
      this.releaseLock(contractId);
    }
  }

  private async executeCaptureInternal(
    contract: Contract,
    milestone: Milestone,
    deterministicResult: any,
    adversarialResult: any,
    isDemo: boolean
  ) {
    const remainingActive = contract.milestones.filter(
      (m) => m.id !== milestone.id && (m.status === 'PENDING' || m.status === 'VERIFYING' || m.status === 'DELIVERED')
    );
    const isFinalCapture = remainingActive.length === 0;
    const captureReqId = `cap_${crypto.randomUUID()}`;
    let captureResult: any;

    if (isDemo) {
      captureResult = {
        id: `CAP_DEMO_${crypto.randomUUID().slice(0, 10).toUpperCase()}`,
        status: 'COMPLETED',
        amount: { currency_code: milestone.currency, value: milestone.amount },
        final_capture: isFinalCapture,
        create_time: new Date().toISOString(),
      };
    } else {
      if (!contract.paypal_auth_id) {
        throw new Error('Missing PayPal authorization ID for capture');
      }
      db.updateContract(contract.id, { operation_state: 'CAPTURE_PENDING' });
      try {
        captureResult = await paypal.captureTranche(
          contract.paypal_auth_id,
          milestone.amount,
          isFinalCapture,
          captureReqId,
          milestone.currency
        );
      } catch (err: any) {
        // Never assume failed HTTP means payment did not happen: mark RECONCILIATION_REQUIRED
        db.updateContract(contract.id, { operation_state: 'RECONCILIATION_REQUIRED' });
        db.recordPaymentOperation({
          id: `op_${crypto.randomUUID().slice(0, 10)}`,
          organization_id: contract.organization_id,
          contract_id: contract.id,
          milestone_id: milestone.id,
          type: isFinalCapture ? 'CAPTURE' : 'PARTIAL_CAPTURE',
          state: 'RECONCILIATION_REQUIRED',
          amount: milestone.amount,
          currency: milestone.currency,
          paypal_request_id: captureReqId,
          error_message: err.message,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        throw err;
      }
    }

    const receipt = issueAcceptanceReceipt(
      contract,
      milestone,
      captureResult.id,
      deterministicResult,
      adversarialResult
    );
    if (contract.organization_id) {
      receipt.organization_id = contract.organization_id;
      db.saveReceipt(receipt);
    }

    const updatedMilestone = db.updateMilestone(contract.id, milestone.id, {
      status: 'ACCEPTED_SETTLED',
      deliverable_hash: deterministicResult.deliverable_hash,
      paypal_capture_id: captureResult.id,
      settled_at: new Date().toISOString(),
      verification_trace: { deterministic: deterministicResult, adversarial: adversarialResult },
    });

    const newContractStatus = isFinalCapture ? 'COMPLETED' : 'PARTIALLY_SETTLED';
    db.updateContract(contract.id, {
      status: newContractStatus,
      operation_state: 'CAPTURED',
    });

    db.recordPaymentOperation({
      id: `op_${crypto.randomUUID().slice(0, 10)}`,
      organization_id: contract.organization_id,
      contract_id: contract.id,
      milestone_id: milestone.id,
      type: isFinalCapture ? 'CAPTURE' : 'PARTIAL_CAPTURE',
      state: 'CAPTURED',
      amount: milestone.amount,
      currency: milestone.currency,
      paypal_request_id: captureReqId,
      paypal_resource_id: captureResult.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    return {
      accepted: true,
      capture: captureResult,
      receipt,
      milestone: updatedMilestone,
      contract_status: newContractStatus,
    };
  }

  async voidRemainder(contractId: string) {
    this.acquireLock(contractId);
    try {
      const contract = db.getContract(contractId);
      if (!contract) throw new Error(`Contract ${contractId} not found`);

      const isDemo = contract.paypal_order_id?.startsWith('DEMO_') || contract.id.startsWith('ct_demo_');
      const voidReqId = `void_${crypto.randomUUID()}`;
      let voidResult: any;

      if (isDemo) {
        voidResult = { success: true, status: 200, is_demo: true };
      } else {
        if (!contract.paypal_auth_id) throw new Error('Contract has no active authorization to void');
        db.updateContract(contractId, { operation_state: 'VOID_PENDING' });
        voidResult = await paypal.voidAuthorization(contract.paypal_auth_id, voidReqId);
      }

      for (const m of contract.milestones) {
        if (m.status !== 'ACCEPTED_SETTLED') {
          db.updateMilestone(contractId, m.id, { status: 'VOIDED' });
        }
      }

      const updated = db.updateContract(contractId, { status: 'VOIDED', operation_state: 'VOIDED' });
      db.recordPaymentOperation({
        id: `op_${crypto.randomUUID().slice(0, 10)}`,
        organization_id: contract.organization_id,
        contract_id: contractId,
        type: 'VOID',
        state: 'VOIDED',
        amount: contract.total_amount,
        currency: contract.currency,
        paypal_request_id: voidReqId,
        paypal_resource_id: contract.paypal_auth_id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      return { success: true, contract: updated, voidResult };
    } finally {
      this.releaseLock(contractId);
    }
  }

  async refundMilestoneCapture(contractId: string, milestoneId: string, amount?: string) {
    this.acquireLock(contractId);
    try {
      const contract = db.getContract(contractId);
      if (!contract) throw new Error(`Contract ${contractId} not found`);
      const milestone = contract.milestones.find((m) => m.id === milestoneId);
      if (!milestone || !milestone.paypal_capture_id) {
        throw new Error('Milestone has no captured payment to refund');
      }

      const refundAmt = amount ? toDecimalString(toCents(amount)) : milestone.amount;
      const refundReqId = `ref_${crypto.randomUUID()}`;
      const isDemo = contract.paypal_order_id?.startsWith('DEMO_') || contract.id.startsWith('ct_demo_');

      const refundResult = isDemo
        ? { id: `REF_DEMO_${crypto.randomUUID().slice(0, 8).toUpperCase()}`, status: 'COMPLETED', amount: { currency_code: milestone.currency, value: refundAmt } }
        : await paypal.refundCapture(milestone.paypal_capture_id, refundAmt, milestone.currency, refundReqId);

      db.recordPaymentOperation({
        id: `op_${crypto.randomUUID().slice(0, 10)}`,
        organization_id: contract.organization_id,
        contract_id: contractId,
        milestone_id: milestoneId,
        type: 'REFUND',
        state: 'CAPTURED',
        amount: refundAmt,
        currency: milestone.currency,
        paypal_request_id: refundReqId,
        paypal_resource_id: refundResult.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      db.logAudit(contractId, 'CAPTURE_REFUNDED', { milestoneId, refundId: refundResult.id, amount: refundAmt });
      return { success: true, refund: refundResult };
    } finally {
      this.releaseLock(contractId);
    }
  }

  async reconcile(contractId: string) {
    this.acquireLock(contractId);
    try {
      const contract = db.getContract(contractId);
      if (!contract) throw new Error(`Contract ${contractId} not found`);
      if (!contract.paypal_auth_id) throw new Error('No authorization ID to reconcile');

      const liveAuth = await paypal.reconcileAuthorization(contract.paypal_auth_id);
      const isExpired = liveAuth.status === 'EXPIRED' || (liveAuth.expiration_time && new Date(liveAuth.expiration_time).getTime() < Date.now());
      if (isExpired) {
        db.updateContract(contractId, { operation_state: 'EXPIRED' });
      } else if (liveAuth.status === 'VOIDED') {
        db.updateContract(contractId, { status: 'VOIDED', operation_state: 'VOIDED' });
      } else if (liveAuth.status === 'CAPTURED') {
        db.updateContract(contractId, { operation_state: 'CAPTURED' });
      } else if (liveAuth.status === 'CREATED') {
        db.updateContract(contractId, { operation_state: 'AUTHORIZED' });
      }

      db.logAudit(contractId, 'RECONCILED_WITH_PAYPAL', liveAuth);

      return {
        contract_id: contractId,
        local_status: contract.status,
        paypal_status: liveAuth.status,
        held_amount: liveAuth.amount,
        expiration_time: liveAuth.expiration_time,
        custom_id_matched: liveAuth.custom_id === contract.custom_contract_hash,
        liveAuth,
      };
    } finally {
      this.releaseLock(contractId);
    }
  }
}

export const orchestrator = new EscrowOrchestrator();

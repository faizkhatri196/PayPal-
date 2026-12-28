import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { CONFIG } from '../config.js';
import { authStore } from '../auth/store.js';
import { signAccessToken } from '../auth/jwt.js';
import { authenticate, requireOrgPermission } from '../auth/middleware.js';
import { canAssignRole, OrgRole } from '../auth/rbac.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { sendOtpEmail } from '../utils/mailer.js';
import { cache } from '../utils/redis.js';
import { db } from '../db/store.js';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  fullName: z.string().min(2).max(100),
  organizationName: z.string().min(2).max(100).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function setRefreshCookie(res: Response, refreshToken: string) {
  res.cookie('hf_refresh_token', refreshToken, {
    httpOnly: true,
    secure: CONFIG.IS_PRODUCTION,
    sameSite: CONFIG.IS_PRODUCTION ? 'none' : 'lax',
    maxAge: CONFIG.SECURITY.REFRESH_TOKEN_TTL_DAYS * 86400 * 1000,
    path: '/api',
  });
}

function sanitizeUser(u: any) {
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    avatarUrl: u.avatarUrl || null,
    emailVerified: u.emailVerified,
    createdAt: u.createdAt,
  };
}

authRouter.post('/auth/register', async (req: Request, res: Response) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input', details: parsed.error.issues },
      });
    }

    const existing = await authStore.findUserByEmail(parsed.data.email);
    if (existing) {
      return res.status(409).json({
        error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists' },
      });
    }

    const { user } = await authStore.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      fullName: parsed.data.fullName,
    });

    const otpIssued = await authStore.issueEmailOtp(user.email);
    const emailResult = otpIssued
      ? await sendOtpEmail(user.email, user.fullName, otpIssued.otp)
      : { sent: false, provider: 'unconfigured' as const };

    const orgName = parsed.data.organizationName?.trim() || `${parsed.data.fullName.split(' ')[0]}'s Workspace`;
    const { org } = await authStore.createOrganization({ name: orgName, ownerUserId: user.id });

    await authStore.createNotification({
      organizationId: org.id,
      userId: user.id,
      type: 'ONBOARDING',
      title: 'Welcome to Holdfast',
      message: 'Your Sandbox workspace is ready. Verify your email with the 6-digit OTP sent to your address.',
    });

    const accessToken = signAccessToken({ sub: user.id, email: user.email, orgId: org.id });
    const refreshToken = await authStore.createRefreshToken(user.id, CONFIG.SECURITY.REFRESH_TOKEN_TTL_DAYS, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setRefreshCookie(res, refreshToken);

    return res.status(201).json({
      user: sanitizeUser(user),
      organizations: [{ ...org, role: 'OWNER' }],
      activeOrganizationId: org.id,
      accessToken,
      otpSent: emailResult.sent,
      otpProvider: emailResult.provider,
      ...(CONFIG.IS_PRODUCTION ? {} : { devOtp: otpIssued?.otp }),
    });
  } catch (err: any) {
    return res.status(500).json({ error: { code: 'REGISTER_FAILED', message: err.message } });
  }
});

authRouter.post('/auth/login', async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid email and password are required' } });
    }

    const user = await authStore.verifyUserCredentials(parsed.data.email, parsed.data.password);
    if (!user) {
      db.addAuditLog({
        id: `audit_auth_${Date.now()}`,
        event: 'AUTH_LOGIN_FAILED',
        actor: parsed.data.email,
        details: { ip: req.ip },
        timestamp: new Date().toISOString(),
      });
      return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });
    }

    const organizations = await authStore.getUserOrganizations(user.id);
    const activeOrgId = organizations[0]?.id;
    db.addAuditLog({
      id: `audit_auth_${Date.now()}`,
      organization_id: activeOrgId,
      event: 'AUTH_LOGIN_SUCCESS',
      actor: user.email,
      details: { ip: req.ip },
      timestamp: new Date().toISOString(),
    });

    const accessToken = signAccessToken({ sub: user.id, email: user.email, orgId: activeOrgId });
    const refreshToken = await authStore.createRefreshToken(user.id, CONFIG.SECURITY.REFRESH_TOKEN_TTL_DAYS, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    setRefreshCookie(res, refreshToken);

    return res.json({
      user: sanitizeUser(user),
      organizations,
      activeOrganizationId: activeOrgId || null,
      accessToken,
    });
  } catch (err: any) {
    return res.status(500).json({ error: { code: 'LOGIN_FAILED', message: err.message } });
  }
});

authRouter.post('/auth/refresh', async (req: Request, res: Response) => {
  try {
    const rawRefresh = req.cookies?.hf_refresh_token || req.body?.refreshToken;
    if (!rawRefresh) {
      return res.status(401).json({ error: { code: 'NO_REFRESH_TOKEN', message: 'Refresh token missing' } });
    }

    const rotated = await authStore.rotateRefreshToken(rawRefresh, CONFIG.SECURITY.REFRESH_TOKEN_TTL_DAYS, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    if (!rotated) {
      res.clearCookie('hf_refresh_token', { path: '/api' });
      return res.status(401).json({ error: { code: 'INVALID_REFRESH_TOKEN', message: 'Session expired, please log in again' } });
    }

    const user = await authStore.findUserById(rotated.userId);
    if (!user) {
      return res.status(401).json({ error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    }

    const organizations = await authStore.getUserOrganizations(user.id);
    const accessToken = signAccessToken({ sub: user.id, email: user.email, orgId: organizations[0]?.id });
    setRefreshCookie(res, rotated.newRefreshToken);

    return res.json({
      accessToken,
      user: sanitizeUser(user),
      organizations,
    });
  } catch (err: any) {
    return res.status(500).json({ error: { code: 'REFRESH_FAILED', message: err.message } });
  }
});

authRouter.post('/auth/logout', async (req: Request, res: Response) => {
  const rawRefresh = req.cookies?.hf_refresh_token || req.body?.refreshToken;
  if (rawRefresh) {
    await authStore.revokeRefreshToken(rawRefresh);
  }
  res.clearCookie('hf_refresh_token', { path: '/api' });
  return res.json({ ok: true });
});

authRouter.post('/auth/verify-email', async (req: Request, res: Response) => {
  const token = z.string().min(10).safeParse(req.body?.token);
  if (!token.success) {
    return res.status(400).json({ error: { code: 'INVALID_TOKEN', message: 'Verification token is required' } });
  }
  const user = await authStore.verifyEmailToken(token.data);
  if (!user) {
    return res.status(400).json({ error: { code: 'INVALID_TOKEN', message: 'Invalid or expired verification token' } });
  }
  return res.json({ ok: true, user: sanitizeUser(user) });
});

authRouter.post('/auth/send-otp', async (req: Request, res: Response) => {
  const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid email is required' } });
  }
  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const cooldownKey = `otp_cooldown:${normalizedEmail}`;
  if (CONFIG.NODE_ENV !== 'test' && !process.env.VITEST && (await cache.get(cooldownKey))) {
    return res.status(429).json({
      error: { code: 'OTP_COOLDOWN', message: 'Please wait 60 seconds before requesting another verification code.' },
    });
  }
  const issued = await authStore.issueEmailOtp(normalizedEmail);
  if (!issued) {
    return res.status(404).json({
      error: { code: 'EMAIL_NOT_FOUND', message: 'No registered account found for this email address.' },
    });
  }
  await cache.set(cooldownKey, '1', 60);
  const emailResult = await sendOtpEmail(issued.user.email, issued.user.fullName, issued.otp);
  db.addAuditLog({
    id: `audit_otp_${Date.now()}`,
    event: 'AUTH_OTP_SENT',
    actor: issued.user.email,
    details: { sent: emailResult.sent, provider: emailResult.provider },
    timestamp: new Date().toISOString(),
  });
  return res.json({
    ok: true,
    sent: emailResult.sent,
    provider: emailResult.provider,
    expiresInSeconds: 300,
    message: emailResult.sent
      ? `A 6-digit verification OTP has been sent to ${issued.user.email} (valid for 5 minutes).`
      : `Email provider is not configured on the server (${emailResult.error || 'configure RESEND_API_KEY or SMTP_*'}).`,
    ...(CONFIG.IS_PRODUCTION ? {} : { devOtp: issued.otp }),
  });
});

authRouter.post('/auth/verify-otp', async (req: Request, res: Response) => {
  const parsed = z.object({
    email: z.string().email(),
    otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Valid email and 6-digit OTP required' } });
  }
  const result = await authStore.verifyEmailOtp(parsed.data.email, parsed.data.otp);
  if (!result.user) {
    db.addAuditLog({
      id: `audit_otp_${Date.now()}`,
      event: 'AUTH_OTP_FAILED',
      actor: parsed.data.email,
      details: { reason: result.reason },
      timestamp: new Date().toISOString(),
    });
    return res.status(400).json({ error: { code: 'INVALID_OTP', message: result.reason || 'Invalid or expired 6-digit verification code' } });
  }
  db.addAuditLog({
    id: `audit_otp_${Date.now()}`,
    event: 'AUTH_OTP_VERIFIED',
    actor: result.user.email,
    details: {},
    timestamp: new Date().toISOString(),
  });
  return res.json({ ok: true, user: sanitizeUser(result.user) });
});

authRouter.post('/auth/sessions/revoke-all', authenticate, async (req: Request, res: Response) => {
  await authStore.revokeAllUserRefreshTokens(req.auth!.userId);
  res.clearCookie('hf_refresh_token', { path: '/api' });
  db.addAuditLog({
    id: `audit_rev_${Date.now()}`,
    event: 'AUTH_SESSIONS_REVOKED',
    actor: req.auth!.email,
    details: { userId: req.auth!.userId },
    timestamp: new Date().toISOString(),
  });
  return res.json({ ok: true, message: 'All active sessions revoked.' });
});

authRouter.post('/auth/forgot-password', async (req: Request, res: Response) => {
  const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid email is required' } });
  }
  const rawToken = await authStore.createPasswordReset(parsed.data.email);
  return res.json({
    ok: true,
    message: 'If an account exists for that email, a password reset link has been issued.',
    ...(CONFIG.IS_PRODUCTION || !rawToken ? {} : { devResetToken: rawToken }),
  });
});

authRouter.post('/auth/reset-password', async (req: Request, res: Response) => {
  const parsed = z.object({
    token: z.string().min(10),
    newPassword: z.string().min(8).max(128),
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid token and password (min 8 chars) required' } });
  }
  const ok = await authStore.completePasswordReset(parsed.data.token, parsed.data.newPassword);
  if (!ok) {
    return res.status(400).json({ error: { code: 'INVALID_TOKEN', message: 'Invalid or expired reset token' } });
  }
  return res.json({ ok: true });
});

authRouter.get('/auth/me', authenticate, async (req: Request, res: Response) => {
  const user = await authStore.findUserById(req.auth!.userId);
  if (!user) {
    return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
  }
  const organizations = await authStore.getUserOrganizations(user.id);
  return res.json({
    user: sanitizeUser(user),
    organizations,
    activeOrganizationId: req.auth!.organizationId || organizations[0]?.id || null,
  });
});

authRouter.patch('/auth/profile', authenticate, async (req: Request, res: Response) => {
  const parsed = z.object({
    fullName: z.string().min(2).max(100).optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().min(8).max(128).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid profile update' } });
  }

  const user = await authStore.findUserById(req.auth!.userId);
  if (!user) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });

  const updates: any = {};
  if (parsed.data.fullName) updates.fullName = parsed.data.fullName.trim();
  if (parsed.data.newPassword) {
    if (!parsed.data.currentPassword || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
      return res.status(400).json({ error: { code: 'INVALID_PASSWORD', message: 'Current password is incorrect' } });
    }
    updates.passwordHash = await hashPassword(parsed.data.newPassword);
  }

  const updated = await authStore.updateUser(user.id, updates);
  return res.json({ user: sanitizeUser(updated) });
});

// --- Organization & Team Management ---

authRouter.post('/orgs', authenticate, async (req: Request, res: Response) => {
  const parsed = z.object({ name: z.string().min(2).max(100) }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Organization name must be 2-100 characters' } });
  }
  const { org, membership } = await authStore.createOrganization({
    name: parsed.data.name,
    ownerUserId: req.auth!.userId,
  });
  return res.status(201).json({ organization: { ...org, role: membership.role } });
});

authRouter.get('/orgs/:orgId', authenticate, requireOrgPermission('org:read'), async (req: Request, res: Response) => {
  const org = await authStore.getOrganization(String(req.params.orgId));
  if (!org) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Organization not found' } });
  return res.json({ organization: { ...org, role: req.auth!.role } });
});

authRouter.patch('/orgs/:orgId', authenticate, requireOrgPermission('settings:manage'), async (req: Request, res: Response) => {
  const parsed = z.object({
    name: z.string().min(2).max(100).optional(),
    paypalMode: z.enum(['SANDBOX', 'LIVE']).optional(),
    aiProvider: z.enum(['gemini', 'groq', 'openai']).optional(),
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid organization settings' } });
  }
  if (parsed.data.paypalMode === 'LIVE' && !CONFIG.PAYPAL.LIVE_ENABLED) {
    return res.status(400).json({
      error: { code: 'LIVE_MODE_DISABLED', message: 'PayPal Live mode requires PAYPAL_LIVE_ENABLED=true and live credentials on the server.' },
    });
  }
  const updated = await authStore.updateOrganization(String(req.params.orgId), parsed.data);
  return res.json({ organization: updated });
});

authRouter.get('/orgs/:orgId/members', authenticate, requireOrgPermission('members:read'), async (req: Request, res: Response) => {
  const [members, invites] = await Promise.all([
    authStore.listMembers(String(req.params.orgId)),
    authStore.listInvites(String(req.params.orgId)),
  ]);
  return res.json({ members, invites });
});

authRouter.post('/orgs/:orgId/invites', authenticate, requireOrgPermission('members:manage'), async (req: Request, res: Response) => {
  const parsed = z.object({
    email: z.string().email(),
    role: z.enum(['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER']),
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid email and role required' } });
  }
  if (!canAssignRole(req.auth!.role!, parsed.data.role as OrgRole)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot invite user with higher or equal restricted role' } });
  }
  const { invite, rawToken } = await authStore.createInvite({
    organizationId: String(req.params.orgId),
    email: parsed.data.email,
    role: parsed.data.role as OrgRole,
    invitedById: req.auth!.userId,
  });
  return res.status(201).json({
    invite: { id: invite.id, email: invite.email, role: invite.role, expiresAt: invite.expiresAt },
    ...(CONFIG.IS_PRODUCTION ? {} : { devInviteToken: rawToken }),
  });
});

authRouter.post('/orgs/invites/accept', authenticate, async (req: Request, res: Response) => {
  const parsed = z.object({ token: z.string().min(10) }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invite token is required' } });
  }
  const result = await authStore.acceptInvite(parsed.data.token, req.auth!.userId);
  if (!result) {
    return res.status(400).json({ error: { code: 'INVALID_INVITE', message: 'Invite token is invalid or expired' } });
  }
  return res.json({ ok: true, organizationId: result.orgId, role: result.role });
});

authRouter.patch('/orgs/:orgId/members/:userId', authenticate, requireOrgPermission('members:manage'), async (req: Request, res: Response) => {
  const parsed = z.object({ role: z.enum(['OWNER', 'ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER']) }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid role required' } });
  }
  if (!canAssignRole(req.auth!.role!, parsed.data.role as OrgRole)) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient privilege to assign this role' } });
  }
  const updated = await authStore.updateMemberRole(String(req.params.orgId), String(req.params.userId), parsed.data.role as OrgRole);
  if (!updated) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Member not found' } });
  return res.json({ member: updated });
});

authRouter.delete('/orgs/:orgId/members/:userId', authenticate, requireOrgPermission('members:manage'), async (req: Request, res: Response) => {
  const members = await authStore.listMembers(String(req.params.orgId));
  const target = members.find((m) => m.userId === String(req.params.userId));
  if (!target) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Member not found' } });
  if (target.role === 'OWNER') {
    const ownerCount = members.filter((m) => m.role === 'OWNER').length;
    if (ownerCount <= 1) {
      return res.status(400).json({ error: { code: 'LAST_OWNER', message: 'Cannot remove the last OWNER of an organization' } });
    }
  }
  await authStore.removeMember(String(req.params.orgId), String(req.params.userId));
  return res.json({ ok: true });
});

// --- API Keys (for MCP & Developer Integrations) ---

authRouter.get('/orgs/:orgId/api-keys', authenticate, requireOrgPermission('apikeys:manage'), async (req: Request, res: Response) => {
  const keys = await authStore.listApiKeys(String(req.params.orgId));
  return res.json({
    apiKeys: keys.map((k) => ({
      id: k.id,
      name: k.name,
      keyPrefix: k.keyPrefix,
      role: k.role,
      lastUsedAt: k.lastUsedAt,
      revokedAt: k.revokedAt,
      createdAt: k.createdAt,
    })),
  });
});

authRouter.post('/orgs/:orgId/api-keys', authenticate, requireOrgPermission('apikeys:manage'), async (req: Request, res: Response) => {
  const parsed = z.object({
    name: z.string().min(2).max(80),
    role: z.enum(['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER']).default('OPERATOR'),
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid key name and role required' } });
  }
  const { record, rawKey } = await authStore.createApiKey({
    organizationId: String(req.params.orgId),
    name: parsed.data.name,
    role: parsed.data.role as OrgRole,
    createdById: req.auth!.userId,
  });
  return res.status(201).json({
    apiKey: { id: record.id, name: record.name, keyPrefix: record.keyPrefix, role: record.role, createdAt: record.createdAt },
    rawKey,
    warning: 'Store this API key securely now. It will not be shown again.',
  });
});

authRouter.delete('/orgs/:orgId/api-keys/:keyId', authenticate, requireOrgPermission('apikeys:manage'), async (req: Request, res: Response) => {
  const ok = await authStore.revokeApiKey(String(req.params.orgId), String(req.params.keyId));
  if (!ok) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API key not found' } });
  return res.json({ ok: true });
});

// --- Notifications ---

authRouter.get('/orgs/:orgId/notifications', authenticate, requireOrgPermission('org:read'), async (req: Request, res: Response) => {
  const notifications = await authStore.listNotifications(String(req.params.orgId), req.auth!.userId);
  return res.json({ notifications });
});

authRouter.post('/orgs/:orgId/notifications/:id/read', authenticate, requireOrgPermission('org:read'), async (req: Request, res: Response) => {
  const ok = await authStore.markNotificationRead(String(req.params.orgId), String(req.params.id));
  return res.json({ ok });
});

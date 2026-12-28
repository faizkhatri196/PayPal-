import crypto from 'node:crypto';
import { getPrisma } from '../db/prisma.js';
import { OrgRole } from './rbac.js';
import { generateSecureToken, hashPassword, hashToken, verifyPassword } from './password.js';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  avatarUrl?: string | null;
  emailVerified: boolean;
  emailVerifyToken?: string | null;
  passwordResetToken?: string | null;
  passwordResetExpires?: Date | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  paypalMode: 'SANDBOX' | 'LIVE';
  aiProvider: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemberRecord {
  id: string;
  organizationId: string;
  userId: string;
  role: OrgRole;
  createdAt: Date;
  user?: {
    id: string;
    email: string;
    fullName: string;
    emailVerified: boolean;
  };
}

export interface InviteRecord {
  id: string;
  organizationId: string;
  email: string;
  role: OrgRole;
  tokenHash: string;
  invitedById: string;
  expiresAt: Date;
  acceptedAt?: Date | null;
  createdAt: Date;
}

export interface ApiKeyRecord {
  id: string;
  organizationId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  role: OrgRole;
  createdById: string;
  lastUsedAt?: Date | null;
  revokedAt?: Date | null;
  createdAt: Date;
}

export interface NotificationRecord {
  id: string;
  organizationId: string;
  userId?: string | null;
  type: string;
  title: string;
  message: string;
  readAt?: Date | null;
  metadata?: any;
  createdAt: Date;
}

// In-memory store used ONLY when DATABASE_URL is not configured (e.g. unit tests / local zero-config dev)
class MemoryAuthStore {
  users = new Map<string, UserRecord>();
  refreshTokens = new Map<string, { id: string; userId: string; tokenHash: string; expiresAt: Date; revokedAt?: Date | null; userAgent?: string; ipAddress?: string }>();
  orgs = new Map<string, OrganizationRecord>();
  members = new Map<string, MemberRecord>();
  invites = new Map<string, InviteRecord>();
  apiKeys = new Map<string, ApiKeyRecord>();
  notifications: NotificationRecord[] = [];
}

const mem = new MemoryAuthStore();

function slugify(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'org';
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

export class AuthStore {
  async createUser(params: { email: string; password: string; fullName: string }): Promise<{ user: UserRecord; verifyToken: string }> {
    const email = params.email.trim().toLowerCase();
    const passwordHash = await hashPassword(params.password);
    const verifyToken = generateSecureToken(24);
    const prisma = getPrisma();

    if (prisma) {
      const created = await prisma.user.create({
        data: {
          email,
          passwordHash,
          fullName: params.fullName.trim(),
          emailVerified: false,
          emailVerifyToken: hashToken(verifyToken),
        },
      });
      return { user: created, verifyToken };
    }

    for (const u of mem.users.values()) {
      if (u.email === email) throw new Error('Email already registered');
    }

    const now = new Date();
    const user: UserRecord = {
      id: `usr_${crypto.randomUUID().slice(0, 12)}`,
      email,
      passwordHash,
      fullName: params.fullName.trim(),
      avatarUrl: null,
      emailVerified: false,
      emailVerifyToken: hashToken(verifyToken),
      passwordResetToken: null,
      passwordResetExpires: null,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    mem.users.set(user.id, user);
    return { user, verifyToken };
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    const prisma = getPrisma();
    if (prisma) {
      return prisma.user.findUnique({ where: { email: normalized } });
    }
    for (const u of mem.users.values()) {
      if (u.email === normalized) return u;
    }
    return null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const prisma = getPrisma();
    if (prisma) {
      return prisma.user.findUnique({ where: { id } });
    }
    return mem.users.get(id) || null;
  }

  async updateUser(id: string, updates: Partial<Pick<UserRecord, 'fullName' | 'avatarUrl' | 'emailVerified' | 'emailVerifyToken' | 'passwordHash' | 'passwordResetToken' | 'passwordResetExpires'>>): Promise<UserRecord | null> {
    const prisma = getPrisma();
    if (prisma) {
      return prisma.user.update({ where: { id }, data: updates });
    }
    const existing = mem.users.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...updates, updatedAt: new Date() };
    mem.users.set(id, updated);
    return updated;
  }

  async verifyUserCredentials(email: string, password: string): Promise<UserRecord | null> {
    const user = await this.findUserByEmail(email);
    if (!user || user.status !== 'ACTIVE') return null;
    const ok = await verifyPassword(password, user.passwordHash);
    return ok ? user : null;
  }

  async verifyEmailToken(token: string): Promise<UserRecord | null> {
    const tokenHash = hashToken(token);
    const prisma = getPrisma();
    if (prisma) {
      const user = await prisma.user.findFirst({ where: { emailVerifyToken: tokenHash } });
      if (!user) return null;
      return prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true, emailVerifyToken: null },
      });
    }
    for (const u of mem.users.values()) {
      if (u.emailVerifyToken === tokenHash) {
        u.emailVerified = true;
        u.emailVerifyToken = null;
        u.updatedAt = new Date();
        return u;
      }
    }
    return null;
  }

  async issueEmailOtp(email: string): Promise<{ user: UserRecord; otp: string } | null> {
    const user = await this.findUserByEmail(email);
    if (!user) return null;
    const otp = String(crypto.randomInt(100000, 999999));
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5-minute OTP expiry
    const otpPayload = `${hashToken(`${user.email}:${otp}`)}:${expiresAt}:0`;
    await this.updateUser(user.id, { emailVerifyToken: otpPayload });
    return { user, otp };
  }

  async verifyEmailOtp(email: string, otp: string): Promise<{ user: UserRecord | null; reason?: string }> {
    const user = await this.findUserByEmail(email);
    if (!user || !user.emailVerifyToken) {
      return { user: null, reason: 'No active OTP found. Request a new verification code.' };
    }
    const [storedHash, expiresStr, attemptsStr] = user.emailVerifyToken.split(':');
    const expiresAt = parseInt(expiresStr || '0', 10);
    const attempts = parseInt(attemptsStr || '0', 10);
    if (!storedHash || !expiresAt || Date.now() > expiresAt) {
      await this.updateUser(user.id, { emailVerifyToken: null });
      return { user: null, reason: 'Verification code expired (5-minute limit). Request a new code.' };
    }
    if (attempts >= 5) {
      await this.updateUser(user.id, { emailVerifyToken: null });
      return { user: null, reason: 'Maximum verification attempts exceeded. Request a new code.' };
    }
    const expectedHash = hashToken(`${user.email}:${otp.trim()}`);
    if (storedHash !== expectedHash) {
      const nextAttempts = attempts + 1;
      await this.updateUser(user.id, {
        emailVerifyToken: nextAttempts >= 5 ? null : `${storedHash}:${expiresAt}:${nextAttempts}`,
      });
      return { user: null, reason: `Invalid verification code (${5 - nextAttempts} attempts remaining).` };
    }
    const updated = await this.updateUser(user.id, { emailVerified: true, emailVerifyToken: null });
    return { user: updated };
  }

  async createPasswordReset(email: string): Promise<string | null> {
    const user = await this.findUserByEmail(email);
    if (!user) return null;
    const rawToken = generateSecureToken(24);
    const tokenHash = hashToken(rawToken);
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await this.updateUser(user.id, { passwordResetToken: tokenHash, passwordResetExpires: expires });
    return rawToken;
  }

  async completePasswordReset(token: string, newPassword: string): Promise<boolean> {
    const tokenHash = hashToken(token);
    const now = new Date();
    const prisma = getPrisma();
    let user: UserRecord | null = null;
    if (prisma) {
      user = await prisma.user.findFirst({ where: { passwordResetToken: tokenHash } });
    } else {
      for (const u of mem.users.values()) {
        if (u.passwordResetToken === tokenHash) {
          user = u;
          break;
        }
      }
    }
    if (!user || !user.passwordResetExpires || user.passwordResetExpires < now) return false;
    const passwordHash = await hashPassword(newPassword);
    await this.updateUser(user.id, { passwordHash, passwordResetToken: null, passwordResetExpires: null });
    await this.revokeAllUserRefreshTokens(user.id);
    return true;
  }

  async createRefreshToken(userId: string, ttlDays: number, meta?: { userAgent?: string; ipAddress?: string }): Promise<string> {
    const rawToken = generateSecureToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + ttlDays * 86400 * 1000);
    const prisma = getPrisma();

    if (prisma) {
      await prisma.refreshToken.create({
        data: {
          userId,
          tokenHash,
          expiresAt,
          userAgent: meta?.userAgent,
          ipAddress: meta?.ipAddress,
        },
      });
      return rawToken;
    }

    mem.refreshTokens.set(tokenHash, {
      id: `rt_${crypto.randomUUID().slice(0, 12)}`,
      userId,
      tokenHash,
      expiresAt,
      revokedAt: null,
      userAgent: meta?.userAgent,
      ipAddress: meta?.ipAddress,
    });
    return rawToken;
  }

  async rotateRefreshToken(rawToken: string, ttlDays: number, meta?: { userAgent?: string; ipAddress?: string }): Promise<{ userId: string; newRefreshToken: string } | null> {
    const tokenHash = hashToken(rawToken);
    const prisma = getPrisma();

    if (prisma) {
      const existing = await prisma.refreshToken.findUnique({ where: { tokenHash } });
      if (!existing || existing.revokedAt || existing.expiresAt < new Date()) return null;
      await prisma.refreshToken.update({ where: { id: existing.id }, data: { revokedAt: new Date() } });
      const newRefreshToken = await this.createRefreshToken(existing.userId, ttlDays, meta);
      return { userId: existing.userId, newRefreshToken };
    }

    const existing = mem.refreshTokens.get(tokenHash);
    if (!existing || existing.revokedAt || existing.expiresAt < new Date()) return null;
    existing.revokedAt = new Date();
    const newRefreshToken = await this.createRefreshToken(existing.userId, ttlDays, meta);
    return { userId: existing.userId, newRefreshToken };
  }

  async revokeRefreshToken(rawToken: string): Promise<void> {
    const tokenHash = hashToken(rawToken);
    const prisma = getPrisma();
    if (prisma) {
      await prisma.refreshToken.updateMany({ where: { tokenHash }, data: { revokedAt: new Date() } });
      return;
    }
    const existing = mem.refreshTokens.get(tokenHash);
    if (existing) existing.revokedAt = new Date();
  }

  async revokeAllUserRefreshTokens(userId: string): Promise<void> {
    const prisma = getPrisma();
    if (prisma) {
      await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      return;
    }
    for (const rt of mem.refreshTokens.values()) {
      if (rt.userId === userId && !rt.revokedAt) rt.revokedAt = new Date();
    }
  }

  async createOrganization(params: { name: string; ownerUserId: string }): Promise<{ org: OrganizationRecord; membership: MemberRecord }> {
    const slug = slugify(params.name);
    const prisma = getPrisma();
    if (prisma) {
      return prisma.$transaction(async (tx) => {
        const org = await tx.organization.create({
          data: { name: params.name.trim(), slug },
        });
        const membership = await tx.organizationMember.create({
          data: { organizationId: org.id, userId: params.ownerUserId, role: 'OWNER' },
        });
        return { org, membership: { ...membership, role: membership.role as OrgRole } };
      });
    }

    const now = new Date();
    const org: OrganizationRecord = {
      id: `org_${crypto.randomUUID().slice(0, 12)}`,
      name: params.name.trim(),
      slug,
      paypalMode: 'SANDBOX',
      aiProvider: 'gemini',
      createdAt: now,
      updatedAt: now,
    };
    mem.orgs.set(org.id, org);
    const membership: MemberRecord = {
      id: `mem_${crypto.randomUUID().slice(0, 12)}`,
      organizationId: org.id,
      userId: params.ownerUserId,
      role: 'OWNER',
      createdAt: now,
    };
    mem.members.set(`${org.id}:${params.ownerUserId}`, membership);
    return { org, membership };
  }

  async getOrganization(orgId: string): Promise<OrganizationRecord | null> {
    const prisma = getPrisma();
    if (prisma) {
      return prisma.organization.findUnique({ where: { id: orgId } });
    }
    return mem.orgs.get(orgId) || null;
  }

  async updateOrganization(orgId: string, data: Partial<Pick<OrganizationRecord, 'name' | 'paypalMode' | 'aiProvider'>>): Promise<OrganizationRecord | null> {
    const prisma = getPrisma();
    if (prisma) {
      return prisma.organization.update({ where: { id: orgId }, data });
    }
    const existing = mem.orgs.get(orgId);
    if (!existing) return null;
    const updated = { ...existing, ...data, updatedAt: new Date() };
    mem.orgs.set(orgId, updated);
    return updated;
  }

  async getUserOrganizations(userId: string): Promise<Array<OrganizationRecord & { role: OrgRole }>> {
    const prisma = getPrisma();
    if (prisma) {
      const memberships = await prisma.organizationMember.findMany({
        where: { userId },
        include: { organization: true },
        orderBy: { createdAt: 'asc' },
      });
      return memberships.map((m) => ({ ...m.organization, role: m.role as OrgRole }));
    }
    const results: Array<OrganizationRecord & { role: OrgRole }> = [];
    for (const m of mem.members.values()) {
      if (m.userId === userId) {
        const org = mem.orgs.get(m.organizationId);
        if (org) results.push({ ...org, role: m.role });
      }
    }
    return results;
  }

  async getMembership(orgId: string, userId: string): Promise<MemberRecord | null> {
    const prisma = getPrisma();
    if (prisma) {
      const m = await prisma.organizationMember.findUnique({
        where: { organizationId_userId: { organizationId: orgId, userId } },
      });
      return m ? { ...m, role: m.role as OrgRole } : null;
    }
    return mem.members.get(`${orgId}:${userId}`) || null;
  }

  async listMembers(orgId: string): Promise<MemberRecord[]> {
    const prisma = getPrisma();
    if (prisma) {
      const rows = await prisma.organizationMember.findMany({
        where: { organizationId: orgId },
        include: { user: { select: { id: true, email: true, fullName: true, emailVerified: true } } },
        orderBy: { createdAt: 'asc' },
      });
      return rows.map((r) => ({ ...r, role: r.role as OrgRole }));
    }
    const res: MemberRecord[] = [];
    for (const m of mem.members.values()) {
      if (m.organizationId === orgId) {
        const u = mem.users.get(m.userId);
        res.push({
          ...m,
          user: u ? { id: u.id, email: u.email, fullName: u.fullName, emailVerified: u.emailVerified } : undefined,
        });
      }
    }
    return res;
  }

  async updateMemberRole(orgId: string, userId: string, role: OrgRole): Promise<MemberRecord | null> {
    const prisma = getPrisma();
    if (prisma) {
      const updated = await prisma.organizationMember.update({
        where: { organizationId_userId: { organizationId: orgId, userId } },
        data: { role },
      });
      return { ...updated, role: updated.role as OrgRole };
    }
    const key = `${orgId}:${userId}`;
    const m = mem.members.get(key);
    if (!m) return null;
    m.role = role;
    return m;
  }

  async removeMember(orgId: string, userId: string): Promise<boolean> {
    const prisma = getPrisma();
    if (prisma) {
      await prisma.organizationMember.delete({
        where: { organizationId_userId: { organizationId: orgId, userId } },
      });
      return true;
    }
    return mem.members.delete(`${orgId}:${userId}`);
  }

  async createInvite(params: { organizationId: string; email: string; role: OrgRole; invitedById: string }): Promise<{ invite: InviteRecord; rawToken: string }> {
    const rawToken = generateSecureToken(24);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 86400 * 1000);
    const email = params.email.trim().toLowerCase();
    const prisma = getPrisma();

    if (prisma) {
      const inv = await prisma.organizationInvite.create({
        data: {
          organizationId: params.organizationId,
          email,
          role: params.role,
          tokenHash,
          invitedById: params.invitedById,
          expiresAt,
        },
      });
      return { invite: { ...inv, role: inv.role as OrgRole }, rawToken };
    }

    const invite: InviteRecord = {
      id: `inv_${crypto.randomUUID().slice(0, 12)}`,
      organizationId: params.organizationId,
      email,
      role: params.role,
      tokenHash,
      invitedById: params.invitedById,
      expiresAt,
      acceptedAt: null,
      createdAt: new Date(),
    };
    mem.invites.set(tokenHash, invite);
    return { invite, rawToken };
  }

  async acceptInvite(rawToken: string, userId: string): Promise<{ orgId: string; role: OrgRole } | null> {
    const tokenHash = hashToken(rawToken);
    const now = new Date();
    const prisma = getPrisma();

    if (prisma) {
      const inv = await prisma.organizationInvite.findUnique({ where: { tokenHash } });
      if (!inv || inv.acceptedAt || inv.expiresAt < now) return null;
      await prisma.$transaction(async (tx) => {
        await tx.organizationInvite.update({ where: { id: inv.id }, data: { acceptedAt: now } });
        await tx.organizationMember.upsert({
          where: { organizationId_userId: { organizationId: inv.organizationId, userId } },
          create: { organizationId: inv.organizationId, userId, role: inv.role },
          update: { role: inv.role },
        });
      });
      return { orgId: inv.organizationId, role: inv.role as OrgRole };
    }

    const inv = mem.invites.get(tokenHash);
    if (!inv || inv.acceptedAt || inv.expiresAt < now) return null;
    inv.acceptedAt = now;
    mem.members.set(`${inv.organizationId}:${userId}`, {
      id: `mem_${crypto.randomUUID().slice(0, 12)}`,
      organizationId: inv.organizationId,
      userId,
      role: inv.role,
      createdAt: now,
    });
    return { orgId: inv.organizationId, role: inv.role };
  }

  async listInvites(orgId: string): Promise<InviteRecord[]> {
    const prisma = getPrisma();
    if (prisma) {
      const rows = await prisma.organizationInvite.findMany({
        where: { organizationId: orgId, acceptedAt: null },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map((r) => ({ ...r, role: r.role as OrgRole }));
    }
    return Array.from(mem.invites.values()).filter((i) => i.organizationId === orgId && !i.acceptedAt);
  }

  async createApiKey(params: { organizationId: string; name: string; role: OrgRole; createdById: string }): Promise<{ record: ApiKeyRecord; rawKey: string }> {
    const rawSecret = generateSecureToken(24);
    const rawKey = `hf_live_${rawSecret}`;
    const keyPrefix = rawKey.slice(0, 14);
    const keyHash = hashToken(rawKey);
    const prisma = getPrisma();

    if (prisma) {
      const record = await prisma.apiKey.create({
        data: {
          organizationId: params.organizationId,
          name: params.name.trim(),
          keyPrefix,
          keyHash,
          role: params.role,
          createdById: params.createdById,
        },
      });
      return { record: { ...record, role: record.role as OrgRole }, rawKey };
    }

    const record: ApiKeyRecord = {
      id: `key_${crypto.randomUUID().slice(0, 12)}`,
      organizationId: params.organizationId,
      name: params.name.trim(),
      keyPrefix,
      keyHash,
      role: params.role,
      createdById: params.createdById,
      lastUsedAt: null,
      revokedAt: null,
      createdAt: new Date(),
    };
    mem.apiKeys.set(keyHash, record);
    return { record, rawKey };
  }

  async verifyApiKey(rawKey: string): Promise<ApiKeyRecord | null> {
    const keyHash = hashToken(rawKey);
    const prisma = getPrisma();
    if (prisma) {
      const record = await prisma.apiKey.findUnique({ where: { keyHash } });
      if (!record || record.revokedAt) return null;
      await prisma.apiKey.update({ where: { id: record.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
      return { ...record, role: record.role as OrgRole };
    }
    const record = mem.apiKeys.get(keyHash);
    if (!record || record.revokedAt) return null;
    record.lastUsedAt = new Date();
    return record;
  }

  async listApiKeys(orgId: string): Promise<ApiKeyRecord[]> {
    const prisma = getPrisma();
    if (prisma) {
      const rows = await prisma.apiKey.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map((r) => ({ ...r, role: r.role as OrgRole }));
    }
    return Array.from(mem.apiKeys.values()).filter((k) => k.organizationId === orgId);
  }

  async revokeApiKey(orgId: string, keyId: string): Promise<boolean> {
    const prisma = getPrisma();
    if (prisma) {
      const res = await prisma.apiKey.updateMany({
        where: { id: keyId, organizationId: orgId },
        data: { revokedAt: new Date() },
      });
      return res.count > 0;
    }
    for (const k of mem.apiKeys.values()) {
      if (k.id === keyId && k.organizationId === orgId) {
        k.revokedAt = new Date();
        return true;
      }
    }
    return false;
  }

  async createNotification(params: { organizationId: string; userId?: string; type: string; title: string; message: string; metadata?: any }): Promise<NotificationRecord> {
    const prisma = getPrisma();
    if (prisma) {
      return prisma.notification.create({ data: params });
    }
    const n: NotificationRecord = {
      id: `notif_${crypto.randomUUID().slice(0, 12)}`,
      organizationId: params.organizationId,
      userId: params.userId || null,
      type: params.type,
      title: params.title,
      message: params.message,
      readAt: null,
      metadata: params.metadata || null,
      createdAt: new Date(),
    };
    mem.notifications.unshift(n);
    return n;
  }

  async listNotifications(organizationId: string, userId?: string): Promise<NotificationRecord[]> {
    const prisma = getPrisma();
    if (prisma) {
      return prisma.notification.findMany({
        where: {
          organizationId,
          ...(userId ? { OR: [{ userId }, { userId: null }] } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    }
    return mem.notifications.filter((n) => n.organizationId === organizationId && (!userId || !n.userId || n.userId === userId)).slice(0, 100);
  }

  async markNotificationRead(organizationId: string, notificationId: string): Promise<boolean> {
    const prisma = getPrisma();
    if (prisma) {
      const res = await prisma.notification.updateMany({
        where: { id: notificationId, organizationId },
        data: { readAt: new Date() },
      });
      return res.count > 0;
    }
    const n = mem.notifications.find((item) => item.id === notificationId && item.organizationId === organizationId);
    if (!n) return false;
    n.readAt = new Date();
    return true;
  }
}

export const authStore = new AuthStore();

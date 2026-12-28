import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from './jwt.js';
import { authStore } from './store.js';
import { hasPermission, OrgRole, Permission } from './rbac.js';

export interface AuthContext {
  userId: string;
  email: string;
  organizationId?: string;
  role?: OrgRole;
  authType: 'jwt' | 'api_key';
  apiKeyId?: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      requestId?: string;
    }
  }
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const apiKeyHeader = req.headers['x-api-key'] as string | undefined;
    const authHeader = req.headers.authorization;
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;

    // Support API Key authentication (for MCP server & SDK integrations)
    const rawKey = apiKeyHeader || (bearer?.startsWith('hf_live_') ? bearer : undefined);
    if (rawKey) {
      const keyRecord = await authStore.verifyApiKey(rawKey);
      if (!keyRecord) {
        return res.status(401).json({
          error: { code: 'INVALID_API_KEY', message: 'Invalid or revoked API key', requestId: req.requestId },
        });
      }
      req.auth = {
        userId: keyRecord.createdById,
        email: `apikey:${keyRecord.keyPrefix}`,
        organizationId: keyRecord.organizationId,
        role: keyRecord.role,
        authType: 'api_key',
        apiKeyId: keyRecord.id,
      };
      return next();
    }

    // Support JWT Bearer token (or httpOnly access cookie)
    const token = bearer || req.cookies?.hf_access_token;
    if (!token) {
      return res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Authentication required', requestId: req.requestId },
      });
    }

    const payload = verifyAccessToken(token);
    if (!payload) {
      return res.status(401).json({
        error: { code: 'INVALID_TOKEN', message: 'Access token is invalid or expired', requestId: req.requestId },
      });
    }

    req.auth = {
      userId: payload.sub,
      email: payload.email,
      organizationId: payload.orgId,
      authType: 'jwt',
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireOrgPermission(permission: Permission) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.auth) {
        return res.status(401).json({
          error: { code: 'UNAUTHORIZED', message: 'Authentication required', requestId: req.requestId },
        });
      }

      // Never trust userId or role from request headers/body; only resolve orgId from path/header/token and verify membership in DB
      const requestedOrgId =
        (req.params.orgId as string | undefined) ||
        (req.headers['x-organization-id'] as string | undefined) ||
        req.auth.organizationId;

      if (!requestedOrgId) {
        return res.status(400).json({
          error: { code: 'ORGANIZATION_REQUIRED', message: 'Organization context is required', requestId: req.requestId },
        });
      }

      // If authenticated via API key, enforce strict binding to the API key's own organization
      if (req.auth.authType === 'api_key') {
        if (req.auth.organizationId !== requestedOrgId) {
          return res.status(403).json({
            error: { code: 'CROSS_TENANT_DENIED', message: 'API key is not authorized for this organization', requestId: req.requestId },
          });
        }
        const role = req.auth.role || 'VIEWER';
        if (!hasPermission(role, permission)) {
          return res.status(403).json({
            error: { code: 'FORBIDDEN', message: `Insufficient role permissions (${permission} required)`, requestId: req.requestId },
          });
        }
        return next();
      }

      // For JWT users, verify live membership in the database (never trust token role alone)
      const membership = await authStore.getMembership(requestedOrgId, req.auth.userId);
      if (!membership) {
        return res.status(403).json({
          error: { code: 'CROSS_TENANT_DENIED', message: 'You do not have access to this organization', requestId: req.requestId },
        });
      }

      req.auth.organizationId = requestedOrgId;
      req.auth.role = membership.role;

      if (!hasPermission(membership.role, permission)) {
        return res.status(403).json({
          error: { code: 'FORBIDDEN', message: `Role ${membership.role} lacks permission ${permission}`, requestId: req.requestId },
        });
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

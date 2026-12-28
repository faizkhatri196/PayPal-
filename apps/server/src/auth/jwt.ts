import jwt from 'jsonwebtoken';
import { CONFIG } from '../config.js';

export interface AccessTokenPayload {
  sub: string; // userId
  email: string;
  orgId?: string;
  type: 'access';
}

export function signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
  return jwt.sign(
    { ...payload, type: 'access' },
    CONFIG.SECURITY.JWT_ACCESS_SECRET,
    { expiresIn: CONFIG.SECURITY.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'] }
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    const decoded = jwt.verify(token, CONFIG.SECURITY.JWT_ACCESS_SECRET) as AccessTokenPayload;
    if (decoded.type !== 'access' || !decoded.sub) return null;
    return decoded;
  } catch {
    return null;
  }
}

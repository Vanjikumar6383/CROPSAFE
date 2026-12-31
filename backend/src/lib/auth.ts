import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import { withUserContext } from '@/lib/db';
import type { UserPublic, UserRole } from '@/types';

export const SESSION_COOKIE_NAME = 'wg_session';
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionJwtPayload {
  sub: string;
  role: UserRole;
  email: string;
  name: string;
}

let warnedMissingSecret = false;

function getJwtSecretBytes(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length === 0) {
    if (process.env.NODE_ENV === 'production' && !warnedMissingSecret) {
      warnedMissingSecret = true;
      console.warn(
        '[WildGuard Auth] JWT_SECRET is not set; using fallback key. Set JWT_SECRET in production!'
      );
    }
    return new TextEncoder().encode('wildguard-local-dev-secret-change-in-production');
  }
  return new TextEncoder().encode(secret);
}

export function normalizePhoneDigits(phone: string): {
  digits: string;
  last10: string;
} {
  const digits = phone.replace(/\D/g, '');
  const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
  return { digits, last10 };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(payload: SessionJwtPayload): Promise<string> {
  return new SignJWT({
    role: payload.role,
    email: payload.email,
    name: payload.name,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getJwtSecretBytes());
}

export async function verifySessionToken(token: string): Promise<SessionJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes());
    if (
      typeof payload.sub !== 'string' ||
      (payload.role !== 'farmer' && payload.role !== 'admin')
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      role: payload.role,
      email: typeof payload.email === 'string' ? payload.email : '',
      name: typeof payload.name === 'string' ? payload.name : '',
    };
  } catch {
    return null;
  }
}

export function isHttpsRequest(req?: Request): boolean {
  if (!req) {
    return process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://') ?? false;
  }
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string' && forwardedProto.trim()) {
    return forwardedProto.split(',')[0]?.trim().toLowerCase() === 'https';
  }
  return req.secure === true || req.protocol === 'https';
}

export function setSessionCookie(
  res: Response,
  token: string,
  req?: Request
): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DURATION_SECONDS * 1000,
    secure: isHttpsRequest(req),
  });
}

export function clearSessionCookie(res: Response, req?: Request): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: isHttpsRequest(req),
  });
}

export function getSessionToken(req: Request): string | null {
  const cookieVal = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieVal === 'string' && cookieVal.trim()) {
    return cookieVal.trim();
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  return null;
}

export function mapUserRowToPublic(row: Record<string, unknown>): UserPublic {
  return {
    id: String(row.id),
    full_name: String(row.full_name),
    email: String(row.email),
    phone: String(row.phone),
    village: String(row.village),
    district: String(row.district),
    state: String(row.state),
    pincode: String(row.pincode),
    preferred_language: String(row.preferred_language ?? 'en'),
    role: row.role === 'admin' ? 'admin' : 'farmer',
    is_verified: Boolean(row.is_verified),
    is_active: Boolean(row.is_active),
    push_enabled: Boolean(row.push_enabled),
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

export async function getSessionUser(req: Request): Promise<UserPublic | null> {
  const token = getSessionToken(req);
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await withUserContext({ id: payload.sub, role: 'system' }, async (client) => {
    const res = await client.query(
      `SELECT id, full_name, email, phone, village, district, state, pincode,
              preferred_language, role, is_verified, is_active, push_enabled, created_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [payload.sub]
    );
    return res.rows[0] ?? null;
  });

  if (!user || !user.is_active) {
    return null;
  }

  return mapUserRowToPublic(user);
}

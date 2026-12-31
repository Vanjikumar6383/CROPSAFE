import crypto from 'node:crypto';
import { Router } from 'express';
import {
  clearSessionCookie,
  hashPassword,
  mapUserRowToPublic,
  normalizePhoneDigits,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from '@/lib/auth';
import { withUserContext } from '@/lib/db';
import { mapFarmRow } from '@/lib/geo';
import {
  checkRateLimit,
  getClientIp,
  sendRateLimitExceeded,
} from '@/lib/rate-limit';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/lib/validators/auth';
import { sendValidationError } from '@/lib/validators/common';
import { asyncHandler, requireAuth } from '@/middleware/auth';

const router = Router();

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`auth:register:${ip}`, 60, 15 * 60 * 1000);
    if (!rl.allowed) {
      sendRateLimitExceeded(res, rl.retryAfterSeconds);
      return;
    }

    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid registration data');
      return;
    }

    const input = parsed.data;
    const { digits: phoneDigits, last10: phoneLast10 } = normalizePhoneDigits(input.phone);
    const passwordHash = await hashPassword(input.password);

    try {
      const result = await withUserContext({ id: '', role: 'system' }, async (client) => {
        const existingEmail = await client.query(
          `SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
          [input.email]
        );
        if (existingEmail.rows.length > 0) {
          return { conflict: 'An account with this email already exists.' as const };
        }

        const existingPhone = await client.query(
          `
          SELECT id
          FROM users
          WHERE phone = $1
             OR ($2 <> '' AND regexp_replace(phone, '[^0-9]', '', 'g') = $2)
             OR (
               $3 <> ''
               AND length($3) = 10
               AND length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 10
               AND right(regexp_replace(phone, '[^0-9]', '', 'g'), 10) = $3
             )
          LIMIT 1
          `,
          [input.phone, phoneDigits, phoneLast10]
        );
        if (existingPhone.rows.length > 0) {
          return {
            conflict: 'An account with this mobile number already exists.' as const,
          };
        }

        const userRes = await client.query(
          `
          INSERT INTO users (
            full_name,
            email,
            phone,
            password_hash,
            village,
            district,
            state,
            pincode,
            preferred_language,
            role,
            is_verified,
            is_active
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'farmer', FALSE, TRUE)
          RETURNING id, full_name, email, phone, village, district, state, pincode,
                    preferred_language, role, is_verified, is_active, push_enabled, created_at
          `,
          [
            input.full_name,
            input.email,
            input.phone,
            passwordHash,
            input.village,
            input.district,
            input.state,
            input.pincode,
            input.preferred_language,
          ]
        );

        const userRow = userRes.rows[0];
        const farmRes = await client.query(
          `
          INSERT INTO farms (
            user_id,
            farm_name,
            latitude,
            longitude,
            location_consent,
            is_primary
          )
          VALUES ($1, $2, $3, $4, $5, TRUE)
          RETURNING id, user_id, farm_name, latitude, longitude, location_consent, is_primary, created_at
          `,
          [
            userRow.id,
            input.farm.farm_name,
            input.farm.latitude,
            input.farm.longitude,
            input.farm.location_consent,
          ]
        );

        return {
          user: mapUserRowToPublic(userRow),
          farms: [mapFarmRow(farmRes.rows[0])],
        };
      });

      if ('conflict' in result) {
        res.status(409).json({
          error: result.conflict,
          code: 'DUPLICATE_ACCOUNT',
        });
        return;
      }

      const token = await signSessionToken({
        sub: result.user.id,
        role: result.user.role,
        email: result.user.email,
        name: result.user.full_name,
      });

      setSessionCookie(res, token, req);
      res.status(201).json({ user: result.user, farms: result.farms });
    } catch (error: unknown) {
      const pgError = error as { code?: string };
      if (pgError?.code === '23505') {
        res.status(409).json({
          error: 'An account with this email or mobile number already exists.',
          code: 'DUPLICATE_ACCOUNT',
        });
        return;
      }
      console.error('[POST /api/auth/register] Error:', error);
      res.status(500).json({
        error: 'Registration failed. Please try again.',
        code: 'INTERNAL_ERROR',
      });
    }
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const ip = getClientIp(req);
    const ipRl = checkRateLimit(`auth:login:ip:${ip}`, 60, 15 * 60 * 1000);
    if (!ipRl.allowed) {
      sendRateLimitExceeded(res, ipRl.retryAfterSeconds);
      return;
    }

    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid login credentials');
      return;
    }

    const { identifier, password } = parsed.data;
    const idRl = checkRateLimit(
      `auth:login:id:${identifier.toLowerCase()}:${ip}`,
      25,
      15 * 60 * 1000
    );
    if (!idRl.allowed) {
      sendRateLimitExceeded(res, idRl.retryAfterSeconds);
      return;
    }

    const isEmailInput = identifier.includes('@');
    const { digits, last10 } = normalizePhoneDigits(identifier);
    const matchDigits = !isEmailInput && digits.length >= 7 ? digits : '';
    const matchLast10 = !isEmailInput && last10.length === 10 ? last10 : '';

    try {
      const lookup = await withUserContext({ id: '', role: 'system' }, async (client) => {
        const userRes = await client.query(
          `
          SELECT id, full_name, email, phone, password_hash, village, district, state,
                 pincode, preferred_language, role, is_verified, is_active, push_enabled, created_at
          FROM users
          WHERE LOWER(email) = LOWER($1)
             OR phone = $1
             OR ($2 <> '' AND regexp_replace(phone, '[^0-9]', '', 'g') = $2)
             OR (
               $3 <> ''
               AND length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 10
               AND right(regexp_replace(phone, '[^0-9]', '', 'g'), 10) = $3
             )
          LIMIT 1
          `,
          [identifier, matchDigits, matchLast10]
        );
        const userRow = userRes.rows[0];
        if (!userRow) return null;

        const farmsRes = await client.query(
          `
          SELECT id, user_id, farm_name, latitude, longitude, location_consent, is_primary, created_at
          FROM farms
          WHERE user_id = $1
          ORDER BY is_primary DESC, created_at ASC
          `,
          [userRow.id]
        );

        return {
          userRow,
          farms: farmsRes.rows.map(mapFarmRow),
        };
      });

      if (!lookup) {
        res.status(401).json({
          error: 'Invalid email/mobile number or password.',
          code: 'INVALID_CREDENTIALS',
        });
        return;
      }

      const valid = await verifyPassword(password, String(lookup.userRow.password_hash));
      if (!valid) {
        res.status(401).json({
          error: 'Invalid email/mobile number or password.',
          code: 'INVALID_CREDENTIALS',
        });
        return;
      }

      if (!lookup.userRow.is_active) {
        res.status(403).json({
          error: 'This account has been deactivated. Please contact an administrator.',
          code: 'ACCOUNT_INACTIVE',
        });
        return;
      }

      const user = mapUserRowToPublic(lookup.userRow);
      const token = await signSessionToken({
        sub: user.id,
        role: user.role,
        email: user.email,
        name: user.full_name,
      });

      setSessionCookie(res, token, req);
      res.status(200).json({ user, farms: lookup.farms });
    } catch (error) {
      console.error('[POST /api/auth/login] Error:', error);
      res.status(500).json({
        error: 'Login service failed. Please try again.',
        code: 'INTERNAL_ERROR',
      });
    }
  })
);

router.post('/logout', (req, res) => {
  clearSessionCookie(res, req);
  res.status(200).json({ message: 'Logged out successfully.' });
});

router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`auth:forgot:${ip}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      sendRateLimitExceeded(res, rl.retryAfterSeconds);
      return;
    }

    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Please provide a valid email address');
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const updated = await withUserContext({ id: '', role: 'system' }, async (client) => {
      const result = await client.query(
        `
        UPDATE users
        SET reset_token_hash = $1,
            reset_token_expires_at = NOW() + INTERVAL '1 hour'
        WHERE LOWER(email) = LOWER($2)
          AND is_active = TRUE
        RETURNING id
        `,
        [tokenHash, parsed.data.email]
      );
      return result.rows.length > 0;
    });

    const payload: { message: string; dev_reset_token?: string } = {
      message:
        'If an account exists for that email address, password reset instructions have been generated.',
    };

    if (updated && process.env.NODE_ENV !== 'production' && !process.env.SMTP_HOST) {
      payload.dev_reset_token = rawToken;
    }

    res.status(200).json(payload);
  })
);

router.post(
  '/reset-password',
  asyncHandler(async (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`auth:reset:${ip}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      sendRateLimitExceeded(res, rl.retryAfterSeconds);
      return;
    }

    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid password reset request');
      return;
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(parsed.data.token)
      .digest('hex');
    const newPasswordHash = await hashPassword(parsed.data.new_password);

    const resetOk = await withUserContext({ id: '', role: 'system' }, async (client) => {
      const result = await client.query(
        `
        UPDATE users
        SET password_hash = $1,
            reset_token_hash = NULL,
            reset_token_expires_at = NULL
        WHERE reset_token_hash = $2
          AND reset_token_expires_at > NOW()
          AND is_active = TRUE
        RETURNING id
        `,
        [newPasswordHash, tokenHash]
      );
      return result.rows.length > 0;
    });

    if (!resetOk) {
      res.status(400).json({
        error: 'Invalid or expired password reset token.',
        code: 'INVALID_RESET_TOKEN',
      });
      return;
    }

    res.status(200).json({
      message: 'Password has been reset successfully. Please sign in.',
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const farms = await withUserContext(
      { id: user.id, role: user.role },
      async (client) => {
        const result = await client.query(
          `
          SELECT id, user_id, farm_name, latitude, longitude, location_consent, is_primary, created_at
          FROM farms
          WHERE user_id = $1
          ORDER BY is_primary DESC, created_at ASC
          `,
          [user.id]
        );
        return result.rows.map(mapFarmRow);
      }
    );

    res.status(200).json({ user, farms });
  })
);

export default router;

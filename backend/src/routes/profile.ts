import { Router } from 'express';
import { mapUserRowToPublic, normalizePhoneDigits } from '@/lib/auth';
import { withUserContext } from '@/lib/db';
import { sendValidationError } from '@/lib/validators/common';
import { pushSubscriptionSchema, updateProfileSchema } from '@/lib/validators/farms';
import { asyncHandler, requireAuth } from '@/middleware/auth';

const router = Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.status(200).json({ user: req.authUser! });
  })
);

router.patch(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid profile update data');
      return;
    }

    const data = parsed.data;
    const setClauses: string[] = [];
    const values: unknown[] = [];

    const fields: Array<[keyof typeof data, string]> = [
      ['full_name', 'full_name'],
      ['phone', 'phone'],
      ['village', 'village'],
      ['district', 'district'],
      ['state', 'state'],
      ['pincode', 'pincode'],
      ['preferred_language', 'preferred_language'],
    ];

    for (const [key, column] of fields) {
      if (data[key] !== undefined) {
        values.push(data[key]);
        setClauses.push(`${column} = $${values.length}`);
      }
    }

    values.push(user.id);
    const idParam = `$${values.length}`;

    try {
      const outcome = await withUserContext(
        { id: user.id, role: 'system' },
        async (client) => {
          if (data.phone !== undefined) {
            const { digits, last10 } = normalizePhoneDigits(data.phone);
            const dupPhone = await client.query(
              `
              SELECT id FROM users
              WHERE id <> $1
                AND (
                  phone = $2
                  OR ($3 <> '' AND regexp_replace(phone, '[^0-9]', '', 'g') = $3)
                  OR (
                    $4 <> ''
                    AND length($4) = 10
                    AND length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 10
                    AND right(regexp_replace(phone, '[^0-9]', '', 'g'), 10) = $4
                  )
                )
              LIMIT 1
              `,
              [user.id, data.phone, digits, last10]
            );
            if (dupPhone.rows.length > 0) {
              return { duplicatePhone: true as const };
            }
          }

          const result = await client.query(
            `
            UPDATE users
            SET ${setClauses.join(', ')}
            WHERE id = ${idParam}
            RETURNING id, full_name, email, phone, village, district, state, pincode,
                      preferred_language, role, is_verified, is_active, push_enabled, created_at
            `,
            values
          );
          return {
            user: result.rows[0] ? mapUserRowToPublic(result.rows[0]) : null,
          };
        }
      );

      if ('duplicatePhone' in outcome) {
        res.status(409).json({
          error: 'Mobile number is already registered to another account.',
          code: 'DUPLICATE_PHONE',
        });
        return;
      }

      if (!outcome.user) {
        res.status(404).json({ error: 'User not found', code: 'NOT_FOUND' });
        return;
      }

      res.status(200).json({ user: outcome.user });
    } catch (error: unknown) {
      const pgError = error as { code?: string };
      if (pgError?.code === '23505') {
        res.status(409).json({
          error: 'Mobile number is already registered to another account.',
          code: 'DUPLICATE_PHONE',
        });
        return;
      }
      throw error;
    }
  })
);

export const savePushSubscriptionHandler = asyncHandler(async (req, res) => {
  const user = req.authUser!;
  const parsed = pushSubscriptionSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error, 'Invalid push subscription payload');
    return;
  }

  await withUserContext({ id: user.id, role: user.role }, async (client) => {
    await client.query(
      `
      UPDATE users
      SET push_enabled = TRUE,
          push_subscription = $1::jsonb
      WHERE id = $2
      `,
      [JSON.stringify(parsed.data.subscription), user.id]
    );
  });

  res.status(200).json({ message: 'Browser push notifications enabled.' });
});

export const deletePushSubscriptionHandler = asyncHandler(async (req, res) => {
  const user = req.authUser!;
  await withUserContext({ id: user.id, role: user.role }, async (client) => {
    await client.query(
      `
      UPDATE users
      SET push_enabled = FALSE,
          push_subscription = NULL
      WHERE id = $1
      `,
      [user.id]
    );
  });

  res.status(200).json({ message: 'Browser push notifications disabled.' });
});

router.post('/push-subscription', requireAuth, savePushSubscriptionHandler);
router.delete('/push-subscription', requireAuth, deletePushSubscriptionHandler);

export default router;

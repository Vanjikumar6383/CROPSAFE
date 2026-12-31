import { Router } from 'express';
import { withUserContext } from '@/lib/db';
import { mapFarmRow } from '@/lib/geo';
import { parseUuidParam, sendValidationError } from '@/lib/validators/common';
import { createFarmSchema, updateFarmSchema } from '@/lib/validators/farms';
import { asyncHandler, requireAuth } from '@/middleware/auth';

const router = Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const farms = await withUserContext({ id: user.id, role: user.role }, async (client) => {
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
    });

    res.status(200).json({ farms });
  })
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const parsed = createFarmSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid farm location data');
      return;
    }

    const input = parsed.data;
    const farm = await withUserContext({ id: user.id, role: user.role }, async (client) => {
      const countRes = await client.query(
        `SELECT COUNT(*)::int AS count FROM farms WHERE user_id = $1`,
        [user.id]
      );
      const hasExisting = Number(countRes.rows[0]?.count ?? 0) > 0;
      const shouldBePrimary = input.is_primary || !hasExisting;

      if (shouldBePrimary) {
        await client.query(
          `UPDATE farms SET is_primary = FALSE WHERE user_id = $1 AND is_primary = TRUE`,
          [user.id]
        );
      }

      const result = await client.query(
        `
        INSERT INTO farms (user_id, farm_name, latitude, longitude, location_consent, is_primary)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, user_id, farm_name, latitude, longitude, location_consent, is_primary, created_at
        `,
        [
          user.id,
          input.farm_name,
          input.latitude,
          input.longitude,
          input.location_consent,
          shouldBePrimary,
        ]
      );
      return mapFarmRow(result.rows[0]);
    });

    res.status(201).json({ farm });
  })
);

router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const farmId = parseUuidParam(req.params.id);
    if (!farmId) {
      res.status(400).json({ error: 'Invalid farm ID', code: 'INVALID_ID' });
      return;
    }

    const parsed = updateFarmSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid farm update data');
      return;
    }

    const input = parsed.data;
    const farm = await withUserContext({ id: user.id, role: user.role }, async (client) => {
      const existingRes = await client.query(
        `SELECT id, user_id FROM farms WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [farmId, user.id]
      );
      if (existingRes.rows.length === 0) {
        return null;
      }

      if (input.is_primary === true) {
        await client.query(
          `UPDATE farms SET is_primary = FALSE WHERE user_id = $1 AND is_primary = TRUE AND id <> $2`,
          [user.id, farmId]
        );
      }

      const setClauses: string[] = [];
      const values: unknown[] = [];

      if (input.farm_name !== undefined) {
        values.push(input.farm_name);
        setClauses.push(`farm_name = $${values.length}`);
      }
      if (input.latitude !== undefined) {
        values.push(input.latitude);
        setClauses.push(`latitude = $${values.length}`);
      }
      if (input.longitude !== undefined) {
        values.push(input.longitude);
        setClauses.push(`longitude = $${values.length}`);
      }
      if (input.is_primary !== undefined) {
        values.push(input.is_primary);
        setClauses.push(`is_primary = $${values.length}`);
      }

      values.push(farmId, user.id);
      const idIdx = values.length - 1;
      const userIdx = values.length;

      const updatedRes = await client.query(
        `
        UPDATE farms
        SET ${setClauses.join(', ')}
        WHERE id = $${idIdx} AND user_id = $${userIdx}
        RETURNING id, user_id, farm_name, latitude, longitude, location_consent, is_primary, created_at
        `,
        values
      );

      return updatedRes.rows[0] ? mapFarmRow(updatedRes.rows[0]) : null;
    });

    if (!farm) {
      res.status(404).json({ error: 'Farm not found', code: 'NOT_FOUND' });
      return;
    }

    res.status(200).json({ farm });
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const farmId = parseUuidParam(req.params.id);
    if (!farmId) {
      res.status(400).json({ error: 'Invalid farm ID', code: 'INVALID_ID' });
      return;
    }

    const deleted = await withUserContext({ id: user.id, role: user.role }, async (client) => {
      const existingRes = await client.query(
        `DELETE FROM farms WHERE id = $1 AND user_id = $2 RETURNING id, is_primary`,
        [farmId, user.id]
      );
      if (existingRes.rows.length === 0) {
        return false;
      }

      if (existingRes.rows[0].is_primary) {
        await client.query(
          `
          UPDATE farms
          SET is_primary = TRUE
          WHERE id = (
            SELECT id FROM farms WHERE user_id = $1 ORDER BY created_at ASC LIMIT 1
          )
          `,
          [user.id]
        );
      }

      return true;
    });

    if (!deleted) {
      res.status(404).json({ error: 'Farm not found', code: 'NOT_FOUND' });
      return;
    }

    res.status(200).json({ message: 'Farm location deleted.' });
  })
);

export default router;

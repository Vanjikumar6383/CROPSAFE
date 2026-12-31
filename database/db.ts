import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { PGlite } from '@electric-sql/pglite';
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import type { RlsContextUser } from './seed-types';

export type { RlsContextUser };

export type DbMode = 'postgres' | 'pglite';

declare global {
  var __wildguardPgPool: Pool | undefined;
  var __wildguardPglite: PGlite | undefined;
  var __wildguardDbMode: DbMode | undefined;
  var __wildguardDbInitPromise: Promise<DbMode> | undefined;
  var __wildguardPgliteLock: Promise<void> | undefined;
}

function resolveDatabaseDir(): string {
  if (process.env.WILDGUARD_DB_DIR && fs.existsSync(process.env.WILDGUARD_DB_DIR)) {
    return process.env.WILDGUARD_DB_DIR;
  }
  const candidates = [
    typeof __dirname !== 'undefined' ? __dirname : '',
    path.resolve(process.cwd(), 'database'),
    path.resolve(process.cwd(), '..', 'database'),
    process.cwd(),
  ].filter(Boolean);

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'migrations', '001_init.sql'))) {
      return dir;
    }
  }
  return path.resolve(process.cwd(), 'database');
}

function loadDatabaseEnv(): void {
  const dbDir = resolveDatabaseDir();
  const rootDir = path.resolve(dbDir, '..');
  const candidates = [
    path.join(rootDir, 'backend', '.env'),
    path.join(rootDir, '.env.local'),
    path.join(rootDir, '.env'),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false });
    }
  }
}

const DEFAULT_SAFETY_PRECAUTIONS = [
  {
    animal_type: 'Elephant',
    precaution_title: 'Keep a safe distance',
    precaution_description:
      'Do not approach or attempt to photograph the elephant at close range.',
    display_order: 1,
  },
  {
    animal_type: 'Elephant',
    precaution_title: 'Move to a protected shelter',
    precaution_description: 'Stay indoors or move to a safe, protected location.',
    display_order: 2,
  },
  {
    animal_type: 'Elephant',
    precaution_title: 'Protect children and livestock',
    precaution_description: 'Keep children and livestock away from the affected area.',
    display_order: 3,
  },
  {
    animal_type: 'Elephant',
    precaution_title: 'Leave escape routes clear',
    precaution_description: "Do not block the animal's escape route.",
    display_order: 4,
  },
  {
    animal_type: 'Elephant',
    precaution_title: 'Do not provoke or chase',
    precaution_description:
      'Do not provoke, chase, surround, or attempt to scare the elephant.',
    display_order: 5,
  },
  {
    animal_type: 'Elephant',
    precaution_title: 'Notify the Forest Department',
    precaution_description:
      'Inform the local Forest Department if the animal is nearby.',
    display_order: 6,
  },
  {
    animal_type: 'Elephant',
    precaution_title: 'Avoid solo travel',
    precaution_description: 'Avoid travelling alone through the affected area.',
    display_order: 7,
  },
  {
    animal_type: 'Wild Boar',
    precaution_title: 'Maintain a safe distance',
    precaution_description: 'Maintain a safe distance from the sighted area.',
    display_order: 1,
  },
  {
    animal_type: 'Wild Boar',
    precaution_title: 'Avoid cornering or provoking',
    precaution_description: 'Do not approach, corner, or provoke the animal.',
    display_order: 2,
  },
  {
    animal_type: 'Wild Boar',
    precaution_title: 'Keep children and livestock clear',
    precaution_description: 'Keep children and livestock away.',
    display_order: 3,
  },
  {
    animal_type: 'Wild Boar',
    precaution_title: 'Seek indoor shelter',
    precaution_description: 'Move to a secure indoor location.',
    display_order: 4,
  },
  {
    animal_type: 'Wild Boar',
    precaution_title: 'Avoid affected fields',
    precaution_description:
      'Avoid walking through affected fields until the area is safe.',
    display_order: 5,
  },
  {
    animal_type: 'Wild Boar',
    precaution_title: 'Report repeated sightings',
    precaution_description:
      'Inform local forest authorities about repeated sightings.',
    display_order: 6,
  },
  {
    animal_type: 'Leopard',
    precaution_title: 'Do not approach or capture',
    precaution_description: 'Do not approach or attempt to capture the animal.',
    display_order: 1,
  },
  {
    animal_type: 'Leopard',
    precaution_title: 'Keep children and pets indoors',
    precaution_description: 'Keep children and pets indoors.',
    display_order: 2,
  },
  {
    animal_type: 'Leopard',
    precaution_title: 'Avoid travelling alone',
    precaution_description: 'Avoid travelling alone through the affected area.',
    display_order: 3,
  },
  {
    animal_type: 'Leopard',
    precaution_title: 'Never surround the animal',
    precaution_description:
      'Do not surround the animal or block its escape route.',
    display_order: 4,
  },
  {
    animal_type: 'Leopard',
    precaution_title: 'Contact Forest Department immediately',
    precaution_description: 'Inform the local Forest Department immediately.',
    display_order: 5,
  },
  {
    animal_type: 'General',
    precaution_title: 'Never approach wild animals',
    precaution_description: 'Never approach wild animals.',
    display_order: 1,
  },
  {
    animal_type: 'General',
    precaution_title: 'Never capture or harm wildlife',
    precaution_description: 'Never attempt to capture or harm wildlife.',
    display_order: 2,
  },
  {
    animal_type: 'General',
    precaution_title: 'Share verified information only',
    precaution_description: 'Avoid spreading unverified information.',
    display_order: 3,
  },
  {
    animal_type: 'General',
    precaution_title: 'Follow official guidance',
    precaution_description: 'Follow instructions from forest officials.',
    display_order: 4,
  },
  {
    animal_type: 'General',
    precaution_title: 'Contact local emergency authorities',
    precaution_description:
      'Contact the appropriate local authority during an emergency.',
    display_order: 5,
  },
] as const;

const DEFAULT_ADMIN_SETTINGS = [
  {
    name: 'risk_thresholds',
    value: {
      high_max_km: 2,
      medium_max_km: 5,
      low_max_km: 10,
      alert_radius_km: 10,
      high_risk_species: ['Elephant', 'Leopard'],
      recurring_window_hours: 24,
      recurring_min_count: 2,
      high_count_escalation_threshold: 3,
    },
  },
  {
    name: 'report_expiration',
    value: {
      default_expiration_hours: 24,
      auto_expire_enabled: true,
    },
  },
  {
    name: 'notification_settings',
    value: {
      in_app_enabled: true,
      push_enabled: true,
      sms_enabled: false,
      prevent_duplicate_alerts: true,
    },
  },
  {
    name: 'emergency_contacts',
    value: {
      is_configured: false,
      notice:
        'No emergency phone numbers are configured yet. An administrator must add verified local Forest Department and emergency helpline contacts in Admin Safety Settings.',
      contacts: [],
    },
  },
] as const;

async function acquirePgliteLock(): Promise<() => void> {
  const prev = globalThis.__wildguardPgliteLock ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  globalThis.__wildguardPgliteLock = prev.then(() => next);
  await prev;
  return release;
}

function createPgliteGeoBootstrapSql(migrationSql: string): string {
  const cleanedMigration = migrationSql
    .replace(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+postgis\s*;/gi, '')
    .replace(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+pgcrypto\s*;/gi, '')
    .replace(/GEOGRAPHY\s*\(\s*Point\s*,\s*4326\s*\)/gi, 'POINT');

  const postgisCompat = `
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'geography') THEN
        CREATE DOMAIN geography AS POINT;
      END IF;
    END $$;

    CREATE OR REPLACE FUNCTION st_makepoint(lon DOUBLE PRECISION, lat DOUBLE PRECISION)
    RETURNS POINT
    LANGUAGE sql
    IMMUTABLE
    STRICT
    AS $$
      SELECT point(lon, lat);
    $$;

    CREATE OR REPLACE FUNCTION st_setsrid(p POINT, srid INTEGER)
    RETURNS POINT
    LANGUAGE sql
    IMMUTABLE
    STRICT
    AS $$
      SELECT p;
    $$;

    CREATE OR REPLACE FUNCTION st_distance(a POINT, b POINT)
    RETURNS DOUBLE PRECISION
    LANGUAGE sql
    IMMUTABLE
    STRICT
    AS $$
      SELECT 6371008.8 * 2.0 * ASIN(
        SQRT(
          LEAST(
            1.0,
            POWER(SIN(RADIANS(((b)[1] - (a)[1]) / 2.0)), 2) +
            COS(RADIANS((a)[1])) * COS(RADIANS((b)[1])) *
            POWER(SIN(RADIANS(((b)[0] - (a)[0]) / 2.0)), 2)
          )
        )
      );
    $$;

    CREATE OR REPLACE FUNCTION st_dwithin(a POINT, b POINT, meters DOUBLE PRECISION)
    RETURNS BOOLEAN
    LANGUAGE sql
    IMMUTABLE
    STRICT
    AS $$
      SELECT st_distance(a, b) <= meters;
    $$;
  `;

  return `${postgisCompat}\n${cleanedMigration}`;
}

async function seedBaselineData(client: PoolClient): Promise<void> {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@wildguard.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'WildGuardAdmin!2026';

  await client.query(`SELECT set_config('app.current_user_role', 'system', true)`);

  const existingAdmin = await client.query(
    `SELECT id FROM users WHERE email = $1 LIMIT 1`,
    [adminEmail]
  );

  if (existingAdmin.rows.length === 0) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await client.query(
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
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'admin', TRUE, TRUE)
      ON CONFLICT (email) DO NOTHING
      `,
      [
        'WildGuard System Administrator (Seed)',
        adminEmail,
        '0000000000',
        passwordHash,
        'Headquarters',
        'Central',
        'System',
        '000000',
        'en',
      ]
    );
  }

  for (const item of DEFAULT_SAFETY_PRECAUTIONS) {
    await client.query(
      `
      INSERT INTO safety_precautions (
        animal_type,
        precaution_title,
        precaution_description,
        display_order,
        is_active
      )
      VALUES ($1, $2, $3, $4, TRUE)
      ON CONFLICT (animal_type, precaution_title) DO NOTHING
      `,
      [
        item.animal_type,
        item.precaution_title,
        item.precaution_description,
        item.display_order,
      ]
    );
  }

  for (const setting of DEFAULT_ADMIN_SETTINGS) {
    await client.query(
      `
      INSERT INTO admin_settings (setting_name, setting_value)
      VALUES ($1, $2::jsonb)
      ON CONFLICT (setting_name) DO NOTHING
      `,
      [setting.name, JSON.stringify(setting.value)]
    );
  }
}

function createPglitePoolClient(pg: PGlite, releaseLock: (() => void) | null): PoolClient {
  let released = false;
  const client = {
    async query<T extends QueryResultRow = QueryResultRow>(
      text: string,
      params?: unknown[]
    ): Promise<QueryResult<T>> {
      const res = await pg.query<T>(text, params);
      return {
        command: '',
        oid: 0,
        fields: res.fields as QueryResult<T>['fields'],
        rowCount: res.affectedRows ?? res.rows.length,
        rows: res.rows,
      };
    },
    release() {
      if (!released) {
        released = true;
        releaseLock?.();
      }
    },
  };
  return client as unknown as PoolClient;
}

async function initPglite(): Promise<PGlite> {
  if (globalThis.__wildguardPglite) {
    return globalThis.__wildguardPglite;
  }

  const dbDir = resolveDatabaseDir();
  const dataDir = process.env.EMBEDDED_DB_PATH || path.join(dbDir, '.pgdata');
  fs.mkdirSync(dataDir, { recursive: true });

  const pg = new PGlite(dataDir);
  await pg.waitReady;

  const migrationPath = path.join(dbDir, 'migrations', '001_init.sql');
  const migrationSql = fs.readFileSync(migrationPath, 'utf8');
  const pgliteSchemaSql = createPgliteGeoBootstrapSql(migrationSql);
  await pg.exec(pgliteSchemaSql);

  const bootstrapClient = createPglitePoolClient(pg, null);
  await bootstrapClient.query('BEGIN');
  try {
    await seedBaselineData(bootstrapClient);
    await bootstrapClient.query('COMMIT');
  } catch (error) {
    await bootstrapClient.query('ROLLBACK');
    throw error;
  }

  globalThis.__wildguardPglite = pg;
  globalThis.__wildguardDbMode = 'pglite';
  console.log(`[WildGuard DB] Connected to persistent embedded PostgreSQL (PGlite) at ${dataDir}`);
  return pg;
}

async function tryExternalPostgres(connectionString: string): Promise<Pool | null> {
  const pool = new Pool({
    connectionString,
    max: 15,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 2_500,
  });

  try {
    const client = await pool.connect();
    try {
      await client.query('SELECT 1');
      const postgisCheck = await client.query(
        `SELECT extname FROM pg_extension WHERE extname = 'postgis'`
      );
      if (postgisCheck.rows.length === 0) {
        throw new Error('Connected PostgreSQL instance does not have PostGIS enabled.');
      }
      await seedBaselineData(client);
    } finally {
      client.release();
    }
    return pool;
  } catch (error) {
    await pool.end().catch(() => {});
    console.warn(
      `[WildGuard DB] External PostgreSQL/PostGIS unavailable (${
        error instanceof Error ? error.message : String(error)
      }).`
    );
    return null;
  }
}

export async function ensureDbReady(): Promise<DbMode> {
  if (globalThis.__wildguardDbMode) {
    return globalThis.__wildguardDbMode;
  }

  if (!globalThis.__wildguardDbInitPromise) {
    globalThis.__wildguardDbInitPromise = (async (): Promise<DbMode> => {
      loadDatabaseEnv();
      const modePref = (process.env.USE_EMBEDDED_DB || 'auto').toLowerCase();
      const connectionString = process.env.DATABASE_URL;

      if (modePref !== 'true' && connectionString) {
        const pool = await tryExternalPostgres(connectionString);
        if (pool) {
          globalThis.__wildguardPgPool = pool;
          globalThis.__wildguardDbMode = 'postgres';
          console.log('[WildGuard DB] Connected to external PostgreSQL + PostGIS.');
          return 'postgres';
        }
        if (modePref === 'false') {
          throw new Error(
            'USE_EMBEDDED_DB=false requires a reachable PostgreSQL + PostGIS instance at DATABASE_URL.'
          );
        }
      }

      await initPglite();
      return 'pglite';
    })();
  }

  try {
    return await globalThis.__wildguardDbInitPromise;
  } catch (error) {
    globalThis.__wildguardDbInitPromise = undefined;
    throw error;
  }
}

export function getDbMode(): DbMode | 'uninitialized' {
  return globalThis.__wildguardDbMode ?? 'uninitialized';
}

export async function getPool(): Promise<Pool> {
  const mode = await ensureDbReady();
  if (mode === 'postgres' && globalThis.__wildguardPgPool) {
    return globalThis.__wildguardPgPool;
  }

  const pg = await initPglite();
  const adapter = {
    async query<T extends QueryResultRow = QueryResultRow>(
      text: string,
      params?: unknown[]
    ): Promise<QueryResult<T>> {
      const release = await acquirePgliteLock();
      try {
        const client = createPglitePoolClient(pg, null);
        return await client.query<T>(text, params);
      } finally {
        release();
      }
    },
    async connect(): Promise<PoolClient> {
      const release = await acquirePgliteLock();
      return createPglitePoolClient(pg, release);
    },
    async end(): Promise<void> {
      await closePool();
    },
  };
  return adapter as unknown as Pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const pool = await getPool();
  return pool.query<T>(text, params);
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<T | null> {
  const result = await query<T>(text, params);
  return result.rows[0] ?? null;
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = await getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Runs database operations inside a transaction with PostgreSQL RLS session
 * settings (`app.current_user_id` and `app.current_user_role`) bound locally.
 */
export async function withUserContext<T>(
  user: RlsContextUser | null,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  return withTransaction(async (client) => {
    await client.query(
      `SELECT set_config('app.current_user_id', $1, true), set_config('app.current_user_role', $2, true)`,
      [user?.id ?? '', user?.role ?? 'anonymous']
    );
    return fn(client);
  });
}

export async function closePool(): Promise<void> {
  if (globalThis.__wildguardPgPool) {
    await globalThis.__wildguardPgPool.end();
    globalThis.__wildguardPgPool = undefined;
  }
  if (globalThis.__wildguardPglite) {
    await globalThis.__wildguardPglite.close();
    globalThis.__wildguardPglite = undefined;
  }
  globalThis.__wildguardDbMode = undefined;
  globalThis.__wildguardDbInitPromise = undefined;
}

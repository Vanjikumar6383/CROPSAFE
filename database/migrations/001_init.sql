-- =============================================================================
-- WildGuard Database Schema Migration 001
-- PostgreSQL 16+ with PostGIS 3.4+
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- Helper functions for PostgreSQL Row-Level Security (RLS)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION app_current_user_id()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION app_current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(NULLIF(current_setting('app.current_user_role', true), ''), 'anonymous');
$$;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION sync_geography_point()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.location = ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. users
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  village TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  role TEXT NOT NULL DEFAULT 'farmer' CHECK (role IN ('farmer', 'admin')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  push_subscription JSONB,
  reset_token_hash TEXT,
  reset_token_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_village ON users (village);
CREATE INDEX IF NOT EXISTS idx_users_active ON users (is_active) WHERE is_active = TRUE;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. farms (PostGIS GEOGRAPHY(Point, 4326) + GIST spatial index)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS farms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  farm_name TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  location GEOGRAPHY(Point, 4326) NOT NULL,
  location_consent BOOLEAN NOT NULL DEFAULT TRUE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_farms_user_id ON farms (user_id);
CREATE INDEX IF NOT EXISTS idx_farms_location_gist ON farms USING GIST (location);
CREATE UNIQUE INDEX IF NOT EXISTS idx_farms_one_primary_per_user
  ON farms (user_id)
  WHERE is_primary = TRUE;

DROP TRIGGER IF EXISTS trg_farms_sync_location ON farms;
CREATE TRIGGER trg_farms_sync_location
  BEFORE INSERT OR UPDATE OF latitude, longitude ON farms
  FOR EACH ROW
  EXECUTE FUNCTION sync_geography_point();

-- -----------------------------------------------------------------------------
-- 3. wildlife_reports (PostGIS GEOGRAPHY(Point, 4326) + GIST spatial index)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS wildlife_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  animal_type TEXT NOT NULL CHECK (
    animal_type IN ('Elephant', 'Wild Boar', 'Leopard', 'Deer', 'Bear', 'Monkey', 'Other')
  ),
  animal_count INTEGER NOT NULL DEFAULT 1 CHECK (animal_count >= 1),
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  location GEOGRAPHY(Point, 4326) NOT NULL,
  location_name TEXT,
  village TEXT,
  movement_direction TEXT,
  description TEXT,
  image_url TEXT,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'Unverified' CHECK (
    status IN ('Unverified', 'Community Confirmed', 'Resolved', 'False Report', 'Expired')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_wildlife_reports_location_gist
  ON wildlife_reports USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_wildlife_reports_reporter_id
  ON wildlife_reports (reporter_id);
CREATE INDEX IF NOT EXISTS idx_wildlife_reports_status
  ON wildlife_reports (status);
CREATE INDEX IF NOT EXISTS idx_wildlife_reports_animal_type
  ON wildlife_reports (animal_type);
CREATE INDEX IF NOT EXISTS idx_wildlife_reports_reported_at
  ON wildlife_reports (reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_wildlife_reports_expires_at
  ON wildlife_reports (expires_at);
CREATE INDEX IF NOT EXISTS idx_wildlife_reports_village
  ON wildlife_reports (village);

DROP TRIGGER IF EXISTS trg_wildlife_reports_sync_location ON wildlife_reports;
CREATE TRIGGER trg_wildlife_reports_sync_location
  BEFORE INSERT OR UPDATE OF latitude, longitude ON wildlife_reports
  FOR EACH ROW
  EXECUTE FUNCTION sync_geography_point();

-- -----------------------------------------------------------------------------
-- 4. notifications (Unique constraint prevents duplicate alerts per user/report/type)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  report_id UUID REFERENCES wildlife_reports(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL CHECK (
    notification_type IN (
      'wildlife_alert',
      'community_confirmation',
      'report_resolved',
      'safety_announcement'
    )
  ),
  risk_level TEXT NOT NULL CHECK (risk_level IN ('HIGH', 'MEDIUM', 'LOW')),
  distance_km NUMERIC(6, 2),
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  push_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    push_status IN ('pending', 'sent', 'failed', 'skipped')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_notifications_user_report_type
    UNIQUE (user_id, report_id, notification_type)
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created
  ON notifications (user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_report_id
  ON notifications (report_id);

-- -----------------------------------------------------------------------------
-- 5. report_confirmations
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS report_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES wildlife_reports(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  confirmation_type TEXT NOT NULL CHECK (
    confirmation_type IN ('still_present', 'no_longer_seen', 'incorrect_or_duplicate')
  ),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_report_confirmations_report_user UNIQUE (report_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_report_confirmations_report_id
  ON report_confirmations (report_id);
CREATE INDEX IF NOT EXISTS idx_report_confirmations_user_id
  ON report_confirmations (user_id);

-- -----------------------------------------------------------------------------
-- 6. safety_precautions
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS safety_precautions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  animal_type TEXT NOT NULL CHECK (
    animal_type IN (
      'Elephant',
      'Wild Boar',
      'Leopard',
      'Deer',
      'Bear',
      'Monkey',
      'Other',
      'General'
    )
  ),
  precaution_title TEXT NOT NULL,
  precaution_description TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_safety_precautions_animal_title UNIQUE (animal_type, precaution_title)
);

CREATE INDEX IF NOT EXISTS idx_safety_precautions_lookup
  ON safety_precautions (animal_type, is_active, display_order);

DROP TRIGGER IF EXISTS trg_safety_precautions_updated_at ON safety_precautions;
CREATE TRIGGER trg_safety_precautions_updated_at
  BEFORE UPDATE ON safety_precautions
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. admin_settings
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS admin_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_name TEXT NOT NULL UNIQUE,
  setting_value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_admin_settings_updated_at ON admin_settings;
CREATE TRIGGER trg_admin_settings_updated_at
  BEFORE UPDATE ON admin_settings
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- Row-Level Security (RLS) Policies
-- Activated inside transactions via src/lib/db.ts `withUserContext()`
-- -----------------------------------------------------------------------------

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE farms ENABLE ROW LEVEL SECURITY;
ALTER TABLE wildlife_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE safety_precautions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_settings ENABLE ROW LEVEL SECURITY;

-- users policies
DROP POLICY IF EXISTS users_select_policy ON users;
CREATE POLICY users_select_policy ON users
  FOR SELECT
  USING (
    app_current_user_role() IN ('admin', 'system')
    OR id = app_current_user_id()
  );

DROP POLICY IF EXISTS users_update_policy ON users;
CREATE POLICY users_update_policy ON users
  FOR UPDATE
  USING (
    app_current_user_role() IN ('admin', 'system')
    OR id = app_current_user_id()
  )
  WITH CHECK (
    app_current_user_role() IN ('admin', 'system')
    OR id = app_current_user_id()
  );

-- farms policies (farmers can only view/manage their own private farm coordinates)
DROP POLICY IF EXISTS farms_select_policy ON farms;
CREATE POLICY farms_select_policy ON farms
  FOR SELECT
  USING (
    app_current_user_role() IN ('admin', 'system')
    OR user_id = app_current_user_id()
  );

DROP POLICY IF EXISTS farms_modify_policy ON farms;
CREATE POLICY farms_modify_policy ON farms
  FOR ALL
  USING (
    app_current_user_role() IN ('admin', 'system')
    OR user_id = app_current_user_id()
  )
  WITH CHECK (
    app_current_user_role() IN ('admin', 'system')
    OR user_id = app_current_user_id()
  );

-- wildlife_reports policies
DROP POLICY IF EXISTS wildlife_reports_select_policy ON wildlife_reports;
CREATE POLICY wildlife_reports_select_policy ON wildlife_reports
  FOR SELECT
  USING (app_current_user_role() IN ('farmer', 'admin', 'system'));

DROP POLICY IF EXISTS wildlife_reports_insert_policy ON wildlife_reports;
CREATE POLICY wildlife_reports_insert_policy ON wildlife_reports
  FOR INSERT
  WITH CHECK (
    app_current_user_role() IN ('admin', 'system')
    OR (app_current_user_role() = 'farmer' AND reporter_id = app_current_user_id())
  );

DROP POLICY IF EXISTS wildlife_reports_update_policy ON wildlife_reports;
CREATE POLICY wildlife_reports_update_policy ON wildlife_reports
  FOR UPDATE
  USING (
    app_current_user_role() IN ('admin', 'system')
    OR reporter_id = app_current_user_id()
  )
  WITH CHECK (
    app_current_user_role() IN ('admin', 'system')
    OR reporter_id = app_current_user_id()
  );

-- notifications policies
DROP POLICY IF EXISTS notifications_select_policy ON notifications;
CREATE POLICY notifications_select_policy ON notifications
  FOR SELECT
  USING (
    app_current_user_role() IN ('admin', 'system')
    OR user_id = app_current_user_id()
  );

DROP POLICY IF EXISTS notifications_update_policy ON notifications;
CREATE POLICY notifications_update_policy ON notifications
  FOR UPDATE
  USING (
    app_current_user_role() IN ('admin', 'system')
    OR user_id = app_current_user_id()
  )
  WITH CHECK (
    app_current_user_role() IN ('admin', 'system')
    OR user_id = app_current_user_id()
  );

DROP POLICY IF EXISTS notifications_insert_policy ON notifications;
CREATE POLICY notifications_insert_policy ON notifications
  FOR INSERT
  WITH CHECK (app_current_user_role() IN ('admin', 'system'));

-- report_confirmations policies
DROP POLICY IF EXISTS report_confirmations_select_policy ON report_confirmations;
CREATE POLICY report_confirmations_select_policy ON report_confirmations
  FOR SELECT
  USING (app_current_user_role() IN ('farmer', 'admin', 'system'));

DROP POLICY IF EXISTS report_confirmations_modify_policy ON report_confirmations;
CREATE POLICY report_confirmations_modify_policy ON report_confirmations
  FOR ALL
  USING (
    app_current_user_role() IN ('admin', 'system')
    OR user_id = app_current_user_id()
  )
  WITH CHECK (
    app_current_user_role() IN ('admin', 'system')
    OR user_id = app_current_user_id()
  );

-- safety_precautions policies
DROP POLICY IF EXISTS safety_precautions_select_policy ON safety_precautions;
CREATE POLICY safety_precautions_select_policy ON safety_precautions
  FOR SELECT
  USING (
    is_active = TRUE
    OR app_current_user_role() IN ('admin', 'system')
  );

DROP POLICY IF EXISTS safety_precautions_admin_policy ON safety_precautions;
CREATE POLICY safety_precautions_admin_policy ON safety_precautions
  FOR ALL
  USING (app_current_user_role() IN ('admin', 'system'))
  WITH CHECK (app_current_user_role() IN ('admin', 'system'));

-- admin_settings policies
DROP POLICY IF EXISTS admin_settings_select_policy ON admin_settings;
CREATE POLICY admin_settings_select_policy ON admin_settings
  FOR SELECT
  USING (
    app_current_user_role() IN ('admin', 'system')
    OR setting_name IN ('emergency_contacts', 'risk_thresholds', 'report_expiration')
  );

DROP POLICY IF EXISTS admin_settings_admin_policy ON admin_settings;
CREATE POLICY admin_settings_admin_policy ON admin_settings
  FOR ALL
  USING (app_current_user_role() IN ('admin', 'system'))
  WITH CHECK (app_current_user_role() IN ('admin', 'system'));

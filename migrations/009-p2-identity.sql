CREATE TABLE academy.student_batches (
  id uuid PRIMARY KEY,
  requested_count smallint NOT NULL CHECK (requested_count BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE academy.users
  ADD COLUMN pending_delete_at timestamptz,
  ADD COLUMN demo_batch_id uuid REFERENCES academy.student_batches (id);

CREATE INDEX academy_users_demo_batch ON academy.users (demo_batch_id);

CREATE TABLE academy.email_signup_reservations (
  email text PRIMARY KEY CHECK (email = lower(btrim(email))),
  expires_at timestamptz NOT NULL
);

CREATE TABLE academy.auth_revocations (
  subject_hash text PRIMARY KEY CHECK (subject_hash ~ '^[a-f0-9]{64}$'),
  revoked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL
);

CREATE TABLE academy.google_identities (
  subject text PRIMARY KEY CHECK (char_length(subject) BETWEEN 1 AND 255),
  user_id text NOT NULL UNIQUE REFERENCES academy.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE academy.google_sessions (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  user_id text NOT NULL REFERENCES academy.users (id) ON DELETE CASCADE,
  email_verified boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX academy_google_sessions_user ON academy.google_sessions (user_id);
CREATE INDEX academy_google_sessions_expiry ON academy.google_sessions (expires_at);

CREATE TABLE academy.google_oauth_requests (
  state_hash text PRIMARY KEY CHECK (state_hash ~ '^[a-f0-9]{64}$'),
  verifier text NOT NULL,
  nonce text NOT NULL,
  origin text NOT NULL,
  user_id text REFERENCES academy.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX academy_google_oauth_user ON academy.google_oauth_requests (user_id);
CREATE INDEX academy_google_oauth_expiry ON academy.google_oauth_requests (expires_at);

CREATE OR REPLACE FUNCTION academy.has_other_admin(excluded_id text)
RETURNS boolean LANGUAGE sql VOLATILE AS $$
  SELECT EXISTS (
    SELECT 1
    FROM academy.users u
    WHERE u.id <> excluded_id AND u.role = 'admin' AND u.pending_delete_at IS NULL
      AND (u.auth_subject IS NOT NULL OR EXISTS (
        SELECT 1 FROM academy.google_identities g WHERE g.user_id = u.id
      ))
    LIMIT 1 FOR SHARE OF u
  );
$$;

CREATE OR REPLACE FUNCTION academy.protect_admin_changes()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_LEVEL = 'STATEMENT' THEN
    -- Keep the lock order shared by role, membership and deletion operations.
    PERFORM pg_advisory_xact_lock(48003);
    RETURN NULL;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.role = OLD.role
    AND NEW.pending_delete_at IS NULL AND OLD.pending_delete_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF NOT academy.has_other_admin(OLD.id) THEN
    RAISE EXCEPTION 'El piloto necesita al menos otro administrador vinculado.'
      USING ERRCODE = '23514', CONSTRAINT = 'academy_keep_linked_admin';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER academy_admin_changes_lock ON academy.users;
DROP TRIGGER academy_keep_linked_admin ON academy.users;

CREATE TRIGGER academy_admin_changes_lock
BEFORE UPDATE OF role, pending_delete_at OR DELETE ON academy.users
FOR EACH STATEMENT EXECUTE FUNCTION academy.protect_admin_changes();

CREATE TRIGGER academy_keep_linked_admin
BEFORE UPDATE OF role, pending_delete_at OR DELETE ON academy.users
FOR EACH ROW WHEN (OLD.role = 'admin') EXECUTE FUNCTION academy.protect_admin_changes();

CREATE FUNCTION academy.revoke_google_identity()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(48003);
  IF EXISTS (
    SELECT 1 FROM academy.users
    WHERE id = OLD.user_id AND role = 'admin'
      AND pending_delete_at IS NULL AND auth_subject IS NULL
  ) AND NOT academy.has_other_admin(OLD.user_id) THEN
    RAISE EXCEPTION 'El piloto necesita al menos otro administrador vinculado.'
      USING ERRCODE = '23514', CONSTRAINT = 'academy_keep_linked_admin';
  END IF;

  INSERT INTO academy.auth_revocations (subject_hash, expires_at)
  VALUES (encode(sha256(convert_to('google:' || OLD.subject, 'UTF8')), 'hex'), now() + interval '24 hours')
  ON CONFLICT (subject_hash) DO UPDATE SET revoked_at = EXCLUDED.revoked_at, expires_at = EXCLUDED.expires_at;
  DELETE FROM academy.google_sessions WHERE user_id = OLD.user_id;
  RETURN OLD;
END;
$$;

CREATE TRIGGER academy_revoke_google_identity
BEFORE DELETE ON academy.google_identities
FOR EACH ROW EXECUTE FUNCTION academy.revoke_google_identity();

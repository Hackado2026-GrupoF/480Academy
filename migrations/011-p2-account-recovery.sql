ALTER TABLE academy.users ADD COLUMN restored_at timestamptz;
ALTER TABLE academy.google_oauth_requests ADD COLUMN recover boolean NOT NULL DEFAULT false;

CREATE TABLE academy.account_purge_jobs (
  id uuid PRIMARY KEY,
  actor_id text NOT NULL REFERENCES academy.users (id) ON DELETE CASCADE,
  target_ids text[] NOT NULL,
  target_count smallint NOT NULL CHECK (target_count BETWEEN 1 AND 100),
  state text NOT NULL DEFAULT 'ready' CHECK (state IN ('ready', 'processing', 'retry', 'complete')),
  lease_id uuid,
  lease_until timestamptz,
  archive text,
  archive_until timestamptz,
  email_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz,
  CHECK ((archive IS NULL) = (archive_until IS NULL)),
  CHECK ((state = 'complete') = (cardinality(target_ids) = 0))
);

CREATE INDEX academy_account_purge_actor ON academy.account_purge_jobs (actor_id, created_at DESC);

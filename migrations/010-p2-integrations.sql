CREATE TABLE academy.course_ai_models (
  course_id text NOT NULL REFERENCES academy.courses (id),
  purpose text NOT NULL CHECK (purpose IN ('forum', 'patterns', 'questions')),
  provider text NOT NULL,
  model text NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (course_id, purpose)
);

CREATE TABLE academy.course_ai_forum_settings (
  course_id text PRIMARY KEY REFERENCES academy.courses (id),
  enabled boolean NOT NULL DEFAULT false,
  minutes integer NOT NULL DEFAULT 1440 CHECK (minutes BETWEEN 15 AND 10080)
);

CREATE TABLE academy.course_report_settings (
  course_id text NOT NULL REFERENCES academy.courses (id),
  teacher_id text NOT NULL REFERENCES academy.users (id),
  enabled boolean NOT NULL DEFAULT false,
  weeks smallint NOT NULL DEFAULT 1 CHECK (weeks IN (1, 2, 4)),
  next_run_at timestamptz,
  PRIMARY KEY (course_id, teacher_id),
  CHECK (enabled = (next_run_at IS NOT NULL))
);

CREATE TABLE academy.course_report_notices (
  course_id text NOT NULL REFERENCES academy.courses (id),
  teacher_id text NOT NULL REFERENCES academy.users (id),
  due_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (course_id, teacher_id, due_at)
);

CREATE TABLE academy.course_pattern_runs (
  id uuid PRIMARY KEY,
  course_id text NOT NULL REFERENCES academy.courses (id),
  provider text NOT NULL,
  model text NOT NULL,
  state text NOT NULL CHECK (state IN ('running', 'succeeded', 'failed', 'superseded')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz,
  result jsonb CHECK (result IS NULL OR jsonb_typeof(result) = 'object')
);

ALTER TABLE academy.forum_posts ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN continued boolean NOT NULL DEFAULT false,
  ADD CHECK (continued = (user_id IS NULL)),
  ADD CHECK (NOT continued OR kind = 'discussion');

ALTER TABLE academy.forum_replies ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN ai_generated boolean NOT NULL DEFAULT false,
  ADD CHECK (ai_generated = (user_id IS NULL));

CREATE UNIQUE INDEX forum_one_ai_reply ON academy.forum_replies (thread_id) WHERE ai_generated;

CREATE TABLE academy.forum_ai_operations (
  key text PRIMARY KEY,
  thread_id text NOT NULL REFERENCES academy.forum_posts (id) ON DELETE CASCADE,
  reply_id text REFERENCES academy.forum_replies (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('reply', 'moderate')),
  revision integer NOT NULL CHECK (revision >= 0),
  attempts smallint NOT NULL DEFAULT 1 CHECK (attempts BETWEEN 1 AND 4),
  lease_id uuid NOT NULL,
  available_at timestamptz NOT NULL,
  done boolean NOT NULL DEFAULT false,
  alert text,
  reviewed_at timestamptz
);

CREATE INDEX forum_ai_operations_thread ON academy.forum_ai_operations (thread_id, kind);

CREATE TABLE academy.assessment_versions (
  id text PRIMARY KEY,
  course_id text NOT NULL REFERENCES academy.courses (id),
  kind text NOT NULL CHECK (kind IN ('initial', 'final')),
  version integer NOT NULL CHECK (version > 0),
  questions jsonb NOT NULL CHECK (jsonb_typeof(questions) = 'array' AND jsonb_array_length(questions) <= 20),
  pass_percent smallint,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'initial' AND pass_percent IS NULL)
    OR (kind = 'final' AND pass_percent IS NOT NULL AND pass_percent BETWEEN 0 AND 100)),
  UNIQUE (course_id, kind, version),
  UNIQUE (id, course_id, kind)
);

CREATE TABLE academy.assessment_attempts (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES academy.users (id),
  course_id text NOT NULL REFERENCES academy.courses (id),
  kind text NOT NULL CHECK (kind IN ('initial', 'final')),
  version_id text NOT NULL,
  request_id text NOT NULL,
  attempt_number smallint NOT NULL CHECK (attempt_number BETWEEN 1 AND 2),
  answers jsonb NOT NULL CHECK (jsonb_typeof(answers) = 'array' AND jsonb_array_length(answers) BETWEEN 1 AND 20),
  score_bps smallint NOT NULL CHECK (score_bps BETWEEN 0 AND 10000),
  passed boolean,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'initial' AND attempt_number = 1 AND passed IS NULL)
    OR (kind = 'final' AND passed IS NOT NULL)),
  FOREIGN KEY (version_id, course_id, kind) REFERENCES academy.assessment_versions (id, course_id, kind),
  UNIQUE (user_id, course_id, kind, request_id),
  UNIQUE (user_id, course_id, kind, attempt_number)
);

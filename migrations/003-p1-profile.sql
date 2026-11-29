CREATE TABLE academy.certificates (
  public_token uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES academy.users (id),
  course_id text NOT NULL REFERENCES academy.courses (id),
  attempt_id text NOT NULL UNIQUE,
  holder text NOT NULL,
  course_title text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, course_id)
);

CREATE TABLE academy.profile_interests (
  user_id text PRIMARY KEY REFERENCES academy.users (id),
  interests text[] NOT NULL
);

CREATE TABLE academy.reputation_sources (
  kind text NOT NULL CHECK (kind IN ('video_question', 'forum_rating', 'forum_first_bonus')),
  source_id text NOT NULL,
  user_id text NOT NULL REFERENCES academy.users (id),
  points integer NOT NULL CHECK (points > 0),
  PRIMARY KEY (kind, source_id)
);

CREATE INDEX academy_reputation_user ON academy.reputation_sources (user_id, kind);

CREATE TABLE academy.reputation_badges (
  user_id text NOT NULL REFERENCES academy.users (id),
  badge text NOT NULL CHECK (badge IN ('video-first-correct', 'forum-first-useful')),
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge)
);

CREATE TABLE academy.analytics_subjects (
  user_id text PRIMARY KEY REFERENCES academy.users (id),
  subject_id uuid NOT NULL UNIQUE
);

CREATE TABLE academy.course_observations (
  subject_id uuid NOT NULL REFERENCES academy.analytics_subjects (subject_id),
  course_id text NOT NULL REFERENCES academy.courses (id),
  hour_start timestamptz NOT NULL,
  first_activity_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subject_id, course_id, hour_start)
);

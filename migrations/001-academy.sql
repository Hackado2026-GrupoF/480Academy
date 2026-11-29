CREATE TABLE academy.users (
  id text PRIMARY KEY,
  auth_subject text UNIQUE,
  email text NOT NULL UNIQUE CHECK (email = lower(btrim(email))),
  name text NOT NULL,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE academy.courses (
  id text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('welcome', 'flat', 'thematic')),
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  mode text NOT NULL DEFAULT 'fixed' CHECK (mode IN ('fixed', 'adaptive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  CHECK (kind <> 'welcome' OR published_at IS NOT NULL)
);

CREATE UNIQUE INDEX academy_unique_welcome ON academy.courses (kind) WHERE kind = 'welcome';

CREATE TABLE academy.topics (
  id text PRIMARY KEY,
  course_id text NOT NULL REFERENCES academy.courses (id),
  title text NOT NULL,
  position integer NOT NULL CHECK (position > 0),
  mode text NOT NULL DEFAULT 'fixed' CHECK (mode IN ('fixed', 'adaptive')),
  UNIQUE (id, course_id)
);

CREATE INDEX academy_topics_course ON academy.topics (course_id, position);

CREATE TABLE academy.videos (
  id text PRIMARY KEY,
  course_id text NOT NULL REFERENCES academy.courses (id),
  topic_id text,
  title text NOT NULL,
  position integer NOT NULL CHECK (position > 0),
  src text NOT NULL,
  source_url text NOT NULL,
  mime text NOT NULL,
  creator text NOT NULL,
  width integer NOT NULL CHECK (width > 0),
  height integer NOT NULL CHECK (height > 0),
  duration_seconds double precision NOT NULL CHECK (duration_seconds > 0 AND duration_seconds < 'Infinity'),
  license text NOT NULL,
  license_url text NOT NULL,
  FOREIGN KEY (topic_id, course_id) REFERENCES academy.topics (id, course_id)
);

CREATE INDEX academy_videos_course ON academy.videos (course_id, topic_id, position);

CREATE TABLE academy.read_grants (
  user_id text NOT NULL REFERENCES academy.users (id),
  course_id text NOT NULL REFERENCES academy.courses (id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  PRIMARY KEY (user_id, course_id)
);

CREATE TABLE academy.teaching_assignments (
  user_id text NOT NULL REFERENCES academy.users (id),
  course_id text NOT NULL REFERENCES academy.courses (id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  PRIMARY KEY (user_id, course_id)
);

CREATE TABLE academy.course_visits (
  user_id text NOT NULL REFERENCES academy.users (id),
  course_id text NOT NULL REFERENCES academy.courses (id),
  visited_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, course_id)
);

CREATE TABLE academy.video_progress (
  user_id text NOT NULL REFERENCES academy.users (id),
  video_id text NOT NULL REFERENCES academy.videos (id),
  resume_seconds double precision NOT NULL DEFAULT 0 CHECK (resume_seconds >= 0 AND resume_seconds < 'Infinity'),
  intervals jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(intervals) = 'array'),
  seen_intervals jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(seen_intervals) = 'array'),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  seen boolean NOT NULL DEFAULT false,
  seen_origin text CHECK (seen_origin IN ('manual', 'automatic')),
  last_started_at timestamptz,
  seen_changed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, video_id)
);

CREATE TABLE academy.questions (
  id text PRIMARY KEY,
  video_id text NOT NULL REFERENCES academy.videos (id),
  at_seconds double precision NOT NULL CHECK (at_seconds >= 0 AND at_seconds < 'Infinity'),
  prompt text NOT NULL,
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array'),
  correct_option_id text NOT NULL,
  feedback text NOT NULL
);

CREATE INDEX academy_questions_video ON academy.questions (video_id, at_seconds);

CREATE TABLE academy.question_preferences (
  user_id text PRIMARY KEY REFERENCES academy.users (id),
  enabled boolean NOT NULL
);

CREATE TABLE academy.question_answers (
  user_id text NOT NULL REFERENCES academy.users (id),
  question_id text NOT NULL REFERENCES academy.questions (id),
  option_id text NOT NULL,
  answered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE academy.forum_posts (
  id text PRIMARY KEY,
  course_id text NOT NULL REFERENCES academy.courses (id),
  user_id text NOT NULL REFERENCES academy.users (id),
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX academy_forum_course ON academy.forum_posts (course_id, created_at);

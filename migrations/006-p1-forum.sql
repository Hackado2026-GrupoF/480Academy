ALTER TABLE academy.forum_posts
  ADD COLUMN kind text NOT NULL DEFAULT 'discussion' CHECK (kind IN ('discussion', 'announcement', 'poll')),
  ADD COLUMN last_activity_at timestamptz,
  ADD COLUMN edited_at timestamptz,
  ADD COLUMN edited_by text REFERENCES academy.users (id),
  ADD COLUMN revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  ADD COLUMN operation_id text,
  ADD COLUMN unpinned_at timestamptz,
  ADD COLUMN poll_ends_at timestamptz,
  ADD COLUMN poll_closed_at timestamptz,
  ADD CONSTRAINT forum_posts_course_key UNIQUE (id, course_id),
  ADD CONSTRAINT forum_posts_operation_key UNIQUE (course_id, user_id, operation_id),
  ADD CHECK (unpinned_at IS NULL OR kind = 'announcement'),
  ADD CHECK (kind = 'poll' OR (poll_ends_at IS NULL AND poll_closed_at IS NULL));

CREATE TABLE academy.forum_replies (
  id text PRIMARY KEY,
  thread_id text NOT NULL,
  course_id text NOT NULL,
  parent_id text,
  user_id text NOT NULL REFERENCES academy.users (id),
  operation_id text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_activity_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  edited_at timestamptz,
  edited_by text REFERENCES academy.users (id),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  rating smallint CHECK (rating BETWEEN 0 AND 10),
  rating_revision integer NOT NULL DEFAULT 0 CHECK (rating_revision >= 0),
  rated_by text REFERENCES academy.users (id),
  rated_at timestamptz,
  UNIQUE (id, thread_id, course_id),
  UNIQUE (course_id, user_id, operation_id),
  FOREIGN KEY (thread_id, course_id) REFERENCES academy.forum_posts (id, course_id),
  FOREIGN KEY (parent_id, thread_id, course_id) REFERENCES academy.forum_replies (id, thread_id, course_id),
  CHECK (parent_id IS DISTINCT FROM id)
);

CREATE INDEX forum_replies_order ON academy.forum_replies (thread_id, parent_id, last_activity_at DESC, id);
CREATE INDEX forum_replies_course ON academy.forum_replies (course_id);

CREATE TABLE academy.forum_edits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  thread_id text NOT NULL,
  course_id text NOT NULL,
  reply_id text,
  revision integer NOT NULL CHECK (revision >= 0),
  title text,
  body text NOT NULL,
  saved_at timestamptz NOT NULL,
  editor_id text NOT NULL REFERENCES academy.users (id),
  FOREIGN KEY (thread_id, course_id) REFERENCES academy.forum_posts (id, course_id),
  FOREIGN KEY (reply_id, thread_id, course_id) REFERENCES academy.forum_replies (id, thread_id, course_id),
  CHECK ((reply_id IS NULL AND title IS NOT NULL) OR (reply_id IS NOT NULL AND title IS NULL))
);

CREATE UNIQUE INDEX forum_thread_versions ON academy.forum_edits (thread_id, revision) WHERE reply_id IS NULL;
CREATE UNIQUE INDEX forum_reply_versions ON academy.forum_edits (reply_id, revision) WHERE reply_id IS NOT NULL;
CREATE INDEX forum_edits_course ON academy.forum_edits (course_id);

CREATE TABLE academy.forum_poll_options (
  thread_id text NOT NULL REFERENCES academy.forum_posts (id),
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 12),
  label text NOT NULL,
  PRIMARY KEY (thread_id, position)
);

CREATE TABLE academy.forum_poll_votes (
  thread_id text NOT NULL REFERENCES academy.forum_posts (id),
  user_id text NOT NULL REFERENCES academy.users (id),
  position smallint NOT NULL,
  PRIMARY KEY (thread_id, user_id),
  FOREIGN KEY (thread_id, position) REFERENCES academy.forum_poll_options (thread_id, position)
);

CREATE TABLE academy.forum_read_positions (
  thread_id text NOT NULL REFERENCES academy.forum_posts (id),
  user_id text NOT NULL REFERENCES academy.users (id),
  last_read_at timestamptz NOT NULL,
  PRIMARY KEY (thread_id, user_id)
);

CREATE TABLE academy.forum_observations (
  subject_id uuid NOT NULL REFERENCES academy.analytics_subjects (subject_id),
  course_id text NOT NULL REFERENCES academy.courses (id),
  kind text NOT NULL CHECK (kind IN ('thread', 'reply', 'vote')),
  observed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX forum_observations_course ON academy.forum_observations (course_id, observed_at);

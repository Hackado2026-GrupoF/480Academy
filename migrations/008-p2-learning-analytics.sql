CREATE TABLE academy.learning_events (
  subject_id uuid NOT NULL REFERENCES academy.analytics_subjects (subject_id) ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES academy.courses (id),
  kind text NOT NULL CHECK (kind IN ('visit', 'playback', 'video_mark', 'question_shown', 'question_answer', 'forum', 'assessment')),
  event_key text NOT NULL,
  occurred_at timestamptz NOT NULL,
  origin text NOT NULL CHECK (origin IN ('observed', 'seeded')),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  PRIMARY KEY (subject_id, course_id, kind, origin, event_key)
);

CREATE INDEX learning_events_course_time ON academy.learning_events (course_id, occurred_at, subject_id);
CREATE INDEX learning_events_time ON academy.learning_events (occurred_at);

CREATE TABLE academy.learning_metric_resets (
  id uuid PRIMARY KEY,
  actor_id text REFERENCES academy.users (id) ON DELETE SET NULL,
  seed text NOT NULL,
  expected text NOT NULL CHECK (length(expected) = 64),
  removed integer NOT NULL CHECK (removed >= 0),
  inserted integer NOT NULL CHECK (inserted >= 0),
  learners integer NOT NULL CHECK (learners >= 0),
  courses integer NOT NULL CHECK (courses >= 0),
  completed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE academy.learning_model_versions (
  id uuid PRIMARY KEY,
  course_id text NOT NULL REFERENCES academy.courses (id),
  number integer NOT NULL CHECK (number > 0),
  cutoff timestamptz NOT NULL,
  active boolean NOT NULL DEFAULT false,
  artifact jsonb NOT NULL CHECK (jsonb_typeof(artifact) = 'object'),
  statistics jsonb NOT NULL CHECK (jsonb_typeof(statistics) = 'object'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (course_id, number)
);

CREATE UNIQUE INDEX learning_one_active_version ON academy.learning_model_versions (course_id) WHERE active;

CREATE TABLE academy.learning_reports (
  subject_id uuid NOT NULL REFERENCES academy.analytics_subjects (subject_id) ON DELETE CASCADE,
  course_id text NOT NULL REFERENCES academy.courses (id),
  cutoff timestamptz NOT NULL,
  model_version_id uuid REFERENCES academy.learning_model_versions (id) ON DELETE CASCADE,
  summary jsonb NOT NULL CHECK (jsonb_typeof(summary) = 'object'),
  PRIMARY KEY (subject_id, course_id, cutoff)
);

CREATE INDEX learning_reports_course_cutoff ON academy.learning_reports (course_id, cutoff DESC);

LOCK TABLE academy.course_observations, academy.video_observation_batches, academy.forum_observations,
  academy.assessment_attempts, academy.video_question_appearances, academy.video_progress IN SHARE ROW EXCLUSIVE MODE;

-- Feed the canonical projection from the writes already owned and authorized by P1.
-- The shared lock is held before any source write, so a reset has a single boundary.
CREATE FUNCTION academy.lock_learning_capture() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('academy.skip_learning_events', true) IS DISTINCT FROM 'on' THEN
    PERFORM pg_advisory_xact_lock_shared(48008);
  END IF;
  RETURN NULL;
END;
$$;

CREATE FUNCTION academy.add_learning_subject(profile_id text) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE subject uuid;
BEGIN
  INSERT INTO academy.analytics_subjects (user_id, subject_id) VALUES (profile_id, gen_random_uuid())
  ON CONFLICT (user_id) DO NOTHING;
  SELECT subject_id INTO STRICT subject FROM academy.analytics_subjects WHERE user_id = profile_id;
  RETURN subject;
END;
$$;

CREATE FUNCTION academy.learning_assessment_payload(a academy.assessment_attempts)
RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object('kind', a.kind, 'score', a.score_bps / 100.0, 'passed', a.passed,
    'versionId', a.version_id,
    'legacyComparison', CASE WHEN coalesce(to_jsonb(v)->>'source', 'manual') = 'manual' THEN md5(v.questions::text) END)
  FROM academy.assessment_versions v WHERE v.id = a.version_id;
$$;

CREATE FUNCTION academy.capture_learning_event() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  learner uuid;
  course text;
  signal text;
  deduplication_key text;
  data jsonb;
BEGIN
  IF current_setting('academy.skip_learning_events', true) = 'on' THEN RETURN NULL; END IF;
  CASE TG_TABLE_NAME
    WHEN 'course_observations' THEN
      learner := NEW.subject_id;
      course := NEW.course_id;
      signal := 'visit';
      deduplication_key := extract(epoch FROM NEW.hour_start)::text;
      data := '{}'::jsonb;
    WHEN 'video_observation_batches' THEN
      learner := NEW.subject_id;
      SELECT course_id INTO STRICT course FROM academy.videos WHERE id = NEW.video_id;
      signal := 'playback';
      deduplication_key := NEW.video_id || ':' || NEW.batch_id;
      data := NEW.observation || jsonb_build_object('videoId', NEW.video_id);
    WHEN 'forum_observations' THEN
      learner := NEW.subject_id;
      course := NEW.course_id;
      signal := 'forum';
      deduplication_key := NEW.kind || ':' || extract(epoch FROM NEW.observed_at)::text;
      data := jsonb_build_object('kind', NEW.kind);
    WHEN 'assessment_attempts' THEN
      learner := academy.add_learning_subject(NEW.user_id);
      course := NEW.course_id;
      signal := 'assessment';
      deduplication_key := NEW.id;
      data := academy.learning_assessment_payload(NEW);
    WHEN 'video_question_appearances' THEN
      learner := NEW.subject_id;
      SELECT course_id INTO STRICT course FROM academy.videos WHERE id = NEW.video_id;
      signal := CASE WHEN TG_OP = 'INSERT' THEN 'question_shown' ELSE 'question_answer' END;
      deduplication_key := NEW.id;
      data := CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE jsonb_build_object('correct', NEW.correct) END;
    WHEN 'video_progress' THEN
      learner := academy.add_learning_subject(NEW.user_id);
      SELECT course_id INTO STRICT course FROM academy.videos WHERE id = NEW.video_id;
      signal := 'video_mark';
      deduplication_key := NEW.video_id || ':' || NEW.revision::text;
      data := jsonb_build_object('videoId', NEW.video_id, 'seen', NEW.seen);
  END CASE;

  INSERT INTO academy.learning_events (subject_id, course_id, kind, event_key, occurred_at, origin, payload)
  VALUES (learner, course, signal, deduplication_key, clock_timestamp(), 'observed', data)
  ON CONFLICT DO NOTHING;
  RETURN NULL;
END;
$$;

INSERT INTO academy.analytics_subjects (user_id, subject_id)
SELECT id, gen_random_uuid() FROM academy.users u WHERE
  EXISTS (SELECT 1 FROM academy.assessment_attempts a WHERE a.user_id = u.id)
  OR EXISTS (SELECT 1 FROM academy.video_progress p WHERE p.user_id = u.id AND p.seen_origin = 'manual')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO academy.learning_events (subject_id, course_id, kind, event_key, occurred_at, origin, payload)
SELECT subject_id, course_id, 'visit', extract(epoch FROM hour_start)::text, first_activity_at, 'observed', '{}'::jsonb
FROM academy.course_observations
UNION ALL
SELECT b.subject_id, v.course_id, 'playback', b.video_id || ':' || b.batch_id, b.recorded_at,
  'observed', b.observation || jsonb_build_object('videoId', b.video_id)
FROM academy.video_observation_batches b JOIN academy.videos v ON v.id = b.video_id
UNION ALL
SELECT subject_id, course_id, 'forum', kind || ':' || extract(epoch FROM observed_at)::text, observed_at,
  'observed', jsonb_build_object('kind', kind) FROM academy.forum_observations
UNION ALL
SELECT s.subject_id, a.course_id, 'assessment', a.id, a.created_at, 'observed', academy.learning_assessment_payload(a)
FROM academy.assessment_attempts a JOIN academy.analytics_subjects s ON s.user_id = a.user_id
UNION ALL
SELECT a.subject_id, v.course_id, 'question_shown', a.id, a.shown_at, 'observed', '{}'::jsonb
FROM academy.video_question_appearances a JOIN academy.videos v ON v.id = a.video_id
UNION ALL
SELECT a.subject_id, v.course_id, 'question_answer', a.id, a.answered_at, 'observed', jsonb_build_object('correct', a.correct)
FROM academy.video_question_appearances a JOIN academy.videos v ON v.id = a.video_id WHERE a.answered_at IS NOT NULL
UNION ALL
SELECT s.subject_id, v.course_id, 'video_mark', p.video_id || ':' || p.revision::text, p.seen_changed_at,
  'observed', jsonb_build_object('videoId', p.video_id, 'seen', p.seen)
FROM academy.video_progress p JOIN academy.videos v ON v.id = p.video_id
JOIN academy.analytics_subjects s ON s.user_id = p.user_id
WHERE p.seen_origin = 'manual' AND p.seen_changed_at IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE TRIGGER course_observations_capture_lock BEFORE INSERT ON academy.course_observations
FOR EACH STATEMENT EXECUTE FUNCTION academy.lock_learning_capture();
CREATE TRIGGER course_observations_capture AFTER INSERT ON academy.course_observations
FOR EACH ROW EXECUTE FUNCTION academy.capture_learning_event();

CREATE TRIGGER video_observations_capture_lock BEFORE INSERT ON academy.video_observation_batches
FOR EACH STATEMENT EXECUTE FUNCTION academy.lock_learning_capture();
CREATE TRIGGER video_observations_capture AFTER INSERT ON academy.video_observation_batches
FOR EACH ROW EXECUTE FUNCTION academy.capture_learning_event();

CREATE TRIGGER forum_observations_capture_lock BEFORE INSERT ON academy.forum_observations
FOR EACH STATEMENT EXECUTE FUNCTION academy.lock_learning_capture();
CREATE TRIGGER forum_observations_capture AFTER INSERT ON academy.forum_observations
FOR EACH ROW EXECUTE FUNCTION academy.capture_learning_event();

CREATE TRIGGER assessment_attempts_capture_lock BEFORE INSERT ON academy.assessment_attempts
FOR EACH STATEMENT EXECUTE FUNCTION academy.lock_learning_capture();
CREATE TRIGGER assessment_attempts_capture AFTER INSERT ON academy.assessment_attempts
FOR EACH ROW EXECUTE FUNCTION academy.capture_learning_event();

CREATE TRIGGER video_questions_capture_lock BEFORE INSERT OR UPDATE OF answered_at ON academy.video_question_appearances
FOR EACH STATEMENT EXECUTE FUNCTION academy.lock_learning_capture();
CREATE TRIGGER video_question_shown_capture AFTER INSERT ON academy.video_question_appearances
FOR EACH ROW EXECUTE FUNCTION academy.capture_learning_event();
CREATE TRIGGER video_question_answer_capture AFTER UPDATE OF answered_at ON academy.video_question_appearances
FOR EACH ROW WHEN (OLD.answered_at IS NULL AND NEW.answered_at IS NOT NULL)
EXECUTE FUNCTION academy.capture_learning_event();

CREATE TRIGGER manual_video_mark_capture_lock BEFORE UPDATE OF revision ON academy.video_progress
FOR EACH STATEMENT EXECUTE FUNCTION academy.lock_learning_capture();
CREATE TRIGGER manual_video_mark_capture AFTER UPDATE OF revision ON academy.video_progress
FOR EACH ROW WHEN (NEW.seen_origin = 'manual' AND OLD.revision IS DISTINCT FROM NEW.revision)
EXECUTE FUNCTION academy.capture_learning_event();

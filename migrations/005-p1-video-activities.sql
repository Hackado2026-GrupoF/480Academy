ALTER TABLE academy.videos ADD CONSTRAINT videos_id_course_unique UNIQUE (id, course_id);

CREATE TABLE academy.video_question_banks (
  id text PRIMARY KEY,
  course_id text NOT NULL REFERENCES academy.courses (id),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  UNIQUE (id, course_id)
);

CREATE TABLE academy.video_bank_questions (
  id text PRIMARY KEY,
  bank_id text NOT NULL REFERENCES academy.video_question_banks (id),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  archived_at timestamptz
);

CREATE INDEX video_bank_questions_active ON academy.video_bank_questions (bank_id, id) WHERE archived_at IS NULL;

CREATE TABLE academy.video_bank_question_versions (
  question_id text NOT NULL REFERENCES academy.video_bank_questions (id),
  version integer NOT NULL CHECK (version > 0),
  prompt text NOT NULL,
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array'),
  correct_option_id text NOT NULL,
  feedback text NOT NULL,
  PRIMARY KEY (question_id, version)
);

CREATE TABLE academy.video_question_cues (
  id text PRIMARY KEY,
  course_id text NOT NULL,
  bank_id text NOT NULL,
  video_id text,
  topic_id text,
  at_seconds double precision NOT NULL CHECK (at_seconds >= 0 AND at_seconds < 'Infinity'),
  every_seconds double precision CHECK (every_seconds >= 1 AND every_seconds < 'Infinity'),
  segment_start_seconds double precision,
  segment_end_seconds double precision,
  archived_at timestamptz,
  FOREIGN KEY (bank_id, course_id) REFERENCES academy.video_question_banks (id, course_id),
  FOREIGN KEY (video_id, course_id) REFERENCES academy.videos (id, course_id),
  FOREIGN KEY (topic_id, course_id) REFERENCES academy.topics (id, course_id),
  CHECK (num_nonnulls(video_id, topic_id) = 1),
  CHECK (
    (segment_start_seconds IS NULL AND segment_end_seconds IS NULL) OR
    (video_id IS NOT NULL AND segment_start_seconds IS NOT NULL AND segment_end_seconds IS NOT NULL
      AND segment_start_seconds >= 0 AND segment_start_seconds <= at_seconds
      AND at_seconds < segment_end_seconds AND segment_end_seconds < 'Infinity')
  )
);

CREATE INDEX video_question_cues_active ON academy.video_question_cues (course_id, video_id, topic_id)
  WHERE archived_at IS NULL;

CREATE TABLE academy.video_question_appearances (
  id text PRIMARY KEY,
  subject_id uuid NOT NULL REFERENCES academy.analytics_subjects (subject_id),
  request_id text NOT NULL,
  video_id text NOT NULL REFERENCES academy.videos (id),
  cue_id text NOT NULL REFERENCES academy.video_question_cues (id),
  question_id text NOT NULL,
  version integer NOT NULL,
  shown_at timestamptz NOT NULL DEFAULT now(),
  option_id text,
  correct boolean,
  points smallint NOT NULL DEFAULT 0 CHECK (points IN (0, 1)),
  answered_at timestamptz,
  FOREIGN KEY (question_id, version) REFERENCES academy.video_bank_question_versions (question_id, version),
  UNIQUE (subject_id, request_id)
);

CREATE INDEX video_question_earned ON academy.video_question_appearances (subject_id, video_id) WHERE points = 1;

CREATE TABLE academy.video_observation_batches (
  subject_id uuid NOT NULL REFERENCES academy.analytics_subjects (subject_id),
  video_id text NOT NULL REFERENCES academy.videos (id),
  batch_id text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  observation jsonb NOT NULL CHECK (jsonb_typeof(observation) = 'object'),
  PRIMARY KEY (subject_id, video_id, batch_id)
);

-- Keep the P0 bank and its previous answers available to the fallback build.
CREATE FUNCTION academy.import_p0_video_question(legacy academy.questions) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog, academy AS $$
DECLARE
  parent academy.videos;
  bank_key text;
  question_key text;
BEGIN
  SELECT * INTO STRICT parent FROM academy.videos WHERE id = legacy.video_id;
  bank_key := 'p0:' || legacy.video_id || ':' || legacy.at_seconds::text;
  question_key := 'p0:' || legacy.id;

  INSERT INTO academy.video_question_banks (id, course_id, name)
  VALUES (bank_key, parent.course_id, 'Preguntas de ' || left(parent.title, 65) || ' · ' || legacy.at_seconds::text || ' s')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO academy.video_bank_questions (id, bank_id) VALUES (question_key, bank_key)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO academy.video_bank_question_versions (question_id, version, prompt, options, correct_option_id, feedback)
  VALUES (question_key, 1, legacy.prompt, legacy.options, legacy.correct_option_id, legacy.feedback)
  ON CONFLICT (question_id, version) DO NOTHING;

  IF legacy.at_seconds < parent.duration_seconds THEN
    INSERT INTO academy.video_question_cues (id, course_id, bank_id, video_id, at_seconds)
    VALUES (bank_key, parent.course_id, bank_key, parent.id, legacy.at_seconds)
    ON CONFLICT (id) DO NOTHING;
  END IF;
END;
$$;

SELECT academy.import_p0_video_question(question) FROM academy.questions AS question;

CREATE FUNCTION academy.import_new_p0_video_question() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, academy AS $$
BEGIN
  PERFORM academy.import_p0_video_question(NEW);
  RETURN NEW;
END;
$$;

CREATE TRIGGER video_questions_p0_insert AFTER INSERT ON academy.questions
FOR EACH ROW EXECUTE FUNCTION academy.import_new_p0_video_question();

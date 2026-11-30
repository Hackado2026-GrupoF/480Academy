ALTER TABLE academy.video_question_banks
  ADD COLUMN usage text NOT NULL DEFAULT 'playback' CHECK (usage IN ('playback', 'assessments'));

ALTER TABLE academy.video_bank_question_versions
  ADD COLUMN difficulty smallint NOT NULL DEFAULT 3 CHECK (difficulty BETWEEN 1 AND 5),
  ADD COLUMN competency text NOT NULL DEFAULT '' CHECK (char_length(competency) <= 120),
  ADD COLUMN origin text NOT NULL DEFAULT 'manual' CHECK (origin IN ('manual', 'ai')),
  ADD COLUMN reviewed boolean NOT NULL DEFAULT true;

ALTER TABLE academy.assessment_versions
  ADD COLUMN source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'pool'));

ALTER TABLE academy.assessment_attempts
  DROP CONSTRAINT assessment_attempts_attempt_number_check,
  ADD CHECK (attempt_number BETWEEN 1 AND 10);

ALTER TABLE academy.certificates
  ALTER COLUMN attempt_id DROP NOT NULL,
  ADD COLUMN source text NOT NULL DEFAULT 'final' CHECK (source IN ('final', 'videos')),
  ADD COLUMN mint_requested_at timestamptz,
  ADD CHECK ((source = 'final') = (attempt_id IS NOT NULL));

CREATE TABLE academy.course_learning_settings (
  course_id text PRIMARY KEY REFERENCES academy.courses (id),
  revision integer NOT NULL CHECK (revision > 0),
  initial_enabled boolean NOT NULL,
  initial_max_difficulty smallint NOT NULL CHECK (initial_max_difficulty BETWEEN 1 AND 5),
  final_max_difficulty smallint NOT NULL CHECK (final_max_difficulty BETWEEN 1 AND 5),
  final_attempt_limit smallint NOT NULL CHECK (final_attempt_limit BETWEEN 1 AND 10),
  final_min_score smallint NOT NULL CHECK (final_min_score BETWEEN 0 AND 100),
  certificate_rule text NOT NULL CHECK (certificate_rule IN ('none', 'videos', 'final'))
);

CREATE TABLE academy.assessment_comparisons (
  course_id text NOT NULL REFERENCES academy.courses (id),
  initial_version_id text NOT NULL,
  final_version_id text NOT NULL,
  initial_kind text GENERATED ALWAYS AS ('initial'::text) STORED,
  final_kind text GENERATED ALWAYS AS ('final'::text) STORED,
  FOREIGN KEY (initial_version_id, course_id, initial_kind) REFERENCES academy.assessment_versions (id, course_id, kind),
  FOREIGN KEY (final_version_id, course_id, final_kind) REFERENCES academy.assessment_versions (id, course_id, kind),
  PRIMARY KEY (course_id, initial_version_id, final_version_id)
);

CREATE TABLE academy.generated_question_batches (
  bank_id text NOT NULL REFERENCES academy.video_question_banks (id),
  request_id uuid NOT NULL,
  question_count smallint NOT NULL CHECK (question_count BETWEEN 1 AND 5),
  PRIMARY KEY (bank_id, request_id)
);

CREATE TABLE academy.initial_assessment_closures (
  user_id text NOT NULL REFERENCES academy.users (id),
  course_id text NOT NULL REFERENCES academy.courses (id),
  closed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, course_id)
);

CREATE FUNCTION academy.first_unit_completed(learner text, course text) RETURNS boolean
LANGUAGE sql STABLE SET search_path = pg_catalog, academy AS $$
  SELECT EXISTS (
    SELECT 1
    FROM academy.videos v
    JOIN academy.courses c ON c.id = v.course_id
    LEFT JOIN academy.video_progress p ON p.user_id = learner AND p.video_id = v.id
    WHERE c.id = course AND (
      (c.kind = 'thematic' AND v.topic_id IS NOT NULL) OR (c.kind = 'flat' AND v.topic_id IS NULL)
    )
    GROUP BY CASE WHEN c.kind = 'thematic' THEN v.topic_id ELSE v.id END
    HAVING bool_and(coalesce(p.seen, false))
  );
$$;

INSERT INTO academy.initial_assessment_closures (user_id, course_id)
SELECT DISTINCT p.user_id, v.course_id
FROM academy.video_progress p JOIN academy.videos v ON v.id = p.video_id
WHERE p.seen AND academy.first_unit_completed(p.user_id, v.course_id);

CREATE FUNCTION academy.record_initial_assessment_closure() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, academy AS $$
DECLARE
  owning_course text;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.seen = NEW.seen THEN RETURN NEW; END IF;
  SELECT course_id INTO STRICT owning_course FROM academy.videos WHERE id = NEW.video_id;
  -- Serialize a completion or unmark with a request for the initial test or certificate.
  PERFORM pg_advisory_xact_lock(hashtext('academy.assessments:' || NEW.user_id), hashtext(owning_course));
  IF NEW.seen AND academy.first_unit_completed(NEW.user_id, owning_course) THEN
    INSERT INTO academy.initial_assessment_closures (user_id, course_id)
    VALUES (NEW.user_id, owning_course) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER record_initial_assessment_closure
AFTER INSERT OR UPDATE OF seen ON academy.video_progress
FOR EACH ROW EXECUTE FUNCTION academy.record_initial_assessment_closure();

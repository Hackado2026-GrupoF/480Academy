import { createHash, randomUUID } from 'node:crypto';
import { AcademiaError } from './academia.mjs';
import { syntheticLearningEvents } from './metricas-sinteticas.mjs';
import { dayMilliseconds, historyDays, featuresBefore, fitCourseLearningModel, groupLearningEvents, infer }
  from '../domain/modelo-aprendizaje.mjs';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iu;
const defaultSeed = 'piloto-p2';
const seedPattern = /^[a-zA-Z0-9_.-]{1,64}$/u;
const observedRange = historyDays * dayMilliseconds;
const iso = (time) => new Date(time).toISOString();

export function lockAnalyticsForChange(tx) {
  return tx.query('SELECT pg_advisory_xact_lock(48008)');
}

function lockAnalyticsRead(tx) {
  return tx.query('SELECT pg_advisory_xact_lock_shared(48008)');
}

const activeProfile = "to_jsonb(u)->>'pending_delete_at' IS NULL";
const readableCourse = `(c.kind = 'welcome' OR EXISTS (
  SELECT 1 FROM academy.read_grants g
   WHERE g.user_id = u.id AND g.course_id = c.id AND g.revoked_at IS NULL
))`;

async function enrolledPairs(tx) {
  const { rows } = await tx.query(`
    WITH active_courses AS (
      SELECT c.id, c.kind,
        (SELECT jsonb_agg(jsonb_build_object('id', v.id, 'duration', v.duration_seconds)
                 ORDER BY v.position, v.id) FROM academy.videos v WHERE v.course_id = c.id) AS videos,
        i.id AS initial_id,
        f.id AS final_id,
        f.pass_percent,
        i.digest AS initial_digest,
        f.digest AS final_digest
      FROM academy.courses c
      LEFT JOIN LATERAL (
        SELECT CASE WHEN jsonb_array_length(v.questions) > 0 THEN v.id END AS id, v.pass_percent,
          CASE WHEN coalesce(to_jsonb(v)->>'source', 'manual') = 'manual' THEN md5(v.questions::text) END AS digest
        FROM academy.assessment_versions v WHERE v.course_id = c.id AND v.kind = 'initial'
        ORDER BY v.version DESC LIMIT 1
      ) i ON true
      LEFT JOIN LATERAL (
        SELECT CASE WHEN jsonb_array_length(v.questions) > 0 THEN v.id END AS id, v.pass_percent,
          CASE WHEN coalesce(to_jsonb(v)->>'source', 'manual') = 'manual' THEN md5(v.questions::text) END AS digest
        FROM academy.assessment_versions v WHERE v.course_id = c.id AND v.kind = 'final'
        ORDER BY v.version DESC LIMIT 1
      ) f ON true WHERE c.published_at IS NOT NULL
    )
    SELECT u.id AS user_id, c.id AS course_id, c.videos, c.initial_id, c.final_id, c.pass_percent,
      c.initial_digest, c.final_digest
    FROM academy.users u CROSS JOIN active_courses c
    WHERE ${activeProfile} AND ${readableCourse} ORDER BY u.id, c.id
  `);
  return rows;
}

function normalizeSeed(seed) {
  if (typeof seed !== 'string' || !seedPattern.test(seed)) {
    throw new AcademiaError(400, 'Usa de 1 a 64 letras, números, puntos, guiones o barras bajas para la semilla.');
  }
  return seed;
}

async function resetInputs(tx, seed) {
  const { rows: [latest] } = await tx.query(
    'SELECT id, completed_at FROM academy.learning_metric_resets ORDER BY completed_at DESC, id DESC LIMIT 1',
  );
  const pairs = await enrolledPairs(tx);
  const expected = createHash('sha256').update(JSON.stringify([seed, latest?.id ?? null, pairs])).digest('hex');
  return { pairs, expected, lastResetAt: latest ? iso(latest.completed_at) : null };
}

export async function previewMetricsReset(tx, { seed = defaultSeed } = {}) {
  normalizeSeed(seed);
  await lockAnalyticsRead(tx);
  const { pairs, expected, lastResetAt } = await resetInputs(tx, seed);
  const { rows: [current] } = await tx.query('SELECT count(*)::integer AS total FROM academy.learning_events');
  return {
    seed, requestId: randomUUID(), expected, eventCount: current.total,
    learnerCount: new Set(pairs.map(({ user_id: id }) => id)).size,
    courseCount: new Set(pairs.map(({ course_id: id }) => id)).size,
    learnerCourseCount: pairs.length, lastResetAt,
  };
}

function resetOutcome(row, replayed) {
  return {
    runId: row.id, completedAt: iso(row.completed_at), removed: row.removed, inserted: row.inserted,
    learners: row.learners, courses: row.courses, replayed,
  };
}

async function addSubjects(tx, userIds) {
  await tx.query(`
    INSERT INTO academy.analytics_subjects (user_id, subject_id)
    SELECT id, gen_random_uuid() FROM unnest($1::text[]) AS profiles(id)
    ON CONFLICT (user_id) DO NOTHING
  `, [userIds]);
  const { rows } = await tx.query(
    'SELECT user_id, subject_id FROM academy.analytics_subjects WHERE user_id = ANY($1::text[])',
    [userIds],
  );
  return new Map(rows.map(({ user_id, subject_id }) => [user_id, subject_id]));
}

export async function resetMetrics(tx, { seed = defaultSeed, requestId, actorId = null, expected } = {}) {
  normalizeSeed(seed);
  if (typeof requestId !== 'string' || !uuid.test(requestId) || typeof expected !== 'string'
    || !/^[a-f0-9]{64}$/u.test(expected)) {
    throw new AcademiaError(400, 'Vuelve a previsualizar el reinicio antes de confirmarlo.');
  }
  await lockAnalyticsForChange(tx);
  if (actorId !== null) {
    const { rows: [actor] } = await tx.query(
      `SELECT role FROM academy.users u WHERE id = $1 AND ${activeProfile} FOR SHARE`, [actorId],
    );
    if (actor?.role !== 'admin') throw new AcademiaError(403, 'Solo Administración puede reiniciar las métricas.');
  }
  const { rows: [prior] } = await tx.query('SELECT * FROM academy.learning_metric_resets WHERE id = $1', [requestId]);
  if (prior) {
    if (prior.seed !== seed || prior.expected !== expected || prior.actor_id !== actorId) {
      throw new AcademiaError(409, 'Ese reinicio ya se usó para otra operación.');
    }
    return resetOutcome(prior, true);
  }

  const inputs = await resetInputs(tx, seed);
  if (inputs.expected !== expected) {
    throw new AcademiaError(409, 'Cambió el conjunto de perfiles o cursos. Vuelve a previsualizar el reinicio.');
  }
  if (!inputs.pairs.length) throw new AcademiaError(409, 'El piloto todavía no tiene perfiles con cursos publicados.');
  const userIds = [...new Set(inputs.pairs.map(({ user_id }) => user_id))];
  const subjects = await addSubjects(tx, userIds);
  const { rows: [state] } = await tx.query(`
    SELECT clock_timestamp() AS current_time, (SELECT count(*)::integer FROM academy.learning_events) AS event_count
  `);
  const now = new Date(state.current_time).getTime();
  const events = inputs.pairs.flatMap((pair) =>
    syntheticLearningEvents({ ...pair, subject_id: subjects.get(pair.user_id) }, { seed, now }));

  await tx.query('DELETE FROM academy.learning_reports');
  await tx.query('DELETE FROM academy.learning_model_versions');
  await tx.query('DELETE FROM academy.course_pattern_runs');
  await tx.query('DELETE FROM academy.course_report_notices');
  await tx.query('DELETE FROM academy.learning_events');
  await tx.query('DELETE FROM academy.course_observations');
  await tx.query('DELETE FROM academy.video_observation_batches');
  await tx.query('DELETE FROM academy.forum_observations');
  for (let index = 0; index < events.length; index += 400) {
    await tx.query(`
      INSERT INTO academy.learning_events (subject_id, course_id, kind, event_key, occurred_at, origin, payload)
      SELECT subject_id, course_id, kind, event_key, occurred_at, 'seeded', payload
      FROM jsonb_to_recordset($1::jsonb)
        AS t(subject_id uuid, course_id text, kind text, event_key text, occurred_at timestamptz, payload jsonb)
    `, [JSON.stringify(events.slice(index, index + 400))]);
  }
  const courses = new Set(inputs.pairs.map(({ course_id }) => course_id)).size;
  const { rows: [run] } = await tx.query(`
    INSERT INTO academy.learning_metric_resets (id, actor_id, seed, expected, removed, inserted, learners, courses)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *
  `, [requestId, actorId, seed, expected, state.event_count, events.length, userIds.length, courses]);
  return resetOutcome(run, false);
}

export async function invalidateCourseLearningModels(tx, courseIds) {
  if (!courseIds.length) return;
  await tx.query('DELETE FROM academy.learning_reports WHERE course_id = ANY($1::text[])', [courseIds]);
  await tx.query('DELETE FROM academy.learning_model_versions WHERE course_id = ANY($1::text[])', [courseIds]);
}

export async function getMetricsOverview(tx, { courseId = null } = {}) {
  await lockAnalyticsRead(tx);
  const where = '($1::text IS NULL OR course_id = $1)';
  const { rows: [totals] } = await tx.query(`
    SELECT count(*)::integer AS total, count(*) FILTER (WHERE origin = 'observed')::integer AS observed,
      count(*) FILTER (WHERE origin = 'seeded')::integer AS seeded,
      count(DISTINCT subject_id)::integer AS learners
    FROM academy.learning_events WHERE ${where}
  `, [courseId]);
  const { rows: days } = await tx.query(`
    SELECT to_char(occurred_at AT TIME ZONE 'Europe/Madrid','YYYY-MM-DD') AS day,
      count(*)::integer AS total, count(*) FILTER (WHERE origin = 'observed')::integer AS observed,
      count(*) FILTER (WHERE origin = 'seeded')::integer AS seeded
    FROM academy.learning_events
    WHERE ${where} AND occurred_at >= (clock_timestamp() - interval '84 days')
    GROUP BY 1 ORDER BY 1
  `, [courseId]);
  const { rows: signals } = await tx.query(`
    SELECT kind, count(*)::integer AS count
    FROM academy.learning_events WHERE ${where} GROUP BY kind ORDER BY kind
  `, [courseId]);
  const { rows: [lastReset] } = await tx.query(
    'SELECT * FROM academy.learning_metric_resets ORDER BY completed_at DESC, id DESC LIMIT 1',
  );
  const { rows: models } = await tx.query(`
    SELECT id, course_id AS "courseId", number, cutoff, active, statistics,
      created_at AS "createdAt"
    FROM academy.learning_model_versions WHERE ${where}
    ORDER BY created_at DESC, id DESC LIMIT 30
  `, [courseId]);
  return {
    ...totals, days, signals, lastReset: lastReset ? resetOutcome(lastReset, false) : null,
    models: models.map((model) => ({ ...model, cutoff: iso(model.cutoff), createdAt: iso(model.createdAt) })),
  };
}

async function resolveCutoff(tx, cutoff, normalizeDay = false) {
  const { rows: [clock] } = await tx.query('SELECT clock_timestamp() AS current_time');
  const now = new Date(clock.current_time).getTime();
  if (cutoff !== undefined && (typeof cutoff !== 'string' || !cutoff.trim())) {
    throw new AcademiaError(400, 'El corte de datos no es válido.');
  }
  const timestamp = cutoff === undefined ? now : Date.parse(cutoff);
  if (!Number.isFinite(timestamp) || timestamp > now) {
    throw new AcademiaError(400, 'El corte de datos no es válido.');
  }
  return normalizeDay ? Math.floor(timestamp / dayMilliseconds) * dayMilliseconds : timestamp;
}

async function comparisonPairs(tx, courseId) {
  const { rows: [schema] } = await tx.query("SELECT to_regclass('academy.assessment_comparisons') IS NOT NULL AS ready");
  if (!schema.ready) return new Set();
  const { rows } = await tx.query(`
    SELECT initial_version_id, final_version_id FROM academy.assessment_comparisons WHERE course_id = $1
  `, [courseId]);
  return new Set(rows.map(({ initial_version_id, final_version_id }) => JSON.stringify([initial_version_id, final_version_id])));
}

async function eventsForCourse(tx, courseId, timestamp, subjects = null) {
  const { rows } = await tx.query(`
    SELECT e.subject_id, e.kind, e.occurred_at, e.payload, e.origin
    FROM academy.learning_events e
    JOIN academy.analytics_subjects a ON a.subject_id = e.subject_id
    JOIN academy.users u ON u.id = a.user_id
    JOIN academy.courses c ON c.id = e.course_id
    WHERE e.course_id = $1 AND e.occurred_at < $2::timestamptz
      AND (e.occurred_at >= $3::timestamptz OR e.kind = 'assessment')
      AND ($4::uuid[] IS NULL OR e.subject_id = ANY($4::uuid[]))
      AND ${activeProfile} AND ${readableCourse}
    ORDER BY e.subject_id, e.occurred_at, e.kind, e.event_key, e.origin
  `, [courseId, iso(timestamp), iso(timestamp - observedRange), subjects]);
  return groupLearningEvents(rows);
}

export async function recalibrateCourse(tx, courseId, { cutoff } = {}) {
  await lockAnalyticsRead(tx);
  await tx.query("SELECT pg_advisory_xact_lock(hashtext('academy.learning.model'), hashtext($1))", [courseId]);
  const { rows: [course] } = await tx.query('SELECT id FROM academy.courses WHERE id = $1', [courseId]);
  if (!course) throw new AcademiaError(404, 'Curso no disponible.');
  const timestamp = await resolveCutoff(tx, cutoff, true);
  const groups = await eventsForCourse(tx, courseId, timestamp);
  const comparisons = await comparisonPairs(tx, courseId);
  const { artifact, statistics } = fitCourseLearningModel(groups, timestamp, comparisons);
  const { rows: [previous] } = await tx.query(`
    SELECT coalesce(max(number),0)::integer AS number, max(cutoff) FILTER (WHERE active) AS cutoff,
      bool_or(artifact->'success' <> 'null'::jsonb) FILTER (WHERE active) AS has_success
    FROM academy.learning_model_versions WHERE course_id = $1
  `, [courseId]);
  // Keep a valid success model when a later recalibration has too few outcomes for that target.
  const active = Boolean(artifact.success || (!previous.has_success && artifact.continuity))
    && (!previous.cutoff || new Date(previous.cutoff).getTime() <= timestamp);
  if (active) await tx.query('UPDATE academy.learning_model_versions SET active = false WHERE course_id = $1 AND active', [courseId]);
  const version = { id: randomUUID(), courseId, number: previous.number + 1, cutoff: iso(timestamp), active, statistics };
  await tx.query(`
    INSERT INTO academy.learning_model_versions (id, course_id, number, cutoff, active, artifact, statistics)
    VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb)
  `, [version.id, courseId, version.number, version.cutoff, active, JSON.stringify(artifact), JSON.stringify(statistics)]);
  return version;
}

async function activeModel(tx, courseId, timestamp) {
  const { rows: [model] } = await tx.query(`
    SELECT id, number, artifact FROM academy.learning_model_versions
    WHERE course_id = $1 AND active AND cutoff <= $2::timestamptz
  `, [courseId, iso(timestamp)]);
  return model;
}

function learningSummary(bestScore, model, events, timestamp) {
  const cutoff = iso(timestamp);
  if (bestScore !== null) {
    return { kind: 'observed', score: bestScore, confidence: null, cutoff, modelVersion: null };
  }
  const { features, enough } = featuresBefore(events, timestamp);
  if (!model?.artifact.success || !enough) {
    return { kind: 'insufficient', score: null, confidence: null, cutoff, modelVersion: null };
  }
  const fit = model.artifact.success;
  return {
    kind: 'estimated', score: Math.round(infer(fit, features) * 100), confidence: fit.confidence,
    cutoff, modelVersion: model.number,
  };
}

export async function getLearnerSummary(tx, courseId, learnerId, { cutoff } = {}) {
  await lockAnalyticsRead(tx);
  const timestamp = await resolveCutoff(tx, cutoff);
  const { rows: [learner] } = await tx.query(`
    SELECT a.subject_id, (SELECT max(score_bps)::float8 / 100.0 FROM academy.assessment_attempts
      WHERE user_id = u.id AND course_id = c.id AND kind = 'final' AND created_at < $3::timestamptz) AS best_score
    FROM academy.users u CROSS JOIN academy.courses c
    LEFT JOIN academy.analytics_subjects a ON a.user_id = u.id
    WHERE u.id = $1 AND c.id = $2 AND ${activeProfile} AND ${readableCourse}
  `, [learnerId, courseId, iso(timestamp)]);
  if (!learner) throw new AcademiaError(404, 'El alumno no está disponible en este curso.');
  if (cutoff !== undefined && learner.subject_id !== null) {
    const { rows: [report] } = await tx.query(`
      SELECT summary FROM academy.learning_reports
      WHERE subject_id = $1 AND course_id = $2 AND cutoff = $3::timestamptz
    `, [learner.subject_id, courseId, iso(timestamp)]);
    if (report) return report.summary;
  }
  if (learner.best_score !== null || !learner.subject_id) {
    return learningSummary(learner.best_score, null, [], timestamp);
  }
  const model = await activeModel(tx, courseId, timestamp);
  const groups = model?.artifact.success ? await eventsForCourse(tx, courseId, timestamp, [learner.subject_id]) : new Map();
  return learningSummary(learner.best_score, model, groups.get(learner.subject_id) ?? [], timestamp);
}

export async function generateCourseReports(tx, courseId, { cutoff } = {}) {
  await lockAnalyticsRead(tx);
  const timestamp = await resolveCutoff(tx, cutoff);
  const { rows: learners } = await tx.query(`
    SELECT u.id, (SELECT max(score_bps)::float8 / 100.0 FROM academy.assessment_attempts
      WHERE user_id = u.id AND course_id = c.id AND kind = 'final' AND created_at < $2::timestamptz) AS best_score
    FROM academy.users u CROSS JOIN academy.courses c
    WHERE c.id = $1 AND ${activeProfile} AND ${readableCourse} ORDER BY u.id
  `, [courseId, iso(timestamp)]);
  const model = await activeModel(tx, courseId, timestamp);
  const groups = model?.artifact.success ? await eventsForCourse(tx, courseId, timestamp) : new Map();
  const subjects = await addSubjects(tx, learners.map(({ id }) => id));
  const reports = learners.map(({ id, best_score }) => {
    const subject_id = subjects.get(id);
    const summary = learningSummary(best_score, model, groups.get(subject_id) ?? [], timestamp);
    return { subject_id, summary, model_version_id: summary.kind === 'estimated' ? model.id : null };
  });
  const result = await tx.query(`
    INSERT INTO academy.learning_reports (subject_id, course_id, cutoff, model_version_id, summary)
    SELECT subject_id, $1, $2::timestamptz, model_version_id, summary
    FROM jsonb_to_recordset($3::jsonb) AS t(subject_id uuid, model_version_id uuid, summary jsonb)
    ON CONFLICT DO NOTHING
  `, [courseId, iso(timestamp), JSON.stringify(reports)]);
  return { generated: result.rowCount ?? result.affectedRows ?? 0, cutoff: iso(timestamp) };
}

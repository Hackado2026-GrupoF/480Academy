const terms = {
  mecanica: ['mecanic', 'automoc', 'motor', 'coche', 'vehicul', 'automovil'],
  pintura: ['pint', 'lienzo', 'color', 'oleo', 'brocha'],
  herramientas: ['herramient', 'instrument', 'material', 'llave', 'alisar', 'conserv'],
};

function categories({ id, title, summary }) {
  const text = [id, title, summary].filter(Boolean).join(' ').toLowerCase()
    .normalize('NFD').replace(/\p{Diacritic}/gu, '');
  return Object.entries(terms)
    .filter(([, words]) => words.some((word) => text.includes(word)))
    .map(([name]) => name);
}

function fit(tags, profile, difficulty, activity) {
  const components = [];
  if (tags.length && profile.interests?.length) {
    components.push([0.6, tags.filter((tag) => profile.interests.includes(tag)).length / tags.length]);
  }
  if (difficulty !== undefined && profile.priorScore !== null) {
    const level = 1 + profile.priorScore / 25;
    components.push([0.25, 1 - Math.abs(level - difficulty) / 4]);
  }
  if (tags.length && activity.size) {
    const fitActivity = Math.max(...tags.map((tag) => activity.get(tag) ?? 0));
    components.push([0.15, fitActivity / Math.max(...activity.values())]);
  }
  if (!components.length) return null;
  const weight = components.reduce((total, [value]) => total + value, 0);
  return components.reduce((total, [weight, value]) => total + weight * value, 0) / weight;
}

export async function recommendationScores(tx, userId, rows) {
  const candidates = rows.filter(({ id, kind, granted_at, visited_at, published_at }) =>
    id && kind !== 'welcome' && !(granted_at && visited_at) && published_at);
  if (!candidates.length) return new Map();

  const { rows: [profile] } = await tx.query(`
    SELECT (SELECT interests FROM academy.profile_interests WHERE user_id = $1) AS interests,
      (SELECT avg(score_bps)::float8 / 100.0 FROM academy.assessment_attempts
       WHERE user_id = $1 AND kind = 'initial') AS "priorScore"
  `, [userId]);
  const { rows: difficulties } = await tx.query(`
    WITH current_versions AS (
      SELECT DISTINCT ON (course_id, kind) course_id, kind, questions
      FROM academy.assessment_versions WHERE course_id = ANY($1::text[])
      ORDER BY course_id, kind, version DESC
    )
    SELECT course_id, avg((q->>'difficulty')::integer)::float8 AS difficulty
    FROM current_versions CROSS JOIN LATERAL jsonb_array_elements(questions) AS options(q)
    WHERE q->>'difficulty' ~ '^[1-5]$' GROUP BY course_id
  `, [candidates.map(({ id }) => id)]);
  const level = new Map(difficulties.map(({ course_id, difficulty }) => [course_id, difficulty]));
  const { rows: history } = await tx.query(`
    SELECT c.id, c.title, c.summary, count(*)::integer AS activity
    FROM academy.learning_events e JOIN academy.courses c ON c.id = e.course_id
    JOIN academy.analytics_subjects a ON a.subject_id = e.subject_id
    JOIN academy.read_grants g ON g.course_id = e.course_id AND g.user_id = a.user_id AND g.revoked_at IS NULL
    WHERE a.user_id = $1 AND c.published_at IS NOT NULL AND c.kind <> 'welcome'
      AND e.occurred_at > clock_timestamp() - interval '28 days'
      AND e.kind IN ('playback', 'question_answer', 'assessment', 'forum')
    GROUP BY c.id, c.title, c.summary
  `, [userId]);
  const activity = new Map();
  for (const row of history) {
    for (const tag of categories(row)) activity.set(tag, (activity.get(tag) ?? 0) + row.activity);
  }
  return new Map(candidates.map((row) => [row.id, fit(categories(row), profile, level.get(row.id), activity)]));
}

export async function unitRecommendationScores(tx, userId, courseId) {
  const { rows: [profile] } = await tx.query(`
    SELECT (SELECT interests FROM academy.profile_interests WHERE user_id = $1) AS interests,
      (SELECT score_bps::float8 / 100.0 FROM academy.assessment_attempts
        WHERE user_id = $1 AND course_id = $2 AND kind = 'initial') AS "priorScore"
  `, [userId, courseId]);
  if (!profile.interests?.length && profile.priorScore === null) return new Map();
  const { rows: videos } = await tx.query(`
    SELECT v.id, v.title, t.title AS topic_title,
      string_agg(DISTINCT k.competency, ' ') AS competencies, avg(k.difficulty)::float8 AS difficulty
    FROM academy.videos v LEFT JOIN academy.topics t ON t.id = v.topic_id
    LEFT JOIN academy.video_question_cues c ON c.course_id = v.course_id AND c.archived_at IS NULL
      AND (c.video_id = v.id OR (c.video_id IS NULL AND c.topic_id = v.topic_id))
    LEFT JOIN academy.video_bank_questions q ON q.bank_id = c.bank_id AND q.archived_at IS NULL
    LEFT JOIN academy.video_bank_question_versions k ON k.question_id = q.id AND k.version = q.version AND k.reviewed
    WHERE v.course_id = $1 GROUP BY v.id, t.title
  `, [courseId]);
  const noActivity = new Map();
  return new Map(videos.map((row) => [row.id, fit(categories({
    id: row.id, title: row.title, summary: [row.topic_title, row.competencies].filter(Boolean).join(' '),
  }), profile, row.difficulty ?? undefined, noActivity)]));
}
